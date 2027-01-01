// Forbidden Lands – Villages et comptoirs
// Crée des avant-postes, hameaux, villages et comptoirs de traite complets en lançant des tables dans l'ordre,
// chaque résultat pouvant changer les jets suivants. Les tables s'importent depuis un fichier privé (aucun texte des
// livres dans ce module). La fiche obtenue devient un journal du monde, à la mise en page du jeu.
import { generer, relancer, nouveauNom, valider, tirer, indexer, modifiable, completer, facteursDe, peuplesDe } from "./moteur.mjs";
import { pourBourgs } from "./bourg.mjs";
import { compendiumPNJ, fichePNJ, ficheChef, COMP, chercherPortraits, portraitDe, promptImage, installes, installer, liberer } from "./pnj.mjs";

const MOD = "fl-villages";
const SYS_ART = "systems/forbidden-lands/assets/journal-art";
const DOSSIER = "Villages et comptoirs";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sansAccent = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const signe = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "");

/* ------------------------------------------------------------------ données importées */
/* Le contenu privé vient soit du module privé « fl-villages-prive » (tables, lieux tout faits et cartes),
   soit d'un fichier de tables importé à la main. Le module privé passe en premier. */
const PRIVE = "fl-villages-prive";
const cheminPrive = (f) => `modules/${PRIVE}/${f}`;
let DATA = null, INDEX = null, PRIVES = null, LIEUX = null, PNJS = null, AUBERGES = null, REGLES = null;
const donnees = () => {
  if (DATA) return DATA;
  const d = PRIVES?.tables ?? game.settings.get(MOD, "tables");
  DATA = d?.format === "fl-villages" ? d : null;
  INDEX = DATA ? indexer(DATA) : null;
  return DATA;
};
async function chargerPrive() {
  if (!game.user.isGM || !game.modules.get(PRIVE)?.active) return; // les secrets des PNJ ne vont pas chez les joueurs
  const lire = async (f) => { try { const r = await fetch(cheminPrive(f), { cache: "no-cache" }); return r.ok ? r.json() : null; } catch { return null; } };
  const [tables, lieux, pnj, aub] = await Promise.all([lire("donnees/tables.json"), lire("donnees/lieux.json"), lire("donnees/pnj.json"), lire("donnees/auberges.json")]);
  AUBERGES = aub?.format === "fl-villages-auberges" ? aub.auberges : null;
  REGLES = aub?.format === "fl-villages-auberges" ? aub.regles : null;
  PNJS = pnj?.format === "fl-villages-pnj" ? pnj.pnj : null;
  PRIVES = { tables: tables?.format === "fl-villages" ? tables : null };
  LIEUX = lieux?.format === "fl-villages-lieux" ? lieux.lieux : null;
  DATA = null; INDEX = null;
  app?.rendered && app.render();
}

async function importer(app) {
  const input = document.createElement("input");
  input.type = "file"; input.accept = ".json,application/json";
  input.addEventListener("change", async () => {
    const file = input.files?.[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const { tables } = valider(data);
      await game.settings.set(MOD, "tables", data);
      DATA = null; donnees();
      ui.notifications.info(`Tables importées : ${tables} tables.`);
      app?.render();
    } catch (e) { ui.notifications.error(`Import impossible : ${e.message}`); }
  });
  input.click();
}

/* ------------------------------------------------------------------ rendu d'un résultat et d'une fiche */
function jetTxt(r) {
  if (r.jet == null || r.jet === "") return "";
  if (!r.mod) return `<span class="flv-jet" title="Jet">${esc(r.jet)}</span>`;
  return `<span class="flv-jet" title="Jet ${esc(r.brut)}, modificateur ${signe(r.mod)}">${esc(r.brut)} ${signe(r.mod)} → ${esc(r.jet)}</span>`;
}
function colonnes(r) {
  return r.cols.map((c) => `<span class="flv-col"><i>${esc(c.colonne)}</i> ${esc(c.valeur)}</span>`).join(`<span class="flv-sep"> · </span>`);
}
function sous(r, jets) {
  if (!r.sous?.length) return "";
  return `<ul class="flv-sous">${r.sous.map((s) => {
    if (s.epreuve) return `<li><b>${esc(s.nom)}</b> — ${esc(s.issue)}${s.malus ? ` <span class="flv-malus" title="${esc(s.attributs.join(", "))}">${signe(s.malus)} : ${esc(s.attributs.join(", ").toLowerCase())}</span>` : ""}<br><span class="flv-txt">${esc(s.texte)} ${esc(s.issueTexte)}</span></li>`;
    const corps = s.cols && !INDEX?.get(s.id)?.nom ? colonnes(s) : `<b>${esc(s.nom)}</b>`;
    return `<li><span class="flv-sous-lib">${esc(s.titre)}</span> ${corps}${s.texte ? ` <span class="flv-txt">— ${esc(s.texte)}</span>` : ""}${jets ? jetTxt(s) : ""}${sous(s, jets)}</li>`;
  }).join("")}</ul>`;
}
function resultat(r, jets) {
  let tete;
  if (r.cols && !INDEX?.get(r.id)?.nom) tete = colonnes(r);
  else if (r.nom) tete = `<b>${esc(r.nom)}</b>${r.texte ? ` — ${esc(r.texte)}` : ""}`;
  else tete = `<span class="flv-citation">${esc(r.texte)}</span>`;
  const lieux = r.lieux ? `<br><span class="flv-txt"><i>Lieux :</i> ${esc(r.lieux)}</span>` : "";
  return `<div class="flv-res">${tete}${jets ? jetTxt(r) : ""}${lieux}${sous(r, jets)}</div>`;
}

/** La fiche, pour la fenêtre (outils = boutons de relance et jets visibles) ou pour un journal. */
function ficheHTML(f, { outils = false, gensLiens = false } = {}) {
  let sections = DATA?.sections ?? [...new Set(f.lignes.map((l) => l.section))];
  if (f.nature === "auberge") { const a = ["L'auberge", "Les gens de l'auberge", "À l'auberge"]; sections = [...a, ...sections.filter((x) => !a.includes(x))]; }
  const corps = sections.map((sec) => {
    const lignes = f.lignes.filter((l) => l.section === sec);
    if (!lignes.length) return "";
    return `<section class="flv-section" data-k="s:${esc(sec)}"><h2>${esc(sec)}</h2>${lignes.map((l) => {
      const t = INDEX?.get(l.id);
      const vide = !l.resultats.length;
      const info = outils && t ? `<span class="flv-de" title="${esc(t.compte ? `Nombre : ${l.expr ?? "?"}` : t.des)}">${esc(t.compte ? `${l.nombre ?? 0} ${t.des === "poids" ? "tirage" + ((l.nombre ?? 0) > 1 ? "s" : "") : `× ${t.des}`}` : t.des === "fixe" || t.des === "poids" ? "" : t.des)}${l.mod && t && modifiable(t) ? ` ${signe(l.mod)}` : ""}</span>` : "";
      const infoVide = info.replace(/<span class="flv-de"[^>]*>\s*<\/span>/, "");
      const bouton = outils && !l.choisi ? `<a class="flv-relancer" data-relancer="${esc(l.id)}" title="Relancer cette ligne"><i class="fa-solid fa-dice"></i></a>` : "";
      return `<div class="flv-ligne" data-k="l:${esc(l.id)}"><div class="flv-lib">${esc(l.titre)} ${infoVide}${bouton}</div>
        <div class="flv-val">${vide ? `<span class="flv-txt">Aucun.</span>` : l.resultats.map((r) => resultat(r, outils)).join("")}</div></div>`;
    }).join("")}</section>`;
  }).join("");
  const hab = f.habitants && /\d/.test(f.habitants) ? (/^\d+ à \d+$/.test(f.habitants) ? `${f.habitants} habitants` : f.habitants) : "";
  const soustitre = [f.typeNom, hab, f.regionNom].filter(Boolean).join(" · ");
  return `<div class="flv-fiche">
    <header class="flv-tete"><h1>${esc(f.nom)}</h1><p class="flv-soustitre">${esc(soustitre)}</p></header>
    ${corps}${gensHTML(f, { outils, liens: outils || gensLiens, des: gensLiens })}
    ${outils ? "" : `<p class="flv-pied">Les tables donnent des faits ; à vous de trouver pourquoi ils vont ensemble.</p>`}
  </div>`;
}

/* ------------------------------------------------------------------ la fête qui approche (module « Le Temps des Contrées ») */
const PROCHE = 11; // une semaine des Contrées
function feteProche() {
  try {
    const st = globalThis.FLTemps?.getState?.(); if (!st) return null;
    const f = st.date?.isFeast ? { feast: st.date.feast, dans: 0 } : st.nextFeast && st.nextFeast.inDays <= PROCHE ? { feast: st.nextFeast.feast, dans: st.nextFeast.inDays } : null;
    if (!f?.feast) return null;
    return { nom: f.feast.name, sousTitre: f.feast.subtitle, dans: f.dans, coutumes: (f.feast.customs ?? []).map((c) => ({ people: c.people, text: c.text })) };
  } catch (e) { console.warn("fl-villages | calendrier illisible", e); return null; }
}

/**
 * Fête « le jour où la neige a fini de fondre » (données du module privé : fete.quand === "neige").
 * Avec la météo du Temps des Contrées, on suit la neige au sol depuis le début de l'année ;
 * sans météo, on la fixe au premier jour du printemps (la fête qui ouvre le 2e mois).
 * Renvoie { dans } (0 = aujourd'hui), { passee: true } (hier), { bientot: true } (la neige fond) ou null.
 */
function finDeLaNeige() {
  try {
    const st = globalThis.FLTemps?.getState?.(); if (!st?.date) return null;
    const doy = st.date.dayOfYear - 1; if (doy >= 135) return null;
    const debut = st.day - doy;
    let store = {}; try { store = game.settings.get("fl-temps", "weatherDays") ?? {}; } catch { /* météo absente */ }
    const connus = Object.keys(store).map(Number).filter((k) => k >= debut && k <= st.day);
    if (!connus.length) { const dans = debut + 45 - st.day; return dans >= 0 && dans <= PROCHE ? { dans } : dans === -1 ? { passee: true } : null; }
    let cover = 1;
    for (let k = debut; k <= st.day; k++) {
      const x = store[k]; if (!x) continue;
      if (x.snow && x.precip >= 2) cover += x.precip === 3 ? 0.6 : 0.3;
      else if (x.precip >= 2) cover -= 0.35;
      cover -= ({ 2: 0.6, 1: 0.5, 0: 0.2, "-1": 0.05, "-2": 0 }[x.temp] ?? 0.2) * (x.snow ? 0.3 : 1);
      cover = Math.max(0, Math.min(1, cover));
      if (cover <= 0.05) return k === st.day ? { dans: 0 } : st.day - k === 1 ? { passee: true } : null;
    }
    return cover < 0.4 ? { bientot: true } : null;
  } catch (e) { console.warn("fl-villages | fête de la fonte des neiges", e); return null; }
}
const QUAND_FETE = { neige: finDeLaNeige };
function feteAubergeHTML(a) {
  const f = a.fete; if (!f) return "";
  const q = QUAND_FETE[f.quand]?.();
  if (!q) return globalThis.FLTemps ? "" : `<div class="flv-note"><p><b>${esc(f.nom)}.</b> Avec le module Le Temps des Contrées, cette fête s'annonce ici d'elle-même.</p></div>`;
  const quand = q.passee ? "C'était hier." : q.bientot ? "La neige fond : on prépare la fête, elle tombera dans quelques jours." : q.dans === 0 ? "C'est aujourd'hui : la neige a fini de fondre." : q.dans === 1 ? "C'est demain." : `Dans ${q.dans} jours.`;
  return `<section class="flv-section"><h2>Fête du calendrier</h2><div class="flv-ligne"><div class="flv-lib">${esc(f.nom)}</div><div class="flv-val"><b>${esc(quand)}</b><br><span class="flv-txt">${esc(f.texte ?? "")}</span></div></div></section>`;
}

