// Forbidden Lands – Châteaux et forteresses : le moteur (aucun affichage, aucun texte des livres).
// Les tables viennent du module privé ou d'un fichier importé ; ici, seulement les jets et les comptes.

/* ------------------------------------------------------------------ dés */
export const d = (n) => 1 + Math.floor(Math.random() * n);
const d66 = () => d(6) * 10 + d(6);
/** « 2d6+8 », « 6+d66*3 », « d3 », « 1 » → un nombre. */
export function lancer(expr) {
  return String(expr ?? "0").replace(/\s/g, "").split(/(?=[+-])/).reduce((total, terme) => {
    const m = terme.match(/^([+-]?)(\d*)(?:d(\d+))?(?:\*(\d+))?$/i); if (!m) return total;
    let v;
    if (!m[3]) v = Number(m[2]) || 0;
    else { v = 0; for (let i = 0; i < (Number(m[2]) || 1); i++) v += m[3] === "66" ? d66() : m[3] === "666" ? d(6) * 100 + d66() : d(Number(m[3])); }
    return total + (m[1] === "-" ? -1 : 1) * v * (Number(m[4]) || 1);
  }, 0);
}
/** Lance n dés et compte les succès (6). */
export function succes(n) { const des = Array.from({ length: Math.max(0, n) }, () => d(6)); return { des, ok: des.filter((x) => x === 6).length }; }
export const trouver = (t, v) => t.entrees.find((e) => v >= e.de && v <= e.a) ?? null;
const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
const id = () => Math.random().toString(36).slice(2, 10);

/* ------------------------------------------------------------------ données */
export function valider(data) {
  if (data?.format !== "fl-chateaux" || !Array.isArray(data.tables) || !Array.isArray(data.installations)) throw new Error("ce n'est pas un fichier de Châteaux et forteresses.");
  return data;
}
export const table = (D, k) => D.tables.find((t) => t.id === k);
export const inst = (D, k) => D.installations.find((i) => i.id === k);

/** Un jet sur une table (avec modificateur). Une table « par colonne » lance une fois pour chaque colonne. */
export function tirer(D, k, mod = 0) {
  const t = table(D, k);
  if (t.parColonne) {
    const cols = t.colonnes.map((_, c) => {
      let v = lancer(t.des), e = trouver(t, v);
      if (!e.relance?.includes(c)) return { jet: v, texte: remplir(D, e.cols[c]) };
      // « lancez une fois de plus » : deux résultats, sans retomber sur la relance
      const deux = []; while (deux.length < 2) { v = lancer(t.des); e = trouver(t, v); if (!e.relance?.includes(c) && !deux.some((x) => x.texte === e.cols[c])) deux.push({ jet: v, texte: e.cols[c] }); }
      return { jet: deux.map((x) => x.jet).join(" et "), texte: deux.map((x) => x.texte).join(", puis ") };
    });
    return { id: k, jet: cols.map((c) => c.jet).join(" · "), cols: cols.map((c) => c.texte) };
  }
  const brut = lancer(t.des), v = brut + (t.des === "d66" ? 0 : mod);
  const e = trouver(t, v);
  return { id: k, brut, mod: t.des === "d66" ? 0 : mod, jet: v, e, nom: remplir(D, e.nom) };
}
/** Remplace {religion}, {lieu}, {peuple}, {monstre}, {d6} par un tirage. */
function remplir(D, txt) {
  return String(txt ?? "").replace(/\{(\w+)\}/g, (_, k) => {
    if (/^\d*d\d+$/.test(k)) return lancer(k);
    if (k === "peuple") { const t = table(D, "fondateur"); return trouver(t, lancer(t.des)).cols[0].toLowerCase(); }
    const t = table(D, { religion: "religions", lieu: "lieux", monstre: "monstres" }[k]);
    if (!t) return "…";
    const nom = trouver(t, lancer(t.des)).nom; return k === "religion" ? nom : nom.toLowerCase();
  });
}
/** Groupe(s) avec multiplicateur ; « lancez une fois de plus » donne deux groupes différents. */
function groupes(D, k) {
  const t = table(D, k), un = () => { let r; do r = tirer(D, k); while (r.e.relance); return r; };
  const r = tirer(D, k); if (!r.e.relance) return [r];
  const a = un(); let b; do b = un(); while (t.entrees.indexOf(b.e) === t.entrees.indexOf(a.e));
  return [a, b];
}
const effectif = (n, mult) => Math.max(1, Math.ceil(n * mult));

