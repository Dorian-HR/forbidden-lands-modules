// Forbidden Lands – Exploration et rencontres
// Ce que le groupe trouve dans un hexagone : lieu, gens, monstre ou scène, terrain par terrain.
// Aucun texte des livres dans ce module : tout le contenu vient du module privé « fl-rencontres-prive ».
// L'onglet Voyage (voyage.mjs) marche même sans lui.
import { TERRAINS, voyageHTML, clicVoyage, changeVoyage, inscrireVoyage } from "./voyage.mjs";

const MOD = "fl-rencontres";
const PRIVE = "fl-rencontres-prive";
const SYS_ART = "systems/forbidden-lands/assets/journal-art";
const DOSSIER = "Rencontres de voyage";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'").toLowerCase().replace(/^\[[^\]]*\]\s*/, "").trim();
const maj = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());
const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
const de6 = () => Math.ceil(Math.random() * 6);
const d66 = () => de6() * 10 + de6();
const lire = (table, n) => table.find(([a, b]) => a <= n && n <= b)?.[2] ?? "";
const plage = (a, b) => (a === b ? `${a}` : `${a}-${b}`);

const ICONES = { plaine: "fa-wheat-awn", foret: "fa-tree", "foret-dense": "fa-moon", collines: "fa-mound", montagne: "fa-mountain", lac: "fa-water", marecages: "fa-frog", tourbiere: "fa-droplet", ruines: "fa-archway" };
const LIB_POSSIBLE = { rien: "Pas de rencontre", brume: "La Brume Écarlate", rencontre: "Des gens, ou une scène", monstre: "Un monstre", deux: "Lancer deux fois" };
const COMP = { "Mêlée": "melee", "Tir": "marksmanship", "Endurance": "endurance", "Survie": "survival", "Perception": "scouting", "Intuition": "insight", "Vigueur": "might", "Souplesse": "move", "Furtivité": "stealth", "Soins": "healing", "Manipulation": "manipulation", "Érudition": "lore", "Dressage": "animal-handling", "Artisanat": "crafting", "Dextérité": "sleight-of-hand", "Représentation": "performance" };
const ATTR = [["Force", "strength"], ["Agilité", "agility"], ["Esprit", "wits"], ["Empathie", "empathy"]];

/* ------------------------------------------------------------------ données du module privé */
let DATA = null, CHARGE = false;
async function charger() {
  CHARGE = true; DATA = null;
  if (!game.modules.get(PRIVE)?.active) return;
  try {
    const r = await fetch(foundry.utils.getRoute(`modules/${PRIVE}/donnees/rencontres.json`), { cache: "no-cache" });
    const d = r.ok ? await r.json() : null;
    if (d?.format === "fl-rencontres") DATA = d;
  } catch (e) { console.warn("fl-rencontres | contenu privé illisible", e); }
}
const terrain = (id) => DATA?.terrains.find((t) => t.id === id);
const sceneNum = (n) => DATA?.scenes.find((s) => s.num === Number(n));

/* ------------------------------------------------------------------ scènes déjà jouées (réglage du monde) */
const jouees = () => game.settings.get(MOD, "jouees") ?? [];
const estJouee = (n) => jouees().includes(n);
async function basculerJouee(n) { const l = jouees(); await game.settings.set(MOD, "jouees", l.includes(n) ? l.filter((x) => x !== n) : [...l, n]); }

/* ------------------------------------------------------------------ tirages */
const tirerLieu = (t) => { const d = d66(); return { type: "lieu", d, valeur: lire(t.lieux, d) }; };
/** Rencontres possibles : le résultat « lancer deux fois » se résout tout seul. */
function tirerPossible(t) {
  const d = d66(), v = lire(t.possibles, d);
  if (v !== "deux") return { des: [d], valeurs: [v] };
  const des = [d], valeurs = [];
  while (valeurs.length < 2) { const e = d66(), w = lire(t.possibles, e); if (w === "deux") continue; des.push(e); valeurs.push(w); }
  const utiles = valeurs.filter((x) => x !== "rien");
  return { des, valeurs: utiles.length ? utiles : ["rien"] };
}
const tirerMonstre = (t) => { const d = d66(); return { type: "monstre", d, valeur: lire(t.monstres, d) }; };
function tirerGens(t, melange = false) {
  const g = (n) => t.gens.find((x) => x[0] === n);
  const des = melange ? [d66(), d66(), d66()] : [d66()];
  const [a, b, c] = melange ? des : [des[0], des[0], des[0]];
  return { type: "gens", d: des.join(" · "), melange, qui: g(a)[1], quoi: g(b)[2], but: g(c)[3], scene: tirerScene(t)?.num ?? null };
}
/** Une scène du terrain, de préférence pas encore jouée ; les cases vides de la table ne comptent pas. */
function tirerScene(t, sauf = null) {
  const vues = new Set(jouees());
  const toutes = t.scenes.filter(([, n]) => n !== sauf);
  const neuves = toutes.filter(([, n]) => !vues.has(n));
  const choix = auHasard(neuves.length ? neuves : toutes);
  return choix ? sceneNum(choix[1]) : null;
}
/** Tout ce que donne un hexagone. */
function explorer(t, { lieu = true, nuit = false, rencontre = true } = {}) {
  const res = [];
  if (lieu && !nuit) res.push(tirerLieu(t));
  if (!rencontre) return res;
  const p = tirerPossible(t);
  for (const v of p.valeurs) {
    if (v === "monstre") res.push({ ...tirerMonstre(t), via: p.des });
    else if (v === "rencontre") res.push({ ...tirerGens(t), via: p.des });
    else res.push({ type: v, d: p.des.join(" · ") });
  }
  return res;
}