/* ------------------------------------------------------------------ lien avec Le Marchand (fl-marchand) */
const marchand = () => (game.modules.get("fl-marchand")?.active && globalThis.FLMarchand?.ajouterLieu ? globalThis.FLMarchand : null);
const ETAB_PAR_MOT = [[/auberge|refuge/i, "auberge"], [/taverne/i, "taverne"], [/forg|fondeur|armurier/i, "forgeron"], [/écurie|ecurie|monture/i, "ecurie"],
  [/moulin|meunier/i, "moulin"], [/scierie|bûcheron/i, "scierie"], [/temple|sanctuaire|oratoire|guérisseur|main ouverte/i, "temple"], [/milice|gros bras|gens à louer|mercenaire|garde/i, "milice"],
  [/comptoir|magasin|marché|troqueur|échoppe/i, "marche"], [/ponton|port|barque|embarcadère/i, "port"]];
const ATT_MARCHAND = { Hostile: "hostile", "Méfiante": "mefiant", "Réservée": "neutre", Amicale: "amical", Ouverte: "amical" };
/** Tous les textes d'une fiche (noms et descriptions), pour y repérer les établissements. */
const textes = (r) => [r.nom, r.texte, ...(r.cols ?? []).map((c) => c.valeur), ...(r.sous ?? []).flatMap(textes)].filter(Boolean);
/* ------------------------------------------------------------------ auberges remarquables */
const TARIFS_AUBERGE = { 1: [-50, "Auberge misérable"], 2: [-30, "Auberge pauvre"], 4: [75, "Auberge riche"], 5: [200, "Auberge exceptionnelle"] };
const COTES = [["confort", "Confort"], ["tarifs", "Richesse et tarifs"], ["securite", "Sécurité"], ["autorite", "Autorité"]];
const points = (n) => `<span class="flv-cote" title="${n} sur 5">${"●".repeat(n)}<span class="flv-cote-vide">${"○".repeat(5 - n)}</span></span>`;
/** Ce que veut dire un niveau de cote (texte des tables du module privé). */
const coteTexte = (k, n) => INDEX?.get(`cote_${k}`)?.entrees?.find((e) => e.nom === String(n))?.texte ?? "";
/** Accueil lisible par Le Marchand : [{ cible, niveau }] (niveau : reserve, rejet, haine). */
function accueilRegles(txt) {
  const niv = (t) => { const n = sansAccent(t); return /hai|chass/.test(n) ? "haine" : /rejet/.test(n) ? "rejet" : /reserv/.test(n) ? "reserve" : null; };
  return String(txt ?? "").split(";").map((x) => x.split(":")).filter((x) => x.length === 2).flatMap(([c, n]) =>
    c.split(/\s+et\s+/).map((cible) => ({ cible: cible.trim().replace(/^./, (m) => m.toUpperCase()), niveau: niv(n) }))).filter((r) => r.niveau);
}
/** Cotes d'une auberge, au format du Marchand : [{ titre, n, texte }]. */
const cotesPour = (cote) => COTES.filter(([k]) => Number(cote?.[k])).map(([k, titre]) => ({ titre, n: Number(cote[k]), texte: coteTexte(k, cote[k]) }));
/** Cotes lues sur une fiche générée (lignes cote_…). */
const coteDeFiche = (f) => f.cote ?? Object.fromEntries(COTES.map(([k]) => [k, Number(f.lignes.find((l) => l.id === `cote_${k}`)?.resultats?.[0]?.nom) || 0]));
/** Une auberge toute faite mise au format d'une fiche (pour Le Marchand et les fiches du chef). */
function ficheAuberge(a) {
  return { lieuId: `auberge-${a.id}`, nom: a.nom, nature: "auberge", type: "auberge", typeNom: "Auberge", cote: a.cote, lignes: [] };
}
const chefAuberge = (a) => PNJS?.find((p) => p.id === a.chef) ?? null;
function aubergeHTML(a, { outils = false, cartes = true } = {}) {
  const ligne = (t, v) => v ? `<div class="flv-ligne"><div class="flv-lib">${esc(t)}</div><div class="flv-val">${v}</div></div>` : "";
  const cotes = COTES.map(([k, t]) => ligne(t, `${points(a.cote?.[k] ?? 0)} <span class="flv-txt">${esc(coteTexte(k, a.cote?.[k]))}</span>`)).join("");
  const figs = cartes ? (a.cartes ?? []).map((c, i) => `<figure class="flv-carte"><img src="${esc(cheminPrive(`cartes/${c.fichier}`))}" alt="${esc(c.titre)}" data-carte-auberge="${esc(a.id)}:${i}"><figcaption>${esc(c.titre)}</figcaption></figure>`).join("") : "";
  const cle = a.lieux?.length ? `<ol class="flv-cle">${a.lieux.map((x) => `<li value="${esc(x.titre)}">${esc(x.texte)}</li>`).join("")}</ol>` : "";
  const spe = (a.specialites ?? []).map((x) => `<li><b>${esc(x.nom)}</b> <span class="flv-tag">${prixTxtC(x.prix)} ${esc(x.unite ?? "")}</span><br><span class="flv-txt">${esc(x.texte)}</span>${x.effet ? `<br><i>Effet :</i> ${esc(x.effet)}` : ""}</li>`).join("");
  const rum = (a.rumeurs ?? []).map((x) => `<li><b>${esc(x.titre)}.</b> ${esc(x.texte)}</li>`).join("");
  return `<div class="flv-fiche">
    <header class="flv-tete"><h1>${esc(a.nom)}</h1><p class="flv-soustitre">Auberge remarquable</p></header>
    <p class="flv-citation">${esc(a.citation)}</p>
    <section class="flv-section" data-k="s:aub"><h2>L'auberge</h2>${cotes}${ligne("Chambres", esc(a.chambres))}${ligne("Services", esc(a.services))}${ligne("Spécialistes", esc(a.specialistes))}${ligne("Accueil", esc(a.accueil))}</section>
    ${outils ? feteAubergeHTML(a) : ""}${figs}${cle}
    <section class="flv-section flv-histoire"><h2>Histoire et description</h2>${(a.histoire ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}</section>
    ${spe ? `<section class="flv-section"><h2>Spécialités de la maison</h2><ul class="flv-pistes">${spe}</ul></section>` : ""}
    ${rum ? `<section class="flv-section"><h2>Rumeurs et secrets</h2><ul class="flv-pistes">${rum}</ul></section>` : ""}
    ${gensHTML({ lieuId: `auberge-${a.id}`, nom: a.nom }, { liens: outils, des: outils })}
    <div class="flv-note"><p><b>Où la placer (suggestion).</b> ${DATA?.regions?.find((r) => r.id === a.region) ? `${esc(DATA.regions.find((r) => r.id === a.region).nom)}. ` : ""}${esc(a.region_note ?? "")}</p><p><b>Adapté aux Contrées.</b> ${esc(a.adaptation ?? "")}</p>
    <p class="flv-txt">D'après « ${esc(a.original)} » (Auberges remarquables : de la table au comptoir).</p></div>
  </div>`;
}
/** Prix en cuivre au format du Marchand (« 2 a 5 c »). */
function prixTxtC(c) {
  const M = marchand(); if (M?.prixTxt) { try { return esc(M.prixTxt(c)); } catch { /* */ } }
  const o = Math.floor(c / 100), a = Math.floor((c % 100) / 10), r = c % 10;
  return [o && `${o} o`, a && `${a} a`, r && `${r} c`].filter(Boolean).join(" ") || "0 c";
}
function regleHTML(r) {
  const tabs = (r.tables ?? []).map((id) => INDEX?.get(id)).filter(Boolean);
  return `<div class="flv-fiche"><header class="flv-tete"><h1>${esc(r.titre)}</h1><p class="flv-soustitre">Règle maison, facultative</p></header>
    ${(r.p ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}
    ${tabs.length ? `<p class="flv-hint">Tables liées : ${tabs.map((t) => `<a data-voir-table="${esc(t.id)}">${esc(t.titre)}</a>`).join(", ")}.</p>` : ""}</div>`;
}
/** Un journal ou une scène déjà créés sont rouverts au lieu d'être faits en double. */
function dejaFait(liste, quoi, test) {
  const d = liste.find((x) => x.flags?.[MOD] && test(x.flags[MOD])); if (!d) return null;
  ui.notifications.info(quoi === "scène" ? `La scène « ${d.name} » existe déjà : elle est dans votre liste de scènes.` : `Le journal « ${d.name} » existe déjà : je l'ouvre.`);
  if (quoi !== "scène") d.sheet?.render(true);
  return d;
}
async function journalAuberge(a) {
  if (dejaFait(game.journal, "journal", (f) => f.auberge === a.id)) return;
  const folder = (game.folders.find((x) => x.type === "JournalEntry" && x.name === DOSSIER) ?? await Folder.create({ name: DOSSIER, type: "JournalEntry" }))?.id;
  const pages = [{ name: a.nom, type: "text", title: { show: false, level: 1 }, text: { format: 1, content: aubergeHTML(a, { cartes: false }) } }];
  for (const c of a.cartes ?? []) pages.push({ name: c.titre, type: "image", src: cheminPrive(`cartes/${c.fichier}`), title: { show: true, level: 1 }, image: { caption: c.titre } });
  const j = await JournalEntry.create({ name: a.nom, folder, pages, flags: { [MOD]: { auberge: a.id } } });
  ui.notifications.info(`Journal « ${a.nom} » créé dans le dossier « ${DOSSIER} ». Les pages de plans peuvent être montrées aux joueurs.`);
  j?.sheet?.render(true);
}
/** Foundry 14 range l'image de fond dans le « niveau » de la scène : on vérifie qu'elle y est bien, sinon on l'y met. */
async function verifierFond(sc, src) {
  const niveau = sc?.levels?.contents?.[0];
  if (niveau && !niveau.background?.src) await niveau.update({ "background.src": src });
}
async function sceneImage(nom, src, flags) {
  const deja = game.scenes.find((x) => x.name === nom && x.flags?.[MOD]?.auberge === flags.auberge) && dejaFait(game.scenes.filter((x) => x.name === nom), "scène", (f) => f.auberge === flags.auberge); if (deja) return deja;
  const taille = await new Promise((ok) => { const im = new Image(); im.onload = () => ok([im.naturalWidth, im.naturalHeight]); im.onerror = () => ok([2000, 1500]); im.src = src; });
  const sc = await Scene.create({ name: nom, background: { src }, width: taille[0], height: taille[1], padding: 0, grid: { type: 0 }, navigation: false, flags: { [MOD]: flags } });
  await verifierFond(sc, src);
  ui.notifications.info(`Scène « ${nom} » créée avec son plan (sans grille). Elle n'apparaît pas dans la barre de navigation tant que vous ne l'y ajoutez pas.`);
  return sc;
}
async function aubergeVersMarchand(a) {
  const M = marchand(); if (!M) return ui.notifications.warn("Activez le module Le Marchand (fl-marchand) pour y envoyer cette auberge.");
  const source = `fl-villages:auberge-${a.id}`;
  const deja = M.lieuDepuis?.(source);
  if (deja) { ui.notifications.info(`« ${a.nom} » existe déjà dans Le Marchand.`); return M.ouvrirLieu?.(deja); }
  const etabs = { auberge: true, taverne: true };
  if (/écurie|etable|étable/i.test(a.services)) etabs.ecurie = true;
  if (/forgeron|armurier/i.test(a.services)) etabs.forgeron = true;
  if (/soin|guérisse|remède/i.test(a.services)) etabs.temple = true;
  // seul l'aubergiste tient boutique : les autres PNJ de l'auberge sont des employés ou des clients
  const chef = chefAuberge(a);
  const marchands = chef ? [{ nom: chef.nom, etab: "auberge", attitude: "neutre", pnjVillages: chef.id }] : [];
  const t = TARIFS_AUBERGE[a.cote?.tarifs];
  const facteurs = t ? [{ id: "perso", pct: t[0], texte: t[1] }] : [];
  const notes = `Auberge remarquable. Chambres : ${a.chambres} Services : ${a.services}`;
  const id = await M.ajouterLieu({ nom: a.nom, taille: "Autre", etabs, marchands, facteurs, notes, source, cotes: cotesPour(a.cote), accueil: a.accueil, accueilRegles: accueilRegles(a.accueil) });
  ui.notifications.info(`« ${a.nom} » ajoutée au Marchand. Vérifiez-la dans l'onglet Lieux.`);
  M.ouvrirLieu?.(id);
}