/* ------------------------------------------------------------------ le château */
const LIGNES = ["fonction", "fondateur", "anciennete", "evenements", "taille", "etat", "terrain", "bourg", "essentiels", "lieux", "habitants"];
/** Ce qui dépend d'une ligne et doit être relancé avec elle. */
const SUITE = { anciennete: ["evenements"], taille: ["essentiels", "lieux", "habitants"], etat: ["bourg", "etats", "habitants"], essentiels: ["lieux", "habitants"], lieux: ["habitants"] };

const FAIRE = {
  fonction: (D, c) => { c.fonction = tirer(D, "fonction"); },
  fondateur: (D, c) => { c.fondateur = tirer(D, "fondateur"); },
  anciennete: (D, c) => { const r = tirer(D, "anciennete"); c.anciennete = { ...r, annees: lancer(r.e.annees), nb: lancer(r.e.evts) }; },
  evenements: (D, c) => { c.evenements = Array.from({ length: c.anciennete.nb }, () => tirer(D, "evenements")); },
  taille: (D, c, o) => {
    let r = tirer(D, "taille"); while (o.type && r.e.nom !== o.type) r = tirer(D, "taille");
    c.taille = { ...r, cle: r.e.taille, nb: lancer(r.e.lieux) };
  },
  etat: (D, c) => { c.etat = tirer(D, "etat"); },
  terrain: (D, c, o) => { let r = tirer(D, "terrain"); while (o.terrain && r.e.nom !== o.terrain) r = tirer(D, "terrain"); c.terrain = r; },
  bourg: (D, c) => {
    const r = tirer(D, "bourg", c.etat.e.mod);
    if (r.e.absent) r.detail = table(D, "bourg").absence[d(6) <= 4 ? 0 : 1];
    c.bourg = r;
  },
  essentiels: (D, c) => {
    c.essentiels = D.essentiels.map((el) => {
      const v = d(6), x = el.choix.find((x) => { const p = x[c.taille.cle]; return p && v >= p[0] && v <= p[1]; });
      return { id: el.id, titre: el.titre, jet: v, nom: x?.nom ?? null, inst: x?.inst ?? null };
    });
  },
  lieux: (D, c) => {
    const t = table(D, "lieux"), pris = new Set(c.essentiels.map((e) => e.inst).filter(Boolean)); c.lieux = [];
    for (let garde = 0; c.lieux.length < c.taille.nb && garde < 2000; garde++) {
      const v = lancer(t.des), e = trouver(t, v);
      if (pris.has(e.inst) && !e.repetable) continue;
      pris.add(e.inst); c.lieux.push({ jet: v, nom: e.nom, inst: e.inst });
    }
    FAIRE.etats(D, c);
  },
  etats: (D, c) => {
    for (const l of c.lieux) {
      l.etat = tirer(D, "etat_lieu", c.etat.e.mod); l.butin = tirer(D, "butin", l.etat.e.mod);
      const n = l.butin.e.niveau, tr = D.trouvailles[l.inst];
      l.trouvaille = n && tr ? tr[n - 1].replace(/^(\d*d\d+) /, (_, x) => `${lancer(x)} `) : null;
    }
  },
  habitants: (D, c) => {
    const r = tirer(D, "habitants", c.etat.e.mod), suite = r.e.suite; c.habitants = r;
    for (const l of c.lieux) delete l.monstre;
    r.groupes = null; r.especes = null;
    if (suite === "occupants" || suite === "quelques" || suite === "defenseurs") {
      const des = D.effectifs[suite === "defenseurs" ? c.taille.cle : "quelques"];
      r.groupes = groupes(D, suite === "occupants" ? "occupants" : "defenseurs").map((g) => ({ nom: g.nom, jet: g.jet, nb: effectif(lancer(des), g.e.mult) }));
    } else if (suite === "monstres") {
      const vus = new Map(); for (let i = lancer(D.especes[c.taille.cle]); i > 0; i--) { const m = tirer(D, "monstres"); vus.set(m.nom, m); }
      r.especes = [...vus.values()].map((m) => ({ nom: m.nom, jet: m.jet, seuil: m.e.seuil, guide: m.e.guide, des: m.e[c.taille.cle] }));
      for (const l of c.lieux) for (const m of r.especes) if (d(6) + d(6) <= m.seuil) { l.monstre = { nom: m.nom, nb: lancer(m.des), guide: m.guide }; break; }
    }
  }
};
export function creer(D, o = {}) {
  const c = { id: id(), nom: o.nom || nomChateau() };
  for (const k of LIGNES) FAIRE[k](D, c, o);
  return c;
}
/** Relance une ligne, et celles qui en dépendent. */
export function relancer(D, c, k, o = {}) {
  const faits = new Set(), va = (x) => { if (faits.has(x)) return; faits.add(x); FAIRE[x]?.(D, c, x === k ? {} : o); for (const y of SUITE[x] ?? []) va(y); };
  va(k); return [...faits];
}

