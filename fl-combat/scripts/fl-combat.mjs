/**
 * Forbidden Lands – Combat automatisé
 * Règles : Livre de base (Manuel des joueurs, chap. Combat & Dégâts ; Guide du MJ, Monstres au combat).
 *
 *  - Par round : une action lente et une action rapide, ou deux actions rapides.
 *  - ESQUIVE et PARADE sont des réactions (actions rapides) déclarées AVANT le jet d'attaque ;
 *    impossibles si le défenseur a déjà utilisé ses deux actions du round.
 *  - Chaque succès de défense élimine un succès de l'attaquant ; les succès en trop n'ont aucun effet.
 *  - Dégâts = dégâts de l'arme + 1 par succès au-delà du premier, sur la Force.
 *  - Armure (dégâts physiques sur la Force uniquement) : dés d'équipement = protection, chaque 6 retire 1 dégât ;
 *    si des dégâts passent, la protection baisse de 1 par 1 obtenu (pas les protections naturelles).
 *  - Monstres : on ne peut pas PARER leurs attaques (on peut esquiver) ; Brisé = mort ou agonie, pas de blessure critique.
 *  - Attaque de peur : chaque succès = 1 dégât d'Esprit, pas d'armure.
 *  - SOIGNER : action lente, chaque succès rend 1 point à l'attribut Brisé.
 */
