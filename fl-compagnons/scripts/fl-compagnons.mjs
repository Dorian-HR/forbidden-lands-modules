// Forbidden Lands – Compagnons de route
// Le lien qui se forge entre les personnages au fil de la route : étapes du lien, degrés (Errants, Compagnons,
// Frères d'armes), Liens héroïques à utiliser en jeu, Contes du sentier.
// Réglage maison inspiré du supplément « Compagnons de voyage » (Dragonbane) de Cătălin Zima-Zegreanu.
// Les joueurs proposent, le MJ valide d'un clic dans le tchat.
import { DEGRES, ETAPES, LIENS, CONTES, MAX_PAR_JOUR } from "./donnees.mjs";

const MOD = "fl-compagnons";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DEF = { etapes: {}, contes: {}, jour: null, utilises: [], journal: [], seance: 0 };
const etat = () => foundry.utils.mergeObject(foundry.utils.deepClone(DEF), game.settings.get(MOD, "etat") ?? {});
const gmIds = () => game.users.filter((u) => u.isGM).map((u) => u.id);
const isActiveGM = () => game.user.isGM && game.users.activeGM?.id === game.user.id;
const DV = () => foundry.applications.api.DialogV2;

/* ------------------------------------------------------------------ temps */
const temps = () => !!(globalThis.FLTemps?.getState && game.modules.get("fl-temps")?.active);
const parSeance = () => { try { return game.settings.get(MOD, "periode") === "seance"; } catch { return false; } };
const jourCle = () => parSeance() ? `s${etatBrut().seance ?? 0}` : Math.floor((game.time.worldTime ?? 0) / 86400);
const etatBrut = () => game.settings.get(MOD, "etat") ?? {};
const periodeTxt = () => parSeance() ? "cette séance" : "aujourd'hui";
function dateTxt() {
  if (temps()) { try { return globalThis.FLTemps.getState().date.label; } catch { /* */ } }
  return `jour ${Math.floor((game.time.worldTime ?? 0) / 86400) + 1}`;
}

/* ------------------------------------------------------------------ le groupe */
function groupe() {
  const membres = new Set(game.actors.filter((a) => a.type === "party").flatMap((p) => p.system?.members ?? []));
  return game.actors.filter((a) => a.type === "character" && !a.flags?.["fl-marchand"]?.garde && a.system?.subtype?.type !== "npc" && (membres.has(a.id) || a.hasPlayerOwner))
    .sort((x, y) => x.name.localeCompare(y.name));
}
const monPerso = () => game.user.character ?? groupe().find((a) => a.isOwner);

/* ------------------------------------------------------------------ calculs */
function franchies(e = etat()) { return ETAPES.filter((x) => e.etapes[x.id]); }
function degre(e = etat()) { const n = franchies(e).length; return [...DEGRES].reverse().find((d) => n >= d.min) ?? null; }
const degreOk = (lien, e = etat()) => { const d = degre(e); return !!d && DEGRES.findIndex((x) => x.id === d.id) >= DEGRES.findIndex((x) => x.id === lien.degre); };
function utilisesAujourdhui(e = etat()) { return e.jour === jourCle() ? e.utilises : []; }
function contesMin(e = etat()) { const g = groupe(); return g.length ? Math.min(...g.map((a) => (e.contes[a.id] ?? []).length)) : 0; }

/* ------------------------------------------------------------------ écriture (MJ seulement) */
async function sauver(maj) {
  const e = etat(); maj(e);
  // étapes des Contes du sentier, cochées toutes seules
  const min = contesMin(e);
  for (const x of ETAPES.filter((x) => x.auto)) if (min >= x.auto && !e.etapes[x.id]) { e.etapes[x.id] = { date: dateTxt(), note: "Contes du sentier" }; noter(e, `Étape franchie : ${x.nom}`); }
  e.journal = e.journal.slice(0, 80);
  const avant = degre(etat());
  await game.settings.set(MOD, "etat", e);
  const apres = degre(e);
  if (apres && apres.id !== avant?.id) ChatMessage.create({ content: carteChat("fa-solid fa-people-group", `Le groupe devient : ${apres.nom}`, `<p>${esc(apres.texte)}</p><p class="flk-hint">De nouveaux Liens héroïques sont disponibles.</p>`) });
}
function noter(e, txt) { e.journal.unshift({ date: dateTxt(), txt }); }