/* ------------------------------------------------------------------ fiches des créatures (monde, puis compendiums) */
async function trouverFiche(nom) {
  const noms = [nom, ...(DATA?.creatures?.[nom]?.noms ?? [])].map(norm);
  for (const n of noms) { const a = game.actors.find((x) => norm(x.name) === n); if (a) return a; }
  const packs = game.packs.filter((p) => p.documentName === "Actor");
  const index = await Promise.all(packs.map((p) => p.getIndex().catch(() => [])));
  for (const n of noms) for (let i = 0; i < packs.length; i++) {
    const e = [...index[i]].find((x) => norm(x.name) === n || norm(x.originalName) === n);
    if (e) return packs[i].getDocument(e._id);
  }
  return null;
}
async function ouvrirFiche(nom) {
  const a = await trouverFiche(nom);
  if (a) return a.sheet.render(true);
  ui.notifications.warn(`Aucune fiche « ${nom} » dans ce monde ni dans vos compendiums (${DATA?.creatures?.[nom]?.livre ?? "Guide du MJ"}).`);
}

/** Ouvre « Le Danger » avec ces créatures déjà choisies (leurs noms possibles, pour retrouver la bonne fiche). */
const estimerDanger = (noms) => globalThis.FLDanger?.open?.({ adversaires: noms.map((n) => [n, ...(DATA?.creatures?.[n]?.noms ?? [])]) });

let TARIFS = null;
/** Une arme unique (Gerzath, Luraya…) a ses chiffres dans les règles de sa scène : « bonus +3, dégâts 3, dé d'artefact d10 ». */
function armeUnique(nom, s) {
  const r = (s?.regles ?? []).find((x) => /bonus \+\d+, dégâts \d+/i.test(x)); if (!r || !`${s.titre} ${s.regles.join(" ")}`.includes(nom)) return null;
  const [, b, d] = r.match(/bonus \+(\d+), dégâts (\d+)/i), arc = /\barc\b/i.test(r), de = r.match(/artefact d(\d+)/i)?.[1];
  return { type: "weapon", system: { category: arc ? "ranged" : "melee", grip: arc || /deux mains/i.test(r) ? "2h" : "1h", bonus: { value: Number(b), max: Number(b) }, damage: Number(d), range: arc ? "long" : "arm",
    ...(arc ? { ammo: "arrows" } : {}), ...(de ? { artifactBonus: `d${de}` } : {}),
    features: { edged: /tranchant/i.test(r), pointed: /pointu/i.test(r), blunt: false, parrying: /parade/i.test(r), hook: false, shield: false, slowReload: false, others: "" } } };
}
async function objet(nom, s) {
  if (!TARIFS) { try { TARIFS = await import(foundry.utils.getRoute("modules/fl-marchand/scripts/tarifs.mjs")); } catch { TARIFS = {}; } }
  const n = nom.charAt(0).toUpperCase() + nom.slice(1); // « épée large » s'écrit « Épée large » dans les tarifs
  const st = TARIFS.statsSysteme?.({ "Armure de cuir": "Armure en cuir", "Armure de plaques": "Armure de plate" }[n] ?? n) ?? armeUnique(nom, s);
  return { name: nom, type: st?.type ?? "gear", system: { ...(st?.system ?? {}) } };
}
/** Les attaques écrites dans la note d'une créature sans équipement : « Griffes : 6 dés », « Regard tueur : attaque de peur avec 8 dés ».
 *  Le livre ne donne pas les dégâts de base des griffes : 1, signalé sur l'attaque, au MJ d'ajuster. */