const MOD = "fl-combat";
const SOCKET = `module.${MOD}`;
const L = (k) => game.i18n.localize(k);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/** « de Jhaën », « d'Orya ». */
const deNom = (n) => (/^[aeiouyàâäéèêëîïôöùûüœæ]/i.test(n) ? `d'${n}` : `de ${n}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Vitesse des actions (Manuel des joueurs, « Actions lentes & actions rapides ») */
const SPEED = {
  unarmed: "slow", grapple: "slow", "break-free": "slow", flee: "slow", persuade: "slow", taunt: "slow", heal: "slow", shoot: "slow",
  slash: "slow", stab: "slow", melee: "slow", ranged: "slow",
  "grapple-attack": "fast", parry: "fast", dodge: "fast", shove: "fast", disarm: "fast", retreat: "fast", run: "fast"
};
const ATTR_LABEL = { strength: "Force", agility: "Agilité", wits: "Esprit", empathy: "Empathie" };
const TYPE_LABEL = { slash: "coup de taille", stab: "coup d'estoc", punch: "coup à mains nues", shoot: "tir", monster: "attaque de monstre", fear: "attaque de peur", trap: "piège" };
/* Tables de blessures critiques (Livre de base) : noms anglais d'origine et traduction française (Babele) */
const CRIT_TABLES = {
  slash: ["Critical Injuries - Slash Wounds", "Blessures Critiques - Plaies Béantes"],
  stab: ["Critical Injuries - Stab Wounds", "Blessures Critiques - Perforations"],
  blunt: ["Critical Injuries - Blunt Wounds", "Blessures Critiques - Chocs Violents"],
  other: ["Critical Injuries - Other", "Blessures Critiques - Autres"],
  horror: ["Horror Trauma", "Traumatismes Psychiques"]
};

/* -------------------------------------------- */
/*  Utilitaires                                  */
/* -------------------------------------------- */

const isActiveGM = () => game.users.activeGM?.isSelf ?? game.user.isGM;

function faces(roll) {
  const out = [];
  for (const d of roll?.dice ?? []) for (const r of d.results ?? []) if (r.active !== false && !r.discarded) out.push(r.result);
  return out;
}
/** Le jet a-t-il déjà été poussé ? (le système crée alors un nouveau message, les anciens dés y restent inactifs) */
function estPousse(r) { return !!(r?.pushed || r?.pushCount > 0 || r?.options?.pushed || (r?.dice ?? []).some((d) => (d.results ?? []).some((x) => x.active === false))); }
function successes(roll) {
  if (!roll) return 0;
  if (typeof roll.successCount === "number") return roll.successCount;
  return faces(roll).filter((x) => x === 6).length;
}
/** Nombre de 1 sur un jet d'armure (que des dés d'équipement) : usure de l'armure. */
function gearOnes(roll) { return faces(roll).filter((x) => x === 1).length; }

/**
 * La carte d'initiative (combattant) qui paie l'action.
 * Un monstre peut avoir plusieurs cartes d'initiative : chacune a sa propre action lente et rapide.
 *  - à son tour : la carte en train de jouer ;
 *  - sinon (une défense) : la première de ses cartes à qui il reste l'action voulue.
 */
function combatantsOf(actor, token) {
  const c = game.combat;
  if (!c?.started || !actor) return [];
  const byToken = token ? c.combatants.filter((x) => x.tokenId === token.id) : [];
  return byToken.length ? byToken : c.combatants.filter((x) => x.actorId === actor.id);
}
function combatantOf(actor, token, kind = null) {
  const list = combatantsOf(actor, token);
  if (!list.length) return null;
  const cur = game.combat.combatant;
  if (cur && list.includes(cur)) return cur;
  if (kind) {
    const ok = list.find((x) => { const r = remaining(x); return kind === "slow" ? r.canSlow : r.canFast; });
    if (ok) return ok;
  }
  return list[0];
}

/** Actions restantes du round : une lente et une rapide, ou deux rapides. */
function remaining(cbt) {
  if (!cbt || !game.combat?.started) return null;
  const f = cbt.getFlag(MOD, "actions");
  // les actions ne comptent que pour ce combat et ce round (un combat recommencé ou réinitialisé repart à zéro)
  const used = f && f.round === game.combat.round && (!f.combat || f.combat === game.combat.id) && (!f.started || f.started === game.combat.getFlag?.(MOD, "started")) ? f : { slow: 0, fast: 0 };
  const total = used.slow + used.fast;
  return { slow: used.slow, fast: used.fast, canSlow: used.slow < 1 && total < 2, canFast: total < 2, total };
}

/** Le MJ autorise-t-il une action de plus ? (le MJ lui-même confirme ; un joueur envoie la demande au MJ) */
async function gmAllows(actor, what) {
  const { DialogV2 } = foundry.applications.api;
  if (game.user.isGM) return true; // le MJ décide : un simple avertissement suffit, pas de fenêtre
  const gm = game.users.activeGM ?? game.users.find((u) => u.active && u.isGM);
  if (!gm) { ui.notifications.warn("Aucun MJ connecté pour donner son accord."); return false; }
  const ask = foundry.utils.randomID();
  ui.notifications.info("Demande envoyée au MJ…");
  game.socket.emit(SOCKET, { t: "allow?", ask, to: gm.id, actor: actor.name, what, from: game.user.name });
  const ok = await new Promise((resolve) => waiting.set(ask, resolve));
  waiting.delete(ask);
  ui.notifications[ok ? "info" : "warn"](ok ? "Le MJ autorise l'action." : "Le MJ refuse : plus d'action pour ce tour.");
  return ok;
}

/** Dépense une action du tour. Renvoie false si l'action est refusée. */
async function spend(actor, token, kind) {
  const cbt = combatantOf(actor, token, kind);
  if (!cbt || !kind) return true;
  const r = remaining(cbt);
  const blocked = kind === "slow" ? !r.canSlow : !r.canFast;
  if (blocked) {
    const what = r.total >= 2 ? "plus aucune action" : "plus d'action lente, seulement une rapide";
    if (!game.user.isGM) ui.notifications.warn(r.total >= 2
      ? `${actor.name} a fait son action lente et son action rapide : plus rien pour ce tour, sauf accord du MJ.`
      : `${actor.name} n'a plus d'action lente ce tour (il lui reste une action rapide), sauf accord du MJ.`);
    if (!(await gmAllows(actor, what))) return false;
  }
  const next = { round: game.combat.round, combat: game.combat.id, started: game.combat.getFlag?.(MOD, "started") ?? null, slow: r.slow + (kind === "slow" ? 1 : 0), fast: r.fast + (kind === "fast" ? 1 : 0) };
  if (cbt.isOwner) await cbt.setFlag(MOD, "actions", next);
  else game.socket.emit(SOCKET, { t: "spend", combatId: game.combat.id, cbtId: cbt.id, next });
  // les deux actions sont faites : on le dit
  if (next.slow + next.fast >= 2 && !blocked) ui.notifications.info(`${actor.name} a utilisé toutes ses actions : plus rien pour ce tour, sauf accord du MJ.`);
  return true;
}

function tokenOf(actor) {
  return actor.token?.object ?? canvas.tokens?.controlled.find((t) => t.actor === actor) ?? actor.getActiveTokens?.()[0] ?? null;
}

/** Le joueur qui doit répondre pour ce personnage : son joueur s'il est connecté, sinon le MJ. */
function responderFor(actor) {
  const players = game.users.filter((u) => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"));
  const own = players.find((u) => u.character?.id === actor.id) ?? players[0];
  return own ?? game.users.activeGM ?? game.users.find((u) => u.active && u.isGM) ?? null;
}

async function findTable(key) {
  const names = CRIT_TABLES[key] ?? [];
  for (const n of names) { const t = game.tables.getName(n); if (t) return t; }
  for (const pack of game.packs.filter((p) => p.documentName === "RollTable")) {
    const idx = await pack.getIndex();
    const hit = idx.find((e) => names.includes(e.name));
    if (hit) return pack.getDocument(hit._id);
  }
  return null;
}

/* -------------------------------------------- */
/*  Jets marqués : on relie chaque jet du système */
/*  à son combat (attaque, défense, armure, soin)  */
/* -------------------------------------------- */

const pending = new Map(); // acteur -> { fight, role, until } (un attaquant et un défenseur peuvent lancer en même temps)
function expect(fight, role, actor) { pending.set(actor.id, { fight, role, until: Date.now() + 3 * 60 * 1000 }); }

Hooks.on("preCreateChatMessage", (msg, data) => {
  if (!msg.rolls?.length) return;
  // l'auteur du jet : l'orateur du message, ou l'acteur noté dans le jet par le système
  let id = data.speaker?.actor ?? msg.speaker?.actor;
  if (!pending.has(id)) id = msg.rolls[0]?.options?.actorId ?? id;
  let p = pending.get(id);
  if (!p) {
    // Jet poussé : le système crée un nouveau message et supprime l'ancien. On reprend le lien de l'ancien.
    const r = msg.rolls[0];
    if (!estPousse(r)) return;
    const nomJet = (x) => x?.options?.name ?? x?.name ?? x?.formula ?? "";
    const nbDes = (x) => (x?.dice ?? []).reduce((n, d) => n + (d.results ?? []).filter((y) => y.active !== false).length, 0);
    const avant = game.messages.contents.filter((m) => m.flags?.[MOD]?.fight && m.flags[MOD].role && m.speaker?.actor === id
      && Date.now() - (m.timestamp ?? Date.now()) < 10 * 60 * 1000 && nomJet(m.rolls?.[0]) === nomJet(r) && nbDes(m.rolls?.[0]) === nbDes(r)).at(-1);
    if (!avant) return;
    msg.updateSource({ [`flags.${MOD}`]: { fight: avant.flags[MOD].fight, role: avant.flags[MOD].role } });
    return;
  }
  pending.delete(id);
  if (Date.now() > p.until) return;
  msg.updateSource({ [`flags.${MOD}`]: { fight: p.fight, role: p.role } });
});

function refreshCard(fight) {
  const card = game.messages.contents.find((m) => m.getFlag(MOD, "card") && m.getFlag(MOD, "id") === fight);
  if (!card) return;
  if (ui.chat?.updateMessage) ui.chat.updateMessage(card);
  else ui.chat?.render?.();
}
for (const h of ["createChatMessage", "updateChatMessage", "deleteChatMessage"]) Hooks.on(h, (msg) => {
  const f = msg.getFlag?.(MOD, "fight");
  if (f) refreshCard(f);
});

/* -------------------------------------------- */
/*  La fenêtre de défense (chez le défenseur)     */
/* -------------------------------------------- */

/** Défenses possibles contre ce type d'attaque, selon l'équipement du défenseur. */
function defenseOptions(actor, type) {
  const opts = [];
  if (type === "fear") return opts;
  // ESQUIVE : contre tout (corps-à-corps, tir, monstre)
  opts.push({ id: "dodge-ground", label: "Esquiver (vous finissez au sol)", note: type === "slash" ? "+2 contre un coup de taille" : "" });
  opts.push({ id: "dodge-stand", label: "Esquiver en restant debout", note: "−2" + (type === "slash" ? ", +2 contre un coup de taille" : "") });
  if (type === "monster") return opts; // « on ne peut pas PARER une attaque de monstre » (sauf indication contraire)
  const carried = (i) => ["equipped", "carried", ""].includes(i.getFlag?.("forbidden-lands", "state") ?? "");
  const equipped = (i) => i.getFlag?.("forbidden-lands", "state") === "equipped";
  const pick = (list) => (list.some(equipped) ? list.filter(equipped) : list.filter(carried));
  const shields = pick(actor.items.filter((i) => (i.type === "armor" && i.system.part === "shield") || (i.type === "weapon" && i.system.features?.shield)));
  const melee = pick(actor.items.filter((i) => i.type === "weapon" && i.system.category === "melee" && !i.system.features?.shield));
  const ranged = pick(actor.items.filter((i) => i.type === "weapon" && i.system.category === "ranged"));
  const broken = (i) => i.isBroken;
  for (const s of shields) if (!broken(s)) opts.push({ id: `parry:${s.id}`, label: `Parer avec ${s.name} (bouclier)`, note: ["stab", "punch"].includes(type) ? "+2" : "" });
  if (type === "shoot") {
    // Parer un tir : bouclier, ou arme dotée du trait PARADE avec le rang 2 du talent de l'arme
    for (const w of melee) if (!broken(w) && w.system.features?.parrying)
      opts.push({ id: `parry:${w.id}`, label: `Parer avec ${w.name}`, note: "seulement avec le rang 2 du talent de cette arme" });
    return opts;
  }
  for (const w of melee) if (!broken(w)) {
    const notes = [];
    if (!w.system.features?.parrying) notes.push("−2 sans le trait Parade");
    if (type === "stab") notes.push("−2 contre un estoc");
    if (type === "punch") notes.push("+2 contre un coup à mains nues");
    opts.push({ id: `parry:${w.id}`, label: `Parer avec ${w.name}`, note: notes.join(", ") });
  }
  // Règle maison (barre d'actions) : parer avec une arme à distance, qui se brise sur un 1 ou sans aucun 6
  if (globalThis.flActions?.riskyParry) for (const w of ranged) if (!broken(w))
    opts.push({ id: `risky:${w.id}`, label: `Parer avec ${w.name}`, note: "règle maison : se brise sur un 1 ou sans aucun 6" });
  return opts;
}

/** Coche, dans la fenêtre de jet du système, les modificateurs qui correspondent à l'attaque reçue. */
function withDefenseModifiers(actor, type, standing, fn) {
  const orig = actor.getRollModifierOptions;
  const names = {
    standing: L("ROLL.STANDING_DODGE"), dodgeSlash: L("ROLL.DODGE_SLASH"),
    shield: L("ROLL.PARRY_NON_SLASH"), stab: L("ROLL.PARRY_STAB"), punch: L("ROLL.PARRY_PUNCH")
  };
  actor.getRollModifierOptions = function (...ids) {
    const mods = orig.apply(this, ids);
    for (const m of mods) {
      if (m.name === names.standing) m.active = !!standing;
      else if (m.name === names.dodgeSlash) m.active = type === "slash";
      else if (m.name === names.shield) m.active = type === "stab" || type === "punch";
      else if (m.name === names.stab) m.active = type === "stab";
      else if (m.name === names.punch) m.active = type === "punch";
    }
    return mods;
  };
  try { return fn(); } finally { setTimeout(() => { actor.getRollModifierOptions = orig; }, 1500); }
}

const openAsks = new Map(); // combat -> fermer la fenêtre de défense (si le MJ passe la défense)
async function askDefense(req) {
  const target = (await fromUuid(req.targetUuid))?.actor ?? (await fromUuid(req.targetUuid));
  if (!target) return "none";
  const opts = defenseOptions(target, req.type);
  if (!opts.length) return "none";
  const { DialogV2 } = foundry.applications.api;
  const delai = Math.max(5, Number(game.settings.get(MOD, "delaiDefense")) || 30);
  const choice = await new Promise((resolve) => {
    let fini = false; const fin = (v) => { if (!fini) { fini = true; clearInterval(tic); openAsks.delete(req.fight); resolve(v); } };
    openAsks.set(req.fight, () => { fin("none"); dlg.close(); });
    let reste = delai, tic = null;
    const dlg = new DialogV2({
      window: { title: `${target.name} est attaqué !`, icon: "fa-solid fa-shield-halved" },
      classes: ["fl-combat-defense"],
      position: { width: 420 },
      content: `<p><b>${esc(req.attacker)}</b> attaque <b>${esc(target.name)}</b> : ${esc(TYPE_LABEL[req.type] ?? "attaque")}${req.weapon ? ` avec <i>${esc(req.weapon)}</i>` : ""}.</p>
        <p class="flcb-hint">Esquive et parade sont des actions rapides, à annoncer avant le jet d'attaque. Chaque 6 obtenu annule un 6 de l'attaquant.</p>
        <p>Sans réponse dans <span class="flcb-count">${delai}</span> s, ${esc(target.name)} encaisse.</p>`,
      buttons: [
        ...opts.map((o) => ({ action: o.id, label: o.note ? `${o.label} (${o.note})` : o.label })),
        { action: "none", label: "Encaisser", default: true }
      ],
      submit: (result) => fin(result ?? "none")
    });
    dlg.addEventListener?.("close", () => fin("none"));
    dlg.render({ force: true });
    tic = setInterval(() => {
      reste -= 1;
      const c = dlg.element?.querySelector?.(".flcb-count"); if (c) c.textContent = reste;
      if (reste <= 0) { fin("none"); dlg.close(); }
    }, 1000);
  });
  return choice;
}

/** Le défenseur a choisi : on lance son jet (sur son poste). */
async function rollDefense(req, choice) {
  if (!choice || choice === "none") return;
  const tok = await fromUuid(req.targetUuid);
  const actor = tok?.actor ?? tok;
  if (!actor) return;
  if (!(await spend(actor, tok?.object ?? null, "fast"))) return defensePerdue(req.fight, "action rapide refusée");
  expect(req.fight, "defense", actor);
  internal = true;
  try {
    if (choice.startsWith("dodge")) await withDefenseModifiers(actor, req.type, choice === "dodge-stand", () => actor.sheet.rollAction("dodge"));
    else if (choice.startsWith("parry:")) await withDefenseModifiers(actor, req.type, false, () => actor.sheet.rollAction("parry", choice.slice(6)));
    else if (choice.startsWith("risky:")) {
      const item = actor.items.get(choice.slice(6));
      await withDefenseModifiers(actor, req.type, false, () => globalThis.flActions.riskyParry(actor, item));
    }
  } catch (e) { if (!estAnnule(e)) ui.notifications.warn(e?.message ?? String(e)); }
  finally { internal = false; }
  // Le joueur a fermé la fenêtre de jet sans lancer : la carte ne doit pas attendre pour rien.
  await waitDefenseRoll(actor.id);
  if (pending.get(actor.id)?.fight === req.fight) { pending.delete(actor.id); await rendre(actor, tok?.object ?? null, "fast"); await defensePerdue(req.fight, "jet de défense annulé"); }
}

/** Une fenêtre de jet du système est-elle ouverte ? (il n'en accepte qu'une à la fois) */
function rollDialogOpen() {
  const apps = [...(foundry.applications.instances?.values?.() ?? []), ...Object.values(ui.windows ?? {})];
  return apps.some((a) => /RollHandler/i.test(a?.constructor?.name ?? "") || /roll-handler|fbl-roll|roll-dialog/i.test(`${a?.id ?? ""} ${(a?.options?.classes ?? []).join(" ")}`));
}
/** Attend que le défenseur ait lancé (ou annulé) son jet, avant d'ouvrir celui de l'attaquant. */
async function waitDefenseRoll(actorId) {
  const t0 = Date.now();
  await sleep(400);
  while (pending.has(actorId) && rollDialogOpen() && Date.now() - t0 < 10 * 60 * 1000) await sleep(250);
  while (rollDialogOpen() && Date.now() - t0 < 10 * 60 * 1000) await sleep(250);
  // le message du jet peut arriver juste après la fermeture de la fenêtre : on lui laisse 2 secondes
  for (let i = 0; i < 8 && pending.has(actorId); i++) await sleep(250);
}

/* -------------------------------------------- */
/*  Communication entre les postes                */
/* -------------------------------------------- */

const waiting = new Map(); // fight -> resolve
Hooks.once("ready", () => {
  game.socket.on(SOCKET, async (data) => {
    if (data.t === "ask" && data.to === game.user.id) {
      const choice = await askDefense(data);
      if (perdues.has(data.fight)) return;
      game.socket.emit(SOCKET, { t: "answer", fight: data.fight, choice });
      await rollDefense(data, choice);
    } else if (data.t === "allow?" && data.to === game.user.id) {
      const ok = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Demande d'action en plus" },
        content: `<p><b>${esc(data.from)}</b> : <b>${esc(data.actor)}</b> a déjà utilisé ses actions de ce tour (${esc(data.what)}).</p><p>Autoriser l'action ?</p>`,
        rejectClose: false
      });
      game.socket.emit(SOCKET, { t: "answer", fight: data.ask, choice: !!ok });
    } else if (data.t === "cancel") {
      perdues.add(data.fight);
      openAsks.get(data.fight)?.();
      waiting.get(data.fight)?.("none");
    } else if (data.t === "answer") {
      waiting.get(data.fight)?.(data.choice);
    } else if (data.t === "spend" && isActiveGM()) {
      const cbt = game.combats.get(data.combatId)?.combatants.get(data.cbtId);
      if (cbt) await cbt.setFlag(MOD, "actions", data.next);
    } else if (data.t === "cardUpdate" && isActiveGM()) {
      const m = game.messages.get(data.id);
      if (m) await m.update(data.update);
    }
  });
});