async function cocherEtape(id, note = "", qui = "") {
  const x = ETAPES.find((y) => y.id === id); if (!x) return;
  await sauver((e) => { e.etapes[id] = { date: dateTxt(), note }; noter(e, `Étape franchie : ${x.nom}${qui ? ` (proposée par ${qui})` : ""}${note ? ` — ${note}` : ""}`); });
  ChatMessage.create({ content: carteChat("fa-solid fa-link", `Le lien se resserre : ${x.nom}`, `<p>${esc(x.texte)}</p>${note ? `<p><i>${esc(note)}</i></p>` : ""}`) });
}
async function decocherEtape(id) { await sauver((e) => { delete e.etapes[id]; noter(e, `Étape retirée : ${ETAPES.find((y) => y.id === id)?.nom}`); }); }

async function utiliserLien(id, qui, cible = null) {
  const l = LIENS.find((y) => y.id === id); if (!l) return;
  const e = etat();
  const refus = (txt) => { ui.notifications.warn(txt); return false; };
  if (!degreOk(l, e)) return refus(`${l.nom} : le groupe n'a pas encore le degré requis.`);
  const deja = utilisesAujourdhui(e);
  if (deja.includes(id)) return refus(`${l.nom} a déjà servi ${periodeTxt()}.`);
  if (deja.length >= MAX_PAR_JOUR) return refus(`Le groupe a déjà utilisé ${MAX_PAR_JOUR} Liens héroïques ${periodeTxt()}.`);
  let detail = "";
  // effets appliqués aux fiches
  if (l.effet === "volonte" && cible) {
    const a = game.actors.get(cible); if (a) { const v = Number(a.system?.bio?.willpower?.value) || 0; const max = Number(a.system?.bio?.willpower?.max) || 10;
      await a.update({ "system.bio.willpower.value": Math.min(max, v + 1) }); detail = `${a.name} gagne 1 point de Volonté (${v} → ${Math.min(max, v + 1)}).`; }
  }
  if (l.effet === "souvenir" && Array.isArray(cible)) {
    const lignes = [];
    for (const { id: aid, attr } of cible) {
      const a = game.actors.get(aid); if (!a) continue;
      const at = a.system?.attribute?.[attr]; const v = Number(at?.value) || 0; const mx = Number(at?.max) || v;
      if (v < mx) { await a.update({ [`system.attribute.${attr}.value`]: v + 1 }); lignes.push(`${a.name} : ${attr === "wits" ? "Esprit" : "Empathie"} +1`); }
      else lignes.push(`${a.name} : rien à récupérer`);
    }
    detail = lignes.join(" · ");
  }
  await sauver((s) => { if (s.jour !== jourCle()) { s.jour = jourCle(); s.utilises = []; } s.utilises.push(id); noter(s, `Lien héroïque : ${l.nom} (${qui})${detail ? ` — ${detail}` : ""}`); });
  ChatMessage.create({ content: carteChat("fa-solid fa-hands-holding-circle", l.nom, `<p><b>${esc(qui)}</b> fait appel au lien qui unit le groupe.</p><p>${esc(l.texte)}</p>${detail ? `<p class="flk-res">${esc(detail)}</p>` : ""}<p class="flk-hint">Liens héroïques ${periodeTxt()} : ${utilisesAujourdhui().length}/${MAX_PAR_JOUR}</p>`) });
}