/* ------------------------------------------------------------------ les gens du lieu (PNJ du module privé) */
/** Établissement du Marchand tenu par un PNJ, d'après son métier (null s'il ne vend rien). */
function etabDuPNJ(p) {
  const m = p.metier ?? "";
  if (/garde|milice|capitaine|mendiant|gamin|brute|majordome|valet|servante|fille de cuisine|gouvernante|cuisinier|sergent|officière|geôlière|seigneur|noble|bienfait|mécène|fils|devote|dévote|doyen|ancien|conseil|chef(?! des)/i.test(m) && !/aubergiste|tavern|patron|marchand|tenanci/i.test(m)) return null;
  if (/aubergiste|patron de l'auberge|maître du relais/i.test(m)) return "auberge";
  if (/tavern/i.test(m)) return "taverne";
  if (/forge|serrur|armurier|marchande? d'armes/i.test(m)) return "forgeron";
  if (/écurie|ecurie|palefrenier|chevaux|montures|garçonne d'écurie/i.test(m)) return "ecurie";
  if (/prêtre|prêtresse|druidesse|gardienne du cercle/i.test(m)) return "temple";
  if (/magasin|marchand|changeur|tenancier|boutique|herbes|apothicaire|herboriste|tailleur|couturi|maroquinier|tanneu|naturaliste|tisserand|alchimiste|curiosit|équipement/i.test(m)) return "marche";
  return null;
}
/** Groupes du livre où chercher quelqu'un pour tenir chaque établissement d'un lieu créé. */
const GROUPES_ETAB = { auberge: ["Aubergistes"], taverne: ["Taverniers"], forgeron: ["Forgerons"], ecurie: ["Palefreniers"], temple: ["Prêtres"],
  marche: ["Boutiquiers", "Apothicaires et herboristes", "Marchands de curiosités", "Tailleurs", "Tanneurs et naturalistes"], milice: ["Chefs de la milice"] };
const ROLE_ETAB = { auberge: "Aubergiste", taverne: "Tavernier", forgeron: "Forgeron", ecurie: "Palefrenier", temple: "Prêtre", marche: "Commerçant", milice: "Garde" };
/** Établissements repérés dans une fiche (mêmes règles que l'envoi au Marchand). */
function etabsDe(f) {
  const etabs = new Set(["marche"]);
  for (const l of f.lignes.filter((x) => x.section === "Les lieux" && x.id !== "prix")) for (const r of l.resultats) {
    const txt = textes(r).join(" · ");
    for (const [re, k] of ETAB_PAR_MOT) if (re.test(txt)) etabs.add(k);
  }
  return etabs;
}
const auHasard = (t) => t[Math.floor(Math.random() * t.length)];
/** Propose des PNJ du livre pour un lieu créé : qui tient chaque établissement, le chef s'il s'y prête, et quelques habitants. */
function proposerGens(f) {
  if (!PNJS?.length) return [];
  const ici = installes();
  const livre = PNJS.filter((p) => !p.lieu && !ici[p.id]), pris = new Set(), gens = [];
  // on préfère les PNJ des peuples du lieu (« Humains (Aulnois) » → « humain » et « aulnois », « Nains » → « nain »…)
  const mots = (txt) => sansAccent(txt).replace(/[()]/g, " ").split(/\s+/).map((m) => m.replace(/(e?s|e)$/, "")).filter((m) => m.length > 2);
  let peuples = [];
  try { peuples = peuplesDe(f).flatMap((x) => mots(x.nom ?? x.cle ?? "")); } catch { /* fiche sans peuples */ }
  const duLieu = (p) => peuples.length && mots(p.peuple).some((m) => peuples.includes(m));
  const prendre = (groupes, role, extra = {}, filtre = duLieu, chance = 0.8) => {
    const c = livre.filter((p) => groupes.includes(p.groupe) && !pris.has(p.id)); if (!c.length) return;
    const pref = c.filter(filtre);
    const p = auHasard(pref.length && Math.random() < chance ? pref : c); pris.add(p.id); gens.push({ id: p.id, role, ...extra });
  };
  if (f.nature === "auberge") {
    // l'aubergiste est du peuple qui tient l'auberge (le premier tiré) ; sinon, c'est l'aubergiste de la fiche, sans PNJ du livre
    const RE = { aulnois: /aulnois/, aslenes: /aslene/, ailanders: /ailander/, demielfes: /demi-elfe/, halfelins: /halfelin/, gobelins: /gobelin/, orques: /^orque/, lycans: /lycan/, nains: /^nain/, elfes: /^elfe/, ogres: /ogre/, sauriens: /saurien/ };
    let cles = [];
    try { cles = peuplesDe(f).map((x) => x.cle).filter((k) => RE[k]); } catch { /* */ }
    const de = (k) => (p) => RE[k].test(sansAccent(p.peuple).toLowerCase());
    if (cles.length) {
      prendre(["Aubergistes", "Taverniers"], "Aubergiste", { chef: true, etab: "auberge" }, de(cles[0]), 1);
      if (gens[0] && !de(cles[0])(PNJS.find((p) => p.id === gens[0].id))) { pris.delete(gens[0].id); gens.length = 0; }
    } else prendre(["Aubergistes", "Taverniers"], "Aubergiste", { chef: true, etab: "auberge" });
    const ici2 = (p) => cles.some((k) => de(k)(p));
    const prendreIci = (groupes, role) => prendre(groupes, role, {}, cles.length ? ici2 : duLieu, cles.length ? 0.9 : 0.8);
    prendreIci(["Serviteurs"], "Au service");
    if (Math.random() < 0.5) prendreIci(["Serviteurs", "Gens du peuple"], "Au service");
    for (let i = 0; i < 3; i++) prendreIci(["Gens du peuple", "Mendiants", "Artistes", "Notables", "Prêteurs", "Apothicaires et herboristes", "Marchands de curiosités"], "Client");
    return gens;
  }
  const profil = f.lignes.find((l) => l.id === "profil_chef")?.resultats?.[0]?.profil;
  if (["villageois", "marchand", "ancien", "artisan"].includes(profil)) prendre(["Chefs de village"], "Chef", { chef: true });
  else if (profil === "soldat") prendre(["Chefs de la milice"], "Chef", { chef: true });
  else if (profil === "pretre") prendre(["Prêtres"], "Chef", { chef: true });
  for (const e of etabsDe(f)) if (GROUPES_ETAB[e]) prendre(GROUPES_ETAB[e], ROLE_ETAB[e], { etab: e === "milice" ? null : e });
  const n = { "avant-poste": 1, hameau: 2 }[f.type] ?? 3;
  for (let i = 0; i < n; i++) prendre(["Gens du peuple", "Mendiants", "Artistes", "Serviteurs", "Prêteurs", "Notables"], "Habitant");
  return gens;
}
/** Ce qu'on dit des gens du lieu : une rumeur vraie (le secret de l'un d'eux) et une fausse (le secret d'un autre PNJ, prêté à tort). */
const pronom = (txt) => (/^Elle\b/.test(txt) ? "elle" : /^Il\b/.test(txt) ? "il" : null);
function rumeursGens(personnes) {
  const ps = personnes.filter(Boolean); if (ps.length < 2 || !PNJS?.length) return [];
  const vrai = auHasard(ps);
  const cible = auHasard(ps.filter((p) => p.id !== vrai.id));
  const genre = pronom(cible.secret);
  // une fausse rumeur ne doit nommer personne d'autre (sauf les grands noms du Corvan, connus de tous)
  const CONNUS = /^(Zytera|Frères?|Rouillé|Brume|Colosse|Corvan|Vond|Rhéa|Huld|Flamme|Alderland|Il|Elle|Ils|Elles|Son|Sa|Ses|Le|La|Les|Un|Une|Personne|Quelqu'un)$/;
  const anonyme = (t) => !t.split(/\s+/).slice(1).some((w) => /^[A-ZÀ-Ý][a-zà-ÿ]/.test(w) && !CONNUS.test(w.replace(/[^\p{L}'-]/gu, "")));
  const autres = PNJS.filter((p) => !ps.includes(p) && p.secret && anonyme(p.secret) && (!genre || pronom(p.secret) === genre || !pronom(p.secret)));
  const faux = autres.length ? auHasard(autres) : null;
  const r = [{ id: vrai.id, texte: vrai.secret, vrai: true }];
  if (faux) r.push({ id: cible.id, texte: faux.secret, vrai: false });
  return r.sort(() => Math.random() - 0.5);
}
const RUMEURS_LIEUX = new Map(); // rumeurs des lieux tout faits, tirées une fois par session
/** Les gens d'une fiche : ceux proposés pour un lieu créé, ou les PNJ d'un lieu tout fait. */
function gensDe(f) {
  if (f.lieuId) return (PNJS ?? []).filter((p) => p.lieu === f.lieuId).map((p) => ({ p, role: p.chef ? (f.lieuId.startsWith("auberge-") ? "Aubergiste" : "Chef") : p.metier, etab: etabDuPNJ(p) }));
  return (f.gens ?? []).map((g) => ({ ...g, p: PNJS?.find((x) => x.id === g.id) })).filter((g) => g.p);
}
function gensHTML(f, { outils = false, liens = false, des = false } = {}) {
  const gens = gensDe(f); if (!gens.length) return "";
  const lien = (p) => liens ? `<a data-voir-pnj="${esc(p.id)}">${esc(p.nom)}</a>` : `<b>${esc(p.nom)}</b>`;
  return `<section class="flv-section" data-k="s:gens"><h2>Les gens du lieu</h2>
    ${!f.lieuId ? `<p class="flv-hint">PNJ du livre proposés pour ce lieu${outils ? ` <a class="flv-relancer" data-act="gens-relancer" title="Proposer d'autres PNJ"><i class="fa-solid fa-dice"></i></a>` : ""}. Leur histoire est à adapter au lieu.</p>` : ""}
    ${gens.map(({ p, role }) => `<div class="flv-ligne" data-k="g:${esc(p.id)}"><div class="flv-lib">${esc(role)}</div><div class="flv-val">${lien(p)} — ${esc(p.metier)}, ${esc(p.peuple)}. <span class="flv-txt">${esc(p.citation)}</span>${outils ? "" : `<br><span class="flv-txt"><i>Veut :</i> ${esc(p.veut)} <i>Secret :</i> ${esc(p.secret)}</span>`}</div></div>`).join("")}
    ${rumeursHTML(f, gens.map((g) => g.p), { outils: outils || des })}
  </section>`;
}
function rumeursHTML(f, personnes, { outils = false } = {}) {
  let rs = f.rumeursGens;
  if (!rs && f.lieuId) { if (!RUMEURS_LIEUX.has(f.lieuId)) RUMEURS_LIEUX.set(f.lieuId, rumeursGens(personnes)); rs = RUMEURS_LIEUX.get(f.lieuId); }
  if (!rs?.length) return "";
  const nom = (id) => PNJS?.find((x) => x.id === id)?.nom ?? "";
  return `<div class="flv-ligne"><div class="flv-lib">Ce qu'on dit d'eux${outils ? ` <a class="flv-relancer" data-act="rumeurs-relancer" title="D'autres rumeurs"><i class="fa-solid fa-dice"></i></a>` : ""}</div><div class="flv-val">
    ${rs.map((r) => `<div class="flv-res">« À propos de ${esc(nom(r.id))} : ${esc(r.texte.charAt(0).toLowerCase() + r.texte.slice(1))} » <span class="flv-tag" title="Pour le MJ">${r.vrai ? "vrai" : "faux"}</span></div>`).join("")}
  </div></div>`;
}

/** Crée le lieu dans Le Marchand : taille, établissements, aubergistes, facteurs de prix, gardes du corps. */
async function versMarchand(f, source) {
  const M = marchand(); if (!M) return ui.notifications.warn("Activez le module Le Marchand (fl-marchand) pour y envoyer ce lieu.");
  await installerGens(f);
  const deja = M.lieuDepuis?.(source);
  if (deja) { ui.notifications.info(`« ${f.nom} » existe déjà dans Le Marchand.`); return M.ouvrirLieu?.(deja); }
  const taille = f.nature === "auberge" ? "Autre" : { "avant-poste": "Avant-poste", hameau: "Hameau", village: "Village" }[f.type] ?? (/très petit|petit/i.test(f.taille ?? "") || f.taille === "tres-petit" || f.taille === "petit" ? "Hameau" : "Village");
  const etabs = f.nature === "auberge" ? { auberge: true, taverne: true } : { marche: true }; const marchands = [];
  const att = ATT_MARCHAND[(f.lignes.find((l) => l.titre === "Attitude envers les étrangers")?.resultats?.[0]?.nom ?? "").split(" ")[0]] ?? "neutre";
  for (const l of f.lignes.filter((x) => x.section === "Les lieux" && x.id !== "prix")) {
    for (const r of l.resultats) {
      const txt = textes(r).join(" · ");
      for (const [re, k] of ETAB_PAR_MOT) if (re.test(txt)) etabs[k] = true;
      const auberge = (r.sous ?? []).find((s) => s.titre === "Nom de l'auberge")?.nom;
      if (auberge) marchands.push({ nom: auberge, etab: /taverne/i.test(r.nom) ? "taverne" : "auberge", attitude: att });
    }
  }
  // les gens du lieu qui tiennent un établissement deviennent ses marchands (l'aubergiste prend le nom de son auberge)
  for (const { p, etab } of gensDe(f)) {
    if (!etab) continue;
    etabs[etab] = true;
    const ici = marchands.find((m) => m.etab === etab && !m.pnjVillages);
    if (ici && (etab === "auberge" || etab === "taverne")) { ici.nom = `${p.nom} (${ici.nom})`; ici.pnjVillages = p.id; }
    else marchands.push({ nom: p.nom, etab, attitude: att, pnjVillages: p.id });
  }
  if (f.nature === "auberge" && !marchands.some((m) => m.etab === "auberge")) marchands.push({ nom: `L'aubergiste de ${f.nom}`, etab: "auberge", attitude: att });
  const env = f.lignes.find((l) => l.titre === "Environnement")?.resultats?.[0]?.nom ?? "";
  if (/lac|rivière|côte/i.test(env) && f.lignes.some((l) => /pêche/i.test(l.resultats?.[0]?.nom ?? ""))) etabs.port = true;
  const facteurs = (f.facteurs ?? facteursDe(f, M.facteurs)).map(({ id, pct, cat }) => ({ id, pct, ...(cat ? { cat } : {}) }));
  const cote = f.nature === "auberge" ? coteDeFiche(f) : null;
  if (TARIFS_AUBERGE[cote?.tarifs]) facteurs.push({ id: "perso", pct: TARIFS_AUBERGE[cote.tarifs][0], texte: TARIFS_AUBERGE[cote.tarifs][1] });
  const acc = f.lignes.find((l) => l.id === "accueil")?.resultats?.[0];
  const accueil = acc ? `${acc.nom}${acc.sous?.[0]?.nom ? ` envers ${acc.sous[0].nom.replace(/^L/, "l")}` : ""}. ${acc.texte ?? ""}`.trim() : "";
  const regles = acc?.sous?.[0]?.nom ? accueilRegles(`${acc.sous[0].nom.replace(/^Les\s+/, "")} : ${acc.nom}`) : [];
  const notes = [`Créé depuis Villages et comptoirs : ${f.typeNom}${f.regionNom ? `, ${f.regionNom}` : ""}.`, ...(f.facteurs ?? []).map((x) => `${x.pct > 0 ? "+" : ""}${x.pct} % : ${x.raison}.`)].join(" ");
  const id = await M.ajouterLieu({ nom: f.nom, taille, etabs, marchands, facteurs, notes, source, ...(cote ? { cotes: cotesPour(cote), accueil, accueilRegles: regles } : {}) });
  ui.notifications.info(`« ${f.nom} » ajouté au Marchand (${taille.toLowerCase()}, ${Object.keys(etabs).length} établissements). Vérifiez-le dans l'onglet Lieux.`);
  M.ouvrirLieu?.(id);
}

/* ------------------------------------------------------------------ Bourgs et habitants (module « fl-bourgs ») */
const bourgs = () => (game.modules.get("fl-bourgs")?.active && globalThis.FLBourgs?.accueillir ? globalThis.FLBourgs : null);
/** Le village devient un bourg suivi, qui change chaque mois. Il garde la même boutique dans Le Marchand. */
async function versBourg(f, source) {
  const B = bourgs(); if (!B) return;
  const deja = B.depuis(source); if (deja) return B.ouvrirBourg(deja);
  const gens = gensDe(f).map(({ p, role, etab }) => ({ id: p.id, nom: p.nom, role: role ?? "", metier: p.metier ?? "", etab: etab ?? null }));
  const id = B.accueillir({ ...pourBourgs(f, source), gens }); if (!id) return ui.notifications.warn("Bourgs et habitants n'a pas pu accueillir ce village : ses tables ne sont pas chargées.");
  await installerGens(f);
  ui.notifications.info(`« ${f.nom} » est maintenant suivi dans Bourgs et habitants. ${f.lieuId ? "La taille et l'état de chaque lieu, que le livre ne donne pas, sont tirés au hasard" : "Ce que la fiche ne disait pas a été tiré au hasard"}.`);
  return B.ouvrirBourg(id);
}
const boutonBourg = (act, source) => (bourgs() ? `<button type="button" data-act="${act}"><i class="fa-solid fa-city"></i> ${bourgs().depuis(source) ? "Ouvrir son bourg" : "Le faire vivre, mois après mois"}</button>` : "");

/* ------------------------------------------------------------------ lieux tout faits */
const pnjDuLieu = (l) => (PNJS ?? []).filter((p) => p.lieu === l.id);
const chefDuLieu = (l) => pnjDuLieu(l).find((p) => p.chef) ?? null;
/** Un lieu tout fait mis au format d'une fiche, pour réutiliser la même mise en page. */
function ficheDuLieu(l) {
  const f = { lieuId: l.id, nom: l.nom, type: l.type, taille: l.taille, typeNom: { comptoir: "Comptoir de traite", village: "Village", hameau: "Hameau", "avant-poste": "Avant-poste" }[l.type] ?? l.type,
    habitants: l.habitants, regionNom: "",
    lignes: (l.lignes ?? []).map((x, i) => ({ id: `${l.id}-${i}`, titre: x.titre, section: x.section, choisi: true,
      resultats: [{ nom: x.nom, texte: x.texte, sous: (x.sous ?? []).map((y) => ({ titre: y.titre, nom: y.nom, texte: y.texte, sous: [] })) }] })) };
  return DATA ? completer(DATA, f, { marchand: marchand() }) : f;
}
function lieuHTML(l, { carte = true, outils = false } = {}) {
  const region = DATA?.regions?.find((r) => r.id === l.region)?.nom;
  const extra = `${carte && l.carte ? `<figure class="flv-carte"><img src="${esc(cheminPrive(l.carte))}" alt="Carte de ${esc(l.nom)}" data-carte="${esc(l.id)}"></figure>` : ""}
    <section class="flv-section flv-histoire"><h2>Histoire</h2>${(l.histoire ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}</section>
    ${l.accroches?.length ? `<section class="flv-section"><h2>Pistes pour vos parties</h2><ul class="flv-pistes">${l.accroches.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></section>` : ""}
    <div class="flv-note"><p><b>Où le placer (suggestion).</b> ${region ? `${esc(region)}. ` : ""}${esc(l.region_note ?? "")}</p><p><b>Adapté aux Contrées.</b> ${esc(l.adaptation ?? "")}</p>
    <p class="flv-txt">D'après « ${esc(l.original)} », de ${esc(l.auteur)} (Spectacular Settlements).</p></div>`;
  return ficheHTML(ficheDuLieu(l), { gensLiens: outils }).replace("</header>", `</header>${extra}`).replace(/<p class="flv-pied">.*?<\/p>/, "");
}
async function journalDuLieu(l) {
  if (dejaFait(game.journal, "journal", (f) => f.lieu === l.id)) return;
  const folder = (game.folders.find((x) => x.type === "JournalEntry" && x.name === DOSSIER) ?? await Folder.create({ name: DOSSIER, type: "JournalEntry" }))?.id;
  const pages = [{ name: l.nom, type: "text", title: { show: false, level: 1 }, text: { format: 1, content: lieuHTML(l, { carte: false }) } }];
  if (l.carte) pages.push({ name: "Carte", type: "image", src: cheminPrive(l.carte), title: { show: true, level: 1 }, image: { caption: l.nom } });
  const j = await JournalEntry.create({ name: l.nom, folder, pages, flags: { [MOD]: { lieu: l.id } } });
  ui.notifications.info(`Journal « ${l.nom} » créé dans le dossier « ${DOSSIER} ». La page « Carte » peut être montrée aux joueurs.`);
  j?.sheet?.render(true);
}
async function sceneDuLieu(l) {
  if (!l.carte) return;
  const deja = dejaFait(game.scenes, "scène", (f) => f.lieu === l.id); if (deja) return deja;
  const src = cheminPrive(l.carte);
  const taille = await new Promise((ok) => { const im = new Image(); im.onload = () => ok([im.naturalWidth, im.naturalHeight]); im.onerror = () => ok([2000, 1500]); im.src = src; });
  const sc = await Scene.create({ name: l.nom, background: { src }, width: taille[0], height: taille[1], padding: 0, grid: { type: 0 }, navigation: false, flags: { [MOD]: { lieu: l.id } } });
  await verifierFond(sc, src);
  ui.notifications.info(`Scène « ${l.nom} » créée avec sa carte (sans grille). Elle n'apparaît pas dans la barre de navigation tant que vous ne l'y ajoutez pas.`);
  return sc;
}

/* ------------------------------------------------------------------ journal et chat */
/** Les gens proposés pour un lieu créé s'y installent : ils ne seront plus proposés ailleurs. */
async function installerGens(f) { if (f?.gens?.length && !f.lieuId) await installer(f.gens.map((g) => g.id), f.nom); }
async function creerJournal(f) {
  const memo = JSON.stringify(f), deja = dejaFait(game.journal, "journal", (x) => x.fiche?.nom === f.nom && JSON.stringify(x.fiche) === memo); if (deja) return deja;
  await installerGens(f);
  const folder = (game.folders.find((x) => x.type === "JournalEntry" && x.name === DOSSIER) ?? await Folder.create({ name: DOSSIER, type: "JournalEntry" }))?.id;
  const j = await JournalEntry.create({
    name: f.nom, folder,
    pages: [{ name: f.nom, type: "text", title: { show: false, level: 1 }, text: { format: 1, content: ficheHTML(f) } }],
    flags: { [MOD]: { fiche: f } },
  });
  ui.notifications.info(`Journal « ${f.nom} » créé dans le dossier « ${DOSSIER} ».`);
  j?.sheet?.render(true);
  return j;
}
async function auChat(r, titre) {
  const content = `<div class="flv-chat"><h3>${esc(titre)}</h3>${resultat(r, true)}</div>`;
  return ChatMessage.create({ content, whisper: game.users.filter((u) => u.isGM).map((u) => u.id), speaker: { alias: "Villages" } });
}

/* ------------------------------------------------------------------ rendu sans clignotement (repris de fl-campagne) */
function morphKey(n) { if (n.nodeType !== 1) return null; for (const a of ["data-k", "data-tab", "data-table"]) { const v = n.getAttribute(a); if (v != null) return `${n.tagName}|${a}|${v}`; } return null; }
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
const TAILLES = { "tres-petit": "comptoir très petit", petit: "petit", moyen: "moyen", grand: "grand", "tres-grand": "très grand" };
const DES = { fixe: "fixe", poids: "pondérée", listes: "listes" };
const TABS = [["creer", "Créer un lieu"], ["lieux", "Lieux tout faits"], ["auberges", "Auberges"], ["pnj", "PNJ"], ["tables", "Tables"], ["aide", "Aide"]];
const ATTR_NOMS = ["Force", "Agilité", "Esprit", "Empathie"];

class VillagesApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-villages", classes: ["fl-villages"], tag: "div", window: { title: "Villages et comptoirs", icon: "fa-solid fa-house-chimney", resizable: true }, position: { width: 900, height: 760 } };
  tab = "creer";
  options_ = { type: "hasard", nom: "", environnement: "", region: "", paisible: false, calendrier: true };
  fiche = null;
  table = null;      // table ouverte dans l'onglet « Les tables »
  essai = null;      // dernier jet sur cette table
  q = "";
  pnj = null;        // PNJ ouvert dans l'onglet « Les PNJ »
  auberge = null;    // auberge ouverte dans l'onglet « Auberges »
  regle = null;      // règle ouverte dans l'onglet « Auberges »
  qp = "";
  flash = null;      // ligne qui vient d'être relancée

  async _renderHTML() {
    const d = donnees();
    if (!d) return `<nav class="flv-nav"><a class="flv-tab active"><span>Villages et comptoirs</span></a></nav><section class="flv-body">${this.#vide()}</section>`;
    const nav = TABS.map(([id, l]) => `<a class="flv-tab${this.tab === id ? " active" : ""}" data-tab="${id}"><span>${l}</span></a>`).join("");
    const recherche = this.tab === "tables" ? `<input type="search" class="flv-search" data-q placeholder="Chercher une table ou un résultat…" value="${esc(this.q)}">`
      : this.tab === "pnj" && PNJS?.length ? `<input type="search" class="flv-search" data-qp placeholder="Chercher un PNJ, un métier, un peuple…" value="${esc(this.qp)}">` : "";
    const body = { creer: () => this.#creer(), lieux: () => this.#lieux(), auberges: () => this.#auberges(), pnj: () => this.#pnj(), tables: () => this.#tables(), aide: () => this.#aide() }[this.tab]();
    return `<nav class="flv-nav">${nav}${recherche}</nav><section class="flv-body">${body}</section>`;
  }
  _replaceHTML(html, content) {
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    const changed = this._last !== this.tab;
    morphChildren(content, tpl.content);
    if (changed) { content.querySelector(".flv-scroll")?.scrollTo?.(0, 0); const b = content.querySelector(".flv-body"); b?.classList.remove("flv-enter"); void b?.offsetWidth; b?.classList.add("flv-enter"); }
    if (this.flash) { const l = content.querySelector(`[data-k="l:${CSS.escape(this.flash)}"]`); l?.classList.remove("flv-flash"); void l?.offsetWidth; l?.classList.add("flv-flash"); this.flash = null; }
    this._last = this.tab;
  }
  _onRender() {
    const el = this.element; if (el.dataset.flvBound) return; el.dataset.flvBound = "1";
    el.addEventListener("click", (ev) => this.#click(ev));
    el.addEventListener("change", (ev) => this.#change(ev));
    el.addEventListener("input", (ev) => {
      if (ev.target.matches("[data-qp]")) { this.qp = ev.target.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 200); }
      if (ev.target.matches("[data-q]")) { this.q = ev.target.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 200); }
      if (ev.target.matches("[data-opt='nom']")) { this.options_.nom = ev.target.value; if (this.fiche) this.fiche.nom = ev.target.value.trim() || this.fiche.nom; }
    });
  }

  /* ---------------- écran sans tables */
  #vide() {
    return `<div class="flv-empty"><img class="flv-raven" src="${SYS_ART}/ravens/raven4.webp" alt="">
      <h2>Aucune table importée</h2>
      <p>Ce module ne contient aucun texte des livres. Activez le module privé <b>fl-villages-prive</b> dans ce monde, ou importez votre fichier privé de tables (<code>fl-villages-tables.json</code>).</p>
      <button type="button" class="flv-official" data-act="import"><i class="fa-solid fa-file-import"></i> Importer les tables</button></div>`;
  }

  /* ---------------- créer un lieu */
  #creer() {
    const d = DATA, o = this.options_;
    const env = INDEX.get("environnement");
    const types = [`<option value="hasard" ${o.type === "hasard" ? "selected" : ""}>Au hasard (avant-poste, hameau ou village)</option>`,
      ...d.types.map((t) => `<option value="${esc(t.id)}" ${o.type === t.id ? "selected" : ""}>${esc(t.nom)}${/\d/.test(t.habitants ?? "") ? ` (${esc(t.habitants)} habitants)` : ""}</option>`)].join("");
    const envs = [`<option value="" ${!o.environnement ? "selected" : ""}>Au hasard</option>`,
      ...(env?.entrees ?? []).map((e) => `<option value="${esc(e.nom)}" ${o.environnement === e.nom ? "selected" : ""}>${esc(e.nom)}</option>`)].join("");
    const regions = [`<option value="" ${!o.region ? "selected" : ""}>Toutes les régions</option>`, `<option value="hasard" ${o.region === "hasard" ? "selected" : ""}>Une région au hasard</option>`,
      ...(d.regions ?? []).map((r) => `<option value="${esc(r.id)}" ${o.region === r.id ? "selected" : ""} title="${esc(r.aide)}">${esc(r.nom)}</option>`)].join("");
    const aideRegion = (d.regions ?? []).find((r) => r.id === o.region)?.aide;
    const temps = !!globalThis.FLTemps?.getState;
    const form = `<div class="flv-card flv-form" data-k="form">
      <div class="flv-champs">
        <label>Type de lieu<select data-opt="type">${types}</select></label>
        <label>Région du Corvan<select data-opt="region">${regions}</select></label>
        ${o.type === "auberge" ? `<span></span>` : `<label>Environnement<select data-opt="environnement">${envs}</select></label>`}
        <label class="flv-nom">Nom<span class="flv-row"><input type="text" data-opt="nom" placeholder="Au hasard" value="${esc(this.fiche?.nom ?? o.nom)}"><button type="button" class="flv-small" data-act="nom" title="Tirer un nom"><i class="fa-solid fa-dice"></i></button></span></label>
      </div>
      ${aideRegion ? `<p class="flv-hint">${esc(aideRegion)} Les peuples, les cultes et les rumeurs suivent la région (répartition proposée d'après la carte des peuples, pas une règle du jeu).</p>` : `<p class="flv-hint">Choisir une région adapte les peuples, les cultes et les rumeurs à la carte des peuples du Corvan.</p>`}
      ${o.type === "auberge" ? "" : `<label class="flv-check"><input type="checkbox" data-opt="paisible" ${o.paisible ? "checked" : ""}> <span>Lieu paisible : pas d'épreuves dans son passé</span></label>`}
      ${temps ? `<label class="flv-check"><input type="checkbox" data-opt="calendrier" ${o.calendrier ? "checked" : ""}> <span>Tenir compte du calendrier (Le Temps des Contrées) : si une fête approche, ajouter ses coutumes chez les peuples du lieu</span></label>` : ""}
      <div class="flv-buttons">
        <button type="button" class="flv-official" data-act="generer"><i class="fa-solid fa-dice-d20"></i> ${this.fiche ? "Tout relancer" : "Créer le lieu"}</button>
        ${this.fiche ? `<button type="button" data-act="journal"><i class="fa-solid fa-book-open"></i> En faire un journal</button>` : ""}
        ${this.fiche && marchand() ? `<button type="button" data-act="marchand"><i class="fa-solid fa-scale-balanced"></i> Envoyer au Marchand</button>` : ""}
        ${this.fiche && this.fiche.nature !== "auberge" ? boutonBourg("bourg", `fl-villages:${this.fiche.creee}`) : ""}
        ${this.fiche?.lignes.some((l) => l.id === "profil_chef") ? `<button type="button" data-act="chef"><i class="fa-solid fa-crown"></i> Fiche du chef</button>` : ""}
        ${this.fiche?.gens?.length ? `<button type="button" data-act="gens"><i class="fa-solid fa-users"></i> Fiches des gens du lieu</button>` : ""}
      </div></div>`;
    const fiche = this.fiche ? `<div class="flv-card flv-apercu" data-k="apercu">${ficheHTML(this.fiche, { outils: true })}</div>`
      : `<p class="flv-hint flv-center" data-k="vide">Choisissez un type de lieu, puis « Créer le lieu ». Chaque ligne peut ensuite être relancée avec le dé à côté de son titre.</p>`;
    return `<div class="flv-scroll">${form}${fiche}</div>`;
  }

  /* ---------------- les tables */
  #tables() {
    const q = norm(this.q);
    const correspond = (t) => !q || norm(t.titre).includes(q) || t.entrees.some((e) => norm(e.nom).includes(q) || norm(e.texte).includes(q) || (e.cols ?? []).some((c) => norm(c).includes(q)));
    const nat = (t) => (t.pour?.length === 1 ? ({ village: "Village", comptoir: "Comptoir", auberge: "Auberge" }[t.pour[0]] ?? t.pour[0]) : "Village et comptoir");
    const liste = (DATA.sections ?? []).map((sec) => {
      const ts = DATA.tables.filter((t) => t.section === sec && correspond(t) && (q || !t.id.includes("@")));
      if (!ts.length) return "";
      return `<h4>${esc(sec)}</h4><ul class="flv-liste">${ts.map((t) => `<li data-table="${esc(t.id)}" class="${this.table === t.id ? "sel" : ""}">
        <span>${esc(t.titre)}</span> <span class="flv-tag">${esc(DES[t.des] ?? t.des)}</span>${t.cache ? ` <span class="flv-tag" title="Lancée par une autre table">sous-table</span>` : ` <span class="flv-tag">${nat(t)}</span>`}</li>`).join("")}</ul>`;
    }).join("") || `<p class="flv-hint">Rien ne correspond.</p>`;
    const t = this.table && INDEX.get(this.table);
    let detail = `<p class="flv-hint flv-center">Choisissez une table à gauche pour la lire ou la lancer.</p>`;
    if (t) {
      const lignes = t.listes ? t.listes.map((l, i) => `<tr><td class="flv-plage">${esc(t.colonnes?.[i] ?? "")}</td><td>${l.map(esc).join(" · ")}</td></tr>`).join("") : t.entrees.map((e) => {
        const plage = t.des === "fixe" ? "—" : t.des === "poids" ? `×${e.poids ?? 1}` : e.de === e.a ? e.de : `${e.de}–${e.a}`;
        const res = e.cols ? e.cols.map(esc).join(" · ") : `${e.nom ? `<b>${esc(e.nom)}</b>` : ""}${e.nom && e.texte ? " — " : ""}${esc(e.texte ?? "")}`;
        const extra = [e.mods && Object.keys(e.mods).length ? Object.entries(e.mods).filter(([, n]) => n).map(([k, n]) => `${signe(n)} ${INDEX.get(k)?.titre ?? k}`).join(", ") : "",
          e.regions ? `plus fréquente : ${e.regions.map((r) => DATA.regions?.find((x) => x.id === r)?.nom ?? r).join(", ")}` : "",
          e.attributs ? `touche : ${e.attributs.map((a) => INDEX.get(a)?.titre ?? a).join(", ")}` : "", e.malus ? `${signe(e.malus)} aux jets touchés` : ""].filter(Boolean).join(" ; ");
        return `<tr><td class="flv-plage">${plage}</td><td>${res}${extra ? `<br><span class="flv-txt">${esc(extra)}</span>` : ""}</td></tr>`;
      }).join("");
      const variantes = DATA.tables.filter((x) => x.id.startsWith(`${t.id.split("@")[0]}@`));
      const lienVar = variantes.length ? `<p class="flv-hint">${t.id.includes("@") ? `Variante de <a data-table="${esc(t.id.split("@")[0])}">${esc(INDEX.get(t.id.split("@")[0])?.titre ?? "")}</a>. ` : ""}Variantes : ${variantes.filter((x) => x.id !== t.id).map((x) => `<a data-table="${esc(x.id)}">${esc(x.titre.replace(/^.*\((.*)\)$/, "$1"))}</a>`).join(", ")}.</p>` : "";
      const head = lienVar + (t.colonnes ? `<p class="flv-hint">Colonnes : ${t.colonnes.map(esc).join(", ")}.</p>` : "");
      const compte = t.compte ? `<p class="flv-hint">Nombre de jets : ${Object.entries(t.compte).map(([k, v]) => `${esc(DATA.types.find((x) => x.id === k)?.nom ?? TAILLES[k] ?? k)} ${esc(v)}`).join(", ")}.</p>` : "";
      detail = `<h3>${esc(t.titre)}</h3><p class="flv-sub">${esc(t.des === "fixe" ? "Toujours présents" : DES[t.des] ?? t.des.toUpperCase())}${t.source ? ` · ${esc(t.source)}` : ""}</p>
        ${t.aide ? `<p class="flv-hint">${esc(t.aide)}</p>` : ""}${head}${compte}
        ${t.des !== "fixe" ? `<div class="flv-buttons"><button type="button" class="flv-official" data-act="lancer"><i class="fa-solid fa-dice"></i> Lancer (le résultat va aussi dans le chat, pour le MJ)</button></div>` : ""}
        ${this.essai?.id === t.id ? `<div class="flv-essai" data-k="essai:${esc(this.essai.cle)}">${resultat(this.essai, true)}</div>` : ""}
        <table class="flv-table"><thead><tr><th>${esc(t.des === "poids" ? "Poids" : t.listes ? "Colonne" : t.des === "fixe" ? "" : t.des.toUpperCase())}</th><th>Résultat</th></tr></thead><tbody>${lignes}</tbody></table>`;
    }
    return `<div class="flv-split"><div class="flv-scroll flv-gauche">${liste}</div><div class="flv-detail">${detail}</div></div>`;
  }

  /* ---------------- lieux tout faits */
  #lieux() {
    if (!LIEUX?.length) return `<div class="flv-empty"><img class="flv-raven" src="${SYS_ART}/ravens/raven4.webp" alt="">
      <h2>Aucun lieu tout fait</h2><p>Les seize lieux tout faits et leurs cartes sont dans le module privé <b>fl-villages-prive</b>. Installez-le dans votre dossier de modules, puis activez-le dans ce monde.</p></div>`;
    const groupes = [["comptoir", "Comptoirs de traite"], ["village", "Villages et hameaux"]];
    const liste = groupes.map(([t, titre]) => `<h4>${titre}</h4><ul class="flv-liste">${LIEUX.filter((l) => (t === "comptoir") === (l.type === "comptoir")).map((l) => `<li data-lieu="${esc(l.id)}" class="${this.lieu === l.id ? "sel" : ""}">
      <span>${esc(l.nom)}</span> <span class="flv-tag">${esc(ficheDuLieu(l).typeNom)}</span></li>`).join("")}</ul>`).join("");
    const l = LIEUX.find((x) => x.id === this.lieu);
    const detail = l ? `<div class="flv-buttons flv-haut">
        <button type="button" class="flv-official" data-act="journal-lieu"><i class="fa-solid fa-book-open"></i> En faire un journal</button>
        ${l.carte ? `<button type="button" data-act="scene-lieu"><i class="fa-solid fa-map"></i> Créer une scène avec la carte</button>` : ""}
        ${marchand() ? `<button type="button" data-act="marchand-lieu"><i class="fa-solid fa-scale-balanced"></i> Envoyer au Marchand</button>` : ""}
        ${boutonBourg("bourg-lieu", `fl-villages:${l.id}`)}
        ${chefDuLieu(l) || ficheDuLieu(l).lignes.some((x) => x.id === "profil_chef") ? `<button type="button" data-act="chef-lieu"><i class="fa-solid fa-crown"></i> Fiche du chef</button>` : ""}
        ${pnjDuLieu(l).length ? `<button type="button" data-act="pnj-lieu"><i class="fa-solid fa-users"></i> Fiches des PNJ du lieu</button>` : ""}
      </div>${lieuHTML(l, { outils: true })}` : `<p class="flv-hint flv-center">Choisissez un lieu à gauche. Chacun a sa carte, son histoire, des pistes de partie et ses résultats.</p>`;
    return `<div class="flv-split"><div class="flv-scroll flv-gauche">${liste}</div><div class="flv-detail" data-k="lieu:${esc(this.lieu ?? "")}">${detail}</div></div>`;
  }

  /* ---------------- auberges */
  #auberges() {
    if (!AUBERGES?.length) return `<div class="flv-empty"><img class="flv-raven" src="${SYS_ART}/ravens/raven4.webp" alt="">
      <h2>Aucune auberge</h2><p>Les auberges remarquables, leurs plans et leurs règles sont dans le module privé <b>fl-villages-prive</b> (version 1.5 ou plus). Installez-le dans votre dossier de modules, puis activez-le dans ce monde.</p></div>`;
    const liste = `<h4>Auberges remarquables</h4><ul class="flv-liste">${AUBERGES.map((a) => `<li data-auberge="${esc(a.id)}" class="${this.auberge === a.id && !this.regle ? "sel" : ""}"><span>${esc(a.nom)}</span> <span class="flv-tag" title="Confort, tarifs, sécurité, autorité">${a.cote.confort}·${a.cote.tarifs}·${a.cote.securite}·${a.cote.autorite}</span></li>`).join("")}</ul>
      ${REGLES?.length ? `<h4>Donner vie à l'auberge</h4><ul class="flv-liste">${REGLES.map((r) => `<li data-regle="${esc(r.id)}" class="${this.regle === r.id ? "sel" : ""}"><span>${esc(r.titre)}</span></li>`).join("")}</ul>` : ""}
      <p class="flv-hint">Pour créer votre propre auberge, choisissez « Auberge » dans l'onglet « Créer un lieu ».</p>`;
    let detail = `<p class="flv-hint flv-center">Choisissez une auberge à gauche : plans, histoire, spécialités, rumeurs et PNJ. Plus bas, les règles pour donner vie à n'importe quelle auberge.</p>`;
    const r = this.regle && REGLES?.find((x) => x.id === this.regle);
    const a = !r && AUBERGES.find((x) => x.id === this.auberge);
    if (r) detail = regleHTML(r);
    else if (a) {
      const scenes = (a.cartes ?? []).map((c, i) => `<button type="button" data-scene-auberge="${i}" title="${esc(c.titre)}"><i class="fa-solid fa-map"></i> Scène : ${esc(c.titre.replace(/^.*?: /, ""))}</button>`).join("");
      detail = `<div class="flv-buttons flv-haut">
          <button type="button" class="flv-official" data-act="journal-auberge"><i class="fa-solid fa-book-open"></i> En faire un journal</button>
          ${marchand() ? `<button type="button" data-act="marchand-auberge"><i class="fa-solid fa-scale-balanced"></i> Envoyer au Marchand</button>` : ""}
          ${chefAuberge(a) ? `<button type="button" data-act="chef-auberge"><i class="fa-solid fa-crown"></i> Fiche de l'aubergiste</button>` : ""}
          ${a.pnj?.length ? `<button type="button" data-act="pnj-auberge"><i class="fa-solid fa-users"></i> Fiches des PNJ de l'auberge</button>` : ""}
          ${scenes}</div>${aubergeHTML(a, { outils: true })}`;
    }
    return `<div class="flv-split"><div class="flv-scroll flv-gauche">${liste}</div><div class="flv-detail" data-k="aub:${esc(this.regle ?? this.auberge ?? "")}">${detail}</div></div>`;
  }

  /* ---------------- PNJ */
  #pnj() {
    if (!PNJS?.length) return `<div class="flv-empty"><img class="flv-raven" src="${SYS_ART}/ravens/raven4.webp" alt="">
      <h2>Aucun PNJ</h2><p>Les PNJ sont dans le module privé <b>fl-villages-prive</b> (version 1.2 ou plus). Installez-le dans votre dossier de modules, puis activez-le dans ce monde.</p></div>`;
    const q = norm(this.qp);
    const ok = (p) => !q || [p.nom, p.metier, p.peuple, p.groupe, p.histoire].some((x) => norm(x).includes(q));
    const groupes = [...new Set(PNJS.filter((p) => !p.lieu).map((p) => p.groupe)), ...new Set(PNJS.filter((p) => p.lieu).map((p) => p.groupe))];
    const liste = groupes.map((g) => {
      const ps = PNJS.filter((p) => p.groupe === g && ok(p)); if (!ps.length) return "";
      const titre = g.startsWith("Lieu : ") ? `<h4 class="flv-pnj-lieu-titre">${esc(g.slice(7))} <span class="flv-tag">lieu tout fait</span></h4>` : `<h4>${esc(g)}</h4>`;
      const ici = installes();
      return `${titre}<ul class="flv-liste flv-pnj">${ps.map((p) => `<li data-pnj="${esc(p.id)}" class="${this.pnj === p.id ? "sel" : ""}"><span>${esc(p.nom)}</span> <span class="flv-tag">${esc(p.metier)}${!p.lieu && ici[p.id] ? ` · ${esc(ici[p.id].lieu)}` : ""}</span></li>`).join("")}</ul>`;
    }).join("") || `<p class="flv-hint">Rien ne correspond.</p>`;
    const p = PNJS.find((x) => x.id === this.pnj);
    const haut = `<div class="flv-buttons flv-haut"><button type="button" data-act="compendium-pnj" title="Crée (ou complète) le compendium du monde « PNJ des villages », rangé par métier"><i class="fa-solid fa-book-atlas"></i> Tous les PNJ dans un compendium</button></div>`;
    let detail = `${haut}<p class="flv-hint flv-center">${PNJS.filter((p) => !p.lieu).length} PNJ de village rangés par métier, puis ${PNJS.filter((p) => p.lieu).length} PNJ des lieux tout faits, rangés par lieu. Choisissez-en un à gauche pour lire sa fiche et la créer dans le monde, ou mettez-les tous dans un compendium à importer.</p>`;
    if (p) {
      const attrs = p.attributs.map((v, i) => `<span class="flv-col"><i>${ATTR_NOMS[i]}</i> ${v}</span>`).join(`<span class="flv-sep"> · </span>`);
      const comps = Object.entries(p.competences ?? {}).map(([k, v]) => `${esc(COMP[k] ?? k)} ${v}`).join(", ");
      const vit = p.lieuNom ?? installes()[p.id]?.lieu;
      const img = portraitDe(p);
      detail = `<div class="flv-buttons flv-haut"><button type="button" class="flv-official" data-act="fiche-pnj"><i class="fa-solid fa-user-plus"></i> Créer la fiche</button>
          <button type="button" data-act="compendium-pnj"><i class="fa-solid fa-book-atlas"></i> Tous dans un compendium</button>
          <button type="button" data-act="prompt-pnj" title="Copie une description à coller dans un générateur d'images (même style que les gardes du Marchand)"><i class="fa-solid fa-palette"></i> Description du portrait</button></div>
        ${vit ? `<p class="flv-hint">Vit à <b>${esc(vit)}</b>.${!p.lieu ? ` Il ne sera plus proposé ailleurs. <a data-act="liberer-pnj">Le rendre de nouveau disponible</a>.` : ""}</p>` : ""}
        ${img ? `<img class="flv-portrait" src="${esc(img)}" alt="">` : `<p class="flv-hint">Portrait : image <code>${esc(p.id)}.webp</code> dans le dossier des portraits (réglages du module).</p>`}
        <div class="flv-fiche" data-k="pnj:${esc(p.id)}">
        <h3>${esc(p.nom)}</h3><p class="flv-sub">${esc(p.metier)} · ${esc(p.peuple)}${Number(p.age) ? ` · ${esc(p.age)} ans` : ""}${p.lieu ? ` · <a data-voir-lieu="${esc(p.lieu)}">${esc(LIEUX?.find((l) => l.id === p.lieu)?.nom ?? "")}</a>` : ""}</p>
        <p class="flv-citation">${esc(p.citation)}</p>
        ${p.visage ? `<p class="flv-txt"><i>Apparence :</i> ${esc(p.visage)}</p>` : ""}
        <p>${esc(p.histoire)}</p>
        <div class="flv-ligne"><span class="flv-lib">Ce qu'il ou elle veut</span><span class="flv-val">${esc(p.veut)}</span></div>
        <div class="flv-ligne"><span class="flv-lib">Secret (MJ)</span><span class="flv-val">${esc(p.secret)}</span></div>
        <div class="flv-ligne"><span class="flv-lib">Caractéristiques</span><span class="flv-val">${attrs}</span></div>
        <div class="flv-ligne"><span class="flv-lib">Compétences</span><span class="flv-val">${comps || "—"}</span></div>
        ${p.talents?.length ? `<div class="flv-ligne"><span class="flv-lib">Talents</span><span class="flv-val">${esc(p.talents.join(", "))}</span></div>` : ""}
        <div class="flv-ligne"><span class="flv-lib">Équipement</span><span class="flv-val">${esc((p.equipement ?? []).join(", ") || "—")}</span></div>
        <p class="flv-hint">Profil de base : ${esc(p.profil)} (Guide du MJ p. 183-184), ajusté.${p.adaptation ? ` ${esc(p.adaptation)}` : ""}</p></div>`;
    }
    return `<div class="flv-split"><div class="flv-scroll flv-gauche">${liste}</div><div class="flv-detail" data-k="pnjd:${esc(this.pnj ?? "")}">${detail}</div></div>`;
  }

  /* ---------------- aide */
  #aide() {
    return `<div class="flv-scroll"><div class="flv-card flv-aide">
      <h3>Comment ça marche</h3>
      <ol>
        <li>Choisissez un <b>type de lieu</b> : avant-poste, hameau, village ou comptoir de traite. « Au hasard » utilise la table du Guide du MJ.</li>
        <li><b>Créer le lieu</b> lance toutes les tables dans l'ordre. Certains résultats changent les jets suivants : un lieu ancien a traversé plus d'épreuves, un raid fait baisser la population et la richesse, la richesse change le crime… Le chiffre à côté du dé indique le modificateur appliqué.</li>
        <li><b>La région</b> adapte les peuples, les cultes et les rumeurs à la carte des peuples du Corvan. Le nom du lieu suit le peuple principal (les Aulnois gardent des noms à la française) ; ces noms sont inventés d'après ceux de la carte, ce ne sont pas les langues du jeu. Si « Le Temps des Contrées » est actif et qu'une fête tombe dans la semaine, ses coutumes chez les peuples du lieu sont ajoutées.</li>
        <li>La fiche donne aussi le <b>profil du chef</b> (caractéristiques du Guide du MJ) et les <b>prix</b> du Manuel du joueur, avec les facteurs du Marchand (isolé, pénurie, étrangers mal vus, hospitalité, abondance, spécialité), tirés de la fiche. Le calcul est exactement celui du Marchand.</li>
        <li>Une ligne ne vous plaît pas ? Le <i class="fa-solid fa-dice"></i> à côté de son titre la relance seule, avec le même modificateur. Les autres lignes ne bougent pas.</li>
        <li><b>En faire un journal</b> range la fiche dans le dossier « ${DOSSIER} », à la mise en page du jeu. Vous pouvez ensuite la modifier comme n'importe quel journal.</li>
        <li><b>Envoyer au Marchand</b> (si Le Marchand est actif) crée le lieu dans Le Marchand : sa taille, ses établissements, ses aubergistes, ses facteurs de prix (les mêmes que ceux affichés dans la fiche) et ses gardes du corps.</li>
        <li><b>Le faire vivre, mois après mois</b> (si Bourgs et habitants est actif) confie le village à cet autre module : il y garde son nom, ses habitants, son chef, ses lieux et ses ennuis, puis change chaque mois. S'il est aussi dans Le Marchand, ses étals suivent.</li>
        <li>L'onglet <b>Lieux tout faits</b> contient seize lieux prêts à jouer, avec leur carte, leur histoire et des pistes. Vous pouvez en faire un journal (la carte devient une page à montrer aux joueurs) ou une scène avec la carte en fond.</li>
        <li>L'onglet <b>Les PNJ</b> contient les PNJ de village du livre, adaptés au Corvan, rangés par métier : aubergistes, forgerons, prêtres, chefs de village… <b>Créer la fiche</b> crée le PNJ dans le monde (dossier « PNJ des villages »), au format du jeu, avec son histoire, son secret, ses caractéristiques, ses compétences et son équipement (avec les statistiques des armes et armures si Le Marchand est installé). <b>Tous dans un compendium</b> crée le compendium « PNJ des villages », que vous pouvez importer dans n'importe quel monde. Les PNJ des lieux tout faits y sont aussi, un dossier par lieu ; dans l'onglet des lieux, <b>Fiches des PNJ du lieu</b> les crée tous d'un coup.</li>
        <li>Un PNJ du livre <b>s'installe</b> dans un lieu créé quand vous en faites un journal, l'envoyez au Marchand ou créez les fiches de ses gens : il ne sera plus proposé ailleurs, et sa fiche dit où il vit. On peut le rendre de nouveau disponible dans l'onglet des PNJ. <b>Ce qu'on dit d'eux</b> donne une rumeur vraie et une fausse sur les gens du lieu (le MJ voit laquelle).</li>
        <li><b>Portraits</b> : « Description du portrait » copie un texte à coller dans un générateur d'images, dans le style des gardes du Marchand. Rangez les images dans le dossier choisi dans les réglages du module (par défaut <code>fl-portraits/pnj</code>), nommées comme indiqué sur chaque PNJ : elles servent de portrait et de jeton.</li>
        <li><b>Fiche du chef</b> crée la fiche du chef d'un lieu (créé ou tout fait). Pour un lieu tout fait, c'est son chef nommé ; pour un lieu créé, le PNJ proposé, sinon son profil du Guide du MJ.</li>
        <li><b>Les gens du lieu</b> : un lieu créé reçoit des PNJ du livre pour tenir ses établissements (auberge, taverne, forge, magasin, temple…), un chef si le profil s'y prête et quelques habitants, choisis de préférence parmi les peuples du lieu. Le <i class="fa-solid fa-dice"></i> en propose d'autres. Un lieu tout fait montre ses propres PNJ. Envoyé au Marchand, chacun devient le marchand de son établissement, avec un lien vers sa fiche.</li>
        <li>L'onglet <b>Auberges</b> contient les neuf auberges remarquables adaptées au Corvan : leurs plans (chacun peut devenir une scène), leur histoire, leurs spécialités avec leurs effets en règles du jeu, leurs rumeurs et leurs PNJ. Dessous, les règles maison pour donner vie à n'importe quelle auberge : accueil, autorité, sécurité, richesse, services, jeux, chants et bagarres. Pour créer la vôtre, choisissez « Auberge » dans « Créer un lieu ».</li>
        <li>L'onglet <b>Les tables</b> permet de lire chaque table et d'en lancer une seule, par exemple une superstition ou un nom d'auberge en pleine partie.</li>
      </ol>
      <h4>Le conseil du livre</h4>
      <p>Les résultats se contredisent parfois. Plutôt que de relancer, demandez-vous pourquoi : c'est souvent là que naît l'histoire du lieu.</p>
      <h4>Les tables</h4>
      <p>${DATA.tables.length} tables${PRIVES?.tables ? " (module privé)" : " importées"}${LIEUX ? `, ${LIEUX.length} lieux tout faits` : ""}. <span class="flv-hint">Ce module ne contient aucun texte des livres ; tout vient du module privé ou de votre fichier.</span></p>
      <div class="flv-buttons"><button type="button" data-act="import"><i class="fa-solid fa-file-import"></i> Mettre à jour les tables</button></div>
      <p class="flv-hint">Raccourci : Alt+V (⌥V). Bouton dans les outils des notes de la scène.</p>
    </div></div>`;
  }

  /* ---------------- actions */
  async #click(ev) {
    const a = ev.target.closest("[data-tab], [data-act], [data-relancer], [data-table], [data-lieu], [data-pnj], [data-carte], [data-voir-pnj], [data-voir-lieu], [data-auberge], [data-regle], [data-scene-auberge], [data-carte-auberge], [data-voir-table]"); if (!a) return;
    const d = a.dataset;
    if (d.tab) { this.tab = d.tab; return this.render(); }
    if (d.table) { this.table = d.table; this.essai = null; return this.render(); }
    if (d.lieu) { this.lieu = d.lieu; return this.render(); }
    if (d.pnj) { this.pnj = d.pnj; return this.render(); }
    if (d.auberge) { this.auberge = d.auberge; this.regle = null; return this.render(); }
    if (d.regle) { this.regle = d.regle; return this.render(); }
    if (d.voirTable) { this.table = d.voirTable; this.essai = null; this.tab = "tables"; this.q = ""; return this.render(); }
    if (d.carteAuberge) {
      const [id, i] = d.carteAuberge.split(":"); const c = AUBERGES?.find((x) => x.id === id)?.cartes?.[Number(i)]; if (!c) return;
      const src = cheminPrive(`cartes/${c.fichier}`); const IP = foundry.applications?.apps?.ImagePopout;
      if (IP) new IP({ src, window: { title: c.titre } }).render(true); else new ImagePopout(src, { title: c.titre }).render(true); return;
    }
    if (d.sceneAuberge != null) { const au = AUBERGES?.find((x) => x.id === this.auberge); const c = au?.cartes?.[Number(d.sceneAuberge)]; return c && sceneImage(`${au.nom} : ${c.titre.replace(/^.*?: /, "")}`, cheminPrive(`cartes/${c.fichier}`), { auberge: au.id }); }
    if (d.voirPnj) { this.pnj = d.voirPnj; this.tab = "pnj"; this.qp = ""; return this.render(); }
    if (d.voirLieu) { this.lieu = d.voirLieu; this.tab = "lieux"; return this.render(); }
    if (d.carte) { const l = LIEUX?.find((x) => x.id === d.carte); if (l) { const IP = foundry.applications?.apps?.ImagePopout; if (IP) new IP({ src: cheminPrive(l.carte), window: { title: l.nom } }).render(true); else new ImagePopout(cheminPrive(l.carte), { title: l.nom }).render(true); } return; }
    if (d.relancer && this.fiche) { const gens = this.fiche.gens; this.fiche = relancer(DATA, this.fiche, d.relancer, { marchand: marchand() }); this.fiche.gens ??= gens; this.flash = d.relancer; return this.render(); }
    switch (d.act) {
      case "import": return importer(this);
      case "generer": {
        this.fiche = generer(DATA, { ...this.options_, nom: this.options_.nom, fete: this.options_.calendrier ? feteProche() : null, marchand: marchand() });
        this.fiche.gens = proposerGens(this.fiche);
        this.fiche.rumeursGens = rumeursGens(gensDe(this.fiche).map((g) => g.p));
        return this.render();
      }
      case "nom": {
        const n = nouveauNom(DATA, this.fiche); this.options_.nom = n; if (this.fiche) this.fiche.nom = n;
        const input = this.element.querySelector("[data-opt='nom']"); if (input) input.value = n;
        return this.render();
      }
      case "journal": return this.fiche && creerJournal(this.fiche);
      case "bourg": return this.fiche && versBourg(this.fiche, `fl-villages:${this.fiche.creee}`);
      case "bourg-lieu": { const l = LIEUX?.find((x) => x.id === this.lieu); return l && versBourg(ficheDuLieu(l), `fl-villages:${l.id}`); }
      case "marchand": return this.fiche && versMarchand(this.fiche, `fl-villages:${this.fiche.creee}`);
      case "marchand-lieu": { const l = LIEUX?.find((x) => x.id === this.lieu); return l && versMarchand(ficheDuLieu(l), `fl-villages:${l.id}`); }
      case "journal-lieu": { const l = LIEUX?.find((x) => x.id === this.lieu); return l && journalDuLieu(l); }
      case "scene-lieu": { const l = LIEUX?.find((x) => x.id === this.lieu); return l && sceneDuLieu(l); }
      case "journal-auberge": { const au = AUBERGES?.find((x) => x.id === this.auberge); return au && journalAuberge(au); }
      case "marchand-auberge": { const au = AUBERGES?.find((x) => x.id === this.auberge); return au && aubergeVersMarchand(au); }
      case "chef-auberge": { const au = AUBERGES?.find((x) => x.id === this.auberge); const c = au && chefAuberge(au); return c && fichePNJ(c); }
      case "pnj-auberge": { const au = AUBERGES?.find((x) => x.id === this.auberge); if (!au) return; const ps = gensDe(ficheAuberge(au)); for (const { p } of ps) await fichePNJ(p, false); return ui.notifications.info(`${ps.length} fiches de PNJ créées pour ${au.nom} (dossier « PNJ des villages »).`); }
      case "chef": { if (!this.fiche) return; const c = this.fiche.gens?.find((g) => g.chef); const p = c && PNJS?.find((x) => x.id === c.id); return p ? fichePNJ(p) : ficheChef(this.fiche, DATA.profils); }
      case "gens-relancer": { if (this.fiche) { this.fiche.gens = proposerGens(this.fiche); this.fiche.rumeursGens = rumeursGens(gensDe(this.fiche).map((g) => g.p)); this.render(); } return; }
      case "rumeurs-relancer": {
        if (this.fiche && this.tab === "creer") this.fiche.rumeursGens = rumeursGens(gensDe(this.fiche).map((g) => g.p));
        else if (this.tab === "auberges") { const au = AUBERGES?.find((x) => x.id === this.auberge); if (au) RUMEURS_LIEUX.set(`auberge-${au.id}`, rumeursGens(gensDe(ficheAuberge(au)).map((g) => g.p))); }
        else { const l = LIEUX?.find((x) => x.id === this.lieu); if (l) RUMEURS_LIEUX.set(l.id, rumeursGens(pnjDuLieu(l))); }
        return this.render();
      }
      case "prompt-pnj": {
        const p = PNJS?.find((x) => x.id === this.pnj); if (!p) return;
        const txt = promptImage(p);
        try { await navigator.clipboard.writeText(txt); ui.notifications.info(`Description copiée : collez-la dans un générateur d'images, puis enregistrez l'image sous le nom « ${p.id}.webp » dans le dossier des portraits.`); }
        catch { foundry.applications.api.DialogV2.prompt({ window: { title: "Description du portrait" }, content: `<textarea rows="12" style="width:100%">${esc(txt)}</textarea>` }).catch(() => null); }
        return;
      }
      case "liberer-pnj": { if (this.pnj) { await liberer(this.pnj); ui.notifications.info("Ce PNJ peut de nouveau être proposé dans un autre lieu."); this.render(); } return; }
      case "gens": { if (!this.fiche) return; await installerGens(this.fiche); const g = gensDe(this.fiche); for (const { p } of g) await fichePNJ({ ...p, lieuNom: p.lieuNom ?? this.fiche.nom }, false); return ui.notifications.info(`${g.length} fiches de PNJ créées (dossier « PNJ des villages »).`); }
      case "chef-lieu": { const l = LIEUX?.find((x) => x.id === this.lieu); if (!l) return; const c = chefDuLieu(l); return c ? fichePNJ(c) : ficheChef(ficheDuLieu(l), DATA.profils); }
      case "pnj-lieu": { const l = LIEUX?.find((x) => x.id === this.lieu); if (!l) return; for (const p of pnjDuLieu(l)) await fichePNJ(p, false); return ui.notifications.info(`${pnjDuLieu(l).length} fiches de PNJ créées pour ${l.nom} (dossier « PNJ des villages »).`); }
      case "fiche-pnj": { const p = PNJS?.find((x) => x.id === this.pnj); return p && fichePNJ(p); }
      case "compendium-pnj": { a.disabled = true; try { (await compendiumPNJ(PNJS))?.render(true); } catch (e) { console.error(e); ui.notifications.error("Impossible de créer le compendium des PNJ (voir la console F12)."); } finally { a.disabled = false; } return; }
      case "lancer": {
        const t = INDEX.get(this.table); if (!t) return;
        const ctx = { data: DATA, index: INDEX, mods: {}, sauter: new Set(), profondeur: 0 };
        this.essai = { ...tirer(ctx, t.id), cle: foundry.utils.randomID() };
        this.render();
        return auChat(this.essai, t.titre);
      }
    }
  }
  #change(ev) {
    const el = ev.target, k = el.dataset.opt; if (!k) return;
    if (k === "paisible" || k === "calendrier") this.options_[k] = el.checked;
    else if (k === "nom") { this.options_.nom = el.value; if (this.fiche) this.fiche.nom = el.value.trim() || this.fiche.nom; }
    else { this.options_[k] = el.value; if (k === "region" || k === "type") this.render(); }
  }
}

/* ------------------------------------------------------------------ ouverture, réglages, bouton */
let app = null;
function open() { if (!game.user.isGM) return ui.notifications.warn("Les villages sont réservés au MJ."); app ??= new VillagesApp(); app.render({ force: true }); }

Hooks.once("init", () => {
  game.settings.register(MOD, "installes", { scope: "world", config: false, type: Object, default: {}, onChange: () => app?.rendered && app.render() });
  game.settings.register(MOD, "portraits", { name: "Dossier des portraits des PNJ", hint: "Un dossier de vos données Foundry avec des images nommées comme indiqué sur chaque PNJ dans l'onglet des PNJ (par exemple esme.webp, et esme-token.webp pour un jeton à part). Le bouton « Description du portrait » de l'onglet des PNJ donne le texte à coller dans un générateur d'images.", scope: "world", config: true, type: String, default: "fl-portraits/pnj", onChange: () => chercherPortraits().then(() => app?.rendered && app.render()) });
  game.settings.register(MOD, "tables", { scope: "world", config: false, type: Object, default: {}, onChange: () => { DATA = null; INDEX = null; app?.rendered && app.render(); } });
  game.keybindings.register(MOD, "open", { name: "Ouvrir Villages et comptoirs", editable: [{ key: "KeyV", modifiers: ["Alt"] }], restricted: true, onDown: () => { open(); return true; } });
});
Hooks.once("ready", () => {
  chargerPrive();
  if (game.user.isGM) chercherPortraits();
  globalThis.FLVillages = { open, generer: (o) => (donnees() ? generer(DATA, o) : null), journal: (f) => creerJournal(f), importer: () => importer(app), pnj: () => PNJS, compendiumPNJ: () => compendiumPNJ(PNJS), fichePNJ: (id) => { const p = PNJS?.find((x) => x.id === id); return p ? fichePNJ(p) : null; } };
});
Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const notes = controls.notes ?? controls.journal; if (!notes?.tools) return;
  notes.tools["fl-villages"] = { name: "fl-villages", title: "Villages et comptoirs (Alt/⌥+V)", icon: "fa-solid fa-house-chimney", button: true, onChange: () => open(), order: 101 };
});