/** La défense n'aura pas lieu : la carte passe en « encaisse ». */
const perdues = new Set();
async function defensePerdue(fight, reason) {
  perdues.add(fight);
  const card = game.messages.contents.find((m) => m.getFlag(MOD, "card") && m.getFlag(MOD, "id") === fight);
  if (card) await updateCard(card, { [`flags.${MOD}.defense`]: { choice: "none", reason } });
}
async function updateCard(card, update) {
  if (card.isOwner) return card.update(update);
  game.socket.emit(SOCKET, { t: "cardUpdate", id: card.id, update });
}

/* -------------------------------------------- */
/*  L'attaque (sur le poste de l'attaquant)       */
/* -------------------------------------------- */

let internal = false; // nos propres appels ne repassent pas par le flux

/**
 * Ouvre le jet du système. Quand on ferme la fenêtre sans lancer (ou que le personnage est Brisé), le système lève une erreur :
 * on la rattrape ici pour pouvoir rendre l'action et retirer la carte. { ok, res }
 */
const estAnnule = (e) => /roll cancelled|locmsg/i.test(e?.message ?? "");
async function tenter(rollFn) {
  try { return { ok: true, res: await rollFn() }; }
  catch (e) { if (!estAnnule(e)) console.warn(`${MOD} |`, e); return { ok: false }; }
}
/** Une action simple : si le jet n'a pas lieu, l'action est rendue. */
async function jetOuRendre(actor, token, kind, rollFn) {
  const t = await tenter(rollFn);
  if (!t.ok) await rendre(actor, token, kind);
  return t.res;
}