async function ajouterConte(actorId, theme, texte) {
  const a = game.actors.get(actorId); if (!a) return;
  await sauver((e) => { (e.contes[actorId] ??= []).push({ date: dateTxt(), theme, texte }); noter(e, `Conte du sentier : ${a.name}${theme ? ` — ${theme}` : ""}`); });
  journalContes();
}
async function modifierConte(actorId, i, texte) { await sauver((e) => { const c = e.contes[actorId]?.[i]; if (c) c.texte = texte; }); }
/** Copie de sécurité lisible : un journal « Contes du sentier » (une page par personnage), mis à jour à chaque conte. */
async function journalContes() {
  if (!isActiveGM()) return;
  const e = etat(); const nom = "Contes du sentier";
  const pages = groupe().map((a) => ({ name: a.name, type: "text", text: { content: (e.contes[a.id] ?? []).map((c) => `<p><b>${esc(c.date)}</b>${c.theme ? ` — <i>${esc(c.theme)}</i>` : ""}<br>${esc(c.texte).replace(/\n/g, "<br>")}</p>`).join("") || "<p><i>Pas encore de conte.</i></p>" } }));
  let j = game.journal.find((x) => x.getFlag(MOD, "contes")) ?? game.journal.getName(nom);
  if (!j) j = await JournalEntry.create({ name: nom, ownership: { default: 2 }, flags: { [MOD]: { contes: true } } });
  // une page par personnage, mise à jour sur place : les pages ajoutées à la main restent
  const trouver = (n) => j.pages.find((p) => p.name === n);
  const maj = pages.filter((p) => trouver(p.name)).map((p) => ({ _id: trouver(p.name).id, "text.content": p.text.content })), neuves = pages.filter((p) => !trouver(p.name));
  if (maj.length) await j.updateEmbeddedDocuments("JournalEntryPage", maj);
  if (neuves.length) await j.createEmbeddedDocuments("JournalEntryPage", neuves);
}
async function retirerConte(actorId, i) { await sauver((e) => { e.contes[actorId]?.splice(i, 1); }); }

/* ------------------------------------------------------------------ demandes des joueurs (validées par le MJ) */
const carteChat = (icon, titre, corps) => `<div class="flk-chat"><h3><i class="${icon}"></i> ${esc(titre)}</h3>${corps}</div>`;
async function demander(type, data, texte) {
  if (game.user.isGM) return traiter(type, data);
  await ChatMessage.create({ whisper: [...gmIds(), game.user.id], speaker: ChatMessage.getSpeaker({ actor: monPerso() }),
    content: carteChat("fa-solid fa-hand", "Demande au MJ", texte), flags: { [MOD]: { type, data, statut: "attente", user: game.user.id } } });
  ui.notifications.info(type.startsWith("conte") ? "Votre Conte du sentier est enregistré." : "Demande envoyée au MJ.");
}
async function traiter(type, d) {
  if (type === "etape") return cocherEtape(d.id, d.note, d.qui);
  if (type === "lien") return utiliserLien(d.id, d.qui, d.cible);
  if (type === "conte") return ajouterConte(d.actorId, d.theme, d.texte);
  if (type === "conte-modif") { await modifierConte(d.actorId, d.i, d.texte); return journalContes(); }
}

/* ------------------------------------------------------------------ fenêtre */
const TABS = [["lien", "Le lien"], ["liens", "Liens héroïques"], ["contes", "Contes du sentier"], ["aide", "Comment ça marche"]];

class CompagnonsApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-compagnons", classes: ["fl-compagnons"], tag: "div", window: { title: "Compagnons de route", icon: "fa-solid fa-people-group", resizable: true }, position: { width: 900, height: 720 } };
  tab = "lien";

  async _renderHTML() {
    const nav = TABS.map(([id, l]) => `<a class="flk-tab${this.tab === id ? " active" : ""}" data-tab="${id}"><span>${l}</span></a>`).join("");
    const body = { lien: () => this.#lien(), liens: () => this.#liens(), contes: () => this.#contes(), aide: () => this.#aide() }[this.tab]();
    return `<nav class="flk-nav">${nav}</nav><section class="flk-body"><div class="flk-scroll">${body}</div></section>`;
  }
  _replaceHTML(html, content) {
    const top = content.querySelector(".flk-scroll")?.scrollTop ?? 0;
    content.innerHTML = html;
    if (this._last === this.tab) content.querySelector(".flk-scroll")?.scrollTo?.(0, top);
    this._last = this.tab;
  }
  _onRender() {
    const el = this.element; if (el.dataset.flkBound) return; el.dataset.flkBound = "1";
    el.addEventListener("click", (ev) => this.#click(ev));
  }

  #entete() {
    const e = etat(); const n = franchies(e).length; const d = degre(e);
    const prochain = DEGRES.find((x) => n < x.min);
    const max = DEGRES.at(-1).min;
    const crans = DEGRES.map((x) => `<span class="flk-cran${n >= x.min ? " ok" : ""}" style="left:${(x.min / max) * 100}%"><b>${esc(x.nom)}</b></span>`).join("");
    return `<div class="flk-hero"><h2>${d ? esc(d.nom) : "Des inconnus"}</h2>
      <p class="flk-sub">${d ? esc(d.texte) : "La route vient à peine de vous réunir."}</p>
      <div class="flk-jauge"><div class="flk-fill" style="width:${Math.min(100, (n / max) * 100)}%"></div>${crans}</div>
      <p class="flk-hint flk-center">${n} étape${n > 1 ? "s" : ""} franchie${n > 1 ? "s" : ""}${prochain ? ` · encore ${prochain.min - n} pour devenir ${esc(prochain.nom)}` : " · le lien est à son plus fort"}</p></div>`;
  }

  #lien() {
    const e = etat();
    const lignes = ETAPES.map((x) => { const ok = e.etapes[x.id];
      return `<tr class="${ok ? "done" : ""}"><td class="flk-c">${ok ? `<i class="fa-solid fa-square-check"></i>` : `<i class="fa-regular fa-square"></i>`}</td>
        <td><b>${esc(x.nom)}</b><br><span>${esc(x.texte)}</span>${ok ? `<br><span class="flk-hint">${esc(ok.date)}${ok.note ? ` — ${esc(ok.note)}` : ""}</span>` : ""}</td>
        <td class="flk-r">${x.auto ? `<span class="flk-hint">automatique</span>` : ok ? (game.user.isGM ? `<a data-decocher="${x.id}" title="Retirer"><i class="fa-solid fa-rotate-left"></i></a>` : "") : `<button type="button" class="flk-small" data-etape="${x.id}">${game.user.isGM ? "Cocher" : "Proposer"}</button>`}</td></tr>`; }).join("");
    const journal = e.journal.slice(0, 12).map((j) => `<li><span class="flk-hint">${esc(j.date)}</span> — ${esc(j.txt)}</li>`).join("");
    return `${this.#entete()}<h3>Les étapes du lien</h3><table class="flk-table"><tbody>${lignes}</tbody></table>
      ${journal ? `<h3>Le journal de la route</h3><ul class="flk-journal">${journal}</ul>` : ""}`;
  }

  #liens() {
    const e = etat(); const deja = utilisesAujourdhui(e);
    const reste = MAX_PAR_JOUR - deja.length;
    const blocs = DEGRES.map((d) => {
      const ouvert = degreOk({ degre: d.id }, e);
      const cartes = LIENS.filter((l) => l.degre === d.id).map((l) => { const pris = deja.includes(l.id);
        return `<div class="flk-card${ouvert ? "" : " off"}${pris ? " pris" : ""}"><h4>${esc(l.nom)}</h4><p>${esc(l.texte)}</p>
          ${ouvert ? (pris ? `<p class="flk-hint">Déjà utilisé ${periodeTxt()}.</p>` : reste > 0 ? `<button type="button" data-lien="${l.id}"><i class="fa-solid fa-hands-holding-circle"></i> ${game.user.isGM ? "Utiliser" : "Demander"}</button>` : "") : `<p class="flk-hint"><i class="fa-solid fa-lock"></i> ${d.min} étapes</p>`}</div>`; }).join("");
      return `<h3>${esc(d.nom)} <span class="flk-hint">(${d.min} étapes)</span></h3><div class="flk-cards">${cartes}</div>`;
    }).join("");
    const per = parSeance() ? "Cette séance" : `Aujourd'hui (${esc(dateTxt())})`;
    return `${this.#entete()}<p class="flk-lead flk-center">${per} : <b>${deja.length}/${MAX_PAR_JOUR}</b> Liens héroïques utilisés. Jamais deux fois le même ${parSeance() ? "dans la séance" : "dans la journée"}.
      ${parSeance() && game.user.isGM ? `<button type="button" class="flk-small" data-seance><i class="fa-solid fa-rotate"></i> Nouvelle séance</button>` : ""}</p>${blocs}`;
  }

  #contes() {
    const e = etat(); const g = groupe();
    const moi = monPerso();
    const blocs = g.map((a) => { const l = e.contes[a.id] ?? [];
      return `<div class="flk-card"><h4>${esc(a.name)} <span class="flk-hint">(${l.length})</span></h4>
        ${l.length ? `<ol>${l.map((c, i) => `<li>${c.theme ? `<b>${esc(c.theme)}</b> ` : ""}<span class="flk-conte">${esc(c.texte)}</span> <span class="flk-hint">— ${esc(c.date)}</span>${game.user.isGM || a.isOwner ? ` <a data-modif-conte="${a.id}:${i}" title="Compléter ou corriger"><i class="fa-solid fa-pen"></i></a>` : ""}${game.user.isGM ? ` <a data-retirer-conte="${a.id}:${i}" title="Retirer"><i class="fa-solid fa-xmark"></i></a>` : ""}</li>`).join("")}</ol>` : `<p class="flk-hint">Pas encore de conte.</p>`}
        ${game.user.isGM || a.isOwner ? `<button type="button" class="flk-small" data-conte="${a.id}"><i class="fa-solid fa-fire"></i> Raconter un conte</button>` : ""}</div>`; }).join("");
    return `<div class="flk-hero"><h2>Contes du sentier</h2><p class="flk-sub">Autour du feu ou sur la route, chacun livre un morceau de son passé. Le MJ peut s'en servir pour la suite de la campagne.</p></div>
      <p class="flk-center">${game.user.isGM ? `<button type="button" class="flk-small" data-journal><i class="fa-solid fa-book"></i> Copier dans un journal</button> ` : ""}<button type="button" class="flk-small" data-tirer><i class="fa-solid fa-dice-d10"></i> Une idée au hasard (d10)</button></p>
      <ol class="flk-idees">${CONTES.map((c) => `<li>${esc(c)}</li>`).join("")}</ol>
      <div class="flk-cards">${blocs || `<p class="flk-hint">Aucun personnage joueur trouvé.</p>`}</div>
      ${moi || game.user.isGM ? "" : `<p class="flk-hint flk-center">Vous n'avez pas de personnage attribué.</p>`}`;
  }

  #aide() {
    return `<div class="flk-hero"><h2>Comment ça marche</h2><p class="flk-sub">Réglage maison, inspiré du supplément « Compagnons de voyage » (Dragonbane) de Cătălin Zima-Zegreanu, adapté à Forbidden Lands.</p></div>
      <div class="flk-card"><h4>Le lien</h4><p>Chaque épreuve vécue ensemble est une <b>étape du lien</b>. On coche chacune une seule fois, au moment où elle arrive. Avec 4 étapes, le groupe devient <b>Errants</b> ; avec 8, <b>Compagnons</b> ; avec 12, <b>Frères d'armes</b>.</p></div>
      <div class="flk-card"><h4>Les Liens héroïques</h4><p>Chaque degré débloque des Liens héroïques : des gestes que seul un groupe soudé peut faire. Tout membre du groupe peut en déclencher un. Le groupe en utilise <b>${MAX_PAR_JOUR} au plus par ${parSeance() ? "séance" : "jour de jeu"}</b>, jamais deux fois le même (réglage du module : par jour ou par séance). « Un mot qui relève » et « Comme au bon vieux temps » s'appliquent tout seuls aux fiches.</p></div>
      <div class="flk-card"><h4>Les Contes du sentier</h4><p>Quand un personnage partage un souvenir ou un secret de son passé, notez-le. Quand chacun en a partagé un, puis deux, puis trois, une étape du lien se coche toute seule.</p></div>
      <div class="flk-card"><h4>Joueurs et MJ</h4><p>Les joueurs ouvrent la fenêtre (Alt+K, ou le bouton <i class="fa-solid fa-people-group"></i> des jetons). Ils <b>proposent</b> une étape ou <b>demandent</b> un Lien héroïque : la demande arrive au MJ dans le tchat, qui l'accepte ou la refuse d'un clic. Les Contes du sentier sont ajoutés directement.</p></div>`;
  }

  async #click(ev) {
    const t = ev.target.closest("[data-modif-conte],[data-journal],[data-seance],[data-tab],[data-etape],[data-decocher],[data-lien],[data-conte],[data-retirer-conte],[data-tirer]"); if (!t) return;
    ev.preventDefault();
    const qui = game.user.isGM ? (monPerso()?.name ?? "Le MJ") : (monPerso()?.name ?? game.user.name);
    if (t.dataset.tab) { this.tab = t.dataset.tab; return this.render(); }
    if (t.dataset.seance !== undefined) return sauver((e) => { e.seance = (e.seance ?? 0) + 1; e.jour = null; e.utilises = []; noter(e, "Nouvelle séance : les Liens héroïques sont de nouveau disponibles."); });
    if (t.dataset.etape) {
      const x = ETAPES.find((y) => y.id === t.dataset.etape);
      const note = await DV().prompt({ window: { title: x.nom }, content: `<p>${esc(x.texte)}</p><label>Ce qui s'est passé (facultatif)<input type="text" name="note" placeholder="Ex. la crypte du comte Népola"></label>`, ok: { label: game.user.isGM ? "Cocher" : "Proposer", callback: (e, b) => b.form.elements.note.value.trim() } }).catch(() => null);
      if (note === null) return;
      return demander("etape", { id: x.id, note, qui }, `<p><b>${esc(qui)}</b> propose l'étape <b>${esc(x.nom)}</b>.</p>${note ? `<p><i>${esc(note)}</i></p>` : ""}`);
    }
    if (t.dataset.decocher) { if (game.user.isGM) await decocherEtape(t.dataset.decocher); return; }
    if (t.dataset.lien) {
      const l = LIENS.find((y) => y.id === t.dataset.lien);
      let cible = null;
      const g = groupe();
      if (l.effet === "volonte") {
        cible = await DV().prompt({ window: { title: l.nom }, content: `<p>Qui reprend courage ?</p><select name="a">${g.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join("")}</select>`, ok: { label: "Valider", callback: (e, b) => b.form.elements.a.value } }).catch(() => null);
        if (!cible) return;
      } else if (l.effet === "souvenir") {
        const opt = g.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join("");
        const ligne = (n) => `<p><select name="a${n}">${opt}</select> <select name="t${n}"><option value="wits">Esprit</option><option value="empathy">Empathie</option></select></p>`;
        cible = await DV().prompt({ window: { title: l.nom }, content: `<p>Les deux compagnons qui récupèrent 1 point :</p>${ligne(1)}${ligne(2)}`,
          ok: { label: "Valider", callback: (e, b) => [1, 2].map((n) => ({ id: b.form.elements[`a${n}`].value, attr: b.form.elements[`t${n}`].value })) } }).catch(() => null);
        if (!cible) return;
      }
      return demander("lien", { id: l.id, qui, cible }, `<p><b>${esc(qui)}</b> veut utiliser <b>${esc(l.nom)}</b>.</p><p class="flk-hint">${esc(l.texte)}</p>`);
    }
    if (t.dataset.conte) {
      const a = game.actors.get(t.dataset.conte);
      const res = await DV().prompt({ window: { title: `Conte du sentier — ${a.name}` },
        content: `<label>Thème<select name="theme"><option value="">—</option>${CONTES.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label><label>Ce qu'il raconte (notez autant que vous voulez)<textarea name="texte" rows="8"></textarea></label>`,
        ok: { label: "Ajouter", callback: (e, b) => ({ theme: b.form.elements.theme.value, texte: b.form.elements.texte.value.trim() }) } }).catch(() => null);
      if (!res || (!res.texte && !res.theme)) return;
      return demander("conte", { actorId: a.id, ...res }, `<p><b>${esc(a.name)}</b> raconte un Conte du sentier${res.theme ? ` : ${esc(res.theme)}` : ""}.</p>${res.texte ? `<p><i>${esc(res.texte)}</i></p>` : ""}`);
    }
    if (t.dataset.modifConte) {
      const [aid, i] = t.dataset.modifConte.split(":"); const c = etat().contes[aid]?.[Number(i)]; if (!c) return;
      const texte = await DV().prompt({ window: { title: "Conte du sentier" }, content: `${c.theme ? `<p><b>${esc(c.theme)}</b></p>` : ""}<textarea name="texte" rows="8" style="width:100%">${esc(c.texte)}</textarea>`,
        ok: { label: "Enregistrer", callback: (e, b) => b.form.elements.texte.value.trim() } }).catch(() => null);
      if (texte === null) return;
      return demander("conte-modif", { actorId: aid, i: Number(i), texte }, `<p>Conte du sentier complété.</p>`);
    }
    if (t.dataset.journal !== undefined) { await journalContes(); return ui.notifications.info("Journal « Contes du sentier » mis à jour."); }
    if (t.dataset.retirerConte) { const [aid, i] = t.dataset.retirerConte.split(":"); return retirerConte(aid, Number(i)); }
    if (t.dataset.tirer !== undefined) {
      const r = await new Roll("1d10").evaluate();
      return r.toMessage({ flavor: `Conte du sentier : ${CONTES[r.total - 1]}`, speaker: ChatMessage.getSpeaker({ actor: monPerso() }) });
    }
  }
}

