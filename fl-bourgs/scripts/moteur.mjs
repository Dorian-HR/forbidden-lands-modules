// Forbidden Lands – Bourgs et habitants : le moteur (sans Foundry, donc testable tout seul).
// Il ne contient aucun texte de table : tout vient de donnees/tables.json (tables maison) ou du module privé.

/* ------------------------------------------------------------------ dés */
let hasard = Math.random;
export const reglerHasard = (f) => { hasard = f ?? Math.random; };
const de = (n) => 1 + Math.floor(hasard() * n);
const unDe = (faces) => (faces === 66 ? de(6) * 10 + de(6) : faces === 666 ? de(6) * 100 + de(6) * 10 + de(6) : de(faces));
const TERME = /([+-]?)\s*(?:(\d*)d(\d+)(?:\*(\d+))?|(\d+))/g;
/** Lance « 6+d66*3 », « 2d6+8 », « -5d6 », « 1 »… */
export function lancer(expr) {
  let t = 0;
  for (const m of String(expr).matchAll(TERME)) {
    const s = m[1] === "-" ? -1 : 1;
    if (m[5]) t += s * Number(m[5]);
    else { let x = 0; for (let i = 0; i < Number(m[2] || 1); i++) x += unDe(Number(m[3])); t += s * x * Number(m[4] || 1); }
  }
  return t;
}
/** Plus petit et plus grand résultat d'une expression. */
export function bornes(expr) {
  let min = 0, max = 0;
  for (const m of String(expr).matchAll(TERME)) {
    if (m[5]) { const v = (m[1] === "-" ? -1 : 1) * Number(m[5]); min += v; max += v; continue; }
    const n = Number(m[2] || 1), f = Number(m[3]), k = Number(m[4] || 1), bas = f === 66 ? 11 : f === 666 ? 111 : 1;
    min += n * bas * k; max += n * f * k;
  }
  return [min, max];
}
export const nouvelId = () => Array.from({ length: 10 }, () => "abcdefghijkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 32)]).join("");
const auHasard = (l) => l[Math.floor(hasard() * l.length)];
const borner = (x, a, b) => Math.max(a, Math.min(b, x));

/* ------------------------------------------------------------------ tables */
export function valider(d) {
  if (d?.format !== "fl-bourgs" || !d.tables) throw new Error("Ce fichier n'est pas un fichier de tables de « Bourgs et habitants ».");
  for (const id of ["age", "taille", "densite", "lieu", "peuple", "metier", "vicissitude"]) if (!d.tables[id]?.lignes?.length) throw new Error(`Table « ${id} » absente.`);
  return d;
}
/** Un jet sur une table : { jet, i, l } (i = rang de la ligne). Le modificateur ne s'applique qu'aux dés simples. */
export function tirer(D, id, mod = 0) {
  const t = D.tables[id]; if (!t) throw new Error(`Table inconnue : ${id}`);
  if (t.des === "hasard") { const i = Math.floor(hasard() * t.lignes.length); return { jet: null, i, l: t.lignes[i] }; }
  const min = t.lignes[0].de, max = t.lignes.at(-1).a;
  const jet = borner(lancer(t.des.replace("+", "")) + mod, min, max);
  const i = t.lignes.findIndex((l) => jet >= l.de && jet <= l.a);
  return { jet, i, l: t.lignes[i] };
}
/** Remplace {peuple}, {culte}, {monstre}, {d6}… par un résultat. */
export function remplir(D, txt) {
  return String(txt ?? "").replace(/\{(\w+)\}/g, (_, k) => {
    if (/^\d*d\d+$/.test(k)) return String(lancer(k));
    const id = k === "personnage" ? "metier" : k; if (!D.tables[id]) return k;
    const l = tirer(D, id).l; const n = l.choix ? auHasard(l.choix.split("/")) : l.nom;
    return n.replace(/\s*\*$/, "").replace(/^./, (c) => (/^(culte)$/.test(id) ? c : c.toLowerCase()));
  });
}
/** Une phrase « cause … conséquence ». melanger = deux jets séparés. */
export function phrase(D, a, b, melanger = true) {
  const x = tirer(D, a); const y = melanger ? tirer(D, b).l : D.tables[b].lignes[x.i];
  return `${remplir(D, x.l.nom)} ${remplir(D, y.nom)}`;
}

/* ------------------------------------------------------------------ noms (inventés pour ce module) */
const NOMS_BOURG = [["Aulne", "Pierre", "Haut", "Vieux", "Noire", "Clair", "Loup", "Ronce", "Cendre", "Fer", "Grise", "Longue", "Orme", "Saule", "Brume", "Corne", "Tourbe", "Sel"],
  ["bourg", "val", "gué", "mont", "roche", "fosse", "combe", "lande", "mare", "pont", "garde", "source", "croix", "rive", "clos", "butte"]];
const NOMS = {
  aulnois: [["Aldric", "Berthe", "Colin", "Doria", "Evrard", "Flavie", "Garin", "Hersende", "Isaut", "Josse", "Mahaut", "Odon", "Perrin", "Renaude", "Thibaut", "Ysolde"], ["Brisepain", "du Moulin", "Lacorne", "Malepierre", "Tournebois", "des Essarts", "Vaugris", "Clairgué"]],
  ailander: [["Arnulf", "Bera", "Dagny", "Eskil", "Freyda", "Gunnar", "Hilde", "Ivar", "Jorunn", "Ketil", "Liv", "Orm", "Ragna", "Sten", "Tyra", "Ulf"], ["Plume-Noire", "Longue-Rive", "Main-Froide", "Trois-Hivers", "fille du Nord", "Vent-Debout", "Pied-Sûr", "Vieille-Lune"]],
  aslene: [["Arkhan", "Belda", "Chagan", "Dsera", "Erden", "Galdan", "Ishka", "Jorgaï", "Khelda", "Morin", "Naran", "Oyna", "Saïra", "Temur", "Vashka", "Zorig"], ["des Grands Vents", "Crinière-Rousse", "Selle-Vide", "aux Neuf Juments", "Fouet-Clair", "Sans-Tente"]],
  elfe: [["Aelis", "Caladre", "Elowen", "Faëlin", "Ithil", "Lioren", "Maëril", "Nymuë", "Orilan", "Sylvaine", "Thiriel", "Vaelan"], ["Feuille-d'Eau", "Sous-Branche", "Pierre-Claire", "Longue-Mémoire", "Voix-Basse"]],
  nain: [["Balkra", "Brokk", "Dorma", "Durgan", "Falka", "Grimdur", "Helga", "Korrin", "Murda", "Storrik", "Thora", "Varg"], ["Barbe-de-Suie", "Tête-d'Enclume", "Creuse-Loin", "Poing-Lourd", "Trois-Marteaux", "Rocheval"]],
  orque: [["Agrok", "Bagra", "Dush", "Ghorza", "Hurka", "Krul", "Mazga", "Nargh", "Orsha", "Rukk", "Shagra", "Urzog"], ["Croc-Fendu", "Dos-Rond", "la Balafre", "Mange-Pierre", "Œil-Jaune"]],
  gobelin: [["Brik", "Fizza", "Gnik", "Kratch", "Mizzle", "Nix", "Pikka", "Skrit", "Tizz", "Zek"], ["Neuf-Doigts", "Sous-la-Souche", "Dent-de-Rat", "Court-la-Nuit"]],
  halfelin: [["Amarante", "Basile", "Capucine", "Fernand", "Mélisse", "Odilon", "Pimprenelle", "Rosemonde", "Sylvestre", "Tancrède"], ["Bonnefeuille", "Tourtière", "Grasboisseau", "Belle-Treille", "Ventrebleu"]],
  lycan: [["Arrah", "Fenn", "Garoul", "Hurle", "Lyska", "Morrah", "Rauk", "Sével", "Vargha", "Yrsa"], ["Patte-Grise", "Seul-de-Meute", "Hurle-Tard", "Flair-Long"]],
};
export const nomBourg = () => { const [a, b] = NOMS_BOURG.map(auHasard); return a + b; };
export const nomHabitant = (g) => { const [a, b] = NOMS[g] ?? NOMS.aulnois; return `${auHasard(a)} ${auHasard(b)}`; };

/* ------------------------------------------------------------------ le bourg */
export const signe = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
const rangTaille = (D, b) => borner(b.taille.i, 0, D.tables.taille.lignes.length - 1);
export function popDe(D, iTaille, iDensite) { return lancer(D.tables.densite.lignes[iDensite][`p${iTaille}`]); }
/** Densité qui correspond à une population, pour une taille donnée (dans un trou de la table : la catégorie du dessous). */
export function densiteDe(D, iTaille, pop) {
  let r = 0; D.tables.densite.lignes.forEach((l, i) => { if (pop >= bornes(l[`p${iTaille}`])[0]) r = i; });
  return r;
}
export function tailleDe(D, n) { let r = 0; D.tables.taille.lignes.forEach((l, i) => { if (n >= bornes(l.lieux)[0]) r = i; }); return r; }
const col = (D, id, i) => ({ i, nom: D.tables[id].lignes[i].nom, mod: D.tables[id].lignes[i].mod ?? 0 });

export function creerLieu(D, b, nom = null) {
  const t = tirer(D, "lieu_taille", b.taille.mod), e = tirer(D, "lieu_etat", b.etat.mod);
  return { id: nouvelId(), nom: (nom ?? tirer(D, "lieu").l.nom).replace(/\s*\*$/, ""), taille: t.i, etat: e.i, service: tirer(D, "service").i, rentabilite: tirer(D, "rentabilite").i, ferme: false };
}
export function creerProblemes(D, melanger = true, prof = 0) {
  const l = tirer(D, "probleme").l;
  if (l.double) return prof >= 2 ? creerProblemes(D, melanger, prof) : [...creerProblemes(D, melanger, prof + 1), ...creerProblemes(D, melanger, prof + 1)];
  return [{ id: nouvelId(), texte: `${remplir(D, tirer(D, "hist_cause").l.nom)} ${remplir(D, l.nom)}`, resolu: false }];
}
export const creerSituation = (D, melanger = true) => ({ id: nouvelId(), texte: phrase(D, "situ_cause", "situ_portee", melanger), resolu: false });
function particularites(D) {
  let n = 1; const out = [];
  while (n > 0 && out.length < 4) { const l = tirer(D, "particularite").l; if (l.nom === "*") { n++; continue; } n--; if (!out.includes(l.nom)) out.push(l.nom); }
  return out;
}
function ressources(D) {
  return D.ressources.map((r) => { const j = lancer("d66"); const d = r.plages.find((p) => j >= p.de && j <= p.a)?.d ?? 0; return { cle: r.cle, de: d, jamais: d === 0, exploitee: d > 0 }; });
}
export const titreRessource = (D, cle) => D.ressources.find((r) => r.cle === cle)?.titre ?? cle;
/** Une ressource présente a son lieu d'exploitation (en plus des lieux tirés). */
function lieuxDesRessources(D, b) {
  for (const r of b.ressources) {
    if (!r.exploitee || b.lieux.some((l) => l.ressource === r.cle)) continue;
    const nom = D.ressources.find((x) => x.cle === r.cle).lieu;
    const deja = b.lieux.find((l) => !l.ressource && l.nom === nom);
    if (deja) deja.ressource = r.cle; else b.lieux.push({ ...creerLieu(D, b, nom), ressource: r.cle });
  }
  b.lieux = b.lieux.filter((l) => !l.ressource || b.ressources.some((r) => r.cle === l.ressource && !r.jamais));
}
const ETAPES = {
  age(D, b) { const l = tirer(D, "age").l; b.age = { ans: lancer(l.ans), nom: l.nom, evts: lancer(l.evts) }; },
  histoire(D, b) { b.histoire = Array.from({ length: b.age.evts }, () => phrase(D, "hist_cause", "hist_suite", b.melanger)); },
  taille(D, b, o = {}) { b.taille = col(D, "taille", o.taille ?? tirer(D, "taille").i); },
  etat(D, b) { b.etat = col(D, "etat", tirer(D, "etat").i); },
  densite(D, b) { b.densite = col(D, "densite", tirer(D, "densite").i); b.population = popDe(D, rangTaille(D, b), b.densite.i); },
  problemes(D, b) { b.problemes = creerProblemes(D, b.melanger); },
  gouvernement(D, b) { const l = tirer(D, "gouvernement").l; b.gouvernement = { nom: l.nom, texte: l.texte }; },
  particularites(D, b) { b.particularites = particularites(D); },
  ressources(D, b) { b.ressources = ressources(D); lieuxDesRessources(D, b); },
  lieux(D, b) { const n = lancer(D.tables.taille.lignes[rangTaille(D, b)].lieux); b.lieux = Array.from({ length: n }, () => creerLieu(D, b)); lieuxDesRessources(D, b); },
};
export function creerBourg(D, { nom = "", taille = null, melanger = true } = {}) {
  const b = { id: nouvelId(), nom: nom.trim() || nomBourg(), melanger, lieux: [], situations: [], agitateurs: 0, mois: 0, suivant: 0, chronique: [], jour: null, source: D.id };
  for (const e of ["age", "histoire", "taille", "etat", "densite", "gouvernement", "particularites", "problemes"]) ETAPES[e](D, b, { taille });
  b.lieux = []; b.ressources = ressources(D); ETAPES.lieux(D, b);
  b.situations = [creerSituation(D, melanger)];
  return b;
}
/** Un village déjà écrit ailleurs devient un bourg suivi : on garde tout ce qu'on sait de lui, les tables complètent le reste.
 *  v : { origine, nom, taille (0 à 3), population, etat (0 à 4), age, gouvernement, lieux, particularites, problemes, situations, histoire, ressources, gens, fidele } — fidele : lieu tout fait, ne rien ajouter. */
export function depuisVillage(D, v) {
  const b = creerBourg(D, { nom: v.nom ?? "", taille: v.taille ?? null }), T = D.tables, plein = (l) => Array.isArray(l) && l.length;
  b.origine = v.origine ?? null;
  if (v.etat != null) b.etat = col(D, "etat", borner(v.etat, 0, T.etat.lignes.length - 1));
  if (v.population) { b.population = v.population; b.densite = col(D, "densite", densiteDe(D, rangTaille(D, b), v.population)); }
  if (v.gouvernement) b.gouvernement = v.gouvernement;
  if (v.age) b.age = { ...b.age, ...v.age };
  if (plein(v.particularites)) b.particularites = v.particularites;
  b.histoire = plein(v.histoire) ? v.histoire : [];
  if (v.problemes) b.problemes = v.problemes.map((texte) => ({ id: nouvelId(), texte, resolu: false }));
  if (v.situations) b.situations = v.situations.map((texte) => ({ id: nouvelId(), texte, resolu: false }));
  if (plein(v.ressources) || v.fidele) for (const r of b.ressources) { const la = !!v.ressources?.includes(r.cle); Object.assign(r, { de: la ? Math.max(8, r.de) : 0, jamais: !la, exploitee: la }); }
  // les lieux connus d'abord ; si la taille en demande plus, des lieux tirés, sans répéter ceux qu'on a déjà
  b.lieux = (v.lieux ?? []).map((nom) => creerLieu(D, b, nom));
  // un lieu tout fait est repris tel quel : rien d'inventé, on compte seulement les maisons dont on ne dit rien (b.autres)
  const min = bornes(T.taille.lignes[rangTaille(D, b)].lieux)[0], deja = new Set(b.lieux.map((l) => l.nom.toLowerCase().split(/[ ,:(]/)[0]));
  if (v.fidele) b.autres = Math.max(0, min - b.lieux.length);
  else for (let garde = 0; b.lieux.length < min && garde < 200; garde++) { const l = creerLieu(D, b), k = l.nom.toLowerCase().split(/[ ,:(]/)[0]; if (deja.has(k)) continue; deja.add(k); b.lieux.push(l); }
  lieuxDesRessources(D, b);
  if (plein(v.gens)) b.gens = v.gens; // { id, nom, role, metier, etab } : leur fiche reste dans Villages et comptoirs
  return b;
}
/** Relance une partie du bourg ; ce qui en dépend suit (taille → population et lieux ; âge → histoire). */
export function relancer(D, b, quoi) {
  if (!ETAPES[quoi]) return b;
  ETAPES[quoi](D, b);
  if (quoi === "age") ETAPES.histoire(D, b);
  if (quoi === "taille") { b.population = popDe(D, rangTaille(D, b), borner(b.densite.i, 0, D.tables.densite.lignes.length - 1)); ETAPES.lieux(D, b); }
  return b;
}
export function relancerUn(D, b, quoi, id) {
  if (quoi === "histoire") b.histoire[id] = phrase(D, "hist_cause", "hist_suite", b.melanger);
  if (quoi === "probleme") { const i = b.problemes.findIndex((p) => p.id === id); if (i >= 0) b.problemes.splice(i, 1, ...creerProblemes(D, b.melanger, 2)); }
  if (quoi === "situation") { const i = b.situations.findIndex((p) => p.id === id); if (i >= 0) b.situations[i] = creerSituation(D, b.melanger); }
  if (quoi === "lieu") { const i = b.lieux.findIndex((p) => p.id === id); if (i >= 0) { const a = b.lieux[i]; b.lieux[i] = { ...creerLieu(D, b, a.ressource ? a.nom : null), ressource: a.ressource }; } }
  return b;
}
export const lieuxOuverts = (b) => b.lieux.filter((l) => !l.ferme);

/* ------------------------------------------------------------------ un mois passe */
export function variables(b) {
  const enCours = b.problemes.filter((p) => !p.resolu).length, resolus = b.problemes.length - enCours;
  return [
    [`État général (${b.etat.nom.toLowerCase()})`, b.etat.mod], [`Population (${b.densite.nom.toLowerCase()})`, b.densite.mod],
    [`Problèmes non résolus (${enCours})`, -enCours], [`Problèmes résolus (${resolus})`, resolus],
    [`Agitateurs (${b.agitateurs})`, -b.agitateurs], ["Autorité non contestée", b.agitateurs ? 0 : 1], ["Suites du mois dernier", b.suivant ?? 0],
  ].filter(([, v]) => v);
}
function changerLieu(D, l, sens, rapport) {
  const avant = [l.taille, l.etat, l.rentabilite].join();
  for (const [k, t] of [["taille", "lieu_taille"], ["etat", "lieu_etat"], ["rentabilite", "rentabilite"]]) {
    const i = tirer(D, t).i;
    if (sens > 0 && i > l[k]) l[k]++;
    else if (sens < 0 && i <= l[k]) { if (l[k] === 0) l.ferme = true; else l[k]--; }
  }
  if (l.ferme) rapport.push(`${l.nom} : le lieu ferme.`);
  else rapport.push(`${l.nom} : ${[l.taille, l.etat, l.rentabilite].join() === avant ? "rien de visible" : sens > 0 ? "le lieu s'améliore" : "le lieu se dégrade"}.`);
}
function melange(l) { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const DES_RES = [0, 6, 8, 10, 12];
function exploitee(b, r) { return r.exploitee && r.de > 0 && b.lieux.some((l) => l.ressource === r.cle && !l.ferme); }
function saison(D, b, rapport) {
  for (const r of b.ressources) { r.actif ??= 0; r.repos ??= 0; if (exploitee(b, r)) { r.actif++; r.repos = 0; } else r.repos++; }
  if (b.mois % 3 === 0) for (const r of b.ressources) {
    if (r.de > 0 && r.actif >= 1.5 && lancer(`d${r.de}`) === 1) {
      r.de = DES_RES[DES_RES.indexOf(r.de) - 1];
      rapport.push(`${titreRessource(D, r.cle)} : ${r.de ? `la ressource s'appauvrit (D${r.de})` : "la ressource est épuisée"}.`);
    }
    r.actif = 0;
  }
  for (const r of b.ressources) {
    if (!["pature", "bois"].includes(r.cle) || !r.repos || r.repos % 6) continue;
    if (r.de === 0 && !r.jamais && lancer("d6") >= 5) { r.de = 6; rapport.push(`${titreRessource(D, r.cle)} : la ressource revient (D6).`); }
    else if (r.de > 0 && r.de < 12) { const s = DES_RES[DES_RES.indexOf(r.de) + 1]; if (lancer(`d${s}`) === s) { r.de = s; rapport.push(`${titreRessource(D, r.cle)} : la ressource s'étend (D${s}).`); } }
  }
}
/** Fait passer un mois : jet, conséquences appliquées au bourg, et une entrée de chronique. bonus = modificateur du MJ. */
export function passerMois(D, b, bonus = 0) {
  b.mois++;
  const vars = variables(b), mod = vars.reduce((s, [, v]) => s + v, 0) + bonus, brut = lancer("3d6"), total = brut + mod;
  const v = D.tables.vicissitude.lignes.find((l) => total >= l.de && total <= l.a), rapport = [];
  b.suivant = v.suivant ?? 0;
  for (let i = 0; i < (v.probleme ?? 0); i++) { const n = creerProblemes(D, b.melanger); b.problemes.push(...n); for (const p of n) rapport.push(`Nouveau problème : ${p.texte}`); }
  if (v.situation) {
    const s = b.situations.find((x) => !x.resolu);
    if (s) { b.situations = b.situations.filter((x) => x !== s); b.problemes.push({ id: nouvelId(), texte: s.texte, resolu: false }); rapport.push(`Une situation devient un problème : ${s.texte}`); }
    else rapport.push("Aucune situation en cours ne s'aggrave.");
  }
  if (v.etat) {
    const i = borner(b.etat.i + v.etat, 0, D.tables.etat.lignes.length - 1);
    if (i !== b.etat.i) { b.etat = col(D, "etat", i); rapport.push(`État général du bourg : ${b.etat.nom.toLowerCase()}.`); }
  }
  if (v.lieux) for (let i = lancer(v.lieux); i > 0; i--) { const l = creerLieu(D, b); b.lieux.push(l); rapport.push(`Nouveau lieu : ${l.nom}.`); }
  for (const [n, sens] of [[v.pire, -1], [v.mieux, 1]]) if (n) for (const l of melange(lieuxOuverts(b)).slice(0, lancer(n))) changerLieu(D, l, sens, rapport);
  const popAvant = b.population;
  if (v.pop) b.population = Math.max(0, b.population + lancer(v.pop));
  if (b.population !== popAvant) rapport.unshift(`Population : ${popAvant} → ${b.population}.`);
  const nv = tailleDe(D, lieuxOuverts(b).filter((l) => !l.ressource).length + (b.autres ?? 0));
  if (nv !== b.taille.i && (v.lieux || v.pire)) { b.taille = col(D, "taille", nv); rapport.push(`Le bourg change de taille : ${b.taille.nom.toLowerCase()}.`); }
  const nd = densiteDe(D, rangTaille(D, b), b.population);
  if (nd !== b.densite.i && (v.pop || nv !== b.taille.i)) { b.densite = col(D, "densite", nd); rapport.push(`Le bourg paraît maintenant : ${b.densite.nom.toLowerCase()}.`); }
  saison(D, b, rapport);
  if (!b.population) rapport.push("Il ne reste plus personne.");
  const entree = { mois: b.mois, nom: v.nom, brut, mod, total, vars: bonus ? [...vars, ["Choix du MJ", bonus]] : vars, rapport };
  b.chronique.unshift(entree);
  return entree;
}

/* ------------------------------------------------------------------ habitants */
export const ATTRIBUTS = ["Force", "Agilité", "Esprit", "Empathie"];
const jetAttributs = (D) => Object.fromEntries(ATTRIBUTS.map((a) => [a, tirer(D, "attribut").l.valeur]));
const ETAPES_H = {
  peuple(D, h, o = {}) {
    const l = o.peuple != null ? D.tables.peuple.lignes[o.peuple] : tirer(D, "peuple").l;
    h.peuple = l.choix ? auHasard(l.choix.split("/")) : l.nom; h.bonusPeuple = l.bonus ?? null; h.noms = l.noms; h.nom = nomHabitant(l.noms);
  },
  age(D, h) { h.age = tirer(D, "tranche_age").l.nom; },
  attributs(D, h) { h.base = jetAttributs(D); },
  metier(D, h, o = {}) { const l = o.metier != null ? D.tables.metier.lignes[o.metier] : tirer(D, "metier").l; h.metier = l.nom; h.bonusMetier = l.attribut; h.comps = [l.c1, l.c2, l.c3]; h.autres = {}; },
  experience(D, h) { const l = tirer(D, "experience").l; h.experience = { nom: l.nom, valeur: l.valeur, reputation: l.reputation }; ETAPES_H.reputation(D, h); },
  reputation(D, h) { const l = tirer(D, "reputation", h.experience.reputation).l; h.reputation = { nom: l.nom, valeur: l.valeur }; },
  objectif(D, h) { h.objectif = `${remplir(D, tirer(D, "but").l.nom)}, ${remplir(D, tirer(D, "moyen").l.nom)}`; },
  richesse(D, h) { const l = tirer(D, "richesse").l; h.richesse = { nom: l.nom, mod: l.mod }; ETAPES_H.equipement(D, h); },
  equipement(D, h) { const a = tirer(D, "equipement", h.richesse.mod).l, p = tirer(D, "equipement", h.richesse.mod).l; h.arme = { nom: a.nom, bonus: a.arme }; h.armure = { nom: p.armure, des: p.protection }; },
};
export function creerHabitant(D, o = {}) {
  const h = { id: nouvelId(), bourg: o.bourg ?? null, source: D.id };
  for (const e of ["peuple", "age", "attributs", "metier", "experience", "objectif", "richesse"]) ETAPES_H[e](D, h, o);
  return h;
}
export function relancerHabitant(D, h, quoi) { if (quoi === "nom") h.nom = nomHabitant(h.noms); else { const n = h.nom; ETAPES_H[quoi]?.(D, h); if (quoi !== "peuple") h.nom = n; } return h; }
/** Attributs avec les bonus du peuple et du métier. */
export const attributsDe = (h) => Object.fromEntries(ATTRIBUTS.map((a) => [a, h.base[a] + (h.bonusPeuple === a ? 1 : 0) + (h.bonusMetier === a ? 1 : 0)]));
/** Compétences : 1re = expérience, 2e = −1, 3e = −2, plus celles lancées à part. */
export function competencesDe(h) {
  const out = {}; h.comps.forEach((c, i) => { const v = h.experience.valeur - i; if (v > 0) out[c] = v; });
  for (const [c, v] of Object.entries(h.autres ?? {})) if (v > 0) out[c] = v;
  return out;
}
export function autreCompetence(D, h, c) { const l = tirer(D, "experience_autre").l; h.autres = { ...h.autres, [c]: l.valeur }; return l; }

/* ------------------------------------------------------------------ événement */
export function creerEvenement(D) {
  return { id: nouvelId(), morceaux: Array.from({ length: 4 }, () => { const t = tirer(D, "element").l.table; const l = tirer(D, t).l; return { table: t, titre: D.tables[t].titre, nom: l.nom.replace(/\s*\*$/, "") }; }) };
}