function attackTypeOfWeapon(item) {
  if (!item) return "punch";
  if (item.type === "monsterAttack") return item.system.damageType === "fear" ? "fear" : "monster";
  if (item.system.category === "ranged") return "shoot";
  const f = item.system.features ?? {};
  if (f.pointed && !(f.edged || f.blunt)) return "stab";
  if ((f.edged || f.blunt) && !f.pointed) return "slash";
  if (f.pointed && (f.edged || f.blunt)) return "ask";
  return "slash";
}
function critKey(item, type) {
  if (type === "punch") return "blunt";
  if (type === "stab") return "stab";
  if (type === "fear") return "horror";
  if (item?.type === "monsterAttack") return { slash: "slash", stab: "stab", blunt: "blunt", fear: "horror" }[item.system.damageType] ?? "other";
  const f = item?.system.features ?? {};
  if (type === "shoot") return f.blunt ? "blunt" : "stab"; // arc, couteau de lancer : perforations ; fronde, caillou : chocs violents
  if (type === "slash") return f.edged ? "slash" : "blunt";
  return "other";
}

const typeMemo = new Map(); // arme -> taille / estoc, choisi une fois par partie
async function attackFlow(actor, item, rollFn) {
  const targets = [...game.user.targets];
  const token = tokenOf(actor);
  if (!(await spend(actor, token, "slow"))) return;
  if (targets.length !== 1 || !game.settings.get(MOD, "enabled")) return jetOuRendre(actor, token, "slow", rollFn);
  const tgt = targets[0];
  if (tgt.actor === actor) return jetOuRendre(actor, token, "slow", rollFn);
  let type = attackTypeOfWeapon(item);
  if (type === "ask" && typeMemo.has(item.uuid)) type = typeMemo.get(item.uuid);
  if (type === "ask") {
    const { DialogV2 } = foundry.applications.api;
    type = await DialogV2.wait({
      window: { title: item.name }, content: `<p>Quelle attaque avec <b>${esc(item.name)}</b> ?</p>`,
      buttons: [{ action: "slash", label: "Coup de taille" }, { action: "stab", label: "Coup d'estoc" }], rejectClose: false
    }) ?? "slash";
    typeMemo.set(item.uuid, type);
    ui.notifications.info(`${item.name} : ${type === "stab" ? "coup d'estoc" : "coup de taille"} retenu pour la suite de la partie.`);
  }
  const fight = foundry.utils.randomID();
  const damage = item?.type === "monsterAttack" ? Number(item.system.damage || 0) : item ? Number(item.system.damage || 0) : 1;
  const flags = {
    card: "attack", id: fight, type, crit: critKey(item, type),
    attacker: { name: token?.name ?? actor.name, uuid: actor.uuid },
    target: { name: tgt.name, uuid: tgt.document.uuid, monster: tgt.actor?.type === "monster" },
    weapon: { name: item?.name ?? "À mains nues", damage },
    defense: { choice: "pending" }
  };
  const card = await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor, token: token?.document }), content: "<p>…</p>", flags: { [MOD]: flags } });

  // La défense, déclarée avant le jet d'attaque
  let choice = "none", reason = "";
  const tcbt = combatantOf(tgt.actor, tgt, "fast");
  const rem = remaining(tcbt);
  if (type === "fear") reason = "on ne se défend pas contre la peur";
  else if (rem && !rem.canFast) reason = `plus d'action ce round : ${rem.slow ? "une action lente et une rapide" : "deux actions rapides"} déjà faites`;
  else if (!defenseOptions(tgt.actor, type).length) reason = "aucune défense possible";
  else {
    const who = responderFor(tgt.actor);
    const req = { t: "ask", to: who?.id, fight, attacker: flags.attacker.name, weapon: item?.name, type, targetUuid: tgt.document.uuid };
    ui.notifications.info(`${tgt.name} choisit sa défense…`);
    await updateCard(card, { [`flags.${MOD}.defense`]: { choice: "pending", who: who?.isGM && !game.user.isGM ? "le MJ" : who?.name ?? "" } });
    if (who?.id === game.user.id) {
      choice = await askDefense(req);
      await updateCard(card, { [`flags.${MOD}.defense`]: { choice, reason } });
      if (choice !== "none") await rollDefense(req, choice); // attend que le jet de défense soit lancé (une fenêtre de jet à la fois)
    } else if (who) {
      game.socket.emit(SOCKET, req);
      choice = await new Promise((resolve) => {
        waiting.set(fight, resolve);
        const delai = Math.max(5, Number(game.settings.get(MOD, "delaiDefense")) || 30);
        setTimeout(() => { if (waiting.has(fight)) { reason = "pas de réponse à temps"; resolve("none"); } }, (delai + 5) * 1000);
      });
      waiting.delete(fight);
    }
  }
  if (!perdues.has(fight)) await updateCard(card, { [`flags.${MOD}.defense`]: { choice, reason } });
  expect(fight, "attack", actor);
  const { ok, res } = await tenter(rollFn);
  // Fenêtre de jet fermée sans lancer : l'action n'a pas eu lieu, on la rend et la carte disparaît.
  if (ok) await waitDefenseRoll(actor.id);
  if (!ok || pending.get(actor.id)?.fight === fight) {
    if (pending.get(actor.id)?.fight === fight) pending.delete(actor.id);
    await rendre(actor, token, "slow");
    const c = cardOf(fight);
    if (c?.isOwner) await c.delete();
    ui.notifications.info(`Attaque annulée : ${actor.name} récupère son action lente.`);
  }
  return res;
}

/** Rend une action dépensée pour rien (jet annulé). */
async function rendre(actor, token, kind) {
  const cbt = combatantOf(actor, token, null);
  const f = cbt?.getFlag(MOD, "actions");
  if (!cbt || !f || f.round !== game.combat?.round) return;
  const next = { ...f, [kind]: Math.max(0, (f[kind] ?? 0) - 1) };
  if (cbt.isOwner) await cbt.setFlag(MOD, "actions", next);
  else game.socket.emit(SOCKET, { t: "spend", combatId: game.combat.id, cbtId: cbt.id, next });
}

/* -------------------------------------------- */
/*  Soins et sorts                                */
/* -------------------------------------------- */

async function careFlow(actor, kind, item, rollFn) {
  const targets = [...game.user.targets];
  const token = tokenOf(actor);
  if (!(await spend(actor, token, "slow"))) return;
  if (targets.length !== 1 || !game.settings.get(MOD, "enabled")) return jetOuRendre(actor, token, "slow", rollFn);
  const tgt = targets[0];
  const fight = foundry.utils.randomID();
  const card = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor, token: token?.document }), content: "<p>…</p>",
    flags: { [MOD]: { card: "care", id: fight, kind, spell: item?.name ?? null,
      caster: { name: token?.name ?? actor.name, uuid: actor.uuid }, target: { name: tgt.name, uuid: tgt.document.uuid, monster: tgt.actor?.type === "monster" } } }
  });
  expect(fight, "care", actor);
  const { ok, res } = await tenter(rollFn);
  if (!ok) { // fenêtre fermée sans lancer : rien n'a eu lieu
    if (pending.get(actor.id)?.fight === fight) pending.delete(actor.id);
    await rendre(actor, token, "slow");
    if (card?.isOwner) await card.delete();
  }
  return res;
}

/* -------------------------------------------- */
/*  Les fiches du système passent par le module   */
/* -------------------------------------------- */