function attaquesDe(f) {
  if (f.equipement.length) return [];
  return [...String(f.note ?? "").matchAll(/([A-ZÉÈÀ][^.:(]{2,40}?)\s*: (attaque de peur avec )?(\d+) dés/g)].map(([, nom, peur, des]) => ({ name: nom.trim(), type: "monsterAttack",
    system: { dice: Number(des), damage: peur ? 0 : 1, damageType: peur ? "fear" : "slash", range: peur ? "near" : "arm", usingStrength: false, description: peur ? "" : "<p>Dégâts de base non précisés par le livre : 1 par défaut, à ajuster.</p>" } }));
}
/** Crée (ou rouvre) la fiche d'un PNJ propre à une scène. */
async function creerPNJ(s, i) {
  const f = s.fiches[i], cle = `${s.num}.${i}`;
  const deja = game.actors.find((a) => a.getFlag?.(MOD, "fiche") === cle);
  if (deja) return deja.sheet.render(true);
  const folder = (game.folders.find((x) => x.type === "Actor" && x.name === DOSSIER) ?? await Folder.create({ name: DOSSIER, type: "Actor" }))?.id;
  const system = { subtype: { type: "npc" }, attribute: {}, skill: {}, bio: { note: { value: `<p>Scène ${s.num} : ${esc(s.titre)}.</p>${f.note ? `<p>${esc(f.note)}</p>` : ""}` } } };
  ATTR.forEach(([, k], j) => { system.attribute[k] = { value: f.attributs[j], max: f.attributs[j] }; });
  for (const [c, v] of Object.entries(f.competences)) if (COMP[c]) system.skill[COMP[c]] = { value: v };
  const KIN = ["Paix intérieure", "Énergie psychique", "Adaptation"];
  const talents = f.talents.map((t) => { const m = t.match(/^(.*?)\s+(\d)$/), name = m?.[1] ?? t; return { name, type: "talent", system: { category: KIN.includes(name) ? "kin" : /^Voie/.test(name) ? "profession" : "general", rank: Number(m?.[2] ?? 1), description: "" } }; });
  const attaques = attaquesDe(f);
  if (attaques.length) system.armor = { value: Number(f.note.match(/Protection (\d+)/)?.[1] ?? 0) };
  const a = await Actor.create({ name: f.nom, type: attaques.length ? "monster" : "character", system, folder, items: [...attaques, ...talents, ...await Promise.all(f.equipement.map((n) => objet(n, s)))], flags: { [MOD]: { fiche: cle } }, prototypeToken: { name: f.nom, disposition: -1 } });
  ui.notifications.info(`Fiche « ${f.nom} » créée dans le dossier « ${DOSSIER} ».`);
  a?.sheet?.render(true);
}

/* ------------------------------------------------------------------ rendu d'une scène */
const ligne = (t, v) => `<div class="flrc-ligne"><div class="flrc-lib">${esc(t)}</div><div class="flrc-val">${v}</div></div>`;
/** « Titre : texte » → le titre en gras. */
const puce = (t) => { const m = String(t).match(/^([^:.]{2,90}?)\s*:\s+(.*)$/s); return m ? `<li><b>${esc(m[1])} :</b> ${esc(m[2])}</li>` : `<li>${esc(t)}</li>`; };
function tableHTML(t, tire) {
  return `<h3 class="flrc-h3">${esc(t.titre)}</h3><table class="flrc-table"><tbody>${t.lignes.map(([a, b, v]) => `<tr><td class="flrc-plage">${plage(a, b)}</td><td>${tire === v ? `<b>${esc(v)}</b>` : esc(v)}</td></tr>`).join("")}</tbody></table>`;
}
function pnjHTML(f, i, outils) {
  const vide = f.attributs.slice(2).every((x) => !x);
  const comp = Object.entries(f.competences).map(([k, v]) => `${k} ${v}`).join(", ");
  return `<div class="flrc-pnj"><h3>${esc(f.nom)}</h3>
    <p class="flrc-attributs">${ATTR.map(([l], j) => (vide && j > 1 ? "" : `<span>${l} <b>${f.attributs[j]}</b></span>`)).join("")}</p>
    ${comp ? ligne("Compétences", esc(comp)) : ""}${f.talents.length ? ligne("Talents", esc(f.talents.join(", "))) : ""}
    ${f.equipement.length ? ligne("Équipement", esc(f.equipement.join(", "))) : ""}${f.note ? ligne("Particularités", esc(f.note)) : ""}
    ${outils && !vide ? `<p class="flrc-center"><button type="button" class="flrc-small" data-pnj="${i}"><i class="fa-solid fa-user-plus"></i> Créer ou ouvrir sa fiche</button></p>` : ""}</div>`;
}
function sceneHTML(s, { outils = false, tires = {} } = {}) {
  const sec = (t, c) => (c ? `<section class="flrc-section"><h2>${esc(t)}</h2>${c}</section>` : "");
  const liste = (l) => (l.length ? `<ul class="flrc-pistes">${l.map(puce).join("")}</ul>` : "");
  const tags = s.terrains.map((id) => `<span class="flrc-tag">${esc(terrain(id)?.nom)}</span>`).join(" ");
  return `<div class="flrc-fiche">
    <header class="flrc-tete"><h1>${esc(s.titre)}</h1><p class="flrc-soustitre">Scène n<sup>o</sup> ${s.num}</p></header>
    <p class="flrc-center">${tags}</p>
    <div class="flrc-scene"><p>${esc(s.scene)}</p>${outils ? `<p class="flrc-center"><button type="button" class="flrc-small" data-act="lire"><i class="fa-solid fa-book-open"></i> Lire aux joueurs</button></p>` : ""}</div>
    ${sec("Pour le MJ", s.mj.map((p) => `<p>${esc(p)}</p>`).join(""))}
    ${outils && s.creatures.length ? `<p class="flrc-buttons">${s.creatures.map((c) => `<button type="button" class="flrc-small" data-fiche="${esc(c)}"><i class="fa-solid fa-skull"></i> ${esc(c)}</button>`).join("")}${globalThis.FLDanger?.open ? `<button type="button" class="flrc-small" data-act="danger-scene"><i class="fa-solid fa-skull-crossbones"></i> Estimer le danger</button>` : ""}</p>` : ""}
    ${sec("Jets et règles", liste(s.regles))}
    ${s.tables.map((t, i) => tableHTML(t, tires[i]) + (outils ? `<p class="flrc-center"><button type="button" class="flrc-small" data-table="${i}"><i class="fa-solid fa-dice"></i> Tirer</button></p>` : "")).join("")}
    ${s.fiches.map((f, i) => pnjHTML(f, i, outils)).join("")}
    ${sec("Pour aller plus loin", liste(s.plus))}
    ${s.notes.map((n) => `<p class="flrc-hint">Note : ${esc(n)}</p>`).join("")}
    <p class="flrc-hint flrc-center">D'après ${esc(DATA.source)}.</p></div>`;
}

/* ------------------------------------------------------------------ messages et journaux */
const MJ = () => game.users.filter((u) => u.isGM).map((u) => u.id);
const auChat = (titre, corps, { mj = false } = {}) => ChatMessage.create({ content: `<div class="flrc-chat"><h3>${esc(titre)}</h3>${corps}</div>`, speaker: { alias: mj ? "Voyage (MJ)" : "En chemin" }, ...(mj ? { whisper: MJ() } : {}) });
async function journalScene(s) {
  const deja = game.journal.find((x) => x.getFlag?.(MOD, "scene") === s.num);
  if (deja) { ui.notifications.info("Cette scène a déjà son journal : je l'ouvre."); return deja.sheet?.render(true); }
  const { OBSERVER, NONE, LIMITED } = CONST.DOCUMENT_OWNERSHIP_LEVELS;
  const folder = (game.folders.find((x) => x.type === "JournalEntry" && x.name === DOSSIER) ?? await Folder.create({ name: DOSSIER, type: "JournalEntry" }))?.id;
  // Le nom du journal se voit dans la barre des joueurs : il ne doit rien trahir, le titre reste sur la page du MJ.
  const j = await JournalEntry.create({ name: `Rencontre n° ${s.num}`, folder, ownership: { default: LIMITED }, flags: { [MOD]: { scene: s.num } }, pages: [
    { name: "Pour le MJ", type: "text", title: { show: false, level: 1 }, ownership: { default: NONE }, text: { format: 1, content: sceneHTML(s) } },
    { name: "Pour les joueurs", type: "text", title: { show: false, level: 1 }, ownership: { default: OBSERVER }, text: { format: 1, content: `<div class="flrc-fiche"><p><i>${esc(s.scene)}</i></p></div>` } }
  ] });
  ui.notifications.info(`Journal créé dans le dossier « ${DOSSIER} ». Les joueurs ne voient que la page « Pour les joueurs ».`);
  j?.sheet?.render(true);
}
const texteResultat = (r) => ({
  lieu: () => (r.valeur ? `Lieu : ${r.valeur.toLowerCase()}` : "Aucun lieu"), monstre: () => `Monstre : ${r.valeur}`, gens: () => `${maj(r.qui)} (${r.quoi} ; ${r.but})`,
  scene: () => `Scène ${r.num} : ${sceneNum(r.num)?.titre}`, brume: () => "La Brume Écarlate", rien: () => "Pas de rencontre"
}[r.type]?.() ?? "");

/* ------------------------------------------------------------------ rendu sans clignotement (repris de fl-villages) */
function morphKey(n) { if (n.nodeType !== 1) return null; for (const a of ["data-k", "data-tab"]) { const v = n.getAttribute(a); if (v != null) return `${n.tagName}|${a}|${v}`; } return null; }
const sameKind = (a, b) => a.nodeType === b.nodeType && (a.nodeType !== 1 || a.tagName === b.tagName);
function morphNode(from, to) {
  if (from.nodeType === 3 || from.nodeType === 8) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return; }
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  const focused = from === document.activeElement;
  if (from.tagName === "INPUT") {
    if (from.type === "checkbox") { const c = to.hasAttribute("checked"); if (from.checked !== c) from.checked = c; }
    else if (!focused) { const v = to.getAttribute("value") ?? ""; if (from.value !== v) from.value = v; }
    return;
  }
  morphChildren(from, to);
  // une liste déroulante déjà touchée ne suit plus son option « selected » : on la remet d'accord
  if (from.tagName === "SELECT") { const o = [...to.options].find((x) => x.hasAttribute("selected")) ?? to.options[0]; if (o && from.value !== o.value) from.value = o.value; }
}
function morphChildren(from, to) {
  const keyed = new Map();
  for (let n = from.firstChild; n; n = n.nextSibling) { const k = morphKey(n); if (k && !keyed.has(k)) keyed.set(k, n); }
  let cur = from.firstChild;
  for (const t of [...to.childNodes]) {
    const k = morphKey(t); let m = null;
    if (k && keyed.has(k)) { m = keyed.get(k); keyed.delete(k); } else if (!k && cur && !morphKey(cur) && sameKind(cur, t)) m = cur;
    if (m && !sameKind(m, t)) m = null;
    if (m) { if (m === cur) cur = cur.nextSibling; else from.insertBefore(m, cur); morphNode(m, t); } else from.insertBefore(t, cur);
  }
  while (cur) { const nx = cur.nextSibling; from.removeChild(cur); cur = nx; }
}

