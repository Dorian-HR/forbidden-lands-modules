// Forbidden Lands – Toxicité : poisons et maladies, selon le Manuel du joueur (p. 113-115).
import { TYPES, REGLES, TUTO } from "./regles.mjs";

const MOD = "fl-toxicite";
const SOCKET = `module.${MOD}`;
const ATTR = { strength: "Force", agility: "Agilité", wits: "Esprit", empathy: "Empathie" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isActiveGM = () => game.users.activeGM?.isSelf ?? game.user.isGM;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Dés ---------- */
function faces(roll) {
  const out = [];
  for (const d of roll?.dice ?? []) for (const r of d.results ?? []) if (r.active !== false && !r.discarded) out.push(r.result);
  return out;
}
function successes(roll) {
  if (!roll) return 0;
  if (typeof roll.successCount === "number") return roll.successCount;
  return faces(roll).filter((x) => x === 6).length;
}
function estPousse(r) { return !!(r?.pushed || r?.pushCount > 0 || r?.options?.pushed || (r?.dice ?? []).some((d) => (d.results ?? []).some((x) => x.active === false))); }
async function lancerD6(n) {
  if (n <= 0) return { des: [], six: 0 };
  const roll = await new Roll(`${n}d6`).evaluate();
  if (game.dice3d) game.dice3d.showForRoll(roll, game.user, true).catch(() => {});
  const des = roll.dice[0].results.map((x) => x.result);
  return { des, six: des.filter((x) => x === 6).length };
}
const desHTML = (arr) => (arr ?? []).map((x) => `<span class="ftx-d${x === 6 ? " six" : x === 1 ? " one" : ""}">${x}</span>`).join("");

/* ---------- Acteurs ---------- */
async function acteur(uuid) { const d = await fromUuid(uuid); return d?.actor ?? d; }
async function blesser(actor, attr, n = 1) {
  const a = actor?.system.attribute?.[attr];
  if (!a || n <= 0) return null;
  const max = a.max > 0 ? a.max : 99;
  const avant = Math.min(a.value, max), apres = Math.max(0, avant - n);
  await actor.update({ [`system.attribute.${attr}.value`]: apres });
  return { avant, apres, brise: apres === 0 && avant > 0 };
}
const etat = (actor) => actor?.getFlag(MOD, "poison") ?? null;
const maladie = (actor) => actor?.getFlag(MOD, "maladie") ?? null;
function victimes() {
  const out = new Map();
  for (const a of game.actors) if (etat(a) || maladie(a)) out.set(a.uuid, a);
  for (const t of canvas?.tokens?.placeables ?? []) if (t.actor && !t.document.actorLink && (etat(t.actor) || maladie(t.actor))) out.set(t.actor.uuid, t.actor);
  return [...out.values()];
}

/* ---------- Tables de blessures critiques ---------- */
async function tableAutres() {
  const names = ["Blessures Critiques - Autres", "Critical Injuries - Other"];
  for (const n of names) { const t = game.tables.getName(n); if (t) return t; }
  for (const pack of game.packs.filter((p) => p.documentName === "RollTable")) {
    const idx = await pack.getIndex(); const hit = idx.find((e) => names.includes(e.name));
    if (hit) return pack.getDocument(hit._id);
  }
  return null;
}

/* ============================================================ */
/*  1. Empoisonner / exposer : la carte d'opposition              */
/* ============================================================ */

/** Crée la carte : le poison (ou la maladie) lance déjà ses dés. kind = "poison" | "maladie" */
async function exposer(actor, { kind = "poison", type = "mortel", valeur = 3, source = "", chevet = null } = {}) {
  if (!actor) return;
  if (actor.type === "monster") return ChatMessage.create({ content: `<div class="ftx-card"><p><b>${esc(actor.name)}</b> est un monstre : le poison n'a aucun effet sur lui.</p></div>` });
  const jet = await lancerD6(valeur);
  const tok = actor.token ?? actor.getActiveTokens?.()[0]?.document;
  return ChatMessage.create({
    speaker: { alias: kind === "poison" ? TYPES[type].nom : "Maladie" },
    content: "<p>…</p>",
    flags: { [MOD]: { card: kind, id: foundry.utils.randomID(), type, valeur, source, chevet, poison: jet, victime: { uuid: actor.uuid, nom: tok?.name ?? actor.name, id: actor.id } } }
  });
}

/* Le jet d'Endurance (ou de Soins au chevet) de la victime est relié à la carte. */
const attente = new Map(); // acteur -> id de carte
Hooks.on("preCreateChatMessage", (msg, data) => {
  if (!msg.rolls?.length) return;
  const id = data.speaker?.actor ?? msg.speaker?.actor;
  const carte = attente.get(id);
  if (carte) { attente.delete(id); msg.updateSource({ [`flags.${MOD}.jetDe`]: carte }); return; }
  // jet poussé : le système crée un nouveau message, on reprend le lien de l'ancien
  if (!estPousse(msg.rolls[0])) return;
  const avant = game.messages.contents.filter((m) => m.flags?.[MOD]?.jetDe && m.speaker?.actor === id && Date.now() - (m.timestamp ?? 0) < 10 * 60 * 1000).at(-1);
  if (avant) msg.updateSource({ [`flags.${MOD}.jetDe`]: avant.flags[MOD].jetDe });
});
function jetDe(cardId) { return game.messages.contents.filter((m) => m.flags?.[MOD]?.jetDe === cardId).at(-1) ?? null; }
function carte(cardId) { return game.messages.contents.find((m) => m.flags?.[MOD]?.id === cardId && m.flags[MOD].card); }

/** Qui gagne ? null tant que la victime n'a pas lancé (sauf décision du MJ). */
function issue(f) {
  if (f.decision) return f.decision;
  const m = jetDe(f.id);
  if (!m) return null;
  const v = successes(m.rolls[0]);
  return v - (f.poison?.six ?? 0) > 0 ? "victime" : "poison";
}

/* La carte se résout toute seule sur le poste du MJ, et se corrige si un jet poussé change le vainqueur. */
const enCours = new Set();
async function resoudre(card) {
  const f = card?.flags?.[MOD];
  if (!f?.card || enCours.has(f.id) || carte(f.id) !== card) return;
  const res = issue(f);
  if (!res || res === f.applique) return;
  enCours.add(f.id);
  try {
    const actor = await acteur(f.victime.uuid);
    if (!actor) return;
    const notes = [];
    let pertes = null; // points perdus par le jet de maladie du jour, à rendre si un jet poussé change le résultat
    if (f.card === "poison") {
      const T = TYPES[f.type], attr = T.attr;
      if (!f.applique) {
        // premier résultat : 1 point dans tous les cas (effet réduit, ou premier round de l'effet complet)
        const b = await blesser(actor, attr, 1);
        if (b) notes.push(`${ATTR[attr]} ${b.avant} → ${b.apres}`);
        if (res === "poison") await actor.setFlag(MOD, "poison", { type: f.type, tox: f.valeur, carte: f.id, nom: f.victime.nom });
        if (b?.brise) await brise(actor, f.type);
      } else if (res === "poison") {
        // le jet poussé donne finalement la victoire au poison : il continue
        if ((actor.system.attribute[attr]?.value ?? 0) > 0) await actor.setFlag(MOD, "poison", { type: f.type, tox: f.valeur, carte: f.id, nom: f.victime.nom });
        notes.push("le poison agit finalement à plein");
      } else {
        if (etat(actor)?.carte === f.id) await actor.unsetFlag(MOD, "poison");
        notes.push("la victime résiste finalement : effet réduit seulement");
      }
    } else {
      // maladie : exposition ou jet du jour
      if (res === "poison") {
        const deja = maladie(actor);
        if (!deja) await actor.setFlag(MOD, "maladie", { vir: f.valeur, jour: 0, nom: f.victime.nom });
        else if (f.type === "jour") {
          const b1 = await blesser(actor, "strength", 1), b2 = await blesser(actor, "agility", 1);
          pertes = { strength: b1 ? b1.avant - b1.apres : 0, agility: b2 ? b2.avant - b2.apres : 0 };
          if (b1) notes.push(`Force ${b1.avant} → ${b1.apres}`); if (b2) notes.push(`Agilité ${b2.avant} → ${b2.apres}`);
          if ((actor.system.attribute.strength?.value ?? 1) <= 0) notes.push("Force Brisée en étant Malade : mort demain si rien n'améliore son état");
        }
      } else if (f.applique === "poison" && f.type !== "jour") {
        await actor.unsetFlag(MOD, "maladie"); notes.push("finalement, pas de maladie");
      } else if (f.type === "jour") {
        for (const [k, n] of Object.entries(f.applique === "poison" ? f.pertes ?? {} : {})) if (n > 0) {
          const at = actor.system.attribute[k], v = Math.min(at.max > 0 ? at.max : 99, at.value + n);
          notes.push(`${ATTR[k]} ${at.value} → ${v} (rendu)`);
          await actor.update({ [`system.attribute.${k}.value`]: v });
        }
        await actor.unsetFlag(MOD, "maladie"); notes.push("guéri : récupère normalement");
      }
    }
    await card.update({ [`flags.${MOD}.applique`]: res, [`flags.${MOD}.notes`]: [...(f.notes ?? []), ...notes], ...(pertes ? { [`flags.${MOD}.pertes`]: pertes } : {}) });
  } finally { enCours.delete(f.id); }
}
for (const h of ["createChatMessage", "updateChatMessage"]) Hooks.on(h, (msg) => {
  if (!isActiveGM()) return;
  const f = msg.flags?.[MOD];
  const c = f?.card ? msg : f?.jetDe ? carte(f.jetDe) : null;
  if (c) setTimeout(() => resoudre(c), 300);
  // une carte relancée doit se redessiner quand son jet arrive
  if (f?.jetDe) { const cc = carte(f.jetDe); if (cc) ui.chat?.updateMessage?.(cc); }
});

/** Brisé par le poison : ce que dit le livre selon le poison. */
const BRISE = {
  strength: { effet: "assommé : il ne peut plus que ramper.", soin: "Soins" },
  agility: { effet: "à bout de forces : il ne peut plus que ramper. Pas de blessure critique.", soin: "Soins" },
  wits: { effet: "il perd connaissance.", soin: "Représentation" },
  empathy: { effet: "désespoir ou délire : on ne peut plus communiquer avec lui avant qu'il ait récupéré 1 point.", soin: "Représentation" }
};
async function brise(actor, type) {
  await actor.unsetFlag(MOD, "poison");
  const nom = esc(actor.token?.name ?? actor.name);
  const T = TYPES[type], attr = T.attr, B = BRISE[attr];
  let corps = `<p class="ftx-titre-brise"><b>${nom}</b> est <b>Brisé</b> (${T.attrNom}) par le ${esc(T.nom.toLowerCase())}. Le poison cesse d'agir.</p>`;
  if (type === "mortel") corps += `<p>Il est ${B.effet}</p><p><button type="button" data-ftx="crit">Blessure critique : autres blessures</button></p>
    <p class="ftx-note">Si la blessure est mortelle, un allié doit réussir un jet de Soins avant la fin du délai indiqué.</p>`;
  else if (type === "narcotique") {
    const h = (await new Roll("1d6").evaluate()).total;
    corps += `<p>Il s'évanouit pendant <b>${h} heure${h > 1 ? "s" : ""}</b>. Pas de blessure critique.</p>`;
  } else corps += `<p>Il est ${B.effet}</p>`;
  corps += `<details class="ftx-relever" open><summary>Comment le relever</summary><ul>
      <li><b>Avec un compagnon</b> : un jet de <b>${B.soin}</b> (action lente, pas d'ennemi au contact). Chaque ⚔ lui rend 1 point. Un même soigneur n'essaie qu'une fois.</li>
      <li><b>Seul</b> : 1 point revient au bout de <b>1d6 heures</b>.</li>
      <li>Ensuite, <b>se reposer ou dormir un Quart de jour</b> rend tous les points perdus.</li></ul>
    <p>${type !== "narcotique" ? `<button type="button" data-ftx="heures" data-nom="${nom}">Seul : tirer les 1d6 heures</button> ` : ""}<button type="button" data-ftx="plus1" data-uuid="${actor.uuid}" data-attr="${attr}">Rendre 1 point de ${T.attrNom} (MJ)</button></p>
    <p class="ftx-note">Manuel du joueur, p. 107-108${type === "mortel" ? " et 108-109" : ""}.</p></details>`;
  return ChatMessage.create({ content: `<div class="ftx-card ftx-brise">${corps}</div>`, flags: { [MOD]: { brise: true } } });
}

/** Un round de poison : 1 point. */
async function tic(actor) {
  const p = etat(actor);
  if (!p) return;
  const T = TYPES[p.type];
  const b = await blesser(actor, T.attr, 1);
  if (!b) return actor.unsetFlag(MOD, "poison");
  ChatMessage.create({ content: `<div class="ftx-card ftx-tic"><p><i class="fa-solid fa-skull-crossbones"></i> <b>${esc(p.nom ?? actor.name)}</b> : ${esc(T.nom.toLowerCase())}, −1 ${T.attrNom} (${b.avant} → ${b.apres}).</p></div>`, whisper: game.users.filter((u) => u.isGM).map((u) => u.id) });
  if (b.apres === 0) await brise(actor, p.type);
}

/* Début de chaque round : les Empoisonnés du combat perdent 1 point. */
const roundsVus = new Map(); // combat -> dernier round compté (revenir en arrière puis avancer ne fait pas payer deux fois)
Hooks.on("updateCombat", async (combat, changes) => {
  if (!isActiveGM() || !("round" in changes) || !combat.started) return;
  if (changes.round > 1 && changes.round <= (roundsVus.get(combat.id) ?? 0)) return;
  roundsVus.set(combat.id, changes.round);
  const vus = new Set();
  for (const c of combat.combatants) {
    const a = c.actor;
    if (!a || vus.has(a.uuid) || !etat(a)) continue;
    vus.add(a.uuid);
    await tic(a);
  }
});

/* ---------- Rendu des cartes ---------- */
Hooks.on("renderChatMessageHTML", async (msg, html) => {
  const f = msg.flags?.[MOD];
  if (!f) return;
  if (f.brise) {
    html.addEventListener("click", async (ev) => {
      const b = ev.target.closest("[data-ftx]");
      if (!b) return;
      ev.preventDefault();
      if (b.dataset.ftx === "crit") {
        const t = await tableAutres();
        if (!t) return ui.notifications.warn("Table « Blessures Critiques - Autres » introuvable : activez le module du livre de base.");
        return t.draw();
      }
      if (b.dataset.ftx === "heures") {
        const h = (await new Roll("1d6").evaluate()).total;
        return ChatMessage.create({ content: `<div class="ftx-card"><p><i class="fa-solid fa-hourglass-half"></i> <b>${b.dataset.nom}</b> récupère 1 point au bout de <b>${h} heure${h > 1 ? "s" : ""}</b>, s'il n'a pas été soigné avant.</p></div>` });
      }
      if (b.dataset.ftx === "plus1" && game.user.isGM) {
        const a = await acteur(b.dataset.uuid), at = a?.system.attribute?.[b.dataset.attr];
        if (!at) return;
        const v = Math.min(at.max > 0 ? at.max : 99, at.value + 1);
        await a.update({ [`system.attribute.${b.dataset.attr}.value`]: v });
        ui.notifications.info(`${a.name} : ${ATTR[b.dataset.attr]} ${at.value} → ${v}. Il n'est plus Brisé.`);
      }
    });
    return;
  }
  if (!f.card) return;
  const box = html.querySelector(".message-content") ?? html;
  box.innerHTML = await carteHTML(f);
  box.addEventListener("click", (ev) => clic(ev, msg));
});

async function carteHTML(f) {
  const actor = await acteur(f.victime.uuid);
  const poison = f.card === "poison";
  const T = poison ? TYPES[f.type] : null;
  const jm = jetDe(f.id);
  const v = jm ? successes(jm.rolls[0]) : null;
  const res = issue(f);
  const titre = poison ? `${T.nom} · Toxicité ${f.valeur}` : f.type === "jour" ? `Jet de maladie du jour · Virulence ${f.valeur}` : `Exposition à une maladie · Virulence ${f.valeur}`;
  const qui = f.chevet ? `${esc(f.chevet.nom)} (au chevet, Soins)` : `${esc(f.victime.nom)} (Endurance)`;
  let verdict = "", cls = "wait";
  if (!res) verdict = `En attente du jet ${f.chevet ? "de Soins" : "d'Endurance"}…`;
  else if (poison) { verdict = res === "poison" ? "Le poison l'emporte : Empoisonné !" : "Résiste : effet réduit"; cls = res === "poison" ? "hit" : "miss"; }
  else { verdict = res === "poison" ? (f.type === "jour" ? "Toujours Malade" : "Malade !") : (f.type === "jour" ? "Guéri !" : "Résiste à la maladie"); cls = res === "poison" ? "hit" : "miss"; }
  const lignes = [
    `<div class="ftx-head"><i class="fa-solid ${poison ? "fa-flask" : "fa-virus"}"></i> <b>${esc(f.victime.nom)}</b><span>${esc(titre)}${f.source ? ` · ${esc(f.source)}` : ""}</span></div>`,
    `<p class="ftx-verdict ${cls}">${verdict}</p>`,
    `<ul class="ftx-steps">
      <li><span>${poison ? "Poison" : "Maladie"}</span><em>${desHTML(f.poison?.des)} → ${f.poison?.six ?? 0} ⚔</em></li>
      <li><span>${qui}</span><em>${v === null ? "à lancer" : `${v} ⚔${f.poison?.six ? ` − ${f.poison.six} = <b>${Math.max(0, v - f.poison.six)}</b>` : ""}`}</em></li></ul>`
  ];
  if (res && poison) lignes.push(`<p class="ftx-effet">${res === "poison" ? T.complet : T.reduit}</p>`);
  if (f.decision) lignes.push(`<p class="ftx-note">Décision du MJ.</p>`);
  if (game.user.isGM && f.notes?.length) lignes.push(`<p class="ftx-note">${f.notes.map(esc).join(" · ")}</p>`);
  if (res && jm && !estPousse(jm.rolls[0])) lignes.push(`<p class="ftx-note">On peut encore mettre le paquet : la carte se corrigera toute seule.</p>`);
  const roller = f.chevet ? await acteur(f.chevet.uuid) : actor;
  const btn = [];
  if (!res && roller?.isOwner) btn.push(`<button type="button" data-ftx="jet"><i class="fa-solid fa-dice"></i> Jet ${f.chevet ? "de Soins" : "d'Endurance"} de ${esc(f.chevet?.nom ?? f.victime.nom)}</button>`);
  if (game.user.isGM) btn.push(`<details class="ftx-fix"><summary>Trancher (MJ)</summary><button type="button" data-ftx="dec" data-v="poison">${poison ? "Le poison" : "La maladie"} gagne</button> <button type="button" data-ftx="dec" data-v="victime">La victime gagne</button></details>`);
  return `<div class="ftx-card">${lignes.join("")}${btn.join("")}</div>`;
}

async function clic(ev, msg) {
  const b = ev.target.closest("[data-ftx]");
  if (!b) return;
  ev.preventDefault();
  const f = msg.flags[MOD];
  if (b.dataset.ftx === "jet") {
    const qui = await acteur(f.chevet?.uuid ?? f.victime.uuid);
    if (!qui?.isOwner) return;
    attente.set(qui.id, f.id);
    try { await qui.sheet.rollSkill(f.chevet ? "healing" : "endurance"); }
    catch (e) { attente.delete(qui.id); if (!/roll cancelled/i.test(e?.message ?? "")) ui.notifications.warn(`${qui.name} ne peut pas lancer de dés (Brisé ?). Le MJ peut trancher sur la carte.`); }
  } else if (b.dataset.ftx === "dec" && game.user.isGM) {
    await msg.update({ [`flags.${MOD}.decision`]: b.dataset.v });
  }
}

/* ============================================================ */
/*  2. Armes empoisonnées (avec le module Combat automatisé)      */
/* ============================================================ */

function peutEnduire(item) {
  if (item?.type !== "weapon") return false;
  const ft = item.system.features ?? {};
  return item.system.category === "melee" ? !!(ft.pointed || ft.edged) : !!ft.pointed;
}
const armePoison = (item) => {
  const p = item?.getFlag(MOD, "enduite");
  if (!p) return null;
  if (p.jusqua && game.time.worldTime > p.jusqua) return null; // plus d'un Quart de jour : le poison a séché
  return p;
};
Hooks.on("updateChatMessage", async (msg) => {
  if (!isActiveGM()) return;
  const fc = msg.flags?.["fl-combat"];
  if (fc?.card !== "attack" || !fc.resolved || !(fc.dealt > 0) || msg.getFlag(MOD, "fait")) return;
  const att = await acteur(fc.attacker?.uuid);
  const arme = att?.items.find((i) => i.name === fc.weapon?.name && armePoison(i));
  if (!arme) return;
  const p = armePoison(arme);
  await msg.setFlag(MOD, "fait", true);
  await arme.unsetFlag(MOD, "enduite");
  const cible = await acteur(fc.target?.uuid);
  await exposer(cible, { kind: "poison", type: p.type, valeur: p.tox, source: `arme : ${arme.name}` });
});

/* ============================================================ */
/*  3. La fenêtre                                                 */
/* ============================================================ */

class Toxicite extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-toxicite", classes: ["fl-toxicite"], window: { title: "Toxicité : poisons et maladies", icon: "fa-solid fa-flask", resizable: true }, position: { width: 720, height: 640 } };
  onglet = game.user.isGM ? "empoisonner" : "regles";

  async _renderHTML() {
    const el = document.createElement("div"); el.className = "ftx";
    const tabs = [["empoisonner", "Empoisonner", "fa-flask", true], ["victimes", "Victimes", "fa-skull-crossbones", true], ["armes", "Armes", "fa-khanda", true], ["maladie", "Maladie", "fa-virus", true], ["regles", "Comment ça marche", "fa-book-open", false]]
      .filter(([, , , mj]) => !mj || game.user.isGM);
    let corps = "";
    const cibles = this.#cibles();
    const listeCibles = cibles.length ? cibles.map((a) => `<span class="ftx-tag">${esc(a.token?.name ?? a.name)}${a.type === "monster" ? " (monstre : immunisé)" : ""}</span>`).join(" ") : `<i>Sélectionne ou cible des jetons sur la carte.</i>`;
    if (this.onglet === "empoisonner") corps = `
      <h2>Empoisonner</h2>
      <p>Victimes : ${listeCibles}</p>
      <div class="ftx-form">
        <label>Poison <select name="type">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${t.nom} (${t.attrNom})</option>`).join("")}</select></label>
        <label>Toxicité <input type="number" name="tox" value="3" min="1" max="20"> <span class="ftx-note">3 faible · 6 violent · 9+ dévastateur</span></label>
        <label>Origine <input type="text" name="source" placeholder="ex. : vin empoisonné, piège, morsure…"></label>
        <button type="button" data-act="poison"><i class="fa-solid fa-flask"></i> Empoisonner</button>
      </div>
      <div class="ftx-effets">${Object.values(TYPES).map((t) => `<p><b>${t.nom}</b> — complet : ${t.complet} Réduit : ${t.reduit}</p>`).join("")}</div>`;
    else if (this.onglet === "victimes") {
      const vs = victimes();
      corps = `<h2>Victimes en cours</h2>` + (vs.length ? vs.map((a) => {
        const p = etat(a), m = maladie(a), nom = esc(a.token?.name ?? a.name);
        let h = `<div class="ftx-vic"><b>${nom}</b>`;
        if (p) h += `<p><i class="fa-solid fa-flask"></i> ${TYPES[p.type].nom}, Toxicité ${p.tox} · ${TYPES[p.type].attrNom} ${a.system.attribute[TYPES[p.type].attr]?.value ?? "?"}
          <span class="ftx-note">Remède de la nature : puissance ${Math.floor(p.tox / 3)} ou plus</span></p>
          <p><button type="button" data-act="tic" data-uuid="${a.uuid}">+1 round</button> <button type="button" data-act="bout" data-uuid="${a.uuid}">Jusqu'au bout (hors combat)</button> <button type="button" data-act="antidote" data-uuid="${a.uuid}">Antidote / guéri</button></p>`;
        if (m) h += `<p><i class="fa-solid fa-virus"></i> Malade, Virulence ${m.vir} · jour ${m.jour}</p>
          <p>${m.jour === 0 ? `<button type="button" data-act="symptomes" data-uuid="${a.uuid}">Premiers symptômes (lendemain)</button> ` : ""}<button type="button" data-act="jour" data-uuid="${a.uuid}">Jet de maladie du jour</button>
          <select data-chevet="${a.uuid}"><option value="">seul (Endurance)</option>${game.actors.filter((x) => x.type === "character" && x.uuid !== a.uuid).map((x) => `<option value="${x.uuid}">au chevet : ${esc(x.name)} (Soins)</option>`).join("")}</select>
          <button type="button" data-act="gueri" data-uuid="${a.uuid}">Guéri (magie…)</button></p>`;
        return h + `</div>`;
      }).join("") : `<p><i>Personne n'est empoisonné ni malade.</i></p>`)
        + `<p class="ftx-note">En combat, les Empoisonnés perdent 1 point tout seuls au début de chaque round.</p>`;
    } else if (this.onglet === "armes") {
      const acts = [...new Set([...cibles, ...game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner)])];
      const lignes = [];
      for (const a of acts) for (const i of a.items.filter(peutEnduire)) {
        const p = armePoison(i);
        lignes.push(`<tr><td>${esc(a.name)}</td><td>${esc(i.name)}</td><td>${p ? `${TYPES[p.type].nom}, Toxicité ${p.tox} <button type="button" data-act="essuyer" data-uuid="${i.uuid}">Retirer</button>` : `<button type="button" data-act="enduire" data-uuid="${i.uuid}">Enduire</button>`}</td></tr>`);
      }
      corps = `<h2>Armes empoisonnées</h2>
        <div class="ftx-form"><label>Poison <select name="atype">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${t.nom}</option>`).join("")}</select></label>
        <label>Toxicité <input type="number" name="atox" value="3" min="1" max="20"></label></div>
        <table class="ftx-t"><tr><th>Personnage</th><th>Arme (pointue ou tranchante)</th><th>Poison</th></tr>${lignes.join("") || `<tr><td colspan="3"><i>Aucune arme pointue ou tranchante trouvée.</i></td></tr>`}</table>
        <p class="ftx-note">Enduire est une action lente. Le poison agit dès qu'une attaque de l'arme inflige au moins 1 dégât (automatique avec Combat automatisé), et sèche au bout d'un Quart de jour (6 heures de temps de jeu).</p>`;
    } else if (this.onglet === "maladie") corps = `
      <h2>Exposer à une maladie</h2>
      <p>Victimes : ${listeCibles}</p>
      <div class="ftx-form"><label>Virulence <input type="number" name="vir" value="3" min="1" max="20"> <span class="ftx-note">3 pour les infections courantes</span></label>
        <label>Maladie <input type="text" name="msource" placeholder="ex. : fièvre des marais, plaie infectée…"></label>
        <button type="button" data-act="exposer"><i class="fa-solid fa-virus"></i> Exposer</button></div>`;
    else corps = REGLES.map((r) => `<h2>${r.t}</h2>${r.h}`).join("") + (game.user.isGM ? TUTO : "");
    el.innerHTML = `<nav class="ftx-nav">${tabs.map(([id, t, i]) => `<button type="button" data-tab="${id}" class="${id === this.onglet ? "actif" : ""}"><i class="fa-solid ${i}"></i> ${t}</button>`).join("")}</nav><section class="ftx-page">${corps}</section>`;
    return el;
  }

  #cibles() {
    const set = new Map();
    for (const t of [...(canvas?.tokens?.controlled ?? []), ...game.user.targets]) if (t.actor) set.set(t.actor.uuid, t.actor);
    return [...set.values()];
  }

  _replaceHTML(result, content) {
    // la fenêtre se redessine quand on sélectionne un jeton : on garde ce qui est déjà saisi
    this.saisie ??= {};
    for (const c of content.querySelectorAll("[name]")) this.saisie[c.name] = c.value;
    const focus = content.contains(document.activeElement) ? document.activeElement?.name : null;
    content.replaceChildren(result);
    for (const c of result.querySelectorAll("[name]")) if (this.saisie[c.name] !== undefined) c.value = this.saisie[c.name];
    if (focus) result.querySelector(`[name="${focus}"]`)?.focus();
    result.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { this.onglet = b.dataset.tab; this.render(); }));
    result.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => this.#action(b, result)));
  }

  async #action(b, root) {
    const val = (n) => root.querySelector(`[name="${n}"]`)?.value;
    const a = b.dataset.uuid ? await fromUuid(b.dataset.uuid) : null;
    const actor = a?.actor ?? a;
    switch (b.dataset.act) {
      case "poison": {
        const cs = this.#cibles();
        if (!cs.length) return ui.notifications.warn("Sélectionne ou cible au moins un jeton.");
        for (const c of cs) await exposer(c, { kind: "poison", type: val("type"), valeur: Math.max(1, Number(val("tox")) || 3), source: val("source") });
        break;
      }
      case "exposer": {
        const cs = this.#cibles();
        if (!cs.length) return ui.notifications.warn("Sélectionne ou cible au moins un jeton.");
        for (const c of cs) await exposer(c, { kind: "maladie", type: "exposition", valeur: Math.max(1, Number(val("vir")) || 3), source: val("msource") });
        break;
      }
      case "tic": await tic(actor); break;
      case "bout": for (let k = 0; k < 20 && etat(actor); k++) { await tic(actor); await sleep(150); } break;
      case "antidote": await actor.unsetFlag(MOD, "poison"); ChatMessage.create({ content: `<div class="ftx-card"><p><i class="fa-solid fa-prescription-bottle"></i> <b>${esc(actor.name)}</b> : l'effet du poison s'estompe.</p></div>` }); break;
      case "symptomes": {
        const m = maladie(actor);
        const b1 = await blesser(actor, "strength", 1), b2 = await blesser(actor, "agility", 1);
        await actor.setFlag(MOD, "maladie", { ...m, jour: 1 });
        ChatMessage.create({ content: `<div class="ftx-card"><p><i class="fa-solid fa-virus"></i> <b>${esc(actor.name)}</b> : premiers symptômes, −1 Force et −1 Agilité. Pas de récupération de Force ni d'Agilité tant qu'il est Malade (sauf magie).</p></div>` });
        if ((b1 && b1.apres === 0)) ChatMessage.create({ content: `<div class="ftx-card ftx-brise"><p><b>${esc(actor.name)}</b> a la Force Brisée en étant Malade : il meurt demain si rien n'améliore son état.</p></div>` });
        break;
      }
      case "jour": {
        const m = maladie(actor);
        const chevetUuid = root.querySelector(`[data-chevet="${b.dataset.uuid}"]`)?.value;
        const ch = chevetUuid ? await acteur(chevetUuid) : null;
        await actor.setFlag(MOD, "maladie", { ...m, jour: (m.jour || 0) + 1 });
        await exposer(actor, { kind: "maladie", type: "jour", valeur: m.vir, chevet: ch ? { uuid: ch.uuid, nom: ch.name } : null });
        break;
      }
      case "gueri": await actor.unsetFlag(MOD, "maladie"); break;
      // ici « a » est l'arme elle-même (et « actor » son porteur)
      case "enduire": await a.setFlag(MOD, "enduite", { type: val("atype"), tox: Math.max(1, Number(val("atox")) || 3), jusqua: game.time.worldTime + 6 * 3600 }); break;
      case "essuyer": await a.unsetFlag(MOD, "enduite"); break;
    }
    this.render();
  }
}

let fenetre = null;
function ouvrir(onglet) {
  fenetre ??= new Toxicite();
  if (onglet) fenetre.onglet = onglet;
  if (fenetre.rendered && !onglet) fenetre.close(); else fenetre.render(true);
}
globalThis.FLToxicite = { open: ouvrir, exposer };

Hooks.on("updateActor", () => { if (fenetre?.rendered) fenetre.render(); });
Hooks.on("updateItem", () => { if (fenetre?.rendered) fenetre.render(); });
Hooks.on("controlToken", () => { if (fenetre?.rendered && ["empoisonner", "maladie", "armes"].includes(fenetre.onglet)) fenetre.render(); });
Hooks.on("targetToken", () => { if (fenetre?.rendered && ["empoisonner", "maladie", "armes"].includes(fenetre.onglet)) fenetre.render(); });