function patchSheets() {
  const done = new Set();
  for (const type of ["character", "monster"]) {
    for (const entry of Object.values(CONFIG.Actor.sheetClasses?.[type] ?? {})) {
      const proto = entry.cls?.prototype;
      if (!proto || done.has(proto)) continue;
      done.add(proto);
      const wrap = (name, fn) => {
        const orig = proto[name];
        if (typeof orig !== "function" || orig.__flc) return;
        const w = function (...args) { return internal ? orig.apply(this, args) : fn.call(this, orig, ...args); };
        w.__flc = true;
        proto[name] = w;
      };
      wrap("rollGear", function (orig, itemId) {
        const item = this.actor.items.get(itemId);
        if (item?.type === "weapon") return attackFlow(this.actor, item, () => { internal = true; try { return orig.call(this, itemId); } finally { internal = false; } });
        return orig.call(this, itemId);
      });
      wrap("rollSpecificAttack", function (orig, attackId) {
        const item = this.actor.items.get(attackId);
        if (item?.type === "monsterAttack") return attackFlow(this.actor, item, () => { internal = true; try { return orig.call(this, attackId); } finally { internal = false; } });
        return orig.call(this, attackId);
      });
      wrap("rollAction", function (orig, name, itemId) {
        const call = () => { internal = true; try { return orig.call(this, name, itemId); } finally { internal = false; } };
        if (name === "unarmed") return attackFlow(this.actor, null, call);
        if (name === "heal") return careFlow(this.actor, "heal", null, call);
        if (SPEED[name]) return spend(this.actor, tokenOf(this.actor), SPEED[name]).then((ok) => (ok ? jetOuRendre(this.actor, tokenOf(this.actor), SPEED[name], call) : undefined));
        return call();
      });
      wrap("rollSpell", function (orig, itemId) {
        const item = this.actor.items.get(itemId);
        return careFlow(this.actor, "spell", item, () => { internal = true; try { return orig.call(this, itemId); } finally { internal = false; } });
      });
    }
  }
}

/* -------------------------------------------- */
/*  La carte de combat dans le chat               */
/* -------------------------------------------- */

function related(fight) {
  const by = {};
  for (const m of game.messages.contents) {
    const f = m.flags?.[MOD];
    if (f?.fight === fight && f.role) by[f.role] = m; // le dernier l'emporte (un jet poussé crée un nouveau message)
  }
  return by;
}

async function targetActor(f) {
  const doc = await fromUuid(f.target.uuid);
  return doc?.actor ?? doc;
}

function attackState(f) {
  const r = related(f.id);
  const atk = r.attack?.rolls?.[0];
  const A = f.succes ?? (atk ? successes(atk) : null); // piège : les succès sont déjà comptés
  const choice = f.defense?.choice ?? "pending";
  const defending = choice !== "none" && choice !== "pending";
  const D = r.defense?.rolls?.[0] ? successes(r.defense.rolls[0]) : null;
  const fear = f.type === "fear";
  const physical = !fear && !f.sansArmure; // un piège de feu, d'acide… passe l'armure
  const attr = f.attribut ?? (fear ? "wits" : "strength");
  const base = Number(atk?.options?.damage ?? f.weapon.damage ?? 0);
  let net = A === null ? null : A - (defending ? (D ?? 0) : 0);
  let dmg = null;
  if (net !== null) dmg = fear ? Math.max(0, net) : net > 0 ? base + net - 1 : 0;
  // armure : lancée par le module (f.armor), ou ancien jet du système (r.armor)
  const arm = r.armor?.rolls?.[0];
  const Ar = f.armor ? f.armor.six : arm ? successes(arm) : null;
  const final = dmg === null ? null : physical && Ar !== null ? Math.max(0, dmg - Ar) : dmg;
  const ones = f.armor ? f.armor.ones : arm ? gearOnes(arm) : 0;
  const waitDef = choice === "pending" || (defending && D === null);
  const ready = A !== null && !waitDef; // tout est lancé : on peut résoudre
  return { r, A, D, choice, defending, net, dmg, Ar, final, ones, physical, fear, attr, base, ready, waitDef };
}

function defenseLabel(choice, type = "") {
  if (!choice || choice === "pending") return "en attente…";
  if (choice === "none") return type === "trap" ? "aucune (l'esquive se joue avant)" : "encaisse";
  if (choice === "dodge-ground") return "esquive (finit au sol)";
  if (choice === "dodge-stand") return "esquive en restant debout";
  if (choice.startsWith("parry:") || choice.startsWith("risky:")) return "parade";
  return choice;
}

/* ---------- Armure : lancée directement, sans fenêtre ---------- */

/** Dés d'armure de la cible : protection des pièces portées (sans le bouclier), dés d'artefact compris. */
function armorPool(actor) {
  if (!actor) return { n: 0, art: [] };
  if (actor.type === "monster") return { n: Number(actor.system.armor?.value ?? 0), art: [] };
  let n = 0; const art = [];
  for (const a of actor.items.filter((i) => i.type === "armor")) {
    if (a.system.part === "shield" || a.getFlag?.("forbidden-lands", "state") !== "equipped") continue;
    n += Number(a.system.bonus?.value ?? 0);
    const d = a.getRollData?.()?.artifactDie;
    if (d) for (const m of String(d).matchAll(/(\d*)d(8|10|12)/gi)) for (let k = 0; k < (Number(m[1]) || 1); k++) art.push(Number(m[2]));
  }
  return { n: Math.max(0, n), art };
}
const artSucces = (v) => (v >= 12 ? 4 : v >= 10 ? 3 : v >= 8 ? 2 : v >= 6 ? 1 : 0);
async function rollArmorFor(actor) {
  const { n, art } = armorPool(actor);
  if (!n && !art.length) return { n: 0, dice: [], six: 0, ones: 0, none: true };
  const formula = [n ? `${n}d6` : null, ...art.map((d) => `1d${d}`)].filter(Boolean).join(" + ");
  const roll = await new Roll(formula).evaluate();
  if (game.dice3d) game.dice3d.showForRoll(roll, game.user, true).catch(() => {});
  const d6 = roll.dice[0]?.faces === 6 ? roll.dice[0].results.map((x) => x.result) : [];
  const arts = roll.dice.filter((d) => d.faces !== 6).map((d) => ({ f: d.faces, v: d.results[0].result }));
  const six = d6.filter((x) => x === 6).length + arts.reduce((t, a) => t + artSucces(a.v), 0);
  return { n, dice: d6, arts, six, ones: d6.filter((x) => x === 1).length };
}

/* ---------- Résolution automatique (sur le poste du MJ) ---------- */

const enCours = new Set();
async function resolve(card, { force = false } = {}) {
  const f = card.flags?.[MOD];
  if (!f || f.card !== "attack" || enCours.has(f.id)) return;
  if (f.manuel) return; // le MJ a fixé le total lui-même : on n'y touche plus
  if (cardOf(f.id) !== card) return; // carte déplacée ou supprimée entre-temps : on ne traite que la carte actuelle
  if (!force && !game.settings.get(MOD, "autoApply")) return;
  const s = attackState(f);
  // la carte se place toujours après les jets (défense, attaque, jet poussé) : on la recrée en bas du chat
  const dernier = Math.max(...Object.values(s.r).map((m) => m.timestamp ?? 0));
  if (s.A !== null && dernier > (card.timestamp ?? 0)) {
    enCours.add(f.id);
    try {
      await ChatMessage.create({ speaker: card.speaker, content: card.content, flags: foundry.utils.deepClone(card.flags) });
      await card.delete();
    } finally { enCours.delete(f.id); }
    return; // la nouvelle carte relance la résolution
  }
  if (!s.ready) return;
  enCours.add(f.id);
  try {
    const tgt = await targetActor(f);
    if (!tgt) return;
    const attr = s.attr;
    // l'armure n'est lancée qu'une fois, et seulement si l'attaque passe
    if (s.physical && s.net > 0 && s.Ar === null) {
      const armor = await rollArmorFor(tgt);
      await card.update({ [`flags.${MOD}.armor`]: armor });
      return; // la mise à jour relance la résolution avec l'armure
    }
    const final = s.net > 0 ? s.final : 0;
    const deja = Number(f.dealt ?? 0);
    if (final === deja && f.resolved) return;
    // un jet poussé après coup : on corrige la différence
    const delta = final - deja;
    const upd = { [`flags.${MOD}.resolved`]: true, [`flags.${MOD}.dealt`]: final, [`flags.${MOD}.attr`]: attr };
    if (f.resolved && delta !== 0) upd[`flags.${MOD}.corrige`] = true;
    await card.update(upd);
    if (delta !== 0) await changeAttr(card, f, tgt, attr, -delta);
    // usure de l'armure : une pièce portée perd 1 par 1 obtenu, si des dégâts passent
    if (s.physical && final > 0 && s.ones > 0 && !f.worn && game.settings.get(MOD, "autoWear") && tgt.type !== "monster") {
      const pieces = tgt.items.filter((i) => i.type === "armor" && i.system.part !== "shield" && (i.system.bonus?.value ?? 0) > 0 && i.getFlag?.("forbidden-lands", "state") === "equipped");
      const piece = pieces.find((i) => i.system.part === "body") ?? pieces[0];
      if (piece) {
        const v = Math.max(0, (piece.system.bonus?.value ?? 0) - s.ones);
        await piece.update({ "system.bonus.value": v });
        await card.update({ [`flags.${MOD}.worn`]: `${piece.name} s'use : protection ${v}` });
      }
    }
  } finally { enCours.delete(f.id); }
}
function cardOf(fight) { return game.messages.contents.find((m) => m.getFlag(MOD, "card") === "attack" && m.getFlag(MOD, "id") === fight); }
for (const h of ["createChatMessage", "updateChatMessage"]) Hooks.on(h, (msg) => {
  if (!isActiveGM()) return;
  const f = msg.flags?.[MOD];
  const card = f?.card === "attack" ? msg : f?.fight ? cardOf(f.fight) : null;
  if (card) setTimeout(() => resolve(card), 300);
});

