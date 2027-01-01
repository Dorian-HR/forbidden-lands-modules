// Forbidden Lands – Villages et comptoirs : ce qu'on sait d'un village, mis en forme pour « Bourgs et habitants ».
// Aucun texte ici : tout vient de la fiche du village.
const ligne = (f, ...titres) => f.lignes.find((l) => titres.includes(l.id) || titres.includes(l.titre));
const res = (f, ...t) => ligne(f, ...t)?.resultats ?? [];
const nom = (f, ...t) => res(f, ...t)[0]?.nom ?? "";
const phrase = (r) => [r?.nom, r?.texte].filter(Boolean).join(r?.nom && /[.!?]$/.test(r.nom) ? " " : " : ").trim();
const entre = ([a, b], part = Math.random()) => Math.round(a + (b - a) * part);

const TAILLES = { "avant-poste": 0, hameau: 1, village: 2 };
const AGES = [[/après la brume|récent|nouveau|neuf/i, [1, 6]], [/pendant la brume/i, [20, 240]], [/guerre/i, [265, 330]], [/avant la brume/i, [335, 600]], [/ancien|vieux|antique/i, [300, 500]], [/établi/i, [40, 150]]];
const ETATS = [[/ruine/i, 0], [/délabré|branlant|pauvre|mauvais/i, 1], [/rustique|correct|modeste/i, 2], [/solide|bon\b/i, 3], [/impeccable|excellent|superbe/i, 4]];
const RESSOURCES = [[/carrière|pierre/i, "pierre"], [/mine/i, "fer"], [/bois/i, "bois"], [/laine|laitage|viande|culture|bêtes/i, "pature"]];
const MONDE = [[/squelettique|presque vide/i, [0, 0.15]], [/clairsemée/i, [0.15, 0.35]], [/nombreuse/i, [0.6, 0.85]], [/débordante|bondé/i, [0.85, 1]], [/./, [0.35, 0.6]]];
const trouver = (table, txt, defaut = null) => table.find(([re]) => re.test(txt))?.[1] ?? defaut;

/** « Forgeron, une taverne, magasin général (brûlé) » → une liste de lieux. */
const enumerer = (t) => String(t ?? "").replace(/\s*\([^)]*\)/g, "").replace(/\.\s*$/, "").split(/\s*[;,]\s*/).map((x) => x.replace(/^(une?|des)\s+/i, "")).filter((x) => x && !/^(où|que|qui|dont)[\s']/i.test(x) && !/brûlée?|abandonnée?/i.test(x));
/** Les lieux connus : établissements (l'auberge garde son nom), artisans, culte, place où l'on se retrouve. */
function lieux(f) {
  const l = [];
  for (const r of res(f, "etablissement", "Établissement")) { const a = (r.sous ?? []).find((s) => s.titre === "Nom de l'auberge")?.nom; l.push(a ? `${r.nom} : ${a}` : r.nom); }
  for (const t of ["Commerces", "Services"]) for (const r of res(f, t)) l.push(...enumerer(r.texte));
  for (const r of res(f, "artisan", "Artisan ou service")) if (!/brûlée|abandonnée/i.test(r.nom)) l.push(r.nom);
  for (const r of res(f, "Autres lieux")) l.push(...enumerer(r.nom));
  for (const r of res(f, "culte", "Lieu de culte")) {
    if (/lieux de culte/i.test(r.nom) && r.sous?.length) { l.push(...r.sous.map((s) => (s.nom ? `${s.titre} (${s.nom})` : s.titre))); continue; }
    const t = (r.sous ?? []).find((s) => /^Taille/.test(s.titre))?.nom; if (r.nom) l.push(t ? `${t} (${r.nom})` : r.nom);
  }
  for (const r of res(f, "rassemblement", "Lieu de rassemblement")) if (r.nom) l.push(r.nom);
  return [...new Set(l.map((x) => x.trim().replace(/^./, (c) => c.toUpperCase())).filter(Boolean))];
}
/** L'âge écrit dans la fiche (« il y a 305 à 360 ans ») passe avant notre estimation. */
function ans(r) { const m = String(r.texte ?? "").match(/(\d+)\s*(?:à|-)\s*(\d+)\s*ans/); return entre(m ? [Number(m[1]), Number(m[2])] : trouver(AGES, r.nom, [50, 200])); }
/** Une fiche de village (créée ou toute faite) → ce que « Bourgs et habitants » garde d'elle. */
export function pourBourgs(f, origine) {
  const m = String(f.habitants ?? "").match(/(\d+)\D+(\d+)/), bornes = m ? [Number(m[1]), Number(m[2])] : [30, 60];
  const part = trouver(MONDE, nom(f, "population", "Population", "Habitants") || "normale"), age = res(f, "age", "Âge")[0], chef = res(f, "chef", "Chef", "Qui commande")[0];
  const [caractere, titre] = String(chef?.nom ?? "").split(" · ");
  const ressource = trouver(RESSOURCES, nom(f, "ressource", "Ressource principale"));
  const vus = (...t) => res(f, ...t).map(phrase).filter(Boolean);
  const grand = /grand/i.test(f.taille ?? "");
  return {
    origine, fidele: !!f.lieuId, nom: f.nom, taille: TAILLES[f.type] ?? (bornes[1] > 120 || grand ? 2 : 1), population: entre(bornes, entre([part[0] * 100, part[1] * 100]) / 100),
    etat: trouver(ETATS, nom(f, "etat", "État du lieu", "État")), age: age ? { ans: ans(age), nom: phrase(age) } : null,
    gouvernement: chef?.nom ? { nom: titre ?? caractere, texte: titre ? `${caractere}.` : chef.texte ?? "" } : null,
    lieux: lieux(f), particularites: vus("particularite", "Particularité"), ressources: ressource ? [ressource] : [],
    problemes: vus("probleme", "Le problème du lieu"), situations: [...vus("en_ce_moment", "En ce moment"), ...vus("opportunite", "Ils ont besoin d'aide", "On cherche de l'aide")],
    histoire: [...res(f, "epreuves_nb", "Épreuves traversées").flatMap((r) => (r.sous ?? []).map((s) => [phrase(s), s.issue && `${s.issue}.`].filter(Boolean).join(" "))), ...vus("histoire", "Ce dont on parle")],
  };
}
