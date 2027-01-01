// Forbidden Lands – Châteaux et forteresses
// Deux outils pour le MJ : créer un château à explorer, et tenir la forteresse des PJ semaine après semaine.
// Les tables s'importent depuis un module ou un fichier privé (aucun texte des livres dans ce module).
import * as M from "./moteur.mjs";

const MOD = "fl-chateaux", PRIVE = "fl-chateaux-prive";
const SYS_ART = "systems/forbidden-lands/assets/journal-art";
const DOSSIER = "Châteaux et forteresses";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const signe = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "+0");
const pl = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const majus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Prix en cuivre : « 2 or 3 argent 5 cuivre ». */
function pieces(c) {
  const n = Math.abs(c), t = [[Math.floor(n / 100), "or"], [Math.floor((n % 100) / 10), "argent"], [n % 10, "cuivre"]].filter(([x]) => x).map(([x, u]) => `${x} ${u}`);
  return (c < 0 ? "−" : "") + (t.join(" ") || "0");
}

/* ------------------------------------------------------------------ données privées */
let DATA = null, PRIVES = null;
function donnees() {
  if (DATA) return DATA;
  const x = PRIVES ?? game.settings.get(MOD, "tables");
  return (DATA = x?.format === "fl-chateaux" ? x : null);
}
async function chargerPrive() {
  if (!game.user.isGM || !game.modules.get(PRIVE)?.active) return;
  try {
    const r = await fetch(`modules/${PRIVE}/donnees/chateaux.json`, { cache: "no-cache" });
    if (r.ok) PRIVES = M.valider(await r.json());
  } catch (e) { console.warn(`${MOD} | contenu privé illisible`, e); }
  DATA = null; if (app?.rendered) app.render();
}
function importer() {
  const input = document.createElement("input"); input.type = "file"; input.accept = ".json,application/json";
  input.addEventListener("change", async () => {
    const file = input.files?.[0]; if (!file) return;
    try {
      const data = M.valider(JSON.parse(await file.text()));
      await game.settings.set(MOD, "tables", data); DATA = null;
      ui.notifications.info(`Tables importées : ${data.tables.length} tables.`); app?.render();
    } catch (e) { ui.notifications.error(`Import impossible : ${e.message}`); }
  });
  input.click();
}
const forteresses = () => game.settings.get(MOD, "forteresses") ?? [];
async function garder(f) {
  const l = foundry.utils.deepClone(forteresses()), i = l.findIndex((x) => x.id === f.id);
  if (i >= 0) l[i] = f; else l.push(f);
  await game.settings.set(MOD, "forteresses", l);
}
/** Printemps ou été, d'après Le Temps des Contrées (null si le module n'est pas là). */
function belleSaison() { try { const s = globalThis.FLTemps?.getState?.()?.season; return s ? s === "printemps" || s === "ete" : null; } catch { return null; } }