/* ---------- Un piège frappe (fl-pieges) ---------- */

/**
 * Un piège attaque un jeton : une carte de combat sans défense (l'esquive est un jet à part, dit dans le texte du piège),
 * puis l'armure et les dégâts se règlent comme pour une attaque ordinaire.
 * { nom, roll, contenu, cible (jeton), degats, crit: slash|stab|blunt|other, sansArmure, attribut: strength|wits }
 */
async function attaquePiege({ nom, roll, contenu, cible, degats = 1, crit = "other", sansArmure = false, attribut = "strength" }) {
  if (!game.user.isGM || !cible?.actor || !roll) return false;
  await ChatMessage.create({ speaker: { alias: nom }, content: contenu, rolls: [roll] });
  await ChatMessage.create({ speaker: { alias: nom }, content: "<p>…</p>", flags: { [MOD]: {
    card: "attack", id: foundry.utils.randomID(), type: "trap", crit, sansArmure, attribut, attacker: { name: nom },
    succes: faces(roll).filter((x) => x === 6).length,
    target: { name: cible.name, uuid: cible.document.uuid, monster: cible.actor.type === "monster" },
    weapon: { name: "", damage: degats }, defense: { choice: "none" } } } });
  return true;
}

/* ---------- La carte ---------- */

function etape(ok, label, detail = "") {
  const cls = ok === true ? "ok" : ok === false ? "wait" : "skip";
  const ico = ok === true ? "fa-check" : ok === false ? "fa-hourglass-half" : "fa-minus";
  return `<li class="flcb-step ${cls}"><i class="fa-solid ${ico}"></i><span>${label}</span><em>${detail}</em></li>`;
}

async function renderAttackCard(msg, f) {
  const s = attackState(f);
  const tgt = await targetActor(f);
  const attr = s.attr;
  const des = (arr) => (arr ?? []).map((x) => `<span class="flcb-d${x === 6 ? " six" : x === 1 ? " one" : ""}">${x}</span>`).join("");

  // 1. Le verdict, en gros
  let verdict, vcls;
  if (!s.ready) { verdict = s.waitDef && s.choice === "pending" ? `${esc(f.defense?.who || f.target.name)} choisit sa défense…` : s.A === null ? "En attente du jet d'attaque…" : "En attente du jet de défense…"; vcls = "wait"; }
  else if (s.net <= 0) { verdict = s.A === 0 ? "Raté" : s.choice.startsWith("dodge") ? "Esquivé" : "Paré"; vcls = "miss"; }
  else if (s.physical && s.Ar === null) { verdict = "Touché ! Armure…"; vcls = "wait"; }
  else if (s.final === 0) { verdict = "Touché, mais l'armure arrête tout"; vcls = "miss"; }
  else { verdict = `Touché : ${s.final} dégât${s.final > 1 ? "s" : ""} ${attr === "wits" ? "d'Esprit" : "de Force"}`; vcls = "hit"; }

  // 2. Les étapes, dans l'ordre du livre
  const steps = [];
  steps.push(etape(s.choice === "pending" ? false : s.defending ? s.D !== null || false : null, "Défense",
    s.choice === "pending" ? "en attente" : `${esc(defenseLabel(s.choice, f.type))}${f.defense?.reason ? ` (${esc(f.defense.reason)})` : ""}${s.defending && s.D !== null ? ` : ${s.D} ⚔` : ""}`));
  steps.push(etape(s.A === null ? false : true, "Attaque", s.A === null ? "en attente" : `${s.A} ⚔${s.defending && s.D !== null ? ` − ${s.D} = <b>${Math.max(0, s.net)}</b>` : ""}`));
  if (s.ready && s.net > 0) {
    steps.push(etape(true, "Dégâts", s.fear ? `${s.dmg} (1 par ⚔, pas d'armure)` : `${s.base} (arme)${s.net > 1 ? ` + ${s.net - 1} (⚔ en plus)` : ""} = <b>${s.dmg}</b>`));
    if (f.sansArmure) steps.push(etape(null, "Armure", "ne protège pas"));
    if (s.physical) steps.push(etape(s.Ar === null ? false : true, "Armure",
      s.Ar === null ? "à lancer" : f.armor?.none ? "aucune armure" : `${des(f.armor?.dice)}${(f.armor?.arts ?? []).map((a) => `<span class="flcb-d art">d${a.f}:${a.v}</span>`).join("")} → −${s.Ar}`));
  }
  const lines = [`<div class="flcb-head"><b>${esc(f.attacker.name)}</b> <i class="fa-solid fa-arrow-right"></i> <b>${esc(f.target.name)}</b><span class="flcb-type">${esc(TYPE_LABEL[f.type] ?? "")}${f.weapon?.name ? ` · ${esc(f.weapon.name)}` : ""}</span></div>`,
    `<p class="flcb-verdict ${vcls}">${verdict}</p>`, `<ul class="flcb-steps">${steps.join("")}</ul>`];

  if (f.resolved) {
    lines.push(`<p class="flcb-done"><i class="fa-solid fa-droplet"></i> ${f.dealt ? `${f.dealt} dégât${f.dealt > 1 ? "s" : ""} appliqué${f.dealt > 1 ? "s" : ""}` : "aucun dégât"}${f.manuel ? " (fixé par le MJ)" : f.corrige ? " (corrigé après un jet poussé)" : ""}${game.user.isGM && f.appliedMJ ? ` — ${esc(f.appliedMJ)}` : ""}</p>`);
    if (f.worn) lines.push(`<p class="flcb-hint"><i class="fa-solid fa-shield-halved"></i> ${esc(f.worn)}</p>`);
  }
  const defRoll = s.r.defense?.rolls?.[0], atkRoll = s.r.attack?.rolls?.[0];
  if (f.type === "trap") { /* un piège ne met pas le paquet */ }
  else if (s.ready && !f.resolved && (s.net ?? 0) > 0) lines.push(`<p class="flcb-hint">On peut encore mettre le paquet : les dégâts seront corrigés tout seuls.</p>`);
  else if (f.resolved && !f.manuel && ((atkRoll && !estPousse(atkRoll)) || (defRoll && !estPousse(defRoll) && defRoll.options?.maxPush !== 0))) lines.push(`<p class="flcb-hint">Si quelqu'un met le paquet, les dégâts se corrigent tout seuls.</p>`);

  // 3. Boutons du MJ, seulement quand ils servent
  const btn = [];
  if (game.user.isGM) {
    if (s.waitDef && s.A !== null) btn.push(`<button type="button" data-flc="nodef"><i class="fa-solid fa-forward"></i> Passer la défense</button>`);
    if (s.ready && !f.resolved && !game.settings.get(MOD, "autoApply")) btn.push(`<button type="button" data-flc="resolve"><i class="fa-solid fa-gavel"></i> Résoudre (armure et dégâts)</button>`);
    if (f.resolved) btn.push(`<details class="flcb-fix"><summary>Corriger</summary><div class="flcb-apply"><input type="number" value="${f.dealt ?? 0}" min="0" data-flcb-amount><button type="button" data-flc="fix" data-attr="${attr}">Mettre ce total de dégâts</button></div></details>`);
  }
  return `<div class="flcb-card flcb-attack">${lines.join("")}${btn.join("")}</div>`;
}