let app = null;
function open() { app ??= new CompagnonsApp(); app.render({ force: true }); }
const rafraichir = () => app?.rendered && app.render();

/* ------------------------------------------------------------------ hooks */
Hooks.once("init", () => {
  game.settings.register(MOD, "etat", { scope: "world", config: false, type: Object, default: DEF, onChange: rafraichir });
  game.settings.register(MOD, "periode", { name: "Liens héroïques : 2 par…", hint: "Par jour de jeu (suit le calendrier) ou par séance (le MJ clique sur « Nouvelle séance » dans l'onglet Liens héroïques).", scope: "world", config: true, type: String, choices: { jour: "Jour de jeu", seance: "Séance" }, default: "jour", onChange: rafraichir });
  game.keybindings.register(MOD, "open", { name: "Ouvrir Compagnons de route", editable: [{ key: "KeyK", modifiers: ["Alt"] }], onDown: () => { open(); return true; } });
});
Hooks.once("ready", () => { globalThis.FLCompagnons = { open, cocherEtape, utiliserLien, etat, degre }; });
Hooks.on("updateWorldTime", rafraichir);
Hooks.on("getSceneControlButtons", (controls) => {
  const tokens = controls.tokens ?? controls.token; if (!tokens?.tools) return;
  tokens.tools[MOD] = { name: MOD, title: "Compagnons de route (Alt/⌥+K)", icon: "fa-solid fa-people-group", button: true, onChange: () => open(), order: 101 };
});

