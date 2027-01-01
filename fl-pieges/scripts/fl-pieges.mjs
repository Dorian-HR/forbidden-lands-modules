// Forbidden Lands – Pièges et énigmes
// Énigmes toutes prêtes, devinettes et secrets, à feuilleter, montrer aux joueurs ou mettre en journal.
// Aucun texte des livres dans ce module : tout le contenu vient du module privé « fl-pieges-prive ».
const MOD = "fl-pieges";
const PRIVE = "fl-pieges-prive";
const SYS_ART = "systems/forbidden-lands/assets/journal-art";
const DOSSIER = "Pièges et énigmes";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
const lignes = (t) => esc(t).replace(/\n/g, "<br>");

/* ------------------------------------------------------------------ données du module privé */
let DATA = null, PIEGES = null, CHARGE = false;
async function charger() {
  CHARGE = true;
  if (!game.modules.get(PRIVE)?.active) { DATA = null; PIEGES = null; return; }
  const lire = async (f) => { try { const r = await fetch(`modules/${PRIVE}/donnees/${f}`, { cache: "no-cache" }); return r.ok ? await r.json() : null; } catch (e) { console.warn("fl-pieges | contenu privé illisible", f, e); return null; } };
  const [d, p] = await Promise.all([lire("enigmes.json"), lire("pieges.json")]);
  DATA = d?.format === "fl-pieges-enigmes" ? d : null;
  PIEGES = p?.format === "fl-pieges-pieges" ? p : null;
}

const LIEUX = { petit: "petite salle", grand: "grande salle", couloir: "couloir" };
const DIFF = { 1: "facile", 2: "moyenne", 3: "difficile" };