async function renderCareCard(msg, f) {
  const r = related(f.id);
  const roll = r.care?.rolls?.[0];
  const S = roll ? successes(roll) : null;
  const tgt = await targetActor(f);
  const lines = [`<p class="flcb-title"><b>${esc(f.caster.name)}</b> → <b>${esc(f.target.name)}</b> <span class="flcb-type">${f.kind === "heal" ? "soins" : `sort · ${esc(f.spell ?? "")}`}</span></p>`];
  let def = 0, attr = "strength";
  if (S === null) lines.push(`<p class="flcb-wait">En attente du jet…</p>`);
  else if (f.kind === "heal") {
    const brokenAttr = ["strength", "agility", "wits", "empathy"].find((a) => tgt?.system.attribute?.[a] && tgt.system.attribute[a].max > 0 && tgt.system.attribute[a].value <= 0);
    attr = brokenAttr ?? "strength";
    def = S;
    lines.push(`<p>${S} succès → <b>${S}</b> point${S > 1 ? "s" : ""} rendu${S > 1 ? "s" : ""} à l'attribut Brisé.</p>`);
    if (!brokenAttr) lines.push(`<p class="flcb-hint">${esc(f.target.name)} n'est pas Brisé : SOIGNER sert à relever un personnage Brisé (ou à abréger une blessure critique).</p>`);
    else if (["wits", "empathy"].includes(brokenAttr)) lines.push(`<p class="flcb-hint">Pour l'Esprit et l'Empathie, le livre demande un jet de REPRÉSENTATION, pas de SOINS.</p>`);
  } else {
    // le système range dans « damage » la puissance de départ : Volonté dépensée, plus l'ingrédient s'il y en a un
    const wp = Number(roll?.options?.damage ?? 0) || 0;
    def = wp + S;
    lines.push(`<p>Puissance : ${wp} (Volonté, ingrédient compris) + ${S} (succès) = <b>${def}</b></p>`);
    lines.push(`<p class="flcb-hint">Appliquez l'effet décrit dans le sort ; ces dégâts ne passent pas par l'armure.</p>`);
  }
  const btn = [];
  if (S !== null && game.user.isGM && !f.applied) {
    const sel = Object.entries(ATTR_LABEL).map(([k, v]) => `<option value="${k}"${k === attr ? " selected" : ""}>${v}</option>`).join("");
    btn.push(`<div class="flcb-apply"><input type="number" min="0" value="${def}" data-flcb-amount> <select data-flcb-attr>${sel}</select>
      <button type="button" data-flc="heal">Rendre</button>${f.kind === "spell" ? ` <button type="button" data-flc="hurt">Infliger</button>` : ""}</div>`);
  }
  if (f.applied) lines.push(`<p class="flcb-done">✔ ${esc(f.applied)}${game.user.isGM && f.appliedMJ ? ` — ${esc(f.appliedMJ)}` : ""}</p>`);
  return `<div class="flcb-card">${lines.join("")}${btn.join("")}</div>`;
}

Hooks.on("renderChatMessageHTML", async (msg, html) => {
  const f = msg.flags?.[MOD];
  if (!f?.card) return;
  const box = html.querySelector(".message-content") ?? html;
  box.innerHTML = f.card === "attack" ? await renderAttackCard(msg, f) : await renderCareCard(msg, f);
  box.addEventListener("click", (ev) => onCardClick(ev, msg));
});

async function onCardClick(ev, msg) {
  const b = ev.target.closest("[data-flc]");
  if (!b) return;
  ev.preventDefault();
  const f = msg.flags[MOD];
  const tgt = await targetActor(f);
  const amount = Math.max(0, Number(b.closest(".flcb-card")?.querySelector("[data-flcb-amount]")?.value ?? 0));
  switch (b.dataset.flc) {
    case "armor": {
      if (!tgt?.isOwner) return;
      expect(f.id, "armor", tgt);
      internal = true;
      try { await tgt.sheet.rollArmor(); } catch (e) { ui.notifications.warn(e?.message ?? String(e)); } finally { internal = false; }
      break;
    }
    case "resolve": return resolve(msg, { force: true });
    case "fix": {
      if (!game.user.isGM) return;
      const delta = amount - Number(f.dealt ?? 0);
      await msg.update({ [`flags.${MOD}.dealt`]: amount, [`flags.${MOD}.manuel`]: true });
      if (delta) await changeAttr(msg, f, tgt, b.dataset.attr, -delta);
      return;
    }
    case "nodef": if (game.user.isGM) { perdues.add(f.id); openAsks.get(f.id)?.(); waiting.get(f.id)?.("none"); game.socket.emit(SOCKET, { t: "cancel", fight: f.id }); await msg.update({ [`flags.${MOD}.defense`]: { choice: "none", reason: "défense passée par le MJ" } }); } return;
    case "heal": return applyDelta(msg, f, tgt, b.closest(".flcb-card").querySelector("[data-flcb-attr]").value, +amount);
    case "hurt": return applyDelta(msg, f, tgt, b.closest(".flcb-card").querySelector("[data-flcb-attr]").value, -amount);
    case "wear": {
      const item = tgt?.items.get(b.dataset.item);
      const s = attackState(f);
      if (!item) return;
      const v = Math.max(0, (item.system.bonus?.value ?? 0) - s.ones);
      await item.update({ "system.bonus.value": v });
      await msg.update({ [`flags.${MOD}.worn`]: `${item.name} : protection ${v}` });
      ChatMessage.create({ speaker: msg.speaker, content: `<p><i class="fa-solid fa-shield-halved"></i> ${esc(item.name)} s'use : protection ${v}.</p>` });
      break;
    }
    case "crit": {
      const t = await findTable(b.dataset.table);
      if (!t) return ui.notifications.warn("Table de blessures critiques introuvable : activez le module du livre de base.");
      await t.draw();
      break;
    }
  }
}

/** Change un attribut et note le résultat pour le MJ (cartes d'attaque). */
async function changeAttr(msg, f, actor, attr, delta) {
  const a = actor?.system.attribute?.[attr];
  if (!a || !delta) return;
  const max = a.max > 0 ? a.max : 99;
  const before = Math.min(a.value, max);
  const after = Math.max(0, Math.min(max, before + delta));
  await actor.update({ [`system.attribute.${attr}.value`]: after });
  await msg.update({ [`flags.${MOD}.appliedMJ`]: `${ATTR_LABEL[attr]} ${deNom(actor.name)} : ${before} → ${after}` });
  if (after === 0 && before > 0) announceBroken(msg, f, actor, attr);
}

