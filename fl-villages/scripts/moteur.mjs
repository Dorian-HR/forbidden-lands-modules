// Forbidden Lands – Villages : le moteur de génération.
// Aucune table ici : elles viennent du fichier privé importé dans le monde. Le moteur lit les tables dans l'ordre,
// lance les dés, applique les modificateurs en chaîne (un résultat change les jets des tables suivantes) et rend une fiche.

/* ------------------------------------------------------------------ dés */
const rnd = (n) => 1 + Math.floor(Math.random() * n);

/** « 1d6+5 », « 2d2 », « 1d2-1 », « 3 » → un nombre (jamais négatif). */
export function lancer(expr) {
  const m = String(expr ?? "0").replace(/\s/g, "").match(/^(?:(\d*)d(\d+))?([+-]?\d+)?$/i);
  if (!m) return 0;
  let total = Number(m[3]) || 0;
  if (m[2]) for (let i = 0; i < (Number(m[1]) || 1); i++) total += rnd(Number(m[2]));
  return Math.max(0, total);
}

/** Un jet sur le dé d'une table : « d20 » → 1-20 ; « d66 » → 11-66. */
export function jet(des) {
  if (des === "d66") return rnd(6) * 10 + rnd(6);
  return rnd(Number(String(des).replace(/^d/, "")) || 6);
}

const bornes = (t) => [Math.min(...t.entrees.map((e) => e.de)), Math.max(...t.entrees.map((e) => e.a))];
export const trouver = (t, v) => t.entrees.find((e) => v >= e.de && v <= e.a) ?? null;
export const modifiable = (t) => /^d\d+$/.test(t.des) && t.des !== "d66";

/** Choix pondéré ; une entrée liée à la région choisie pèse trois fois plus. */
function pondere(t, region) {
  const poids = t.entrees.map((e) => (e.poids ?? 1) * (region && e.regions?.includes(region) ? 3 : 1));
  let r = Math.random() * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < poids.length; i++) { r -= poids[i]; if (r < 0) return t.entrees[i]; }
  return t.entrees.at(-1);
}
const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];
/** La table à utiliser : sa variante pour la région choisie si elle existe. */
const resoudre = (ctx, id) => (ctx.region && ctx.index.get(`${id}@${ctx.region}`)) || ctx.index.get(id);