// Contes : ajoutés tout de suite par le MJ actif ; étapes et Liens : boutons Accepter / Refuser pour le MJ.
Hooks.on("createChatMessage", async (msg) => {
  const f = msg.flags?.[MOD]; if (!f || f.statut !== "attente" || !isActiveGM()) return;
  if (f.type === "conte" || f.type === "conte-modif") { await traiter(f.type, f.data); await msg.update({ [`flags.${MOD}.statut`]: "accepte" }); }
});
Hooks.on("renderChatMessageHTML", (msg, html) => {
  const f = msg.flags?.[MOD]; if (!f?.type) return;
  const box = html.querySelector(".flk-chat"); if (!box) return;
  if (f.statut === "accepte") box.insertAdjacentHTML("beforeend", `<p class="flk-ok"><i class="fa-solid fa-check"></i> Accepté</p>`);
  else if (f.statut === "refuse") box.insertAdjacentHTML("beforeend", `<p class="flk-no"><i class="fa-solid fa-xmark"></i> Refusé</p>`);
  else if (game.user.isGM) {
    box.insertAdjacentHTML("beforeend", `<div class="flk-buttons"><button type="button" data-ok><i class="fa-solid fa-check"></i> Accepter</button><button type="button" data-non><i class="fa-solid fa-xmark"></i> Refuser</button></div>`);
    box.querySelector("[data-ok]").addEventListener("click", async () => { const fait = await traiter(f.type, f.data); await msg.update({ [`flags.${MOD}.statut`]: fait === false ? "refuse" : "accepte" }); });
    box.querySelector("[data-non]").addEventListener("click", () => msg.update({ [`flags.${MOD}.statut`]: "refuse" }));
  } else box.insertAdjacentHTML("beforeend", `<p class="flk-hint">En attente du MJ…</p>`);
});