/* Noms maison, inventés pour ce module (ils ne viennent d'aucun livre). */
const NOMS_A = ["Fort", "Roche", "Haute", "Noire", "Vieille", "Froide", "Grise", "Morte", "Haut", "Male", "Claire", "Longue"];
const NOMS_B = { m: ["garde", "mont", "val", "bois", "cor", "fer", "castel", "pic"], f: ["garde", "roche", "tour", "combe", "pierre", "lande", "serre", "porte"] };
export function nomChateau() { const a = auHasard(NOMS_A); return a + auHasard((a.endsWith("e") ? NOMS_B.f : NOMS_B.m).filter((b) => b !== a.toLowerCase())); }

/* ------------------------------------------------------------------ la forteresse */
const CRANS = ["0", "d6", "d8", "d10", "d12"];
export const nouvelleForteresse = (D, nom) => ({ id: id(), nom, lieux: [], tresor: 0, belle: true, arret: false, maladie: null, colere: false, semaine: 0, ennemis: [], variables: {}, filons: null, journal: [] });
export const lieuNeuf = (k, niveau = 0) => ({ uid: id(), inst: k, niveau, paye: true });

/** Un château exploré devient une forteresse : l'état de chaque lieu donne son niveau. */
export function depuisChateau(D, c) {
  const f = nouvelleForteresse(D, c.nom), niv = (mod) => mod + 4;
  for (const e of c.essentiels) if (e.inst) f.lieux.push(lieuNeuf(e.inst, niv(c.etat.e.mod)));
  for (const l of c.lieux) f.lieux.push(lieuNeuf(l.inst, niv(l.etat.e.mod)));
  return f;
}
export const debout = (f) => f.lieux.filter((l) => l.niveau > 0);
export const etatGeneral = (f) => { const l = debout(f); return l.length ? Math.floor(l.reduce((a, x) => a + x.niveau, 0) / l.length) : 0; };
export const reputation = (D, f) => debout(f).reduce((a, l) => a + (inst(D, l.inst).rep ?? 0), 0);
export const entretien = (D, f) => debout(f).reduce((a, l) => a + inst(D, l.inst).cout, 0);
export const gain = (D, l) => (l.niveau > 0 ? inst(D, l.inst).profit?.[l.niveau - 1] ?? 0 : 0);
/** Revenu d'une semaine à plein rendement (hors moisson et tonte, comptées à part). */
const chaqueSemaine = (D, f, l) => { const p = inst(D, l.inst).periode; return !p || (p === "belle" && f.belle); };
/** Un lieu d'extraction dont le filon est tiré et vide ne rapporte rien. */
const aSec = (D, f, l) => { const k = inst(D, l.inst).filon; return !!(k && f.filons && f.filons[k] === "0"); };
export const revenu = (D, f, sauf = new Set()) => debout(f).filter((l) => chaqueSemaine(D, f, l) && !sauf.has(l.uid) && !aSec(D, f, l)).reduce((a, l) => a + gain(D, l), 0);
export const revenuPeriode = (D, f, p) => debout(f).filter((l) => inst(D, l.inst).periode === p && !aSec(D, f, l)).reduce((a, l) => a + gain(D, l), 0);

const perdre = (D, l, n) => { const avant = l.niveau; l.niveau = Math.max(0, l.niveau - n); return `${inst(D, l.inst).nom} : niveau ${avant} → ${l.niveau || "détruit"}`; };