/* ------------------------------------------------------------------ accord des noms d'auberge */
const FEMININ = /^(la |une )/i;
function feminin(adj) {
  if (/^(de |d')/i.test(adj) || /e$/i.test(adj)) return adj;
  if (/eux$/i.test(adj)) return adj.replace(/x$/i, "se");
  if (/eur$/i.test(adj)) return adj.replace(/r$/i, "se");
  if (/if$/i.test(adj)) return adj.replace(/f$/i, "ve");
  if (/et$/i.test(adj)) return adj + "te";
  if (/on$/i.test(adj)) return adj + "ne";
  return adj + "e";
}
const majuscule = (s) => s.replace(/^(l'|la |le |les )?(.)/i, (_, art = "", c) => art + c.toUpperCase());
const minuscule = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Assemble un nom à partir des colonnes tirées. */
function assembler(t, cols, autre) {
  if (t.accord) {
    if (autre) return `${majuscule(cols[0])} et ${minuscule(majuscule(autre))}`;
    const adj = FEMININ.test(cols[0]) ? feminin(cols[1]) : cols[1];
    return `${majuscule(cols[0])} ${/^(de |d')/i.test(adj) ? minuscule(adj) : adj}`;
  }
  if (t.garderCasse) return cols.join(t.sep ?? "");
  return cols[0] + cols.slice(1).map((c) => c.toLowerCase()).join("");
}

/* ------------------------------------------------------------------ tirage sur une table */
/**
 * Lance une table. ctx = { data, index, mods, sauter, profondeur }.
 * Rend { id, titre, jet, brut, mod, nom, texte, cols, sous[] }.
 */
export function tirer(ctx, id, { deja = null } = {}) {
  const t = resoudre(ctx, id);
  if (!t) return { id, titre: id, nom: `Table « ${id} » introuvable`, texte: "", sous: [] };
  ctx.profondeur = (ctx.profondeur ?? 0) + 1;
  try {
    let res;
    for (let essai = 0; essai < 12; essai++) {
      res = tirage(ctx, t);
      if (!deja || res.nom === "Rien" || !deja.has(res.nom)) break;
    }
    if (res.nom !== "Rien") deja?.add(res.nom);
    if (t.id !== id) { res.titre = ctx.index.get(id)?.titre ?? res.titre; res.variante = t.id; }
    return res;
  } finally { ctx.profondeur--; }
}

function tirage(ctx, t) {
  const res = { id: t.id, titre: t.titre, sous: [] };
  if (t.listes) {
    res.cols = t.listes.map((l, i) => ({ colonne: t.colonnes?.[i] ?? "", valeur: auHasard(l) }));
    res.nom = assembler(t, res.cols.map((c) => c.valeur));
    res.texte = "";
    return res;
  }
  if (t.colonnes) {
    // Un jet par colonne.
    const jets = t.colonnes.map(() => jet(t.des));
    res.cols = t.colonnes.map((c, i) => ({ colonne: c, valeur: trouver(t, jets[i])?.cols?.[i] ?? "?", jet: jets[i] }));
    res.jet = jets.join(" / ");
    if (t.nom) {
      const autre = t.accord && Math.random() < 0.2 ? trouver(t, jet(t.des))?.cols?.[0] : null;
      res.nom = assembler(t, res.cols.map((c) => c.valeur), autre);
    } else res.nom = res.cols.map((c) => c.valeur).join(" · ");
    res.texte = "";
    return res;
  }
  let e, brut, mod = 0;
  if (t.des === "fixe") { e = t.entrees[ctx.fixe ?? 0]; brut = null; }
  else if (t.des === "poids") { e = pondere(t, ctx.region); brut = null; }
  else {
    brut = jet(t.des);
    let v = brut;
    if (modifiable(t)) {
      mod = ctx.mods[t.id] ?? 0;
      const [lo, hi] = bornes(t);
      v = Math.min(hi, Math.max(lo, brut + mod));
    }
    e = trouver(t, v);
    res.jet = v;
  }
  res.brut = brut; res.mod = mod;
  res.nom = e?.nom ?? "?"; res.texte = e?.texte ?? "";
  if (e?.lieux) res.lieux = e.lieux;
  if (e?.type) res.type = e.type;
  if (e?.taille) res.taille = e.taille;
  if (e?.cle) res.cle = e.cle;
  if (e?.pc) { res.pc = e.pc; res.unite = e.unite ?? ""; }
  // modificateurs pour les tables suivantes
  for (const [k, n] of Object.entries(e?.mods ?? {})) ctx.mods[k] = (ctx.mods[k] ?? 0) + n;
  for (const s of e?.saute ?? []) ctx.sauter.add(s);
  if (ctx.profondeur > 5) return res;
  // sous-tirages demandés par le résultat, puis par la table pour chaque résultat
  for (const s of [...(e?.tirer ?? []), ...(t.tirerChaque ?? [])]) {
    const st = ctx.index.get(s.table);
    const n = s.fois ? lancer(s.fois) : 1;
    const deja = st?.unique ? new Set() : null;
    for (let i = 0; i < n; i++) res.sous.push(tirer(ctx, s.table, { deja }));
  }
  // épreuves : nature + suites, les pertes baissent les jets des tables nommées
  if (t.epreuves && e?.nombre) {
    for (let i = 0; i < e.nombre; i++) {
      const nat = tirer(ctx, t.epreuves.type);
      const iss = tirer(ctx, t.epreuves.issue);
      const te = trouver(ctx.index.get(t.epreuves.type), Number(nat.jet));
      const ti = trouver(ctx.index.get(t.epreuves.issue), Number(iss.jet));
      const attrs = te?.attributs ?? [];
      for (const a of attrs) ctx.mods[a] = (ctx.mods[a] ?? 0) + (ti?.malus ?? 0);
      res.sous.push({ ...nat, epreuve: true, issue: iss.nom, issueTexte: iss.texte, malus: ti?.malus ?? 0, attributs: attrs.map((a) => ctx.index.get(a)?.titre ?? a) });
    }
  }
  return res;
}

/* ------------------------------------------------------------------ une ligne de la fiche */
function ligne(ctx, t) {
  const avant = ctx.mods[t.id] ?? 0;
  const l = { id: t.id, titre: t.titre, section: t.section, mod: avant, resultats: [] };
  if (t.compte) {
    const expr = t.compte[ctx.type] ?? t.compte[ctx.taille] ?? "1";
    l.nombre = lancer(expr);
    l.expr = expr;
    const deja = t.unique ? new Set() : null;
    for (let i = 0; i < l.nombre; i++) l.resultats.push(tirer(ctx, t.id, { deja }));
    if (t.masquerVide) l.resultats = l.resultats.filter((r) => r.nom !== "Rien");
  } else if (t.des === "fixe") {
    t.entrees.forEach((_, i) => { ctx.fixe = i; l.resultats.push(tirer(ctx, t.id)); });
    ctx.fixe = null;
  } else l.resultats.push(tirer(ctx, t.id));
  return l;
}

export function indexer(data) { return new Map((data?.tables ?? []).map((t) => [t.id, t])); }

/**
 * Génère une fiche complète.
 * options : { type: "hasard" | id de type, nom, environnement (nom d'une entrée), paisible (sans épreuves) }
 */
export function generer(data, options = {}) {
  const index = indexer(data);
  const ctx = { data, index, mods: {}, sauter: new Set(), profondeur: 0 };
  let region = options.region === "hasard" ? auHasard(data.regions ?? [])?.id : options.region || null;
  if (region && !(data.regions ?? []).some((r) => r.id === region)) region = null;
  ctx.region = region;
  let type = options.type && options.type !== "hasard" ? options.type : null;
  let tirageType = null;
  if (!type) { tirageType = tirer(ctx, "type"); type = tirageType.type ?? "hameau"; }
  const infoType = data.types.find((x) => x.id === type) ?? data.types[0];
  ctx.type = infoType.id;
  const nature = infoType.nature;
  const fiche = { version: 1, type: infoType.id, typeNom: infoType.nom, nature, habitants: infoType.habitants, lignes: [], creee: Date.now(),
    region, regionNom: (data.regions ?? []).find((r) => r.id === region)?.nom ?? "" };
  for (const id of data.ordre?.[nature] ?? []) {
    const t = index.get(id);
    if (!t || ctx.sauter.has(id)) continue;
    if (options.paisible && t.epreuves) { fiche.lignes.push({ id, titre: t.titre, section: t.section, resultats: [{ id, nom: "Aucune épreuve", texte: "Vous avez choisi un lieu paisible : rien de grave ne l'a frappé.", sous: [] }] }); continue; }
    if (id === "environnement" && options.environnement) {
      const e = t.entrees.find((x) => x.nom === options.environnement);
      if (e) { fiche.lignes.push({ id, titre: t.titre, section: t.section, choisi: true, resultats: [{ id, nom: e.nom, texte: e.texte ?? "", sous: [] }] }); continue; }
    }
    const l = ligne(ctx, t);
    fiche.lignes.push(l);
    const r0 = l.resultats[0];
    if (r0?.taille) { ctx.taille = r0.taille; fiche.taille = r0.taille; fiche.habitants = r0.texte?.match(/(\d+ à \d+) habitants/)?.[1] ?? fiche.habitants; }
  }
  if (tirageType) fiche.typeTire = true;
  completer(data, fiche, { marchand: options.marchand });
  if (options.fete) insererFete(fiche, options.fete);
  fiche.nom = options.nom?.trim() || nomPour(data, fiche);
  fiche.mods = { ...ctx.mods };
  return fiche;
}

/* ------------------------------------------------------------------ peuples, noms et fêtes */
/** Les peuples tirés pour la fiche, dans l'ordre (le premier est le peuple principal). */
export function peuplesDe(fiche) {
  const l = fiche.lignes.find((x) => x.id === "peuples" || x.id === "peuples_comptoir" || x.id === "peuples_auberge");
  return (l?.resultats?.[0]?.sous ?? []).map((s) => ({ nom: s.nom, cle: s.cle }));
}
/** Un nom de lieu dans la langue du peuple principal (les Aulnois gardent les noms à la française). */
export function nomPour(data, fiche) {
  const index = indexer(data);
  if (fiche.nature === "auberge" && index.has("nom_auberge")) return tirer({ data, index, mods: {}, sauter: new Set(), profondeur: 0 }, "nom_auberge").nom;
  const cle = peuplesDe(fiche)[0]?.cle;
  const id = cle && index.has(`nom@${cle}`) ? `nom@${cle}` : "nom";
  if (!index.has(id)) return "Lieu sans nom";
  return tirer({ data, index, mods: {}, sauter: new Set(), profondeur: 0 }, id).nom;
}

const CORRESPONDANCES = [
  ["aulnois", /aulnois/i], ["ailanders", /ailander/i], ["aslenes", /asl[eè]ne/i], ["demielfes", /bourgeon|rameau/i],
  ["halfelins", /halfelin/i], ["gobelins", /gobelin/i], ["orques", /orque/i], ["lycans", /lycan/i], ["nains", /nain/i],
  ["elfes", /^elfe/i], ["ogres", /ogre/i], ["sauriens", /saurien/i],
];
/**
 * Ajoute la fête du calendrier (venue de « Le Temps des Contrées ») avec les coutumes des peuples et des cultes du lieu.
 * fete = { nom, sousTitre, dans (jours, 0 = aujourd'hui), coutumes: [{ people, text }] }
 */
export function insererFete(fiche, fete) {
  const cles = new Set(peuplesDe(fiche).map((p) => p.cle));
  const cultes = (fiche.lignes.find((l) => l.id === "culte")?.resultats ?? []).map((r) => r.nom);
  const garde = (c) => {
    if (/villageois|tous les villages/i.test(c.people)) return fiche.nature === "village" || cles.has("aulnois") || cles.has("ailanders");
    if (/rouill/i.test(c.people)) return cultes.some((n) => /rouill|hème/i.test(n));
    if (/serpent/i.test(c.people)) return cultes.some((n) => /serpent/i.test(n));
    if (/faucheur/i.test(c.people)) return cultes.some((n) => /corbeau/i.test(n));
    return CORRESPONDANCES.some(([cle, re]) => cles.has(cle) && re.test(c.people));
  };
  const coutumes = (fete.coutumes ?? []).filter(garde);
  const quand = fete.dans === 0 ? "C'est aujourd'hui" : fete.dans === 1 ? "C'est demain" : `Dans ${fete.dans} jours`;
  const ligne = { id: "fete_calendrier", titre: "Fête du calendrier", section: "Ce qui se passe", choisi: true,
    resultats: [{ id: "fete_calendrier", nom: fete.nom, texte: `${fete.sousTitre ? `${fete.sousTitre}. ` : ""}${quand}${fete.dans > 0 ? " : on s'y prépare." : "."}`,
      sous: coutumes.length ? coutumes.map((c) => ({ id: "coutume", titre: c.people, nom: "", texte: c.text, sous: [] }))
        : [{ id: "coutume", titre: "Ici", nom: "", texte: "Aucun des peuples du lieu n'a de coutume particulière pour cette fête.", sous: [] }] }] };
  const i = fiche.lignes.findIndex((l) => l.id === "evenement" || l.id === "evenement_comptoir");
  fiche.lignes.splice(i >= 0 ? i : fiche.lignes.length, 0, ligne);
}

/** Relance une seule ligne, avec le modificateur qu'elle avait. Ne touche pas aux autres lignes. */
export function relancer(data, fiche, id, outils = {}) {
  const index = indexer(data);
  const t = index.get(id);
  const i = fiche.lignes.findIndex((l) => l.id === id);
  if (!t || i < 0) return fiche;
  const ctx = { data, index, mods: { ...fiche.mods, [id]: fiche.lignes[i].mod ?? 0 }, sauter: new Set(), profondeur: 0, type: fiche.type, taille: fiche.taille, region: fiche.region };
  const l = ligne(ctx, t);
  const lignes = fiche.lignes.slice(); lignes[i] = l;
  const nouvelle = { ...fiche, lignes };
  completer(data, nouvelle, outils);
  return nouvelle;
}

/* ------------------------------------------------------------------ profil du chef et prix (mêmes règles que Le Marchand) */
/** Facteurs de prix du Marchand (fl-marchand, réglages maison) : repris tels quels si le module n'est pas actif. */
export const FACTEURS_MARCHAND = [
  ["isole", "Isolé, loin des routes", 25], ["penurie", "Pénurie (guerre, siège, mauvaise récolte)", 50], ["abondance", "Abondance, grand marché", -20],
  ["etrangers", "Les étrangers y sont mal vus", 25], ["hospitalite", "Réputé pour son hospitalité", -10], ["specialite", "Spécialité locale (une catégorie moins chère)", -20],
];
const RARETE = { I: 25, R: 50 }; // réglage par défaut du Marchand
const DISPO_TXT = { C: "courant", I: "inhabituel", R: "rare" };
/** Même écriture que Le Marchand : 1 o = 10 a = 100 c. */
export function prixTxt(c) {
  c = Math.max(0, Math.round(c)); if (!c) return "0";
  const o = Math.floor(c / 100), a = Math.floor((c % 100) / 10), cu = c % 10;
  return [o && `${o} o`, a && `${a} a`, cu && `${cu} c`].filter(Boolean).join(" ");
}
/** Le premier résultat d'une ligne, cherchée par son titre (marche pour les fiches générées et les lieux tout faits). */
const parTitre = (fiche, ...titres) => fiche.lignes.find((l) => titres.includes(l.titre))?.resultats?.[0] ?? null;
const nomDe = (r) => (r?.cols ? r.cols[r.cols.length - 1]?.valeur : r?.nom) ?? "";

/** Les facteurs de prix du Marchand qui s'appliquent à ce lieu, avec la raison de chacun. */
export function facteursDe(fiche, table = FACTEURS_MARCHAND) {
  const pct = (id) => (table.find((f) => f[0] === id) ?? [])[2] ?? 0;
  const out = []; const add = (id, raison, extra = {}) => { if (!out.some((f) => f.id === id)) out.push({ id, pct: pct(id), raison, ...extra }); };
  const passage = nomDe(parTitre(fiche, "Passage"));
  const richesse = nomDe(parTitre(fiche, "Richesse des habitants"));
  const attitude = nomDe(parTitre(fiche, "Attitude envers les étrangers"));
  const parle = nomDe(parTitre(fiche, "Ce dont on parle"));
  const specialite = nomDe(parTitre(fiche, "Spécialité"));
  const reputation = nomDe(parTitre(fiche, "Le lieu est célèbre pour…"));
  const danger = nomDe(parTitre(fiche, "Danger aux alentours"));
  if (/désert|quelques voyageurs/i.test(passage) || fiche.type === "avant-poste" || /extrême|constant/i.test(danger)) add("isole", passage ? `passage : ${passage.toLowerCase()}` : fiche.type === "avant-poste" ? "un avant-poste" : `danger ${danger.toLowerCase()}`);
  if (/misérable/i.test(richesse) || /mauvaise récolte/i.test(parle)) add("penurie", /misérable/i.test(richesse) ? "habitants misérables" : "mauvaise récolte");
  if (/animé|grouillant/i.test(passage)) add("abondance", `passage : ${passage.toLowerCase()}`);
  if (/hostile|méfiante/i.test(attitude)) add("etrangers", `attitude : ${attitude.toLowerCase()}`);
  if (/ouverte/i.test(attitude) || /hospitalit/i.test(specialite) || /hospitalit/i.test(reputation)) add("hospitalite", /hospitalit/i.test(specialite) ? "spécialité : hospitalité" : /hospitalit/i.test(reputation) ? "célèbre pour son hospitalité" : "attitude : ouverte");
  const cat = /nourriture|bonne chère|vin|bière|pain/i.test(`${specialite} ${reputation}`) ? ["auberge", "nourriture et boisson"] : /bêtes/i.test(specialite) ? ["animaux", "les bêtes"]
    : /culture/i.test(specialite) ? ["matieres", "les vivres"] : /artisanat|artisans/i.test(`${specialite} ${reputation}`) ? ["outils", "l'artisanat"] : null;
  if (cat) add("specialite", `spécialité : ${cat[1]}`, { cat: cat[0] });
  return out;
}

/** Écart de prix d'une auberge selon sa cote de tarifs (mêmes chiffres que Le Marchand). */
export const PCT_TARIFS = { 1: -50, 2: -30, 3: 0, 4: 75, 5: 200 };
/** Auberge : prix des spécialités selon la cote de tarifs, et un accueil qui ne vise pas le peuple qui tient l'auberge. */
function completerAuberge(data, fiche) {
  const cote = Number(fiche.lignes.find((l) => l.id === "cote_tarifs")?.resultats?.[0]?.nom) || 3;
  const pct = PCT_TARIFS[cote] ?? 0;
  for (const l of fiche.lignes) for (const r of l.resultats ?? []) {
    if (!r.pc) continue;
    const c = Math.max(1, Math.round(r.pc * (1 + pct / 100)));
    r.sous = (r.sous ?? []).filter((s) => s.id !== "prix");
    r.sous.push({ id: "prix", titre: "Prix", nom: `${prixTxt(c)} ${r.unite ?? ""}`.trim(), texte: pct ? `(${prixTxt(r.pc)} dans une auberge ordinaire)` : "", sous: [] });
  }
  const tenanciers = peuplesDe(fiche)[0]?.cle;
  const acc = fiche.lignes.find((l) => l.id === "accueil")?.resultats?.[0]?.sous?.[0];
  const re = CORRESPONDANCES.find(([k]) => k === tenanciers)?.[1];
  const t = indexer(data).get("accueil_qui");
  if (acc && re && t && re.test(acc.nom.replace(/^Les\s+/i, ""))) {
    const autres = t.entrees.filter((e) => !re.test(e.nom.replace(/^Les\s+/i, "")));
    const e = autres[Math.floor(Math.random() * autres.length)];
    if (e) { acc.nom = e.nom; acc.texte = e.texte ?? ""; acc.jet = e.de; }
  }
  return fiche;
}

/** Ajoute (ou met à jour) le profil du chef et les prix. outils.marchand = l'API de Le Marchand s'il est actif. */
export function completer(data, fiche, outils = {}) {
  fiche.lignes = fiche.lignes.filter((l) => l.id !== "profil_chef" && l.id !== "prix");
  const M = outils.marchand?.prixDans ? outils.marchand : null;
  // profil du chef
  const lc = fiche.lignes.find((l) => ["Chef", "Qui commande", "L'aubergiste"].includes(l.titre));
  const p = data.profils?.[data.profilsChef?.[nomDe(lc?.resultats?.[0])]];
  if (p) {
    const sous = [["Compétences", p.competences], ["Talents", p.talents], ["Équipement", p.equipement]].filter(([, v]) => v)
      .map(([t, v]) => ({ id: "profil", titre: t, nom: "", texte: v, sous: [] }));
    sous.push({ id: "profil", titre: "Source", nom: "", texte: `${p.source}.${p.note ? ` ${p.note}` : ""}`, sous: [] });
    fiche.lignes.splice(fiche.lignes.indexOf(lc) + 1, 0, { id: "profil_chef", titre: "Profil du chef", section: lc.section, choisi: true,
      resultats: [{ id: "profil_chef", nom: p.nom, texte: p.attributs, sous, profil: data.profilsChef[nomDe(lc.resultats[0])] }] });
  }
  if (fiche.nature === "auberge") return completerAuberge(data, fiche);
  // prix : facteurs et calcul du Marchand
  const liste = data.prix?.liste; if (!liste) return fiche;
  const facteurs = facteursDe(fiche, M?.facteurs ?? FACTEURS_MARCHAND);
  fiche.facteurs = facteurs;
  const sous = liste.map((x) => {
    let c, dispo = x.dispo ?? "C";
    const r = M?.prixDans(x.nom, { facteurs });
    if (r) { c = r.c; dispo = r.dispo ?? dispo; }
    else {
      let pct = facteurs.filter((f) => f.id !== "specialite" || f.cat === (x.cat ?? "auberge")).reduce((a, f) => a + f.pct, 0) + (RARETE[dispo] ?? 0);
      c = Math.max(1, Math.round(x.pc * Math.max(0.1, 1 + pct / 100)));
    }
    return { id: "prix", titre: x.nom, nom: prixTxt(c), texte: dispo !== "C" ? DISPO_TXT[dispo] : "", sous: [] };
  });
  const total = facteurs.reduce((a, f) => a + (f.id === "specialite" ? 0 : f.pct), 0);
  const titre = facteurs.length ? facteurs.map((f) => `${f.pct > 0 ? "+" : ""}${f.pct} % (${f.raison})`).join(", ") : "Prix du livre";
  const dispo = M ? "Le stock, la bourse du marchand et les gardes du corps sont gérés par Le Marchand : bouton « Envoyer au Marchand »."
    : `${data.prix.dispo?.[fiche.taille ?? fiche.type] ?? ""} (Le Marchand n'est pas actif : disponibilité indicative.)`;
  const pos = Math.max(...fiche.lignes.map((l, i) => (l.section === "Les lieux" ? i : -1)));
  fiche.lignes.splice(pos >= 0 ? pos + 1 : fiche.lignes.length, 0, { id: "prix", titre: "Prix et marchandises", section: "Les lieux", choisi: true,
    resultats: [{ id: "prix", nom: titre, texte: `${facteurs.length ? `Total ${total > 0 ? "+" : ""}${total} %. ` : ""}Prix du Manuel du joueur (p. 180), facteurs du Marchand. ${dispo}`, sous }] });
  return fiche;
}

/** Un nouveau nom (dans la langue du peuple principal si une fiche existe). */
export function nouveauNom(data, fiche = null) {
  if (fiche) return nomPour(data, fiche);
  const index = indexer(data);
  return index.has("nom") ? tirer({ data, index, mods: {}, sauter: new Set() }, "nom").nom : "";
}

/** Vérifie qu'un fichier importé est bien un fichier de tables. */
export function valider(data) {
  if (data?.format !== "fl-villages" || !Array.isArray(data.tables) || !Array.isArray(data.types)) throw new Error("Ce fichier n'est pas un fichier de tables de villages.");
  const index = indexer(data);
  for (const nat of Object.keys(data.ordre ?? {})) for (const id of data.ordre[nat]) if (!index.has(id)) throw new Error(`Table « ${id} » absente du fichier.`);
  return { tables: data.tables.length };
}