/* ------------------------------------------------------------------ rendu d'une énigme */
function schemaHTML(id) {
  const s = DATA?.schemas?.[id]; if (!s) return "";
  return `<figure class="flp-schema">${s}<figcaption>Schéma</figcaption></figure>`;
}
/** Pour un journal : le schéma en image (les journaux n'acceptent pas le SVG brut). */
function schemaImg(id) {
  const s = DATA?.schemas?.[id]; if (!s) return "";
  return `<p style="text-align:center"><img src="data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(s)))}" style="max-width:420px;border:0"></p>`;
}
function tableHTML(t) {
  if (!t) return "";
  return `<table class="flp-table"><thead><tr>${t.colonnes.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${t.lignes.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
function enigmeHTML(e, { outils = false, journal = false } = {}) {
  const tags = [...e.lieux.map((l) => LIEUX[l]), `difficulté ${DIFF[e.difficulte]}`].map((t) => `<span class="flp-tag">${esc(t)}</span>`).join(" ");
  const sec = (titre, corps, k) => corps ? `<section class="flp-section"${k ? ` data-k="${k}"` : ""}><h2>${esc(titre)}</h2>${corps}</section>` : "";
  const ps = (l) => (l ?? []).map((p) => `<p>${esc(p)}</p>`).join("");
  const aide = e.aide ? `<div class="flp-aide-joueurs"><h3>${esc(e.aide.titre)}</h3><p>${lignes(e.aide.texte)}</p>
      ${outils ? `<p class="flp-center"><button type="button" class="flp-small" data-act="montrer-aide"><i class="fa-solid fa-eye"></i> Montrer aux joueurs</button></p>` : ""}</div>` : "";
  const indices = (e.indices ?? []).map((i) => `<li><b>${esc(i.competence)}.</b> ${esc(i.texte)}${outils ? ` <a class="flp-mini" data-indice="${esc(i.competence)}" title="Envoyer l'indice aux joueurs"><i class="fa-solid fa-comment"></i></a>` : ""}</li>`).join("");
  const variantes = (e.variantes ?? []).map((v) => `<li><b>${esc(v.titre)}.</b> ${esc(v.texte)}</li>`).join("");
  return `<div class="flp-fiche">
    <header class="flp-tete"><h1>${esc(e.titre)}</h1><p class="flp-soustitre">Énigme n<sup>o</sup> ${e.num}</p></header>
    <p class="flp-center">${tags}</p>
    <p class="flp-resume">${esc(e.resume)}</p>
    ${e.scene ? `<div class="flp-scene"><p>${esc(e.scene)}</p>${outils ? `<p class="flp-center"><button type="button" class="flp-small" data-act="lire-scene"><i class="fa-solid fa-book-open"></i> Lire aux joueurs</button></p>` : ""}</div>` : ""}
    ${sec("Pour le MJ", ps(e.mj))}
    ${aide}
    ${tableHTML(e.table)}
    ${e.schema ? (journal ? schemaImg(e.schema) : schemaHTML(e.schema)) : ""}
    ${sec("La solution", ps(e.solution), "sol")}
    ${indices ? sec("Indices", `<ul class="flp-pistes">${indices}</ul><p class="flp-hint">Un jet réussi donne l'indice ; il ne donne jamais la réponse.</p>`) : ""}
    ${e.risques ? sec("Danger", `<p>${esc(e.risques)}</p>`) : ""}
    ${variantes ? sec("Pour aller plus loin", `<ul class="flp-pistes">${variantes}</ul>`) : ""}
    <p class="flp-hint flp-center">D'après « ${esc(e.original)} » (Treacherous Traps), adapté au Corvan.</p>
  </div>`;
}

/* ------------------------------------------------------------------ rendu d'un piège */
const DANGER_NOMS = ["", "gênant", "modéré", "dangereux", "périlleux", "mortel"];
const RANG_NOMS = ["", "I", "II", "III", "IV", "V"];
const LIEUX_P = { couloir: "couloir", porte: "porte", salle: "salle", coffre: "coffre", objet: "objet", autel: "autel", escalier: "escalier" };
/** Les attaques écrites dans le texte d'un piège : « attaque à 7 dés, dégâts 2 ». */
const attaquesTexte = (t) => [...`${t ?? ""}`.matchAll(/attaque à (\d+) dés, dégâts (\d+)([^.;,]*)/g)].map((x) => ({ des: Number(x[1]), degats: Number(x[2]), genre: x[3].replace(/\(.*\)/, "").trim(), nue: /ne protège pas/.test(x[3]) }));
const textesPiege = (p) => p.complexe ? [...p.elements.map((e) => e.texte), ...p.evolution.map((x) => x.texte), ...p.constant.map((x) => x.texte)] : [p.effet];
const attaquesDe = (p) => textesPiege(p).flatMap(attaquesTexte);
const CARTES = (l) => l.length > 1 ? `les cartes ${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : `la carte ${l[0]}`;
function piegeHTML(p, { outils = false, round = 0 } = {}) {
  const tags = [`rang ${RANG_NOMS[p.rang]}`, DANGER_NOMS[p.danger], p.complexe ? "complexe" : null, p.type, p.but].filter(Boolean).map((t) => `<span class="flp-tag">${esc(t)}</span>`).join(" ");
  const ligne = (t, v, k) => `<div class="flp-ligne"${k ? ` data-k="${k}"` : ""}><div class="flp-lib">${esc(t)}</div><div class="flp-val">${v}</div></div>`;
  let n = 0;
  const avecBoutons = (t) => { const att = attaquesTexte(t); const b = outils && att.length ? `<p>${att.map((a) => `<button type="button" class="flp-small" data-attaque="${n++}"><i class="fa-solid fa-dice"></i> Lancer l'attaque (${a.des} dés)</button>`).join(" ")}</p>` : (n += att.length, ""); return `${esc(t)}${b}`; };
  const tete = `<header class="flp-tete"><h1>${esc(p.titre)}</h1><p class="flp-soustitre">Piège ${p.complexe ? "complexe, " : ""}${p.genere ? "tiré au hasard, " : ""}${esc(DANGER_NOMS[p.danger])}</p></header>
    <p class="flp-center">${tags}</p>
    ${p.genere ? "" : `<div class="flp-scene"><p>${esc(p.description)}</p>`}${p.genere ? "" : outils ? `<p class="flp-center"><button type="button" class="flp-small" data-act="lire-piege"><i class="fa-solid fa-book-open"></i> Lire aux joueurs</button></p></div>` : "</div>"}`;
  const pied = p.genere ? `<p class="flp-hint flp-center">Piège tiré du générateur : à vous de dire ce que voient les personnages, et pourquoi il est là.</p>` : `<p class="flp-hint flp-center">D'après « ${esc(p.original)} » (Treacherous Traps), adapté au Corvan.</p>`;
  if (!p.complexe) return `<div class="flp-fiche">${tete}
    <section class="flp-section">
      ${ligne("Déclencheur", esc(p.declencheur))}
      ${ligne("Effet", avecBoutons(p.effet))}
      ${ligne("Repérer", esc(p.reperer))}
      ${ligne("Désamorcer", esc(p.desamorcer))}
      ${p.magie ? ligne("Magie", esc(p.magie)) : ""}
      ${p.ou ? ligne("Où le placer", esc(p.ou)) : ""}
      ${p.note ? ligne("Note", esc(p.note)) : ""}
    </section>${pied}</div>`;
  const bloc = (titre, l, f) => l.length ? `<h3 class="flp-h3">${titre}</h3><section class="flp-section">${l.map(f).join("")}</section>` : "";
  const suivi = outils ? `<div class="flp-round"><span>${round ? `Round ${round}` : "Pas encore déclenché"}</span>
      <button type="button" class="flp-small" data-act="round-suivant"><i class="fa-solid fa-forward-step"></i> ${round ? "Round suivant" : "Déclencher (round 1)"}</button>
      ${round ? `<button type="button" class="flp-small" data-act="round-zero"><i class="fa-solid fa-rotate-left"></i> Réarmer</button>` : ""}</div>` : "";
  return `<div class="flp-fiche">${tete}
    <section class="flp-section">
      ${ligne("Déclencheur", esc(p.declencheur))}
      ${p.magie ? ligne("Magie", esc(p.magie)) : ""}
      ${p.ou ? ligne("Où le placer", esc(p.ou)) : ""}
      ${ligne("Quand il agit", `Chaque round, sur ${CARTES(p.cartes)}, avant ou après les personnages selon leurs cartes d'initiative.`)}
    </section>${suivi}
    ${bloc("Éléments actifs", p.elements, (e) => ligne(`${e.nom} · carte ${e.carte}`, `${e.une_fois ? "<i>Au premier round seulement.</i> " : ""}${avecBoutons(e.texte)}`, ""))}
    ${bloc("Évolution", p.evolution, (x) => ligne(x.nom, avecBoutons(x.texte)))}
    ${bloc("Effets permanents", p.constant, (x) => ligne(x.nom, avecBoutons(x.texte)))}
    ${bloc("Parades", p.parades, (x) => ligne(x.nom, esc(x.texte)))}
    ${p.note ? `<section class="flp-section">${ligne("Note", esc(p.note))}</section>` : ""}${pied}</div>`;
}
/** Ce que fait un piège complexe au round n, dans l'ordre de ses cartes. */
function roundHTML(p, n) {
  const actifs = p.elements.filter((e) => n === 1 || !e.une_fois).sort((a, b) => a.carte - b.carte);
  return `<p><b>Round ${n}</b></p>${actifs.map((e) => `<p><b>Carte ${e.carte} · ${esc(e.nom)}</b> : ${esc(e.texte)}</p>`).join("")}
    ${n > 1 && p.evolution.length ? `<p><i>Évolution : ${p.evolution.map((x) => esc(x.texte)).join(" ")}</i></p>` : ""}
    ${p.constant.length ? `<p><i>À la fin de son tour : ${p.constant.map((x) => esc(x.texte)).join(" ")}</i></p>` : ""}`;
}
/** Ce que montre et fait une attaque selon son genre (« perforant », « feu », « Esprit »…) : effet, son, blessure critique. */
const GENRES_ATTAQUE = [
  [/esprit|mental/i, "Combat.peur", "peur", "other"], [/feu|flamm/i, "Magie.explosion", "feu", "other"], [/foudre|tonnerre|[ée]lectr/i, "Magie.foudre", "foudre", "other"],
  [/acide|poison|gaz/i, "Magie.venin", "poison", "other"], [/froid|glace/i, "Magie.givre", "glace", "other"], [/n[ée]crotique|mort/i, "Magie.mains", "ombre", "other"],
  [/perforant/i, "Combat.estoc", "chair", "stab"], [/tranchant/i, "Combat.taille", "lame", "slash"], [/contondant/i, "Combat.choc", "choc", "blunt"], [/magi/i, "Magie.runes", "magie", "other"]
];
const genreDe = (a) => GENRES_ATTAQUE.find(([re]) => re.test(a.genre)) ?? [null, "Combat.choc", "choc", "other"];
let astuceCible = false;
/**
 * Le piège attaque : dés de base, chaque 6 est un succès ; un succès = les dégâts, chaque succès de plus +1.
 * Jetons ciblés : un jet par cible, et (avec Combat automatisé) l'armure et les dégâts se règlent tout seuls.
 */
async function lancerAttaque(p, a) {
  const cibles = [...(game.user.targets ?? [])].filter((t) => t.actor);
  if (!cibles.length) {
    if (!astuceCible) { astuceCible = true; ui.notifications.info("Astuce : ciblez d'abord les victimes (touche T), et le piège les frappe directement."); }
    return jetAttaque(p, a);
  }
  for (const t of cibles) await jetAttaque(p, a, t);
}
async function jetAttaque(p, a, cible = null) {
  const r = await new Roll(`${a.des}d6`).evaluate();
  const des = r.dice[0]?.results?.map((x) => x.result) ?? [];
  const s = des.filter((x) => x === 6).length;
  const deg = s ? a.degats + s - 1 : 0;
  const faces = des.map((x) => `<span class="flp-de${x === 6 ? " flp-six" : ""}">${x}</span>`).join("");
  const [, effet, son, crit] = genreDe(a);
  const contenu = `<div class="flp-chat"><h3>${esc(p.titre)}</h3>${cible ? `<p>Contre <b>${esc(cible.name)}</b></p>` : ""}<p class="flp-des">${faces}</p>
    <p>${s ? `<b>${s} succès : ${deg} point${deg > 1 ? "s" : ""} de dégâts</b>${a.genre ? ` (${esc(a.genre)})` : ""}. ${a.nue ? "L'armure ne protège pas." : "L'armure peut en arrêter une partie."}` : "<b>Aucun succès : le piège manque sa cible.</b>"}</p></div>`;
  if (cible && s) globalThis.FLEffets?.surJeton?.(effet, cible, son);
  if (cible && globalThis.flCombat?.attaquePiege) {
    const fait = await globalThis.flCombat.attaquePiege({ nom: p.titre, roll: r, contenu, cible, degats: a.degats, crit, sansArmure: a.nue, attribut: /esprit|mental/i.test(a.genre) ? "wits" : "strength" });
    if (fait) return;
  }
  return ChatMessage.create({ speaker: { alias: p.titre }, rolls: [r], content: contenu });
}

/* ------------------------------------------------------------------ messages et journaux */
const MJ = () => game.users.filter((u) => u.isGM).map((u) => u.id);
async function auChat(titre, corps, { mj = false } = {}) {
  return ChatMessage.create({ content: `<div class="flp-chat"><h3>${esc(titre)}</h3>${corps}</div>`, speaker: { alias: mj ? "Énigmes (MJ)" : "Énigme" }, ...(mj ? { whisper: MJ() } : {}) });
}
async function dossier() {
  return (game.folders.find((x) => x.type === "JournalEntry" && x.name === DOSSIER) ?? await Folder.create({ name: DOSSIER, type: "JournalEntry" }))?.id;
}
const dejaEnJournal = (k, id) => { const j = game.journal.find((x) => x.getFlag?.(MOD, k) === id); if (j) { ui.notifications.info("Ce journal existe déjà : je l'ouvre."); j.sheet?.render(true); } return !!j; };
async function journalEnigme(e) {
  if (dejaEnJournal("enigme", e.id)) return;
  const OBS = CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER, NONE = CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE, LIM = CONST.DOCUMENT_OWNERSHIP_LEVELS.LIMITED;
  const pages = [{ name: "Pour le MJ", type: "text", title: { show: false, level: 1 }, ownership: { default: NONE }, text: { format: 1, content: enigmeHTML(e, { journal: true }) } }];
  const joueurs = [e.scene ? `<p><i>${esc(e.scene)}</i></p>` : "", e.aide ? `<h2>${esc(e.aide.titre)}</h2><p>${lignes(e.aide.texte)}</p>` : ""].join("");
  if (joueurs) pages.push({ name: "Pour les joueurs", type: "text", title: { show: true, level: 1 }, ownership: { default: OBS }, text: { format: 1, content: `<div class="flp-fiche">${joueurs}</div>` } });
  const j = await JournalEntry.create({ name: e.titre, folder: await dossier(), ownership: { default: joueurs ? LIM : NONE }, pages, flags: { [MOD]: { enigme: e.id } } });
  ui.notifications.info(`Journal « ${e.titre} » créé dans le dossier « ${DOSSIER} ». Les joueurs ne voient que la page « Pour les joueurs ».`);
  j?.sheet?.render(true);
}

/* ------------------------------------------------------------------ générateur */
/** Remplace les balises du générateur selon le rang (1-5) et le danger (1-5). */
function remplir(t, G, rang, danger) {
  const i = danger - 1, [n, d] = G.attaques[rang][i], mod = G.modificateurs[i];
  const att = (des, genre, nu) => `attaque à ${Math.max(3, des)} dés, dégâts ${d}${genre ? ` ${genre}` : ""}${nu ? " (l’armure ne protège pas)" : ""}`;
  return String(t ?? "")
    .replace(/\{MOD\}/g, mod ? ` (${mod > 0 ? "+" : "−"}${Math.abs(mod)})` : "")
    .replace(/\{(ATT|ZONE)(NU)?:([^}]*)\}/g, (_, k, nu, g) => att(k === "ZONE" ? n - 1 : n, g, !!nu))
    .replace(/\{TOX\}/g, G.toxicite[i]).replace(/\{PEUR\}/g, n).replace(/\{DUREE\}/g, G.durees[i])
    .replace(/\{NB\}/g, G.nombres[i]).replace(/\{PROF\}/g, G.profondeurs[i]).replace(/\{PUI\}/g, G.puissances?.[i] ?? danger + 2);
}
/** Un piège complet à partir d'un déclencheur et d'un effet du générateur. */
function piegeGenere(G, { rang, danger, d, e }) {
  const D = G.declencheurs[d], E = G.effets[e];
  const genres = new Set([D.genre, E.genre]);
  const type = !genres.has("magique") ? "mécanique" : !genres.has("mécanique") && !(D.genre === "ambigu" && E.genre === "ambigu") ? "magique" : "hybride";
  const cote = D.genre === "ambigu" ? (E.genre === "magique" ? "magique" : "mécanique") : D.genre;
  const f = (t) => remplir(t, G, rang, danger);
  return { id: `gen-${d}-${e}`, genere: true, titre: `${E.nom} · ${D.nom}`, original: "", type, rang, danger, but: { b: "blesser", g: "gêner", x: "bloquer", c: "capturer" }[E.but] ?? "blesser",
    lieux: [], description: "", declencheur: f(D.texte), effet: f(E.texte),
    reperer: f(D.reperer ?? G.defaut[cote].reperer), desamorcer: f(D.desamorcer ?? G.defaut[cote].desamorcer),
    ou: (G.ou[type]?.[rang - 1] ?? "").replace(/^./, (c) => c.toUpperCase()) + (G.occupants?.length ? `. Aujourd'hui, on y trouve ${G.occupants[(d * 7 + e) % G.occupants.length]}.` : ".") };
}

async function journalPiege(p) {
  if (!p.genere && dejaEnJournal("piege", p.id)) return; // deux pièges du générateur peuvent se ressembler : on les garde tous
  const j = await JournalEntry.create({ name: p.titre, folder: await dossier(), pages: [{ name: p.titre, type: "text", title: { show: false, level: 1 }, text: { format: 1, content: piegeHTML(p) } }], flags: { [MOD]: { piege: p.id } } });
  ui.notifications.info(`Journal « ${p.titre} » créé dans le dossier « ${DOSSIER} ».`);
  j?.sheet?.render(true);
}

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
  if (from.tagName === "SELECT" && !focused) { const o = [...to.options].find((x) => x.hasAttribute("selected")) ?? to.options[0]; if (o && from.value !== o.value) from.value = o.value; }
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
const TABS = [["pieges", "Pièges"], ["generateur", "Générateur"], ["enigmes", "Énigmes"], ["devinettes", "Devinettes"], ["secrets", "Secrets"], ["conseils", "Conseils"]];

class PiegesApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-pieges", classes: ["fl-pieges"], tag: "div", window: { title: "Pièges et énigmes", icon: "fa-solid fa-puzzle-piece", resizable: true }, position: { width: 920, height: 760 } };
  tab = "pieges";
  piege = null;
  filtre = { rang: "", danger: "", lieu: "", type: "" };
  qp = "";
  enigme = null;
  q = "";
  lieu = "";
  devinette = null;     // index de la devinette ouverte
  devinettesVues = {};  // index -> { indice, reponse } déjà montrés aux joueurs
  secret = null;        // { cat, i } dernier secret tiré
  rounds = {};          // piège complexe -> round en cours
  gen = { rang: 1, danger: 2, d: null, e: null, dd: null, de: null };   // générateur

  async _renderHTML() {
    if (!CHARGE) await charger();
    if (!DATA && !PIEGES) return `<nav class="flp-nav"><a class="flp-tab active"><span>Pièges et énigmes</span></a></nav><section class="flp-body">${this.#vide()}</section>`;
    const nav = TABS.map(([id, l]) => `<a class="flp-tab${this.tab === id ? " active" : ""}" data-tab="${id}"><span>${l}</span></a>`).join("");
    const recherche = this.tab === "enigmes" ? `<input type="search" class="flp-search" data-q placeholder="Chercher une énigme…" value="${esc(this.q)}">`
      : this.tab === "pieges" ? `<input type="search" class="flp-search" data-qp placeholder="Chercher un piège…" value="${esc(this.qp)}">` : "";
    const avecPieges = ["pieges", "generateur"].includes(this.tab);
    if ((avecPieges && !PIEGES) || (this.tab === "generateur" && !PIEGES?.generateur) || (!avecPieges && !DATA)) return `<nav class="flp-nav">${nav}</nav><section class="flp-body">${this.#vide()}</section>`;
    const body = { pieges: () => this.#pieges(), generateur: () => this.#generateur(), enigmes: () => this.#enigmes(), devinettes: () => this.#devinettes(), secrets: () => this.#secrets(), conseils: () => this.#conseils() }[this.tab]();
    return `<nav class="flp-nav">${nav}${recherche}</nav><section class="flp-body">${body}</section>`;
  }
  _replaceHTML(html, content) {
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    const changed = this._last !== `${this.tab}|${this.enigme}|${this.piege}|${this.gen.d}|${this.gen.e}`;
    morphChildren(content, tpl.content);
    if (changed) { content.querySelector(".flp-detail")?.scrollTo?.(0, 0); }
    if (this._last?.split("|")[0] !== this.tab) { const b = content.querySelector(".flp-body"); b?.classList.remove("flp-enter"); void b?.offsetWidth; b?.classList.add("flp-enter"); }
    this._last = `${this.tab}|${this.enigme}|${this.piege}|${this.gen.d}|${this.gen.e}`;
  }
  _onRender() {
    const el = this.element; if (el.dataset.flpBound) return; el.dataset.flpBound = "1";
    el.addEventListener("click", (ev) => this.#click(ev));
    el.addEventListener("input", (ev) => {
      if (ev.target.matches("[data-q]")) { this.q = ev.target.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 200); }
      if (ev.target.matches("[data-qp]")) { this.qp = ev.target.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 200); }
    });
    el.addEventListener("change", (ev) => {
      const f = ev.target.dataset.filtre; if (f) { this.filtre[f] = ev.target.value; this.render(); }
      const g = ev.target.dataset.gen; if (g) { const v = ev.target.value; this.gen[g] = v === "" ? null : Number(v); if (g === "d") this.gen.dd = null; if (g === "e") this.gen.de = null; this.render(); }
    });
  }

  #vide() {
    return `<div class="flp-empty"><img class="flp-raven" src="${SYS_ART}/ravens/raven4.webp" alt="">
      <h2>Aucun contenu</h2>
      <p>Ce module ne contient aucun texte des livres. Activez le module privé <b>fl-pieges-prive</b> dans ce monde, puis rouvrez cette fenêtre.</p>
      <button type="button" class="flp-official" data-act="recharger"><i class="fa-solid fa-rotate"></i> Réessayer</button></div>`;
  }

  /* ---------------- pièges */
  #listePieges() {
    const q = norm(this.qp), f = this.filtre;
    return PIEGES.pieges.filter((p) => (!f.rang || p.rang === Number(f.rang)) && (!f.danger || p.danger === Number(f.danger)) && (!f.type || (f.type === "complexe" ? p.complexe : f.type === "simple" ? !p.complexe : p.type === f.type))
      && (!f.lieu || p.lieux.includes(f.lieu)) && (!q || norm(`${p.titre} ${p.description} ${p.original} ${p.ou ?? ""}`).includes(q)));
  }
  #pieges() {
    const f = this.filtre;
    const sel = (k, opts) => `<select data-filtre="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(f[k]) === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    const filtres = `<div class="flp-selects">
      ${sel("rang", [["", "Tous les rangs"], ...[1, 2, 3, 4, 5].filter((r) => PIEGES.pieges.some((p) => p.rang === r)).map((r) => [r, `Rang ${RANG_NOMS[r]}`])])}
      ${sel("danger", [["", "Tous les dangers"], ...[1, 2, 3, 4, 5].map((d) => [d, DANGER_NOMS[d].replace(/^./, (c) => c.toUpperCase())])])}
      ${sel("type", [["", "Tous les types"], ["mécanique", "Mécanique"], ["magique", "Magique"], ["hybride", "Hybride"], ["simple", "Simples"], ["complexe", "Complexes"]])}
      ${sel("lieu", [["", "Partout"], ...Object.entries(LIEUX_P).map(([k, v]) => [k, v.replace(/^./, (c) => c.toUpperCase())])])}</div>`;
    const liste = this.#listePieges();
    const items = liste.map((p) => `<li class="${this.piege === p.id ? "sel" : ""}" data-piege="${esc(p.id)}" data-k="p:${esc(p.id)}">
      <span>${esc(p.titre)}${p.complexe ? ` <i class="fa-solid fa-gears" title="Piège complexe"></i>` : ""}</span><span class="flp-tag">${RANG_NOMS[p.rang]} · ${esc(DANGER_NOMS[p.danger])}</span></li>`).join("") || `<li class="flp-rien">Aucun piège ne correspond.</li>`;
    const p = PIEGES.pieges.find((x) => x.id === this.piege);
    const detail = p ? `<div class="flp-buttons flp-haut"><button type="button" data-act="journal-piege"><i class="fa-solid fa-book"></i> En faire un journal</button></div>${piegeHTML(p, { outils: true, round: this.rounds[p.id] ?? 0 })}`
      : `<div class="flp-accueil"><h2>${PIEGES.pieges.length} pièges</h2><p class="flp-sub">Adaptés à Forbidden Lands et au Corvan</p>
        <p>Filtrez par rang, danger, type ou lieu, ou tirez un piège au hasard parmi ceux qui correspondent. Chaque piège dit ce qui le déclenche, ce qu'il fait, comment le repérer et le désamorcer, avec les jets du jeu. Le bouton « Lancer l'attaque » fait le jet du piège dans le chat. Les pièges complexes (marqués d'un engrenage) agissent round après round : le module compte les rounds pour vous.</p>
        <p class="flp-center"><button type="button" class="flp-official" data-act="piege-hasard"><i class="fa-solid fa-dice"></i> Un piège au hasard</button></p></div>`;
    return `<div class="flp-split"><div class="flp-gauche">${filtres}<p class="flp-hint flp-center">${liste.length} piège${liste.length > 1 ? "s" : ""}</p><ul class="flp-liste">${items}</ul>
      <p class="flp-center"><button type="button" class="flp-small" data-act="piege-hasard"><i class="fa-solid fa-dice"></i> Au hasard</button></p></div>
      <div class="flp-detail">${detail}</div></div>`;
  }

  /* ---------------- générateur */
  #generateur() {
    const G = PIEGES.generateur, g = this.gen;
    const GENRES = [["mécanique", "Mécaniques"], ["ambigu", "Mécaniques ou magiques"], ["magique", "Magiques"]];
    const liste = (k, l, cur) => `<select data-gen="${k}"><option value="">${k === "d" ? "Déclencheur au hasard" : "Effet au hasard"}</option>
      ${GENRES.map(([gn, lib]) => `<optgroup label="${lib}">${l.map((x, i) => x.genre === gn ? `<option value="${i}" ${cur === i ? "selected" : ""}>${2 * i + 1}-${2 * i + 2} · ${esc(x.nom)}</option>` : "").join("")}</optgroup>`).join("")}</select>`;
    const num = (k, cur, noms) => `<select data-gen="${k}">${[1, 2, 3, 4, 5].map((v) => `<option value="${v}" ${cur === v ? "selected" : ""}>${esc(noms(v))}</option>`).join("")}</select>`;
    const p = g.d != null && g.e != null ? piegeGenere(G, g) : null;
    const des = p ? `<p class="flp-hint flp-center">${g.dd ? `D100 : ${g.dd} → ${esc(G.declencheurs[g.d].nom)}` : `Déclencheur choisi : ${esc(G.declencheurs[g.d].nom)}`} · ${g.de ? `D100 : ${g.de} → ${esc(G.effets[g.e].nom)}` : `effet choisi : ${esc(G.effets[g.e].nom)}`}</p>` : "";
    const detail = p ? `<div class="flp-buttons flp-haut"><button type="button" data-act="journal-gen"><i class="fa-solid fa-book"></i> En faire un journal</button></div>${des}${piegeHTML(p, { outils: true })}`
      : `<div class="flp-accueil"><h2>Générateur de pièges</h2><p class="flp-sub">Un déclencheur, un effet</p>${G.intro.map((t) => `<p>${esc(t)}</p>`).join("")}
        <p class="flp-center"><button type="button" class="flp-official" data-act="gen-tout"><i class="fa-solid fa-dice"></i> Lancer les dés</button></p></div>`;
    return `<div class="flp-split"><div class="flp-gauche"><div class="flp-selects flp-gen">
        ${num("rang", g.rang, (v) => `Rang ${RANG_NOMS[v]}`)}${num("danger", g.danger, (v) => DANGER_NOMS[v].replace(/^./, (c) => c.toUpperCase()))}
        ${liste("d", G.declencheurs, g.d)}${liste("e", G.effets, g.e)}</div>
      <p class="flp-center"><button type="button" class="flp-official" data-act="gen-tout"><i class="fa-solid fa-dice"></i> Lancer les dés</button></p>
      <p class="flp-center"><button type="button" class="flp-small" data-act="gen-d"><i class="fa-solid fa-rotate"></i> Autre déclencheur</button>
        <button type="button" class="flp-small" data-act="gen-e"><i class="fa-solid fa-rotate"></i> Autre effet</button></p>
      <p class="flp-hint">Un D100 pour le déclencheur, un autre pour l'effet. Choisissez l'un dans la liste et tirez l'autre, si vous voulez. Le rang et le danger règlent les jets, les dégâts, la toxicité et la durée.</p></div>
      <div class="flp-detail">${detail}</div></div>`;
  }

  /* ---------------- énigmes */
  #enigmes() {
    const q = norm(this.q);
    const liste = DATA.enigmes.filter((e) => (!this.lieu || e.lieux.includes(this.lieu)) && (!q || norm(`${e.titre} ${e.resume} ${e.original}`).includes(q)));
    const filtres = [["", "Toutes"], ...Object.entries(LIEUX).map(([k, v]) => [k, v.replace(/^./, (c) => c.toUpperCase())])]
      .map(([k, l]) => `<a class="flp-filtre${this.lieu === k ? " active" : ""}" data-lieu="${k}">${esc(l)}</a>`).join("");
    const items = liste.map((e) => `<li class="${this.enigme === e.id ? "sel" : ""}" data-enigme="${esc(e.id)}" data-k="e:${esc(e.id)}">
      <span><b>${e.num}.</b> ${esc(e.titre)}</span><span class="flp-diff" title="Difficulté ${DIFF[e.difficulte]}">${"●".repeat(e.difficulte)}<span class="flp-vide">${"○".repeat(3 - e.difficulte)}</span></span>
      <span class="flp-res">${esc(e.resume)}</span></li>`).join("") || `<li class="flp-rien">Aucune énigme ne correspond.</li>`;
    const e = DATA.enigmes.find((x) => x.id === this.enigme);
    const detail = e ? `<div class="flp-buttons flp-haut">
        <button type="button" data-act="journal"><i class="fa-solid fa-book"></i> En faire un journal</button>
        ${e.scene ? `<button type="button" data-act="lire-scene"><i class="fa-solid fa-book-open"></i> Lire la scène aux joueurs</button>` : ""}
      </div>${enigmeHTML(e, { outils: true })}`
      : `<div class="flp-accueil"><h2>Trente énigmes</h2><p class="flp-sub">Adaptées à Forbidden Lands et au Corvan</p>
        <p>Choisissez une énigme à gauche, ou laissez le hasard décider. Chacune dit ce que voient les joueurs, ce que doit savoir le MJ, la solution, des indices liés aux compétences du jeu, et des idées pour la rendre plus dure ou plus étrange.</p>
        <p class="flp-center"><button type="button" class="flp-official" data-act="hasard"><i class="fa-solid fa-dice"></i> Une énigme au hasard</button></p></div>`;
    return `<div class="flp-split"><div class="flp-gauche"><div class="flp-filtres">${filtres}</div><ul class="flp-liste">${items}</ul>
      <p class="flp-center"><button type="button" class="flp-small" data-act="hasard"><i class="fa-solid fa-dice"></i> Au hasard</button></p></div>
      <div class="flp-detail">${detail}</div></div>`;
  }

  /* ---------------- devinettes */
  #devinettes() {
    const L = DATA.devinettes.liste;
    const d = this.devinette != null ? L[this.devinette] : null;
    const vu = this.devinettesVues[this.devinette] ?? {};
    const carte = d ? `<div class="flp-card flp-devinette" data-k="dev:${this.devinette}">
        <p class="flp-question">« ${esc(d.q)} »</p>
        <p><b>Réponse :</b> ${esc(d.r)}</p><p><b>Indice :</b> ${esc(d.indice)}</p>
        <div class="flp-buttons">
          <button type="button" data-act="dev-poser"><i class="fa-solid fa-comment"></i> Poser aux joueurs</button>
          <button type="button" data-act="dev-indice" ${vu.indice ? "disabled" : ""}><i class="fa-solid fa-lightbulb"></i> ${vu.indice ? "Indice donné" : "Donner l'indice"}</button>
          <button type="button" data-act="dev-reponse" ${vu.reponse ? "disabled" : ""}><i class="fa-solid fa-unlock"></i> ${vu.reponse ? "Réponse révélée" : "Révéler la réponse"}</button>
        </div></div>`
      : `<p class="flp-center flp-hint">Choisissez une devinette dans la liste, ou tirez-en une au hasard.</p>`;
    const items = L.map((x, i) => `<li class="${this.devinette === i ? "sel" : ""}" data-devinette="${i}" data-k="d:${i}"><span>${esc(x.q)}</span><span class="flp-tag">${esc(x.r)}</span></li>`).join("");
    return `<div class="flp-scroll"><div class="flp-aide">
      <p class="flp-center"><button type="button" class="flp-official" data-act="dev-hasard"><i class="fa-solid fa-dice"></i> Une devinette au hasard</button></p>
      ${carte}
      <h4>Les ${L.length} devinettes</h4><ul class="flp-liste flp-devs">${items}</ul>
      <h4>Écrire ses devinettes</h4>${DATA.devinettes.conseils.map((c) => `<p><b>${esc(c.titre)}.</b> ${c.p.map(esc).join(" ")}</p>`).join("")}
    </div></div>`;
  }

  /* ---------------- secrets */
  #secrets() {
    const S = DATA.secrets;
    const tire = this.secret ? S.categories.find((c) => c.id === this.secret.cat)?.exemples?.[this.secret.i] : null;
    const cats = S.categories.map((c) => `<div class="flp-card" data-k="s:${c.id}"><h3>${esc(c.titre)}</h3><p>${esc(c.texte)}</p>
      <ul class="flp-pistes">${c.exemples.map((x, i) => `<li class="${this.secret?.cat === c.id && this.secret.i === i ? "flp-tire" : ""}">${esc(x)}</li>`).join("")}</ul>
      <p class="flp-center"><button type="button" class="flp-small" data-act="secret" data-cat="${c.id}"><i class="fa-solid fa-dice"></i> Un au hasard</button></p></div>`).join("");
    return `<div class="flp-scroll"><div class="flp-aide">
      <h2>Les secrets</h2><p class="flp-sub">Ce que les personnages ne savent pas encore</p>
      ${S.intro.map((p) => `<p>${esc(p)}</p>`).join("")}
      ${tire ? `<div class="flp-essai" data-k="tire"><b>Tiré au hasard :</b> ${esc(tire)}</div>` : ""}
      ${cats}</div></div>`;
  }

  /* ---------------- conseils */
  #conseils() {
    return `<div class="flp-scroll"><div class="flp-aide">
      ${PIEGES ? `<h2>Les pièges</h2><p class="flp-sub">Comment ils marchent dans Forbidden Lands</p>${PIEGES.regles.map((c) => `<h4>${esc(c.titre)}</h4>${c.p.map((p) => `<p>${esc(p)}</p>`).join("")}`).join("")}` : ""}
      <h2>Les énigmes</h2><p class="flp-sub">Conseils au MJ</p>
      ${DATA.conseils.map((c) => `<h4>${esc(c.titre)}</h4>${c.p.map((p) => `<p>${esc(p)}</p>`).join("")}`).join("")}
      <h4>Ce module</h4>
      <ul class="flp-pistes">
        <li><b>Générateur</b> : choisissez le rang et le danger, puis lancez les dés : un déclencheur et un effet, avec les jets et les dégâts qui vont avec. Gardez le déclencheur et relancez l'effet (ou l'inverse), ou choisissez-les dans les listes. « En faire un journal » garde le piège.</li>
        <li><b>Énigmes</b> : trente énigmes toutes prêtes. « Lire la scène aux joueurs » envoie la description dans le chat ; « Montrer aux joueurs » envoie le texte qu'ils ont sous les yeux (poème, billet, mode d'emploi) ; la petite bulle à côté d'un indice l'envoie aux joueurs. « En faire un journal » crée un journal avec une page pour vous et une page pour les joueurs.</li>
        <li><b>Devinettes</b> : trente devinettes écrites en français. Posez-la, donnez l'indice si besoin, puis révélez la réponse.</li>
        <li><b>Secrets</b> : des idées de secrets pour la campagne, la quête et les lieux, à tirer au hasard (le résultat ne s'affiche que pour vous).</li>
        <li><b>Raccourci</b> : Alt+P (⌥+P sur Mac) ouvre cette fenêtre. Elle est aussi dans les outils des notes, à gauche.</li>
        <li><b>Pièges</b> : filtrez par rang, danger, type et lieu. « Lire aux joueurs » envoie ce qu'ils voient ; « Lancer l'attaque » fait le jet du piège dans le chat (dés de base, chaque 6 est un succès). Ciblez d'abord les victimes (touche T) : un jet par cible, avec l'effet à l'écran ; si « Combat automatisé » est actif, l'armure et les dégâts se règlent tout seuls (l'esquive dite dans le texte se joue avant). Les pièges complexes agissent sur plusieurs rounds : « Déclencher » puis « Round suivant » vous envoient, en privé, ce que fait le piège à ce round, carte par carte.</li>
      </ul></div></div>`;
  }

  /* ---------------- actions */
  async #click(ev) {
    const a = ev.target.closest("[data-tab],[data-act],[data-enigme],[data-lieu],[data-devinette],[data-indice],[data-piege],[data-attaque]"); if (!a) return;
    if (a.dataset.tab) { this.tab = a.dataset.tab; return this.render(); }
    if (a.dataset.piege) { this.piege = a.dataset.piege; return this.render(); }
    const pg = this.tab === "generateur" ? (this.gen.d != null && this.gen.e != null && PIEGES?.generateur ? piegeGenere(PIEGES.generateur, this.gen) : null) : PIEGES?.pieges?.find((x) => x.id === this.piege);
    const d100 = () => Math.ceil(Math.random() * 100);
    if (a.dataset.attaque != null) { const at = pg && attaquesDe(pg)[Number(a.dataset.attaque)]; return at && lancerAttaque(pg, at); }
    if (a.dataset.enigme) { this.enigme = a.dataset.enigme; return this.render(); }
    if (a.dataset.lieu != null && a.classList.contains("flp-filtre")) { this.lieu = a.dataset.lieu; return this.render(); }
    if (a.dataset.devinette != null) { this.devinette = Number(a.dataset.devinette); return this.render(); }
    const e = DATA?.enigmes?.find((x) => x.id === this.enigme);
    if (a.dataset.indice) {
      const i = e?.indices?.find((x) => x.competence === a.dataset.indice); if (!i) return;
      return auChat(`${e.titre} : un indice`, `<p>${esc(i.texte)}</p>`);
    }
    switch (a.dataset.act) {
      case "recharger": CHARGE = false; return this.render();
      case "piege-hasard": { const l = this.#listePieges(); this.piege = auHasard(l)?.id ?? null; return this.render(); }
      case "journal-piege": case "journal-gen": return pg && journalPiege(pg);
      case "gen-tout": case "gen-d": case "gen-e": {
        const g = this.gen;
        if (a.dataset.act !== "gen-e" || g.d == null) { g.dd = d100(); g.d = Math.ceil(g.dd / 2) - 1; }
        if (a.dataset.act !== "gen-d" || g.e == null) { g.de = d100(); g.e = Math.ceil(g.de / 2) - 1; }
        return this.render();
      }
      case "round-suivant": { if (!pg?.complexe) return; const n = (this.rounds[pg.id] ?? 0) + 1; this.rounds[pg.id] = n; this.render(); return auChat(pg.titre, roundHTML(pg, n), { mj: true }); }
      case "round-zero": { if (pg) delete this.rounds[pg.id]; return this.render(); }
      case "lire-piege": return pg && auChat(pg.titre, `<p><i>${esc(pg.description)}</i></p>`);
      case "hasard": { const l = DATA.enigmes.filter((x) => !this.lieu || x.lieux.includes(this.lieu)); this.enigme = auHasard(l)?.id ?? null; return this.render(); }
      case "journal": return e && journalEnigme(e);
      case "lire-scene": return e?.scene && auChat(e.titre, `<p><i>${esc(e.scene)}</i></p>`);
      case "montrer-aide": return e?.aide && auChat(e.aide.titre, `<p class="flp-poeme">${lignes(e.aide.texte)}</p>`);
      case "dev-hasard": { const L = DATA.devinettes.liste; let i; do { i = Math.floor(Math.random() * L.length); } while (L.length > 1 && i === this.devinette); this.devinette = i; return this.render(); }
      case "dev-poser": { const d = DATA.devinettes.liste[this.devinette]; return d && auChat("Une devinette", `<p class="flp-poeme">« ${esc(d.q)} »</p>`); }
      case "dev-indice": { const d = DATA.devinettes.liste[this.devinette]; if (!d) return; (this.devinettesVues[this.devinette] ??= {}).indice = true; this.render(); return auChat("Un indice", `<p>${esc(d.indice)}</p>`); }
      case "dev-reponse": { const d = DATA.devinettes.liste[this.devinette]; if (!d) return; (this.devinettesVues[this.devinette] ??= {}).reponse = true; this.render(); return auChat("La réponse", `<p>« ${esc(d.q)} »</p><p><b>${esc(d.r)}</b></p>`); }
      case "secret": {
        const c = DATA.secrets.categories.find((x) => x.id === a.dataset.cat); if (!c) return;
        const i = Math.floor(Math.random() * c.exemples.length); this.secret = { cat: c.id, i }; this.render();
        return auChat(c.titre, `<p>${esc(c.exemples[i])}</p>`, { mj: true });
      }
    }
  }
}

/* ------------------------------------------------------------------ ouverture, raccourci, bouton */
let app = null;
function open() { if (!game.user.isGM) return ui.notifications.warn("Les pièges et énigmes sont réservés au MJ."); app ??= new PiegesApp(); app.render({ force: true }); }

Hooks.once("init", () => {
  game.keybindings.register(MOD, "open", { name: "Ouvrir Pièges et énigmes", editable: [{ key: "KeyP", modifiers: ["Alt"] }], restricted: true, onDown: () => { open(); return true; } });
});
Hooks.once("ready", () => {
  globalThis.FLPieges = { open, pieges: () => PIEGES?.pieges ?? [], enigmes: () => DATA?.enigmes ?? [], devinettes: () => DATA?.devinettes?.liste ?? [] };
});
Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const notes = controls.notes ?? controls.journal; if (!notes?.tools) return;
  notes.tools["fl-pieges"] = { name: "fl-pieges", title: "Pièges et énigmes (Alt/⌥+P)", icon: "fa-solid fa-puzzle-piece", button: true, onChange: () => open(), order: 102 };
});