/** Une semaine passe : maladie en cours, événement interne, revenus. Modifie f et renvoie le compte rendu. */
export function semaine(D, f) {
  const r = { titre: `Semaine ${++f.semaine}`, lignes: [] }, sauf = new Set(); let part = 1, nouvelleColere = false;
  if (f.maladie) {
    const v = d(6), ch = debout(f).filter((l) => l.inst === "chambres"), moy = ch.length ? ch.reduce((a, l) => a + l.niveau, 0) / ch.length : 0;
    if (v === 6 || (f.arret && v >= 4) || v < moy) { f.maladie = null; r.lignes.push(`Maladie : ${v} sur 1d6, elle prend fin.`); }
    else { part = 0.5; r.lignes.push(`Maladie : ${v} sur 1d6, elle continue (virulence ${f.maladie.virulence}).`); }
  }
  const n = etatGeneral(f), s = succes(n);
  if (n && s.ok) r.lignes.push(`Événements internes : ${n} dé${n > 1 ? "s" : ""} (${s.des.join(", ")}), tout va bien.`);
  else if (n) {
    r.lignes.push(`Événements internes : ${n} dé${n > 1 ? "s" : ""} (${s.des.join(", ")}), aucun succès.`);
    const ev = tirer(D, "evt_interne"), cle = ev.e.cle;
    const garde = debout(f).filter((l) => inst(D, l.inst).annule === cle).map((l) => ({ l, s: succes(l.niveau) })), sauve = garde.find((g) => g.s.ok);
    r.evenement = { nom: ev.nom, jet: ev.jet, texte: ev.e.texte, annule: !!sauve };
    for (const g of garde) r.lignes.push(`${inst(D, g.l.inst).nom} (${g.s.des.join(", ")}) : ${g.s.ok ? "l'événement est annulé" : "sans effet"}.`);
    if (!sauve) {
      const l = debout(f);
      if (cle === "gel") part = Math.min(part, 0.5);
      else if (cle === "maladie") { if (!f.maladie) { f.maladie = { virulence: d(6) }; r.lignes.push(`Virulence ${f.maladie.virulence}.`); } part = Math.min(part, 0.5); }
      else if (cle === "effondrement") { const x = auHasard(l); sauf.add(x.uid); r.lignes.push(perdre(D, x, d(3))); }
      else if (cle === "incendie") { part = 0; const m = [...l].sort(() => Math.random() - 0.5).slice(0, d(6)); for (const x of m) r.lignes.push(perdre(D, x, 3)); }
      else if (cle === "accident") { const x = auHasard(l); sauf.add(x.uid); r.lignes.push(`Lieu de l'accident : ${inst(D, x.inst).nom}.`); }
      else { part = 0; if (cle === "colere") { f.colere = true; nouvelleColere = true; } }
    }
  }
  if (f.colere) { part = 0; if (!nouvelleColere) r.lignes.push("Les ouvriers refusent toujours de travailler."); }
  if (f.arret) part = 0;
  r.gain = Math.floor(revenu(D, f, sauf) * part); f.tresor += r.gain;
  return r;
}

/** Un trimestre passe : entretien des lieux cochés, usure des autres, usure des filons. */
export function trimestre(D, f) {
  const l = debout(f), cout = l.filter((x) => x.paye).reduce((a, x) => a + inst(D, x.inst).cout * 10, 0);
  if (cout > f.tresor) return { manque: cout - f.tresor };
  const r = { titre: "Entretien du trimestre", lignes: [], cout }; f.tresor -= cout;
  // les filons d'abord : tous les lieux ont travaillé pendant le trimestre
  if (f.filons) for (const x of l) {
    const k = inst(D, x.inst).filon; if (!k || f.filons[k] === "0") continue;
    const v = lancer(f.filons[k]);
    if (v === 1) { const fil = D.filons.find((z) => z.id === k); f.filons[k] = CRANS[CRANS.indexOf(f.filons[k]) - 1]; r.lignes.push(`${fil.nom} (${inst(D, x.inst).nom}) : 1, ${f.filons[k] === "0" ? "la ressource est épuisée" : `il ne reste que ${f.filons[k].toUpperCase()}`}.`); }
  }
  for (const x of l.filter((x) => !x.paye)) { const v = d(6); r.lignes.push(v <= x.niveau ? `Sans entretien (${v}). ${perdre(D, x, 1)}` : `Sans entretien (${v}). ${inst(D, x.inst).nom} : tient bon.`); }
  return r;
}