/* ------------------------------------------------------------------ fenêtre */
const TABS = [["voyage", "Voyage"], ["explorer", "Explorer"], ["scenes", "Scènes"], ["tables", "Tables"], ["conseils", "Conseils"]];

class RencontresApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-rencontres", classes: ["fl-rencontres"], tag: "div", window: { title: "Voyage, exploration et rencontres", icon: "fa-solid fa-compass", resizable: true }, position: { width: 940, height: 760 } };
  tab = "voyage";
  terrain = "plaine";
  avecLieu = true;      // chercher un lieu (décoché quand on reprend un chemin déjà suivi)
  resultats = null;     // ce qu'a donné le dernier hexagone
  nuit = false;
  carnet = [];          // les derniers tirages de la séance
  scene = null;
  filtre = "";
  q = "";
  tires = {};           // tables d'une scène : "num.i" -> valeur tirée

  async _renderHTML() {
    if (!CHARGE) await charger();
    if (!this._repris) { this._repris = true; this.#reprendre(); }
    if (!DATA && this.tab !== "voyage") this.tab = "explorer"; // sans contenu privé : le voyage, et une page d'explication
    const nav = (DATA ? TABS : TABS.slice(0, 2)).map(([id, l]) => `<a class="flrc-tab${this.tab === id ? " active" : ""}" data-tab="${id}"><span>${l}</span></a>`).join("");
    const recherche = this.tab === "scenes" ? `<input type="search" class="flrc-search" data-q placeholder="Chercher une scène…" value="${esc(this.q)}">` : "";
    const body = { voyage: () => this.#voyage(), explorer: () => (DATA ? this.#explorer() : this.#vide()), scenes: () => this.#scenes(), tables: () => this.#tables(), conseils: () => this.#conseils() }[this.tab]();
    return `<nav class="flrc-nav">${nav}${recherche}</nav><section class="flrc-body">${body}</section>`;
  }
  _replaceHTML(html, content) {
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    const cle = `${this.tab}|${this.scene}`, avant = this._last;
    morphChildren(content, tpl.content);
    if (avant !== cle) content.querySelector(".flrc-detail")?.scrollTo?.(0, 0);
    if (avant?.split("|")[0] !== this.tab) { const b = content.querySelector(".flrc-body"); b?.classList.remove("flrc-enter"); void b?.offsetWidth; b?.classList.add("flrc-enter"); }
    this._last = cle;
  }
  _onRender() {
    const el = this.element; if (el.dataset.flxBound) return; el.dataset.flxBound = "1";
    el.addEventListener("click", (ev) => { this.#click(ev).catch((e) => { console.error(e); ui.notifications.error("Exploration et rencontres : une erreur est survenue (voir la console F12)."); }); });
    el.addEventListener("input", (ev) => { if (ev.target.matches("[data-q]")) { this.q = ev.target.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 200); } });
    el.addEventListener("change", (ev) => {
      if (this.tab === "voyage") return changeVoyage(ev, this.#contexte());
      if (ev.target.matches("[data-filtre]")) { this.filtre = ev.target.value; this.render(); }
      if (ev.target.matches("[data-lieu]")) { this.avecLieu = ev.target.checked; this.#retenir(); this.render(); }
    });
  }
  #vide() {
    return `<div class="flrc-empty"><img class="flrc-raven" src="${SYS_ART}/ravens/raven4.webp" alt=""><h2>Aucun contenu</h2>
      <p>Ce module ne contient aucun texte des livres. Activez le module privé <b>${PRIVE}</b> dans ce monde, puis rouvrez cette fenêtre.</p>
      <button type="button" class="flrc-official" data-act="recharger"><i class="fa-solid fa-rotate"></i> Réessayer</button></div>`;
  }
  #choixTerrain(large = false) {
    return `<div class="flrc-terrains${large ? " flrc-ligne-t" : ""}">${(DATA?.terrains ?? TERRAINS).map((t) => `<button type="button" class="flrc-terrain${this.terrain === t.id ? " active" : ""}" data-terrain="${t.id}"><i class="fa-solid ${ICONES[t.id] ?? "fa-map"}"></i>${esc(t.nom)}</button>`).join("")}</div>`;
  }

  /* ---------------- voyage : la journée, Quart par Quart (voyage.mjs) */
  #voyage() {
    return voyageHTML({ terrainId: this.terrain, choix: this.#choixTerrain(), contenu: !!DATA, resultats: DATA && this.resultats?.length ? this.resultats.map((r, i) => this.#resultat(r, i)).join("") : "" });
  }
  #contexte() {
    return { terrainId: this.terrain, render: () => this.render(), vider: () => { this.resultats = null; this.#retenir(); },
      tirer: (quoi) => {
        const t = terrain(this.terrain); if (!t) return { texte: "", rencontre: "", danger: false };
        const res = explorer(t, quoi), danger = res.some((r) => r.type === "monstre" || r.type === "brume");
        this.nuit = !quoi.lieu; this.resultats = res; this.#noter(res, false); return { texte: res.map(texteResultat).join(" · "), rencontre: res.filter((r) => r.type !== "lieu").map(texteResultat).join(" · "), danger };
      } };
  }

  /* ---------------- explorer */
  #explorer() {
    const t = terrain(this.terrain);
    const carnet = this.carnet.length ? `<h4>Les derniers tirages</h4><ul class="flrc-liste flrc-journal">${this.carnet.map((c) => `<li><span>${esc(c)}</span></li>`).join("")}</ul>` : "";
    const res = this.resultats;
    const detail = res ? `<h2>${esc(t.nom)}</h2><p class="flrc-sub">${this.nuit ? "Une nuit au camp" : "Ce que le groupe trouve ici"}</p>${res.map((r, i) => this.#resultat(r, i)).join("")}
        <p class="flrc-center"><button type="button" class="flrc-small" data-act="chat"><i class="fa-solid fa-comment"></i> Garder une trace dans le chat (MJ seul)</button></p>`
      : `<div class="flrc-accueil"><h2>Sur les routes du Corvan</h2><p class="flrc-sub">Neuf terrains, ${DATA.scenes.length} scènes</p>
          <p>Choisissez le terrain de l'hexagone, puis entrez-y. Le module tire le lieu à découvrir et la rencontre éventuelle : des gens, un monstre, ou une scène toute prête. Rien n'est montré aux joueurs tant que vous ne le décidez pas.</p></div>`;
    return `<div class="flrc-split"><div class="flrc-gauche"><h3>Le terrain</h3>${this.#choixTerrain()}
      <label class="flrc-check"><input type="checkbox" data-lieu ${this.avecLieu ? "checked" : ""}><span>Chercher un lieu <span class="flrc-hint">(à décocher si le groupe reprend un chemin déjà suivi)</span></span></label>
      <div class="flrc-actions"><button type="button" class="flrc-official" data-act="entrer"><i class="fa-solid fa-dice"></i> Entrer dans l'hexagone</button>
        <button type="button" data-act="nuit"><i class="fa-solid fa-campground"></i> Une nuit au camp</button></div>
      <h4>Tirer une seule chose</h4><div class="flrc-buttons">
        <button type="button" class="flrc-small" data-seul="lieu">Lieu</button><button type="button" class="flrc-small" data-seul="gens">Gens</button>
        <button type="button" class="flrc-small" data-seul="monstre">Monstre</button><button type="button" class="flrc-small" data-seul="scene">Scène</button></div>${carnet}</div>
      <div class="flrc-detail">${detail}</div></div>`;
  }
  #resultat(r, i) {
    const relance = ["lieu", "gens", "monstre", "scene"].includes(r.type) ? `<a class="flrc-relancer flrc-relance" data-relance="${i}" title="Relancer"><i class="fa-solid fa-dice"></i></a>` : "";
    const carte = (titre, corps) => `<div class="flrc-card flrc-resultat"><h3>${titre}</h3>${relance}${corps}${r.d ? `<p class="flrc-hint flrc-center">D66 : ${esc(r.via ? `${r.via.join(" · ")} → ${r.d}` : r.d)}</p>` : ""}</div>`;
    const btn = (attr, ic, txt, cl = "") => `<button type="button" class="flrc-small ${cl}" ${attr}><i class="fa-solid ${ic}"></i> ${txt}</button>`;
    switch (r.type) {
      case "lieu": {
        if (!r.valeur) return carte("Un lieu ?", `<p class="flrc-valeur flrc-rien">Rien de particulier</p>`);
        const village = r.valeur === "Village" && globalThis.FLVillages?.open;
        const chateau = r.valeur === "Château" && globalThis.FLChateaux?.open;
        return carte("Un lieu", `<p class="flrc-valeur">${esc(r.valeur)}</p><div class="flrc-buttons">${chateau ? btn(`data-act="chateau"`, "fa-chess-rook", "Ouvrir Châteaux et forteresses") : village ? btn(`data-act="village"`, "fa-house-chimney", "Ouvrir Villages et comptoirs") : `<span class="flrc-hint">${r.valeur === "Village" ? "Guide du MJ, p. 168" : r.valeur === "Donjon" ? "Guide du MJ, p. 172" : "Guide du MJ, p. 178"}</span>`}</div>`);
      }
      case "monstre":
        return carte("Un monstre", `<p class="flrc-valeur">${esc(r.valeur)}</p><p class="flrc-sub">${esc(DATA.creatures[r.valeur]?.livre)}</p><div class="flrc-buttons">${btn(`data-fiche="${esc(r.valeur)}"`, "fa-skull", "Ouvrir la fiche")}${globalThis.FLDanger?.open ? btn(`data-danger="${esc(r.valeur)}"`, "fa-skull-crossbones", "Estimer le danger") : ""}</div>`);
      case "gens": {
        const s = sceneNum(r.scene);
        return carte("Des gens", `<div class="flrc-gens">${ligne("Qui ?", `<b>${esc(maj(r.qui))}</b>`)}${ligne("Que font-ils ?", esc(maj(r.quoi)))}${ligne("Dans quel but ?", esc(maj(r.but)))}</div>
          <div class="flrc-buttons">${btn(`data-melange="${i}"`, "fa-shuffle", "Mélanger (trois jets)")}</div>
          ${s ? `<p class="flrc-center" style="margin-top:12px"><i>Ou bien, une scène toute prête :</i></p><p class="flrc-center"><a data-ouvrir="${s.num}"><b>${s.num}. ${esc(s.titre)}</b></a> <a class="flrc-relancer" data-autre="${i}" title="Une autre scène"><i class="fa-solid fa-dice"></i></a></p>` : ""}`);
      }
      case "scene": { const s = sceneNum(r.num); return carte("Une scène", `<p class="flrc-valeur">${esc(s.titre)}</p><p class="flrc-center"><i>${esc(s.scene)}</i></p><div class="flrc-buttons">${btn(`data-ouvrir="${s.num}"`, "fa-book-open", "Ouvrir la scène", "flrc-official")}</div>`); }
      case "brume": return carte("Rencontre", `<p class="flrc-valeur">La Brume Écarlate</p><p class="flrc-center">Jouez-la selon le Guide du MJ. Si elle a quitté votre campagne, il ne se passe rien.</p>`);
      default: return carte("Rencontre", `<p class="flrc-valeur flrc-rien">Pas de rencontre</p>`);
    }
  }
  #noter(res, nuit = false) { this.carnet = [`${terrain(this.terrain).nom}${nuit ? ", la nuit" : ""} : ${res.map(texteResultat).join(" · ")}`, ...this.carnet].slice(0, 8); this.#retenir(); }
  /** Le terrain et les derniers tirages reviennent après un rechargement de la page (sur ce poste seulement). */
  #retenir() { game.settings.set(MOD, "reprise", { terrain: this.terrain, avecLieu: this.avecLieu, resultats: this.resultats, nuit: this.nuit, carnet: this.carnet }); }
  #reprendre() {
    const r = game.settings.get(MOD, "reprise") ?? {}; if (!(DATA?.terrains ?? TERRAINS).some((t) => t.id === r.terrain)) return;
    Object.assign(this, { terrain: r.terrain, avecLieu: r.avecLieu !== false, nuit: !!r.nuit, carnet: r.carnet ?? [] });
    // une scène du contenu privé peut avoir changé de numéro : on ne reprend que ce qui existe encore
    this.resultats = DATA && r.resultats?.every((x) => (x.type !== "scene" || sceneNum(x.num)) && (x.type !== "gens" || !x.scene || sceneNum(x.scene))) ? r.resultats : null;
  }

  /* ---------------- scènes */
  #listeScenes() {
    const q = norm(this.q);
    return DATA.scenes.filter((s) => (!this.filtre || s.terrains.includes(this.filtre)) && (!q || norm(`${s.num} ${s.titre} ${s.scene} ${s.mj.join(" ")} ${s.creatures.join(" ")}`).includes(q)));
  }
  #scenes() {
    const liste = this.#listeScenes(), s = sceneNum(this.scene), vues = new Set(jouees());
    const items = liste.map((x) => `<li class="${this.scene === x.num ? "sel" : ""}${vues.has(x.num) ? " flrc-jouee" : ""}" data-scene="${x.num}" data-k="s:${x.num}"><span><b>${x.num}.</b> ${esc(x.titre)}</span>${vues.has(x.num) ? `<span class="flrc-tag">jouée</span>` : ""}</li>`).join("") || `<li class="flrc-rien">Aucune scène ne correspond.</li>`;
    const tires = Object.fromEntries((s?.tables ?? []).map((_, i) => [i, this.tires[`${s.num}.${i}`]]));
    const detail = s ? `<div class="flrc-buttons flrc-haut"><button type="button" data-act="journal"><i class="fa-solid fa-book"></i> En faire un journal</button>
        <button type="button" data-act="jouee"><i class="fa-solid ${vues.has(s.num) ? "fa-rotate-left" : "fa-check"}"></i> ${vues.has(s.num) ? "Pas encore jouée" : "Marquer comme jouée"}</button></div>${sceneHTML(s, { outils: true, tires })}`
      : `<div class="flrc-accueil"><h2>${DATA.scenes.length} scènes</h2><p class="flrc-sub">Des rencontres prêtes à jouer</p>
        <p>Chaque scène commence par un texte à lire aux joueurs, puis dit ce que le MJ doit savoir, les jets à faire et comment aller plus loin.</p>
        <p class="flrc-center"><button type="button" class="flrc-official" data-act="hasard"><i class="fa-solid fa-dice"></i> Une scène au hasard</button></p></div>`;
    return `<div class="flrc-split"><div class="flrc-gauche"><div class="flrc-selects" style="grid-template-columns:1fr"><select data-filtre><option value="">Tous les terrains</option>${DATA.terrains.map((t) => `<option value="${t.id}" ${this.filtre === t.id ? "selected" : ""}>${esc(t.nom)}</option>`).join("")}</select></div>
      <p class="flrc-hint flrc-center">${liste.length} scène${liste.length > 1 ? "s" : ""}</p><ul class="flrc-liste">${items}</ul>
      <p class="flrc-center"><button type="button" class="flrc-small" data-act="hasard"><i class="fa-solid fa-dice"></i> Au hasard</button></p></div><div class="flrc-detail">${detail}</div></div>`;
  }

  /* ---------------- tables */
  #tables() {
    const t = terrain(this.terrain);
    const table = (titre, l, f, cl = "") => `<div class="${cl}"><h4>${titre}</h4><table class="flrc-table"><tbody>${l.map(f).join("")}</tbody></table></div>`;
    const l3 = (f) => ([a, b, v]) => `<tr><td class="flrc-plage">${plage(a, b)}</td><td>${f(v)}</td></tr>`;
    return `<div class="flrc-scroll">${this.#choixTerrain(true)}<h2>${esc(t.nom)}</h2><p class="flrc-sub">Toutes les tables se lisent avec un D66</p><div class="flrc-tables">
      <div>${table("Lieux", t.lieux, l3((v) => esc(v || "Aucun")))}${table("Rencontres possibles", t.possibles, l3((v) => esc(LIB_POSSIBLE[v])))}</div>
      ${table("Monstres", t.monstres, l3((v) => `<a data-fiche="${esc(v)}">${esc(v)}</a>`))}
      <div class="flrc-large"><h4>Des gens sur la route</h4><table class="flrc-table"><thead><tr><th>D66</th><th>Qui</th><th>Action</th><th>But</th></tr></thead><tbody>${t.gens.map(([n, a, b, c]) => `<tr><td class="flrc-plage">${n}</td><td>${esc(maj(a))}</td><td>${esc(maj(b))}</td><td>${esc(maj(c))}</td></tr>`).join("")}</tbody></table></div>
      ${table("Scènes", t.scenes, ([n, s]) => `<tr><td class="flrc-plage">${n}</td><td><a data-ouvrir="${s}">${s}. ${esc(sceneNum(s)?.titre)}</a></td></tr>`, "flrc-large")}</div></div>`;
  }

  /* ---------------- conseils */
  #conseils() {
    return `<div class="flrc-scroll"><div class="flrc-aide"><h2>Voyager</h2><p class="flrc-sub">Conseils au MJ</p>
      ${DATA.conseils.map((c) => `<h4>${esc(c.titre)}</h4>${c.p.map((p) => `<p>${esc(p)}</p>`).join("")}`).join("")}
      <h4>Ce module</h4><ul class="flrc-pistes">
        <li><b>Voyage</b> : une journée de route, Quart par Quart. Dites qui fait quoi, entrez dans un hexagone, demandez les jets dans le chat, puis « Finir le Quart » fait avancer le temps. Les jets lancés depuis les fiches sont notés tout seuls. Au matin, le bilan dit qui n'a pas dormi, mangé ou bu, et s'écrit d'un clic dans le journal de groupe, sans rien dévoiler. <b>Repas du groupe</b> lance tous les dés de Ressource d'un coup, en commençant par les lots frais. <b>Jet de froid</b> demande Endurance à chacun. Une erreur ? <b>Annuler</b> remet les fiches, l'heure et la journée comme avant.</li>
        <li><b>Explorer</b> : choisissez le terrain et entrez dans l'hexagone. Le petit dé d'une carte relance ce résultat seul.</li>
        <li><b>Scènes</b> : « Lire aux joueurs » envoie le texte d'ambiance dans le chat. « En faire un journal » crée une page pour vous et une page pour eux ; le nom du journal ne trahit rien.</li>
        <li><b>Fiches</b> : les boutons à tête de mort cherchent la créature dans votre monde, puis dans vos compendiums. Les PNJ propres à une scène ont un bouton pour créer leur fiche. « Estimer le danger » ouvre Le Danger avec la créature déjà choisie et le combat simulé contre votre groupe.</li>
        <li><b>Raccourci</b> : Alt+E (⌥+E sur Mac). La fenêtre est aussi dans la Maison et dans les outils des notes.</li></ul>
      ${DATA.errata?.length ? `<h4>Corrections apportées au livre</h4><ul class="flrc-pistes">${DATA.errata.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div></div>`;
  }

  /* ---------------- actions */
  montrer(num) { this.tab = "scenes"; this.scene = Number(num); this.filtre = ""; this.q = ""; return this.render(); }
  #seul(type, t) { return type === "lieu" ? tirerLieu(t) : type === "monstre" ? tirerMonstre(t) : type === "gens" ? tirerGens(t) : { type: "scene", num: tirerScene(t).num }; }
  async #click(ev) {
    if (this.tab === "voyage" && await clicVoyage(ev, this.#contexte())) return;
    const a = ev.target.closest("[data-tab],[data-act],[data-terrain],[data-seul],[data-relance],[data-melange],[data-autre],[data-ouvrir],[data-fiche],[data-pnj],[data-table],[data-scene],[data-danger]");
    if (!a) return;
    const D = a.dataset, t = terrain(this.terrain), s = sceneNum(this.scene);
    if (D.tab) { this.tab = D.tab; return this.render(); }
    if (D.terrain) { if (this.terrain !== D.terrain) { this.terrain = D.terrain; this.resultats = null; this.#retenir(); } return this.render(); }
    if (D.seul) { this.resultats = [this.#seul(D.seul, t)]; this.nuit = false; this.#noter(this.resultats); return this.render(); }
    if (D.relance != null) { const r = this.resultats[D.relance]; this.resultats[D.relance] = r.type === "scene" ? { type: "scene", num: tirerScene(t, r.num).num } : this.#seul(r.type, t); this.#retenir(); return this.render(); }
    if (D.melange != null) { this.resultats[D.melange] = { ...tirerGens(t, true), scene: this.resultats[D.melange].scene }; this.#retenir(); return this.render(); }
    if (D.autre != null) { const r = this.resultats[D.autre]; r.scene = tirerScene(t, r.scene)?.num ?? r.scene; this.#retenir(); return this.render(); }
    if (D.ouvrir) return this.montrer(D.ouvrir);
    if (D.fiche) return ouvrirFiche(D.fiche);
    if (D.danger) return estimerDanger([D.danger]);
    if (D.scene) { this.scene = Number(D.scene); return this.render(); }
    if (D.pnj != null) return s && creerPNJ(s, Number(D.pnj));
    if (D.table != null) { const d = d66(), tb = s?.tables[D.table]; if (!tb) return; const v = lire(tb.lignes, d); this.tires[`${s.num}.${D.table}`] = v; this.render(); return auChat(tb.titre, `<p>D66 : ${d}</p><p><b>${esc(v)}</b></p>`, { mj: true }); }
    switch (D.act) {
      case "recharger": CHARGE = false; return this.render();
      case "entrer": case "nuit": this.nuit = D.act === "nuit"; this.resultats = explorer(t, { lieu: this.avecLieu, nuit: this.nuit }); this.#noter(this.resultats, this.nuit); return this.render();
      case "chat": return auChat(`${t.nom}${this.nuit ? ", la nuit" : ""}`, this.resultats.map((r) => `<p>${esc(texteResultat(r))}</p>${r.type === "gens" && r.scene ? `<p><i>Ou la scène ${r.scene} : ${esc(sceneNum(r.scene).titre)}</i></p>` : ""}`).join(""), { mj: true });
      case "village": return globalThis.FLVillages?.open?.();
      case "chateau": return globalThis.FLChateaux?.open?.();
      case "danger-scene": return s && estimerDanger(s.creatures);
      case "hasard": { const l = this.#listeScenes().filter((x) => x.num !== this.scene), n = l.filter((x) => !estJouee(x.num)); const c = auHasard(n.length ? n : l); if (c) this.scene = c.num; return this.render(); }
      case "journal": return s && journalScene(s);
      case "jouee": if (s) await basculerJouee(s.num); return this.render();
      case "lire": return s && auChat("En chemin", `<p><i>${esc(s.scene)}</i></p>`);
    }
  }
}

/* ------------------------------------------------------------------ journaux créés avant la version 1.1 */
/** Chaque module a maintenant ses propres noms de styles (ils se mélangeaient avec ceux d'autres modules) : on les corrige une fois dans nos journaux. */
async function moderniser() {
  if (!game.users.activeGM?.isSelf) return;
  for (const j of game.journal) {
    if (!j.flags?.[MOD]) continue;
    const maj = j.pages.filter((p) => /\bflx-[a-z]/.test(p.text?.content ?? "")).map((p) => ({ _id: p.id, "text.content": p.text.content.replace(/\bflx-(?=[a-z])/g, "flrc-") }));
    if (maj.length) await j.updateEmbeddedDocuments("JournalEntryPage", maj).catch((e) => console.warn(`${MOD} | journal non mis à jour`, j.name, e));
  }
}

/* ------------------------------------------------------------------ ouverture, raccourci, bouton */
let app = null;
function open(num) {
  if (!game.user.isGM) return ui.notifications.warn("L'exploration et les rencontres sont réservées au MJ.");
  app ??= new RencontresApp();
  if (Number.isInteger(num)) { app.tab = "scenes"; app.scene = num; }
  return app.render({ force: true });
}
Hooks.once("init", () => {
  let attente = null; // plusieurs changements d'un coup : un seul rendu
  inscrireVoyage(() => { if (app?.rendered && app.tab === "voyage") { clearTimeout(attente); attente = setTimeout(() => app.rendered && app.render(), 60); } });
  game.settings.register(MOD, "reprise", { scope: "client", config: false, type: Object, default: {} });
  game.settings.register(MOD, "jouees", { scope: "world", config: false, type: Array, default: [] });
  game.keybindings.register(MOD, "open", { name: "Ouvrir Exploration et rencontres", editable: [{ key: "KeyE", modifiers: ["Alt"] }], restricted: true, onDown: () => { open(); return true; } });
});
Hooks.once("ready", () => { globalThis.FLRencontres = { open, scenes: () => DATA?.scenes ?? [], terrains: () => DATA?.terrains ?? [] }; return moderniser(); });
Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const notes = controls.notes ?? controls.journal; if (!notes?.tools) return;
  notes.tools["fl-rencontres"] = { name: "fl-rencontres", title: "Voyage, exploration et rencontres (Alt/⌥+E)", icon: "fa-solid fa-compass", button: true, onChange: () => open(), order: 103 };
});