/* ------------------------------------------------------------------ le calendrier : ce que la forteresse a manqué */
/** Semaines de 11 jours terminées, mois et saisons commencés, d'après Le Temps des Contrées (null si le module n'est pas là). */
function dates() {
  try { const d = globalThis.FLTemps?.getState?.()?.date; if (!Number.isFinite(d?.year)) return null; const mois = d.year * 8 + d.monthIndex; return { sem: mois * 4 + (d.isFeast ? 0 : d.week - 1), mois, trim: Math.floor((mois + 1) / 2) }; } catch { return null; }
}
/** Ce qui reste à jouer : { sem, mois, trim }, ou null si la forteresse est à jour. */
function enRetard(f) {
  const d = dates(), s = f.suivi; if (!d || !s) return null;
  const r = { sem: Math.max(0, d.sem - s.sem), mois: Math.max(0, d.mois - s.mois), trim: Math.max(0, d.trim - s.trim) };
  return r.sem || r.mois || r.trim ? r : null;
}
const retardTxt = (r) => [r.sem && pl(r.sem, "semaine"), r.mois && (r.mois > 1 ? `les forces ennemies de ${r.mois} mois` : "les forces ennemies du mois"), r.trim && (r.trim > 1 ? `${r.trim} entretiens` : "l'entretien de la saison")].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " et $1");
/** Joue tout ce qui manque, dans l'ordre du calendrier. S'arrête à un entretien que le trésor ne peut pas payer : au MJ de choisir. */
function rattraper(f) {
  const d = dates(), s = f.suivi, faits = []; let manque = 0;
  for (let garde = 0; garde < 2000; garde++) {
    if (s.mois < d.mois && (s.mois + 1) * 4 <= s.sem) { faits.push(M.mois(DATA, f)); s.mois++; continue; }
    if (s.trim < d.trim && 2 * (s.trim + 1) - 1 <= s.mois) { const r = M.trimestre(DATA, f); if (r.manque) { manque = r.manque; break; } faits.push(r); s.trim++; continue; }
    if (s.sem < d.sem) { const m = Math.floor(s.sem / 4) % 8; f.belle = m >= 1 && m <= 4; faits.push(M.semaine(DATA, f)); s.sem++; continue; }
    break;
  }
  for (const r of faits) f.journal.unshift(r);
  f.journal.length = Math.min(f.journal.length, 30);
  return { faits, manque };
}
function resumeHTML(f, { faits, manque }) {
  const som = (k) => faits.reduce((a, r) => a + (r[k] ?? 0), 0), cout = som("cout");
  const notables = faits.flatMap((r) => (r.evenement ? [`${r.titre} : ${r.evenement.nom}${r.evenement.annule ? " (annulé)" : ""}.`, ...r.lignes.filter((l) => /niveau \d|Virulence|Lieu de l'accident/.test(l))] : /^Semaine/.test(r.titre) ? r.lignes.filter((l) => /^Maladie|refusent/.test(l)) : r.lignes));
  return `<p>Revenus : <b>+${pieces(som("gain"))}</b>${cout ? `, entretien : <b>−${pieces(cout)}</b>` : ""}. Trésor : <b>${pieces(f.tresor)}</b>.</p>${notables.length ? `<ul>${notables.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p>Rien de notable.</p>`}
    ${manque ? `<p><b>L'entretien attend :</b> il manque ${pieces(manque)}. Dans l'onglet Forteresse, décochez les lieux à ne pas entretenir, puis reprenez.</p>` : ""}`;
}
/** Joue le retard d'une forteresse (ou de toutes) et le raconte au MJ. */
async function jouerRetard(id = null) {
  if (!game.user.isGM || !donnees()) return;
  for (const o of forteresses().filter((x) => (!id || x.id === id) && enRetard(x))) {
    const f = foundry.utils.deepClone(o), avant = enRetard(f);
    if (avant.sem > 200) { ui.notifications.warn(`${f.nom} : ${avant.sem} semaines d'écart avec le calendrier. Si la date a été changée exprès, choisissez « Sans rien jouer ».`); continue; }
    const r = rattraper(f); await garder(f);
    await auChat(`${f.nom} : ${retardTxt(avant)}`, resumeHTML(f, r));
  }
  if (app?.rendered) app.render();
}
/** La forteresse reprend à la date d'aujourd'hui, sans rien jouer. */
async function recaler(id = null) { const d = dates(); if (!d || !game.user.isGM) return; await game.settings.set(MOD, "forteresses", foundry.utils.deepClone(forteresses()).map((f) => (!id || f.id === id ? { ...f, suivi: { ...d } } : f))); if (app?.rendered) app.render(); }
/** Les forteresses d'avant la version 1.2 commencent leur suivi aujourd'hui. */
async function commencerSuivi() { const d = dates(), l = forteresses(); if (d && game.users.activeGM?.isSelf && l.some((f) => !f.suivi)) await game.settings.set(MOD, "forteresses", foundry.utils.deepClone(l).map((f) => ({ ...f, suivi: f.suivi ?? { ...d } }))); }

/* ------------------------------------------------------------------ le château : la fiche */
const jetTxt = (r) => (r?.jet == null ? "" : `<span class="flch-jet" title="Jet">${r.mod ? `${esc(r.brut)} ${signe(r.mod)} → ${esc(r.jet)}` : esc(r.jet)}</span>`);
function ficheChateau(c, { outils = false } = {}) {
  const j = (r) => (outils ? jetTxt(r) : "");
  const de = (k, quoi) => (outils ? `<a class="flch-relancer" data-relancer="${k}" title="Relancer : ${quoi}"><i class="fa-solid fa-dice"></i></a>` : "");
  const ligne = (k, titre, val) => `<div class="flch-ligne" data-k="l:${k}"><div class="flch-lib">${titre} ${de(k, titre.toLowerCase())}</div><div class="flch-val">${val}</div></div>`;
  const h = c.habitants, suite = h.e.suite;
  const groupes = h.groupes?.map((g) => `<b>${esc(g.nom)}</b> : ${g.nb}${j(g)}`).join("<br>");
  const especes = h.especes && `${h.especes.map((m) => `<b>${esc(m.nom)}</b> <span class="flch-txt">(Guide du MJ p. ${esc(m.guide)})</span>${j(m)}`).join("<br>")}
    <br><span class="flch-txt">${c.lieux.some((l) => l.monstre) ? "Voir dans quels lieux ci-dessous." : "Aucun jet ne les place dans un lieu : à vous de décider où elles se cachent."}</span>`;
  const lieux = c.lieux.map((l) => `<tr><td><b>${esc(l.nom)}</b>${j(l)}</td><td>${esc(l.etat.nom)} <span class="flch-txt">(${signe(l.etat.e.mod)})</span>${j(l.etat)}</td>
      <td>${esc(l.butin.nom)}${j(l.butin)}${l.trouvaille && l.trouvaille !== "Rien" ? `<br><span class="flch-txt">${esc(l.trouvaille)}</span>` : ""}</td>
      ${suite === "monstres" ? `<td>${l.monstre ? `<span class="flch-danger">${esc(l.monstre.nom)} × ${l.monstre.nb}</span>` : "—"}</td>` : ""}</tr>`).join("");
  return `<div class="flch-fiche">
    <header class="flch-tete"><h1>${esc(c.nom)}</h1><p class="flch-soustitre">${esc([c.taille.nom, c.etat.nom, c.terrain.nom].join(" · "))}</p></header>
    <section class="flch-section"><h2>Fondation et histoire</h2>
      ${ligne("fonction", "Fonction d'origine", `${esc(c.fonction.nom)}${j(c.fonction)}`)}
      ${ligne("fondateur", "Fondateur", `<b>${esc(c.fondateur.cols[0])}</b>, ${esc(c.fondateur.cols[1].toLowerCase())}. ${esc(c.fondateur.cols[2])}.${j(c.fondateur)}`)}
      ${ligne("anciennete", "Ancienneté", `Bâti il y a <b>${pl(c.anciennete.annees, "an")}</b>. ${esc(c.anciennete.nom)}.${j(c.anciennete)}`)}
      ${ligne("evenements", "Événements", `<ol class="flch-frise">${c.evenements.map((e) => `<li>${esc(e.cols[0].replace(/…$/, ""))} ${esc(e.cols[1].replace(/^… /, ""))}.${j(e)}</li>`).join("")}</ol>`)}
    </section>
    <section class="flch-section"><h2>Aujourd'hui</h2>
      ${ligne("taille", "Taille", `<b>${esc(c.taille.nom)}</b> <span class="flch-txt">(${esc({ petit: "petit", moyen: "moyen", grand: "grand" }[c.taille.cle])}, ${c.taille.nb > 1 ? `${c.taille.nb} lieux` : "1 lieu"})</span>${j(c.taille)}`)}
      ${ligne("etat", "État général", `<b>${esc(c.etat.nom)}</b> <span class="flch-txt">(${signe(c.etat.e.mod)})</span>${j(c.etat)}`)}
      ${ligne("terrain", "Emplacement", `<b>${esc(c.terrain.nom)}</b> <span class="flch-txt">(défense ${signe(c.terrain.e.defense)})</span>${j(c.terrain)}`)}
      ${ligne("bourg", "Un village à côté ?", `${esc(c.bourg.nom)}${c.bourg.detail ? `. ${esc(c.bourg.detail)}` : ""}.${j(c.bourg)}`)}
      ${ligne("essentiels", "Éléments essentiels", c.essentiels.map((e) => `<span class="flch-sous-lib">${esc(e.titre)}</span> ${e.nom ? esc(e.nom) : `<span class="flch-txt">aucun</span>`}${j(e)}`).join("<br>"))}
    </section>
    <section class="flch-section"><h2>Les habitants</h2>
      ${ligne("habitants", "Qui est là ?", `<b>${esc(h.nom)}</b>.${j(h)}${groupes ? `<br>${groupes}` : ""}${especes ? `<br>${especes}` : ""}`)}
    </section>
    <section class="flch-section"><h2>Les lieux ${de("lieux", "tous les lieux")}</h2>
      <table class="flch-table"><thead><tr><th>Lieu</th><th>État</th><th>À piller</th>${suite === "monstres" ? "<th>Monstres</th>" : ""}</tr></thead><tbody>${lieux}</tbody></table>
    </section>
    ${outils ? "" : `<p class="flch-pied">Deux résultats se contredisent ? Cherchez ce qui les relie avant de les changer.</p>`}
  </div>`;
}

/* ------------------------------------------------------------------ la forteresse : la fiche */
const losanges = (n) => `<span class="flch-niv" title="Niveau ${n} sur 6">${[1, 2, 3, 4, 5, 6].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
const etatNom = (n) => (n ? DATA.etats[n] : "À bâtir");
const FAMILLES = [["defense", "Défense"], ["service", "Services"], ["extraction", "Extraction"], ["elevage", "Élevage"], ["production", "Production"]];
const parFamille = (f, k) => f.lieux.filter((l) => M.inst(DATA, l.inst).famille === k);
const PERIODE = { moisson: "à la moisson", tonte: "à chaque tonte", belle: "par semaine (printemps, été)" };
function rapporte(l) {
  const i = M.inst(DATA, l.inst), n = l.niveau;
  if (!i.profit) return "";
  return `${n ? pieces(M.gain(DATA, l)) : "0"} ${PERIODE[i.periode] ?? "par semaine"}`;
}
function detailInst(i, n) {
  const p = i.produit && n ? `${i.produit[n - 1]} par semaine${i.bras ? ` et par ouvrier (${i.bras} au plus)` : ""}` : "";
  return [i.effet, i.ressource ? `${majus(i.ressource)}${p ? ` : ${p}` : ""}.` : "", i.betail ? `${i.betail}.` : "", i.naissances && n ? `Naissances par an : ${i.naissances[n - 1]}.` : "", i.note].filter(Boolean).join(" ");
}
function chiffres(f) {
  const e = M.etatGeneral(f);
  return `<div class="flch-chiffres"><div><b>${e || "—"}</b><span>${e ? esc(DATA.etats[e]) : "État général"}</span></div><div><b>${pieces(M.revenu(DATA, f))}</b><span>par semaine</span></div>
    <div><b>${pieces(M.entretien(DATA, f) * 10)}</b><span>d'entretien par trimestre</span></div><div><b>+${M.reputation(DATA, f)}</b><span>Réputation</span></div></div>`;
}
function ficheForteresse(f) {
  const corps = FAMILLES.map(([k, t]) => { const l = parFamille(f, k); return l.length ? `<section class="flch-section"><h2>${t}</h2><table class="flch-table"><thead><tr><th>Installation</th><th>Niveau</th><th>Effet</th></tr></thead><tbody>${l.map((x) => { const i = M.inst(DATA, x.inst); return `<tr><td><b>${esc(i.nom)}</b></td><td>${x.niveau}, ${esc(etatNom(x.niveau).toLowerCase())}</td><td>${esc(detailInst(i, x.niveau))}${rapporte(x) ? ` Rapporte ${rapporte(x)}.` : ""}</td></tr>`; }).join("")}</tbody></table></section>` : ""; }).join("");
  return `<div class="flch-fiche"><header class="flch-tete"><h1>${esc(f.nom)}</h1><p class="flch-soustitre">Forteresse</p></header>${chiffres(f)}<p>Trésor : <b>${pieces(f.tresor)}</b>.</p>${corps}</div>`;
}

/* ------------------------------------------------------------------ journaux, fiche du système, chat */
const mjs = () => game.users.filter((u) => u.isGM).map((u) => u.id);
const auChat = (titre, corps) => ChatMessage.create({ content: `<div class="flch-chat"><h3>${esc(titre)}</h3>${corps}</div>`, whisper: mjs(), speaker: { alias: "Châteaux et forteresses" } });
async function dossier(type) { return (game.folders.find((x) => x.type === type && x.name === DOSSIER) ?? await Folder.create({ name: DOSSIER, type }))?.id; }
async function enJournal(nom, content, drapeau) {
  // un château ou une forteresse déjà en journal est mis à jour au lieu d'être créé deux fois, sans toucher aux pages que vous avez ajoutées
  const [[k, v]] = Object.entries(drapeau), page = { name: nom, type: "text", title: { show: false, level: 1 }, text: { format: 1, content }, flags: { [MOD]: { fiche: true } } };
  const deja = game.journal.find((x) => x.getFlag?.(MOD, k) === v);
  if (deja) {
    const p = deja.pages.find((x) => x.getFlag?.(MOD, "fiche")) ?? deja.pages.find((x) => x.name === deja.name && /class="flch-fiche"/.test(x.text?.content ?? ""));
    await deja.update({ name: nom });
    if (p) await p.update({ name: nom, "text.content": content, [`flags.${MOD}.fiche`]: true }); else await deja.createEmbeddedDocuments("JournalEntryPage", [page]);
    ui.notifications.info(`Journal « ${nom} » mis à jour. Vos autres pages n'ont pas bougé.`); return deja.sheet?.render(true);
  }
  const j = await JournalEntry.create({ name: nom, folder: await dossier("JournalEntry"), pages: [page], flags: { [MOD]: drapeau } });
  ui.notifications.info(`Journal « ${nom} » créé dans le dossier « ${DOSSIER} ».`); j?.sheet?.render(true);
}
/** La fiche de forteresse du système Forbidden Lands, avec une installation par lieu. */
async function ficheSysteme(f) {
  const items = M.debout(f).map((l) => { const i = M.inst(DATA, l.inst); return { name: i.nom, type: "building", system: { description: esc(i.note ?? ""), rawMaterials: `${i.cout} argent par niveau`, time: pl(i.jours, "jour"), effect: esc(`Niveau ${l.niveau} (${etatNom(l.niveau).toLowerCase()}). ${detailInst(i, l.niveau)}`), reputation: i.rep ? `+${i.rep}` : "" } }; });
  const deja = game.actors.find((a) => a.type === "stronghold" && a.getFlag?.(MOD, "forteresse") === f.id);
  if (deja) {
    await deja.deleteEmbeddedDocuments("Item", deja.items.filter((x) => x.type === "building" && x.getFlag?.(MOD, "lieu")).map((x) => x.id));
    await deja.createEmbeddedDocuments("Item", items.map((x) => ({ ...x, flags: { [MOD]: { lieu: true } } })));
    ui.notifications.info(`Fiche de forteresse « ${f.nom} » mise à jour.`); return deja.sheet?.render(true);
  }
  const a = await Actor.create({ name: f.nom, type: "stronghold", folder: await dossier("Actor"), items: items.map((x) => ({ ...x, flags: { [MOD]: { lieu: true } } })), flags: { [MOD]: { forteresse: f.id } } });
  ui.notifications.info(`Fiche de forteresse « ${f.nom} » créée.`); a?.sheet?.render(true);
}
const rapportHTML = (r) => `${r.evenement ? `<p><b>${esc(r.evenement.nom)}</b>${r.evenement.annule ? " (annulé)" : ""}. ${r.evenement.annule ? "" : esc(r.evenement.texte)}</p>` : ""}${r.lignes.length ? `<ul>${r.lignes.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}${r.gain != null ? `<p class="flch-total">Revenus : ${pieces(r.gain)}</p>` : ""}${r.cout != null ? `<p class="flch-total">Dépensé : ${pieces(r.cout)}</p>` : ""}`;

/* ------------------------------------------------------------------ rendu sans clignotement (repris de fl-villages) */
function morphKey(n) { if (n.nodeType !== 1) return null; for (const a of ["data-k", "data-tab", "data-table", "data-regle"]) { const v = n.getAttribute(a); if (v != null) return `${n.tagName}|${a}|${v}`; } return null; }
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
const TABS = [["chateau", "Créer un château"], ["forteresse", "La forteresse"], ["tables", "Tables"], ["regles", "Règles"], ["aide", "Aide"]];

class ChateauxApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-chateaux", classes: ["fl-chateaux"], tag: "div", window: { title: "Châteaux et forteresses", icon: "fa-solid fa-chess-rook", resizable: true }, position: { width: 940, height: 780 } };
  tab = "chateau";
  opts = { type: "", terrain: "", nom: "" };
  chateau = game.settings.get(MOD, "dernier")?.id ? game.settings.get(MOD, "dernier") : null; // le dernier château créé revient après un rechargement
  fort = null;      // id de la forteresse ouverte
  table = null; essai = null; q = ""; regle = "intro";
  flash = null;

  async _renderHTML() {
    if (!donnees()) return `<nav class="flch-nav"><a class="flch-tab active"><span>Châteaux et forteresses</span></a></nav><section class="flch-body">${this.#vide()}</section>`;
    const nav = TABS.map(([id, l]) => `<a class="flch-tab${this.tab === id ? " active" : ""}" data-tab="${id}"><span>${l}</span></a>`).join("");
    const cherche = this.tab === "tables" ? `<input type="search" class="flch-search" data-q placeholder="Chercher une table ou un résultat…" value="${esc(this.q)}">` : "";
    const corps = { chateau: () => this.#chateau(), forteresse: () => this.#forteresse(), tables: () => this.#tables(), regles: () => this.#regles(), aide: () => this.#aide() }[this.tab]();
    return `<nav class="flch-nav">${nav}${cherche}</nav><section class="flch-body">${corps}</section>`;
  }
  _replaceHTML(html, content) {
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    const change = this._last !== this.tab;
    morphChildren(content, tpl.content);
    if (change) { content.querySelector(".flch-scroll")?.scrollTo?.(0, 0); const b = content.querySelector(".flch-body"); b?.classList.remove("flch-enter"); void b?.offsetWidth; b?.classList.add("flch-enter"); }
    if (this.flash) { for (const k of this.flash) { const l = content.querySelector(`[data-k="l:${CSS.escape(k)}"]`); l?.classList.remove("flch-flash"); void l?.offsetWidth; l?.classList.add("flch-flash"); } this.flash = null; }
    this._last = this.tab;
  }
  _onRender() {
    const el = this.element; if (el.dataset.flcBound) return; el.dataset.flcBound = "1";
    el.addEventListener("click", (ev) => this.#clic(ev));
    el.addEventListener("change", (ev) => this.#change(ev));
    el.addEventListener("input", (ev) => { if (ev.target.matches("[data-q]")) { this.q = ev.target.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 200); } });
  }
  get forteresse() { const l = forteresses(); return l.find((x) => x.id === this.fort) ?? l[0] ?? null; }

  #vide() {
    return `<div class="flch-empty"><img class="flch-raven" src="${SYS_ART}/ravens/raven4.webp" alt=""><h2>Aucune table importée</h2>
      <p>Ce module ne contient aucun texte des livres. Activez le module privé <b>${PRIVE}</b> dans ce monde, ou importez votre fichier de tables (<code>chateaux.json</code>).</p>
      <button type="button" class="flch-official" data-act="import"><i class="fa-solid fa-file-import"></i> Importer les tables</button></div>`;
  }

  /* ---------------- créer un château */
  #chateau() {
    const o = this.opts, c = this.chateau;
    const choix = (k) => [`<option value="">Au hasard</option>`, ...M.table(DATA, k).entrees.map((e) => `<option value="${esc(e.nom)}" ${o[k === "taille" ? "type" : k] === e.nom ? "selected" : ""}>${esc(e.nom)}</option>`)].join("");
    const form = `<div class="flch-card flch-form" data-k="form"><div class="flch-champs">
        <label>Taille<select data-opt="type">${choix("taille")}</select></label>
        <label>Emplacement<select data-opt="terrain">${choix("terrain")}</select></label>
        <label>Nom<span class="flch-row"><input type="text" data-opt="nom" placeholder="Au hasard" value="${esc(c?.nom ?? o.nom)}"><button type="button" class="flch-small" data-act="nom" title="Tirer un nom"><i class="fa-solid fa-dice"></i></button></span></label></div>
      <div class="flch-buttons"><button type="button" class="flch-official" data-act="creer"><i class="fa-solid fa-dice-d20"></i> ${c ? "Tout relancer" : "Créer le château"}</button>
        ${c ? `<button type="button" data-act="journal"><i class="fa-solid fa-book-open"></i> En faire un journal</button><button type="button" data-act="prendre"><i class="fa-solid fa-flag"></i> En faire la forteresse des PJ</button>` : ""}</div></div>`;
    return `<div class="flch-scroll">${form}${c ? `<div class="flch-card" data-k="fiche">${ficheChateau(c, { outils: true })}</div>` : `<p class="flch-hint flch-center" data-k="vide">Lancez tout d'un coup, puis relancez avec le dé les lignes qui ne vous plaisent pas.</p>`}</div>`;
  }

  /* ---------------- la forteresse */
  #forteresse() {
    const l = forteresses(), f = this.forteresse;
    if (!f) return `<div class="flch-empty"><img class="flch-raven" src="${SYS_ART}/ravens/raven2.webp" alt=""><h2>Pas encore de forteresse</h2>
      <p>Créez un château, puis « En faire la forteresse des PJ » : chaque lieu garde l'état où ils l'ont trouvé. Ou partez d'un terrain nu.</p>
      <button type="button" class="flch-official" data-act="neuve"><i class="fa-solid fa-hammer"></i> Partir de zéro</button></div>`;
    const belle = belleSaison(), saison = belle ?? f.belle;
    const barre = `<div class="flch-card flch-form" data-k="fbarre"><div class="flch-champs">
        <label>Forteresse<select data-fort>${l.map((x) => `<option value="${esc(x.id)}" ${x.id === f.id ? "selected" : ""}>${esc(x.nom)}</option>`).join("")}</select></label>
        <label>Nom<input type="text" data-f="nom" value="${esc(f.nom)}"></label>
        <label>Trésor : ${pieces(f.tresor)}<span class="flch-row"><input type="text" data-tresor placeholder="+50 argent, −2 or…"><button type="button" class="flch-small" data-act="tresor">Compter</button></span></label></div>
      <div class="flch-buttons"><button type="button" class="flch-official" data-act="semaine"><i class="fa-solid fa-calendar-week"></i> Passer une semaine</button>
        <button type="button" data-act="mois"><i class="fa-solid fa-chess-knight"></i> Forces ennemies du mois</button><button type="button" data-act="trimestre"><i class="fa-solid fa-coins"></i> Entretien du trimestre</button></div>
      <label class="flch-check"><input type="checkbox" data-f="belle" ${saison ? "checked" : ""} ${belle == null ? "" : "disabled"}> <span>Printemps ou été : les jardins produisent${belle == null ? "" : " (suivi par Le Temps des Contrées)"}</span></label>
      <label class="flch-check"><input type="checkbox" data-f="arret" ${f.arret ? "checked" : ""}> <span>Travail arrêté : aucun revenu, mais une maladie passe plus vite</span></label></div>`;
    const ret = enRetard(f);
    const alertes = [ret ? `<p class="flch-alerte" data-k="al-r">D'après le calendrier, il reste à jouer <b>${esc(retardTxt(ret))}</b>. <a data-act="rattraper">Tout jouer</a> · <a data-act="recaler">Sans rien jouer</a></p>` : "",
      f.maladie ? `<p class="flch-alerte" data-k="al-m"><b>Maladie</b> dans la forteresse (virulence ${f.maladie.virulence}). Revenus réduits de moitié. <a data-act="gueri">Elle est terminée</a></p>` : "",
      f.colere ? `<p class="flch-alerte" data-k="al-c"><b>Mécontentement</b> : les ouvriers refusent de travailler, aucun revenu. <a data-act="calme">Le problème est réglé</a></p>` : "",
      ...f.ennemis.filter((e) => e.attaque).map((e) => `<p class="flch-alerte" data-k="al-${e.id}"><b>${esc(e.groupes.map((g) => g.nom).join(" et "))}</b> : l'armée est en marche.${globalThis.FLBatailles?.open ? ` <a data-assaut="${e.id}">Mener l'assaut dans Batailles et sièges</a>` : ""}</p>`)].join("");
    const familles = FAMILLES.map(([k, t]) => { const x = parFamille(f, k); return x.length ? this.#lieux(f, t, x) : ""; }).join("");
    const possible = DATA.installations.filter((i) => i.repetable || !f.lieux.some((x) => x.inst === i.id));
    const ajout = `<div class="flch-ajout" data-k="ajout"><select data-ajout>${FAMILLES.map(([k, t]) => `<optgroup label="${t}">${possible.filter((i) => i.famille === k).map((i) => `<option value="${i.id}">${esc(i.nom)} (${i.cout} argent, ${pl(i.jours, "jour")} par niveau)</option>`).join("")}</optgroup>`).join("")}</select>
      <button type="button" data-act="ajouter"><i class="fa-solid fa-plus"></i> Ajouter un chantier</button></div>`;
    const recoltes = [["moisson", "Moisson", "fa-wheat-awn"], ["tonte", "Tonte des moutons", "fa-scissors"]].map(([k, t, ic]) => { const g = M.revenuPeriode(DATA, f, k); return g ? `<button type="button" data-act="recolte" data-periode="${k}"><i class="fa-solid ${ic}"></i> ${t} (+${pieces(g)})</button>` : ""; }).join("");
    return `<div class="flch-scroll">${barre}${alertes}<div class="flch-card" data-k="fcorps-${esc(f.id)}"><h2>${esc(f.nom)}</h2>${chiffres(f)}
      ${familles || `<p class="flch-hint flch-center">Aucune installation. Ajoutez un premier chantier.</p>`}${ajout}${recoltes ? `<div class="flch-buttons">${recoltes}</div>` : ""}</div>
      <div class="flch-card" data-k="fres">${this.#filons(f)}</div><div class="flch-card" data-k="fenn">${this.#ennemis(f)}</div>
      ${f.journal.length ? `<div class="flch-card" data-k="fjour"><h3>Ce qui s'est passé</h3>${f.journal.slice(0, 8).map((r) => `<div class="flch-rapport"><b>${esc(r.titre)}</b>${rapportHTML(r)}</div>`).join("")}</div>` : ""}
      <div class="flch-buttons" data-k="fpied"><button type="button" data-act="fjournal"><i class="fa-solid fa-book-open"></i> En faire un journal</button><button type="button" data-act="fsysteme"><i class="fa-solid fa-id-card"></i> Fiche de forteresse du jeu</button>
        <button type="button" data-act="neuve"><i class="fa-solid fa-hammer"></i> Autre forteresse</button><button type="button" data-act="fsuppr"><i class="fa-solid fa-trash"></i> Supprimer</button></div></div>`;
  }
  #lieux(f, titre, lieux) {
    const mines = DATA.installations.filter((i) => i.mine);
    return `<h4>${titre}</h4><table class="flch-table"><thead><tr><th>Installation</th><th>Niveau</th><th class="flch-num">Rapporte</th><th class="flch-num">Entretien</th><th></th></tr></thead><tbody>${lieux.map((l) => {
      const i = M.inst(DATA, l.inst), c = M.chantier(DATA, l);
      const nom = i.mine ? `<select data-mine="${l.uid}" title="Ce qu'on y extrait">${mines.map((m) => `<option value="${m.id}" ${m.id === i.id ? "selected" : ""}>${esc(m.nom)}</option>`).join("")}</select>` : `<b>${esc(i.nom)}</b>`;
      return `<tr data-k="lieu:${l.uid}" class="${l.niveau ? "" : "flch-ruine"}"><td>${nom}<br><span class="flch-txt">${esc(detailInst(i, l.niveau))}</span></td>
        <td class="flch-nivc">${losanges(l.niveau)}<br><span class="flch-etatnom">${esc(etatNom(l.niveau))}</span></td><td class="flch-num">${rapporte(l) || "—"}</td>
        <td class="flch-num">${l.niveau ? `<label title="Payer l'entretien de ce lieu au prochain trimestre">${i.cout} argent <input type="checkbox" data-paye="${l.uid}" ${l.paye ? "checked" : ""}></label>` : "—"}</td>
        <td class="flch-actes">${c ? `<a data-chantier="${l.uid}" title="Monter au niveau ${c.vers} : ${c.cout} argent, ${pl(c.jours, "jour")}"><i class="fa-solid fa-hammer"></i></a>` : ""}<a data-moins="${l.uid}" title="Baisser d'un niveau"><i class="fa-solid fa-arrow-down"></i></a><a data-oter="${l.uid}" title="Retirer ce lieu"><i class="fa-solid fa-xmark"></i></a></td></tr>`;
    }).join("")}</tbody></table>`;
  }
  #filons(f) {
    if (!f.filons) return `<h3>Ressources de l'hexagone</h3><p class="flch-hint flch-center">Un jet par ressource dit ce que la terre peut donner. Un lieu dont la ressource est absente ne rapporte rien.</p><div class="flch-buttons"><button type="button" data-act="prospecter"><i class="fa-solid fa-mountain"></i> Tirer les ressources</button></div>`;
    return `<h3>Ressources de l'hexagone</h3><div class="flch-chiffres" style="grid-template-columns:repeat(${DATA.filons.length},minmax(0,1fr))">${DATA.filons.map((x) => `<div><b>${f.filons[x.id] === "0" ? "—" : f.filons[x.id].toUpperCase()}</b><span>${esc(x.nom)}</span></div>`).join("")}</div>
      <p class="flch-hint">Elles s'usent à chaque « Entretien du trimestre ».</p><div class="flch-buttons"><button type="button" data-act="repousse"><i class="fa-solid fa-seedling"></i> Six mois sans exploitation</button><button type="button" data-act="prospecter"><i class="fa-solid fa-dice"></i> Relancer les ressources</button></div>`;
  }
  #ennemis(f) {
    const vs = DATA.variables.map((v) => `<label class="flch-check"><input type="checkbox" data-var="${v.id}" ${v.auto ? (M.etatGeneral(f) >= 4 ? "checked" : "") + " disabled" : f.variables[v.id] ? "checked" : ""}> <span>${esc(v.nom)} <span class="flch-tag">${signe(v.mod)}</span></span></label>`).join("");
    const es = f.ennemis.map((e) => `<div class="flch-ligne" data-k="enn:${e.id}"><div class="flch-lib">${esc(e.groupes.map((g) => g.nom).join(" et "))}</div><div class="flch-val">${e.groupes.map((g) => `<b>${g.nb}</b> ${esc(g.nom.toLowerCase())}`).join(", ")}. ${esc(e.objectif)}.
      ${e.attaque ? ` <span class="flch-danger">En marche.</span>` : ` <span class="flch-tag" title="Modificateur du prochain jet : forteresse et jets précédents">prochain jet ${signe(M.variables(DATA, f) + e.suite)}</span>`} <a data-vaincu="${e.id}">Retirer</a></div></div>`).join("");
    return `<h3>Les forces ennemies</h3>${es || `<p class="flch-hint flch-center">Personne ne menace la forteresse pour l'instant.</p>`}<h4>La forteresse…</h4>${vs}`;
  }

  /* ---------------- tables, règles, aide */
  #tables() {
    const q = norm(this.q), dit = (e) => (e.cols ? e.cols.join(" ") : e.nom);
    const liste = DATA.sections.map((s) => { const ts = DATA.tables.filter((t) => t.section === s && (!q || norm(t.titre).includes(q) || t.entrees.some((e) => norm(dit(e)).includes(q)))); return ts.length ? `<h4>${esc(s)}</h4><ul class="flch-liste">${ts.map((t) => `<li data-table="${t.id}" class="${this.table === t.id ? "sel" : ""}"><span>${esc(t.titre)}</span> <span class="flch-tag">${t.des}</span></li>`).join("")}</ul>` : ""; }).join("") || `<p class="flch-hint">Rien ne correspond.</p>`;
    const t = this.table && M.table(DATA, this.table); let detail = `<p class="flch-hint flch-center">Choisissez une table à gauche pour la lire ou la lancer.</p>`;
    if (t) {
      const extra = [["annees", "Années"], ["evts", "Événements"], ["lieux", "Lieux"], ["mod", "Mod."], ["defense", "Défense"], ["mult", "Mult."], ["seuil", "Présent si"], ["petit", "Petit"], ["moyen", "Moyen"], ["grand", "Grand"]].filter(([k]) => t.entrees.some((e) => e[k] != null));
      const val = (k, v) => (v == null ? "" : k === "mod" || k === "defense" ? signe(v) : k === "mult" ? (v < 1 ? `÷${1 / v}` : `×${v}`) : k === "seuil" ? `≤ ${v}` : String(v).replace(/\*/g, " × ").replace(/(^|[+ ])d(\d)/g, "$11d$2"));
      const pg = (e) => (e.de < -50 ? `≤ ${e.a}` : e.a > 90 ? `≥ ${e.de}` : e.de === e.a ? e.de : `${e.de}–${e.a}`);
      const lib = (s) => esc(String(s).replace(/\{(\w+)\}/g, (_, k) => (/^d\d/.test(k) ? `1${k}` : `[${k}]`)));
      const cols = t.colonnes ?? ["Résultat"];
      const des = (e) => (e.texte ? `<br><span class="flch-txt">${esc(e.texte)}</span>` : "") + (e.des && e.des !== "0" ? ` <span class="flch-txt">(${e.signe < 0 ? "−" : "+"}${e.des}, prochain jet ${signe(e.suite)})</span>` : e.suite && typeof e.suite === "number" ? ` <span class="flch-txt">(prochain jet ${signe(e.suite)})</span>` : "") + (e.guide ? ` <span class="flch-txt">p. ${e.guide}</span>` : "");
      detail = `<h3>${esc(t.titre)}</h3><p class="flch-sub">${t.des.toUpperCase()} · ${esc(t.source)}</p>${t.aide ? `<p class="flch-hint">${esc(t.aide)}</p>` : ""}
        <div class="flch-buttons"><button type="button" class="flch-official" data-act="lancer"><i class="fa-solid fa-dice"></i> Lancer (le résultat va aussi dans le chat, pour le MJ)</button></div>
        ${this.essai?.id === t.id ? `<div class="flch-essai" data-k="essai:${this.essai.cle}">${this.#essai()}</div>` : ""}
        <table class="flch-table"><thead><tr><th>${t.des.toUpperCase()}</th>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}${extra.map(([, l]) => `<th class="flch-num">${l}</th>`).join("")}</tr></thead>
        <tbody>${t.entrees.map((e) => `<tr><td class="flch-plage">${pg(e)}</td>${(e.cols ?? [e.nom]).map((c, i) => `<td>${lib(c)}${i ? "" : des(e)}</td>`).join("")}${extra.map(([k]) => `<td class="flch-num">${val(k, e[k])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
    return `<div class="flch-split"><div class="flch-scroll">${liste}</div><div class="flch-detail" data-k="t:${esc(this.table ?? "")}">${detail}</div></div>`;
  }
  #essai() { const r = this.essai; return `${r.cols ? r.cols.map(esc).join(" · ") : `<b>${esc(r.nom)}</b>${r.e?.texte ? `. ${esc(r.e.texte)}` : ""}`}${jetTxt(r)}`; }
  #regles() {
    const parties = [...new Set(DATA.regles.map((r) => r.partie))], r = DATA.regles.find((x) => x.id === this.regle) ?? DATA.regles[0];
    const liste = parties.map((p) => `<h4>${esc(p)}</h4><ul class="flch-liste">${DATA.regles.filter((x) => x.partie === p).map((x) => `<li data-regle="${x.id}" class="${x.id === r.id ? "sel" : ""}"><span>${esc(x.titre)}</span></li>`).join("")}</ul>`).join("");
    const liens = (r.tables ?? []).map((k) => `<a data-voir="${k}">${esc(M.table(DATA, k).titre)}</a>`).join(", ");
    const ess = r.id === "essentiels" ? DATA.essentiels.map((e) => `<h4>${esc(e.titre)}</h4><table class="flch-table"><thead><tr><th>1D6</th><th class="flch-num">Petit</th><th class="flch-num">Moyen</th><th class="flch-num">Grand</th></tr></thead><tbody>${e.choix.map((c) => `<tr><td>${esc(c.nom)}</td>${["petit", "moyen", "grand"].map((k) => `<td class="flch-num">${c[k] ? (c[k][0] === c[k][1] ? c[k][0] : c[k].join("–")) : "—"}</td>`).join("")}</tr>`).join("")}</tbody></table>`).join("") : "";
    return `<div class="flch-split"><div class="flch-scroll">${liste}</div><div class="flch-detail" data-k="r:${r.id}"><h3>${esc(r.titre)}</h3><div class="flch-regle">${r.p.map((p) => `<p>${esc(p)}</p>`).join("")}</div>${ess}${liens ? `<p class="flch-hint">Tables : ${liens}.</p>` : ""}</div></div>`;
  }
  #aide() {
    return `<div class="flch-scroll"><div class="flch-card flch-aide"><h3>Comment ça marche</h3><ol>
      <li><b>Créer un château</b> lance toutes les tables dans l'ordre. Le <i class="fa-solid fa-dice"></i> d'une ligne la relance, avec celles qui en dépendent : changer l'état général change l'état des lieux et les habitants.</li>
      <li><b>En faire un journal</b> range le château dans le dossier « ${DOSSIER} », visible du MJ seul tant que vous ne le partagez pas.</li>
      <li><b>En faire la forteresse des PJ</b> reprend les lieux au niveau où ils ont été trouvés. Les éléments essentiels prennent celui de l'état général.</li>
      <li><b>Le marteau</b> d'un lieu ouvre son chantier : coût, temps et succès demandés. L'argent n'est pris dans le trésor que si le jet réussit.</li>
      <li><b>Passer une semaine</b> lance les événements internes, laisse les lieux qui protègent les annuler, puis ajoute les revenus au trésor. La moisson et la tonte se comptent à part, avec leur bouton.</li>
      <li><b>Entretien du trimestre</b> paie les lieux cochés. Les autres risquent de perdre un niveau. Il use aussi les ressources de l'hexagone.</li>
      <li><b>Forces ennemies du mois</b> cherche une nouvelle menace, puis fait grandir ou se disperser celles qui existent. Cochez d'abord ce qui est vrai pour la forteresse. Quand une armée se met en marche, « Mener l'assaut » l'envoie dans « Batailles et sièges » avec les défenses de la forteresse.</li>
      <li><b>Avec Le Temps des Contrées</b>, la forteresse suit la date : quand des semaines, un mois ou une saison ont passé, un bandeau (et la Maison) propose de tout jouer d'un coup, dans l'ordre. Si le trésor ne peut pas payer l'entretien, tout s'arrête là et vous choisissez.</li>
      <li><b>Fiche de forteresse du jeu</b> crée ou met à jour l'acteur « Forteresse » du système, avec une installation par lieu.</li></ol>
      <h4>Choix faits pour ce module</h4><p>Le livre laisse quelques points ouverts. Ici, le nom du château est inventé ; le champ, le jardin, le pâturage et la bergerie usent la même ressource, la pâture ; une mine trouvée dans un château est une mine de fer tant que vous ne la changez pas ; un lieu dont la ressource est absente ne rapporte rien.</p>
      <h4>Les tables</h4><p>${DATA.tables.length} tables et ${DATA.installations.length} installations${PRIVES ? " (module privé)" : " importées"}, d'après ${esc(DATA.source)}. <span class="flch-hint">Ce module ne contient aucun texte des livres.</span></p>
      <div class="flch-buttons"><button type="button" data-act="import"><i class="fa-solid fa-file-import"></i> Importer un fichier de tables</button></div><p class="flch-hint">Raccourci : Alt+B (⌥B). Bouton dans les outils des notes de la scène et dans la Maison.</p></div></div>`;
  }

  /* ---------------- actions */
  async #clic(ev) {
    const a = ev.target.closest("[data-tab],[data-act],[data-relancer],[data-table],[data-regle],[data-voir],[data-chantier],[data-moins],[data-oter],[data-vaincu],[data-assaut]"); if (!a) return;
    const x = a.dataset;
    if (x.tab) { this.tab = x.tab; return this.render(); }
    if (x.table) { this.table = x.table; this.essai = null; return this.render(); }
    if (x.voir) { this.table = x.voir; this.essai = null; this.q = ""; this.tab = "tables"; return this.render(); }
    if (x.regle) { this.regle = x.regle; return this.render(); }
    if (x.relancer) { this.flash = M.relancer(DATA, this.chateau, x.relancer, this.opts); this.#retenir(); return this.render(); }
    if (x.chantier) return this.#chantier(x.chantier);
    if (x.moins) return this.#modifier((f) => { const l = f.lieux.find((l) => l.uid === x.moins); l.niveau = Math.max(0, l.niveau - 1); });
    if (x.oter) { const l = this.forteresse.lieux.find((l) => l.uid === x.oter); return (await this.#sur(`Retirer « ${M.inst(DATA, l.inst).nom} » de la forteresse ?`)) && this.#modifier((f) => { f.lieux = f.lieux.filter((l) => l.uid !== x.oter); }); }
    if (x.vaincu) return this.#modifier((f) => { f.ennemis = f.ennemis.filter((e) => e.id !== x.vaincu); });
    if (x.assaut) return this.#assaut(x.assaut);
    switch (x.act) {
      case "import": return importer();
      case "nom": { const n = M.nomChateau(); if (this.chateau) { this.chateau.nom = n; this.#retenir(); } else this.opts.nom = n; return this.render(); }
      case "creer": { const nom = this.chateau ? "" : this.opts.nom; this.chateau = M.creer(DATA, { ...this.opts, nom }); this.#retenir(); return this.render(); }
      case "journal": return enJournal(this.chateau.nom, ficheChateau(this.chateau), { chateau: this.chateau.id });
      case "prendre": { const f = M.depuisChateau(DATA, this.chateau); f.suivi = dates(); this.fort = f.id; this.tab = "forteresse"; await garder(f); return this.render(); }
      case "neuve": { const f = M.nouvelleForteresse(DATA, "Nouvelle forteresse"); f.suivi = dates(); this.fort = f.id; await garder(f); return this.render(); }
      case "tresor": {
        const txt = norm(this.element.querySelector("[data-tresor]").value).replace(/−/g, "-"), m = txt.match(/^([+-]?)\s*(\d+)\s*(or|argent|cuivre|o|a|c)?$/);
        if (!m) return ui.notifications.warn("Écrivez par exemple « +50 argent », « -2 or » ou « 30 cuivre ».");
        const n = (m[1] === "-" ? -1 : 1) * Number(m[2]) * ({ o: 100, c: 1 }[m[3]?.[0]] ?? 10);
        this.element.querySelector("[data-tresor]").value = ""; return this.#modifier((f) => { f.tresor = Math.max(0, f.tresor + n); });
      }
      case "semaine": return this.#temps((f) => { const b = belleSaison(); if (b != null) f.belle = b; return M.semaine(DATA, f); }, "sem");
      case "mois": return this.#temps((f) => M.mois(DATA, f), "mois");
      case "trimestre": return this.#temps((f) => M.trimestre(DATA, f), "trim");
      case "rattraper": return jouerRetard(this.forteresse.id);
      case "recaler": return recaler(this.forteresse.id);
      case "repousse": return this.#temps((f) => M.repousse(DATA, f));
      case "recolte": return this.#temps((f) => { const g = M.revenuPeriode(DATA, f, x.periode); f.tresor += g; return { titre: x.periode === "tonte" ? "Tonte des moutons" : "Moisson", lignes: [], gain: g }; });
      case "prospecter": return (!this.forteresse.filons || await this.#sur("Relancer toutes les ressources de l'hexagone ?")) && this.#modifier((f) => M.prospecter(DATA, f));
      case "gueri": return this.#modifier((f) => { f.maladie = null; });
      case "calme": return this.#modifier((f) => { f.colere = false; });
      case "ajouter": { const k = this.element.querySelector("[data-ajout]").value; return k && this.#modifier((f) => { f.lieux.push(M.lieuNeuf(k)); }); }
      case "fjournal": return enJournal(this.forteresse.nom, ficheForteresse(this.forteresse), { forteresse: this.forteresse.id });
      case "fsysteme": return ficheSysteme(this.forteresse);
      case "fsuppr": { const f = this.forteresse; if (!(await this.#sur(`Supprimer « ${f.nom} » et tout son suivi ? C'est définitif.`))) return; this.fort = null; await game.settings.set(MOD, "forteresses", forteresses().filter((z) => z.id !== f.id)); return this.render(); }
      case "lancer": { this.essai = { ...M.tirer(DATA, this.table), cle: foundry.utils.randomID() }; this.render(); return auChat(M.table(DATA, this.table).titre, `<p>${this.#essai()}</p>`); }
    }
  }
  #change(ev) {
    const el = ev.target, x = el.dataset;
    if (x.opt) { if (x.opt === "nom" && this.chateau) { this.chateau.nom = el.value.trim() || this.chateau.nom; this.#retenir(); } else this.opts[x.opt] = el.value.trim(); if (x.opt === "nom") this.render(); }
    else if ("fort" in x) { this.fort = el.value; this.render(); }
    else if (x.f) this.#modifier((f) => { f[x.f] = el.type === "checkbox" ? el.checked : el.value.trim() || f.nom; });
    else if (x.paye) this.#modifier((f) => { f.lieux.find((l) => l.uid === x.paye).paye = el.checked; });
    else if (x.mine) this.#modifier((f) => { f.lieux.find((l) => l.uid === x.mine).inst = el.value; });
    else if (x.var) this.#modifier((f) => { f.variables[x.var] = el.checked; });
  }
  #retenir() { game.settings.set(MOD, "dernier", this.chateau); }
  async #modifier(fn) { const f = foundry.utils.deepClone(this.forteresse); if (!f) return; this.fort = f.id; const r = fn(f); await garder(f); this.render(); return r; }
  /** L'armée en marche arrive sous les murs : « Batailles et sièges » reçoit les défenses debout et les assaillants. */
  #assaut(id) {
    const f = this.forteresse, e = f.ennemis.find((z) => z.id === id), a = (k) => M.debout(f).some((l) => l.inst === k); if (!e) return;
    return globalThis.FLBatailles?.open?.({ assaut: { nom: f.nom, assaillants: e.groupes.map((g) => ({ nom: g.nom, nb: g.nb })),
      defenses: { murs: a("remparts"), palissade: a("palissade"), tour: a("tour_garde"), donjon: a("maitresse"), douves: a("douves"), herse: a("herse"), egout: a("egouts") } } });
  }
  /** Fait passer du temps : compte rendu dans le suivi et dans le chat du MJ. */
  async #temps(fn, suivi = null) {
    const f = foundry.utils.deepClone(this.forteresse), r = fn(f); this.fort = f.id;
    if (r.manque) return ui.notifications.warn(`Il manque ${pieces(r.manque)} au trésor. Décochez des lieux à ne pas entretenir, ou ajoutez de l'argent.`);
    f.journal.unshift(r); f.journal.length = Math.min(f.journal.length, 30);
    if (suivi && f.suivi) f.suivi[suivi]++; // joué à la main : le calendrier ne le redemandera pas
    await garder(f); this.render(); return auChat(`${f.nom} : ${r.titre}`, rapportHTML(r));
  }
  #sur(q) { return foundry.applications.api.DialogV2.confirm({ window: { title: "Châteaux et forteresses" }, content: `<p>${esc(q)}</p>` }).catch(() => false); }
  async #chantier(uid) {
    const f = this.forteresse, l = f.lieux.find((x) => x.uid === uid), i = M.inst(DATA, l.inst), c = M.chantier(DATA, l); if (!c) return;
    const manque = c.cout * 10 - f.tresor;
    const ok = await foundry.applications.api.DialogV2.wait({
      window: { title: `Chantier : ${i.nom}` }, rejectClose: false,
      content: `<p>Du niveau ${l.niveau} au niveau ${c.vers} (${esc(etatNom(c.vers).toLowerCase())}) : <b>${c.cout} argent</b> et <b>${pl(c.jours, "jour")}</b>.</p><p>${c.succes > 1 ? `Il faut <b>${c.succes} succès dans un seul jet</b> d'Artisanat.` : "Il faut <b>un succès</b> en Artisanat."}</p>${manque > 0 ? `<p>Il manque ${pieces(manque)} au trésor.</p>` : ""}`,
      buttons: [{ action: "oui", label: "Réussi : payer et bâtir", icon: "fa-solid fa-check", disabled: manque > 0 }, { action: "non", label: "Raté : temps perdu", icon: "fa-solid fa-hourglass-end", default: true }]
    });
    if (ok === "oui") { await this.#modifier((f) => M.monter(DATA, f, f.lieux.find((x) => x.uid === uid))); globalThis.FLExperience?.cocher?.("forteresse", null, i.nom); return ui.notifications.info(`${i.nom} : niveau ${c.vers}.`); }
    if (ok === "non") return ui.notifications.info(`${pl(c.jours, "jour")} de travail perdu${c.jours > 1 ? "s" : ""}. Le jet peut être retenté.`);
  }
}

/* ------------------------------------------------------------------ journaux créés avant la version 1.1 */
/** Chaque module a maintenant ses propres noms de styles (ils se mélangeaient avec ceux d'autres modules) : on les corrige une fois dans nos journaux. */
async function moderniser() {
  if (!game.users.activeGM?.isSelf) return;
  for (const j of game.journal) {
    if (!j.flags?.[MOD]) continue;
    const maj = j.pages.filter((p) => /\bflc-[a-z]/.test(p.text?.content ?? "")).map((p) => ({ _id: p.id, "text.content": p.text.content.replace(/\bflc-(?=[a-z])/g, "flch-") }));
    if (maj.length) await j.updateEmbeddedDocuments("JournalEntryPage", maj).catch((e) => console.warn(`${MOD} | journal non mis à jour`, j.name, e));
  }
}

/* ------------------------------------------------------------------ ouverture, réglages, bouton */
let app = null;
function open(tab) { if (!game.user.isGM) return ui.notifications.warn("Les châteaux et forteresses sont réservés au MJ."); app ??= new ChateauxApp(); if (typeof tab === "string") app.tab = tab; return app.render({ force: true }); }

Hooks.once("init", () => {
  game.settings.register(MOD, "tables", { scope: "world", config: false, type: Object, default: {}, onChange: () => { DATA = null; if (app?.rendered) app.render(); } });
  game.settings.register(MOD, "dernier", { scope: "client", config: false, type: Object, default: {} });
  game.settings.register(MOD, "forteresses", { scope: "world", config: false, type: Array, default: [], onChange: () => { if (app?.rendered) app.render(); } });
  game.keybindings.register(MOD, "open", { name: "Ouvrir Châteaux et forteresses", editable: [{ key: "KeyB", modifiers: ["Alt"] }], restricted: true, onDown: () => { open(); return true; } });
});
Hooks.once("ready", async () => { chargerPrive(); globalThis.FLChateaux = { open, creer: (o) => (donnees() ? M.creer(DATA, o) : null), importer,
  /** Pour la Maison : ce que le calendrier demande de jouer. */
  aJouer: () => (game.user.isGM && donnees() ? forteresses().map((f) => [f, enRetard(f)]).filter(([, r]) => r).map(([f, r]) => ({ id: f.id, nom: f.nom, quoi: retardTxt(r) })) : []), jouer: jouerRetard, recaler };
  await moderniser(); await commencerSuivi(); });
Hooks.on("updateWorldTime", () => { if (app?.rendered) app.render(); });
Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const notes = controls.notes ?? controls.journal; if (!notes?.tools) return;
  notes.tools["fl-chateaux"] = { name: "fl-chateaux", title: "Châteaux et forteresses (Alt/⌥+B)", icon: "fa-solid fa-chess-rook", button: true, onChange: () => open(), order: 102 };
});