/** Tire les ressources naturelles de l'hexagone. */
export function prospecter(D, f) {
  f.filons = {}; f.steriles = [];
  for (const x of D.filons) {
    const v = d66(); f.filons[x.id] = Object.entries(x.plages).find(([, p]) => { const [a, b] = p.split("-").map(Number); return v >= a && v <= b; })[0];
    if (f.filons[x.id] === "0") f.steriles.push(x.id);
  }
}
/** Six mois sans exploitation : pâture et bois repoussent. */
export function repousse(D, f) {
  const r = { titre: "Six mois sans exploitation", lignes: [] };
  for (const x of D.filons.filter((x) => x.renouvelable)) {
    const k = f.filons?.[x.id]; if (k == null) continue;
    if (k === "d12") { r.lignes.push(`${x.nom} : déjà au plus haut (D12).`); continue; }
    if (f.steriles?.includes(x.id)) { r.lignes.push(`${x.nom} : il n'y en a jamais eu ici.`); continue; }
    if (debout(f).some((l) => inst(D, l.inst).filon === x.id)) { r.lignes.push(`${x.nom} : encore exploité, rien ne repousse.`); continue; }
    const i = CRANS.indexOf(k), de = k === "0" ? 6 : Number(CRANS[i + 1].slice(1)), v = d(de), ok = v >= de - 1;
    if (ok) f.filons[x.id] = CRANS[i + 1];
    r.lignes.push(`${x.nom} : ${v} sur 1d${de}, ${ok ? `passe à ${CRANS[i + 1].toUpperCase()}` : "pas de changement"}.`);
  }
  return r;
}

export const variables = (D, f) => D.variables.filter((v) => (v.auto ? etatGeneral(f) >= 4 : f.variables[v.id])).reduce((a, v) => a + v.mod, 0);
/** Un mois passe : nouvelle force ennemie peut-être, puis rassemblement de chacune. */
export function mois(D, f) {
  const r = { titre: "Les forces ennemies du mois", lignes: [] }, a = tirer(D, "avenement"); r.lignes.push(`Montée des forces ennemies : ${a.jet}. ${a.nom}.`);
  if (a.e.nouvelle) {
    const g = groupes(D, "ennemis");
    f.ennemis.push({ id: id(), groupes: g.map((x) => ({ nom: x.nom, mult: x.e.mult, nb: 0 })), objectif: tirer(D, "objectif").nom, suite: 0, attaque: false });
    r.lignes.push(`Nouvelle force : ${g.map((x) => x.nom).join(" et ")}. Objectif : ${f.ennemis.at(-1).objectif}.`);
  }
  const fixe = variables(D, f);
  for (const e of f.ennemis.filter((e) => !e.attaque)) {
    const nom = e.groupes.map((g) => g.nom).join(" et "), x = tirer(D, "rassemblement", fixe + e.suite);
    if (x.e.attaque) { e.attaque = true; r.lignes.push(`${nom} : ${x.jet}. ${x.nom} !`); continue; }
    const avant = e.groupes.reduce((s, g) => s + g.nb, 0);
    if (x.e.des !== "0") for (const g of e.groupes) g.nb = Math.max(0, g.nb + x.e.signe * Math.ceil(lancer(x.e.des) * g.mult));
    e.suite += x.e.suite;
    r.lignes.push(`${nom} : ${x.jet}. ${x.nom} (${avant} → ${e.groupes.reduce((s, g) => s + g.nb, 0)}).`);
  }
  return r;
}

/** Ce que demande le niveau suivant d'un lieu : pièces d'argent, jours, succès. */
export function chantier(D, l) {
  if (l.niveau >= 6) return null;
  const i = inst(D, l.inst), x = l.niveau >= 4 ? 3 : 1;
  return { cout: i.cout * x, jours: i.jours * x, succes: x, vers: l.niveau + 1 };
}
export function monter(D, f, l) {
  const c = chantier(D, l); if (!c || c.cout * 10 > f.tresor) return false;
  f.tresor -= c.cout * 10; l.niveau = c.vers; return true;
}