async function applyDelta(msg, f, actor, attr, delta) {
  if (!game.user.isGM || !actor) return;
  const a = actor.system.attribute?.[attr];
  if (!a) return ui.notifications.warn(`${actor.name} n'a pas d'attribut ${ATTR_LABEL[attr]}.`);
  // une valeur au-dessus du maximum (fiche modifiée à la main) est d'abord ramenée au maximum
  const max = a.max > 0 ? a.max : 99;
  const before = Math.min(a.value, max);
  const after = Math.max(0, Math.min(max, before + delta));
  await actor.update({ [`system.attribute.${attr}.value`]: after });
  const what = delta < 0 ? `${-delta} dégât${-delta > 1 ? "s" : ""}` : `${delta} point${delta > 1 ? "s" : ""} rendu${delta > 1 ? "s" : ""}`;
  // Les joueurs voient ce qui est infligé ; seul le MJ voit les points qui restent.
  await msg.update({ [`flags.${MOD}.applied`]: what, [`flags.${MOD}.appliedMJ`]: `${ATTR_LABEL[attr]} ${deNom(actor.name)} : ${before} → ${after}` });
  if (after === 0 && before > 0) announceBroken(msg, f, actor, attr);
}

/** Brisé : effets selon l'attribut (Manuel des joueurs, « Brisé ») ; les monstres meurent ou agonisent. */
function announceBroken(msg, f, actor, attr) {
  let body;
  if (actor.type === "monster") body = `<p><b>${esc(actor.name)}</b> est Brisé : le monstre meurt ou agonise (pas de blessure critique).</p>`;
  else if (attr === "strength") {
    const key = f.crit ?? "other";
    const label = { slash: "Plaies béantes", stab: "Perforations", blunt: "Chocs violents", other: "Autres blessures" }[key] ?? "Autres blessures";
    body = `<p><b>${esc(actor.name)}</b> est <b>Brisé</b> (Force) : assommé, il ne peut plus que RAMPER.</p>
      <p><button type="button" data-flc="crit" data-table="${key}">Blessure critique : ${label}</button></p>
      <p class="flcb-hint">Avec un casque, sur 65 (plaie béante), 64 (perforation) ou 64-66 (choc violent) : lancez les dés du casque.</p>`;
  } else if (attr === "wits") body = `<p><b>${esc(actor.name)}</b> est <b>Brisé</b> (Esprit) : paralysé par la peur, il ne peut que COURIR se mettre à l'abri.</p>
      <p><button type="button" data-flc="crit" data-table="horror">Traumatisme psychique</button></p>`;
  else if (attr === "agility") body = `<p><b>${esc(actor.name)}</b> est <b>Brisé</b> (Agilité) : épuisé, il ne peut que RAMPER. Pas de blessure critique.</p>`;
  else body = `<p><b>${esc(actor.name)}</b> est <b>Brisé</b> (Empathie) : plus de communication possible avant d'avoir récupéré 1 point.</p>`;
  ChatMessage.create({ speaker: msg.speaker, content: `<div class="flcb-card flcb-broken">${body}</div>`, flags: { [MOD]: { broken: true } } });
}
// les boutons « Blessure critique » des messages Brisé
Hooks.on("renderChatMessageHTML", (msg, html) => {
  if (!msg.flags?.[MOD]?.broken) return;
  html.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-flc='crit']");
    if (!b) return;
    ev.preventDefault();
    const t = await findTable(b.dataset.table);
    if (!t) return ui.notifications.warn("Table de blessures critiques introuvable : activez le module du livre de base.");
    await t.draw();
  });
});

/* -------------------------------------------- */
/*  Actions restantes dans le suivi de combat     */
/* -------------------------------------------- */

Hooks.on("renderCombatTracker", (app, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || !game.combat?.started) return;
  for (const li of root.querySelectorAll("[data-combatant-id]")) {
    const cbt = game.combat.combatants.get(li.dataset.combatantId);
    const r = remaining(cbt);
    li.querySelector(".flcb-pips")?.remove();
    if (!r) continue;
    const span = document.createElement("span");
    span.className = "flcb-pips";
    const left = r.total >= 2 ? "aucune action" : r.canSlow ? (r.total === 0 ? "une lente et une rapide, ou deux rapides" : "une lente ou une rapide") : "une rapide";
    span.dataset.tooltip = `Reste ce round : ${left}${game.user.isGM ? " — clic : remettre à zéro" : ""}`;
    span.innerHTML = `<b class="${r.canSlow ? "" : "used"}">L</b><b class="${r.canFast ? "" : "used"}">R</b>`;
    if (game.user.isGM) span.addEventListener("click", (ev) => { ev.stopPropagation(); cbt.unsetFlag(MOD, "actions"); });
    (li.querySelector(".token-name, .combatant-name, h4") ?? li).appendChild(span);
  }
});
for (const h of ["updateCombatant", "updateCombat"]) Hooks.on(h, () => ui.combat?.render?.());

/* -------------------------------------------- */
/*  Réglages                                     */
/* -------------------------------------------- */

Hooks.once("init", () => {
  game.settings.register(MOD, "enabled", { name: "Automatiser les attaques ciblées", hint: "Quand un personnage attaque un token ciblé : fenêtre de défense, calcul des dégâts et de l'armure, bouton d'application pour le MJ.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MOD, "autoApply", { name: "Résoudre les attaques tout seul", hint: "Dès que l'attaque (et la défense) sont lancées, le module lance l'armure de la cible sans fenêtre et applique les dégâts. Si quelqu'un met le paquet ensuite, les dégâts sont corrigés. Décoché : un seul bouton « Résoudre » pour le MJ.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MOD, "autoWear", { name: "Usure de l'armure automatique", hint: "Si des dégâts passent, chaque 1 du jet d'armure fait perdre 1 de protection à l'armure portée (le corps d'abord, sinon le casque).", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MOD, "delaiDefense", { name: "Temps pour choisir sa défense (secondes)", hint: "Passé ce délai, la cible encaisse et l'attaque continue.", scope: "world", config: true, type: Number, default: 30, range: { min: 5, max: 120, step: 5 } });
  game.settings.register(MOD, "barresMJ", { name: "Points de vie cachés aux joueurs", hint: "Les barres de vie des jetons ne sont visibles que par leur propriétaire et le MJ (monstres et PNJ : seulement le MJ). Dans les cartes de combat, les joueurs voient les dégâts infligés, jamais les points qui restent.", scope: "world", config: true, type: Boolean, default: true, onChange: (v) => v && cacherBarres() });
});
/** Barres de vie des jetons : visibles seulement par le propriétaire du jeton et le MJ. */
const MODE_PROPRIO = () => CONST.TOKEN_DISPLAY_MODES?.OWNER ?? 40;
Hooks.on("preCreateToken", (doc) => {
  if (game.settings.get(MOD, "barresMJ") && doc.displayBars !== CONST.TOKEN_DISPLAY_MODES?.NONE) doc.updateSource({ displayBars: MODE_PROPRIO() });
});
async function cacherBarres() {
  if (!isActiveGM() || !game.settings.get(MOD, "barresMJ")) return;
  const visibles = [CONST.TOKEN_DISPLAY_MODES?.HOVER ?? 30, CONST.TOKEN_DISPLAY_MODES?.ALWAYS ?? 50];
  for (const sc of game.scenes ?? []) {
    const maj = sc.tokens.filter((t) => visibles.includes(t.displayBars)).map((t) => ({ _id: t.id, displayBars: MODE_PROPRIO() }));
    if (maj.length) await sc.updateEmbeddedDocuments("Token", maj);
  }
  for (const a of game.actors ?? []) if (visibles.includes(a.prototypeToken?.displayBars)) await a.update({ "prototypeToken.displayBars": MODE_PROPRIO() });
}
Hooks.once("ready", () => {
  patchSheets();
  cacherBarres();
  globalThis.flCombat = { remaining: (actor) => remaining(combatantOf(actor, tokenOf(actor), "fast")), spend, attaquePiege };
});

/* Un combat qui (re)commence repart à zéro : nouveau repère, anciennes actions oubliées. */
Hooks.on("combatStart", (combat) => { if (isActiveGM()) combat.setFlag(MOD, "started", Date.now()); });
Hooks.on("updateCombat", (combat, changes) => {
  if (!isActiveGM() || !("round" in changes)) return;
  const avant = combat._flcRound ?? 0;
  combat._flcRound = changes.round;
  if (changes.round <= 1 && avant > 1) combat.setFlag(MOD, "started", Date.now()); // combat réinitialisé
});
