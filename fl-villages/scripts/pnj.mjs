// Forbidden Lands – Villages et comptoirs : fiches de PNJ.
// Les PNJ viennent du module privé (donnees/pnj.json) ; ce fichier ne contient aucun texte des livres.
// Les fiches suivent le modèle des gardes du corps du Marchand : PNJ du système Forbidden Lands, avec histoire,
// caractéristiques, compétences et équipement (statistiques du système si Le Marchand est installé).

const MOD = "fl-villages";
const PACK = "fl-villages-pnj";
const PACK_LABEL = "PNJ des villages";
const VERSION_PNJ = 3; // monte quand les fiches changent (noms, talents…) : le compendium se met à jour
const DOSSIER = "PNJ des villages";
const ATTR = ["strength", "agility", "wits", "empathy"];
const ATTR_FR = { force: "strength", "agilité": "agility", agilite: "agility", esprit: "wits", empathie: "empathy" };
export const COMP = { melee: "Mêlée", marksmanship: "Tir", endurance: "Endurance", survival: "Survie", scouting: "Perception", insight: "Intuition", might: "Vigueur", move: "Souplesse", stealth: "Furtivité", healing: "Soins", manipulation: "Manipulation", lore: "Érudition", "animal-handling": "Dressage", crafting: "Artisanat", "sleight-of-hand": "Dextérité", performance: "Représentation" };
const COMP_FR = Object.fromEntries(Object.entries(COMP).map(([k, v]) => [v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(), k]));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sansAccent = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/* ---------------- statistiques des objets : celles du Marchand s'il est installé */
let TARIFS = null;
async function tarifs() {
  if (TARIFS) return TARIFS;
  try { TARIFS = await import(foundry.utils.getRoute("modules/fl-marchand/scripts/tarifs.mjs")); } catch { TARIFS = {}; }
  return TARIFS;
}
function objet(nom, T) {
  const t = T.TARIFS?.find((x) => x.nom === nom); const st = T.statsSysteme?.(nom);
  const sys = { ...(st?.system ?? {}) };
  if (t) { sys.weight ??= t.weight ?? "regular"; if (T.DISPO?.[t.dispo]) sys.supply ??= T.DISPO[t.dispo]; }
  return { name: nom, type: st?.type ?? t?.itemType ?? "gear", system: sys };
}

/** Des griffes décrites dans l'adaptation (« comptent comme une arme (bonus +1, dégâts 1, tranchante) ») deviennent une arme de la fiche. */
function griffes(p) {
  const m = String(p.adaptation ?? "").match(/griffes comptent comme une arme \(bonus \+(\d), dégâts (\d)/i);
  return m ? [{ name: "Griffes", type: "weapon", system: { category: "melee", grip: "1h", bonus: { value: Number(m[1]), max: Number(m[1]) }, damage: Number(m[2]), range: "arm", features: { edged: true } } }] : [];
}

/* ---------------- talents : objets « talent » du système */
const TALENT_PEUPLE = [[/demi-elfe/i, "Énergie psychique"], [/\belfe/i, "Paix intérieure"], [/\bnain/i, "Dur à cuire"], [/halfelin/i, "Insaisissable"],
  [/\borque/i, "Inébranlable"], [/gobelin/i, "Nocturne"], [/lycan/i, "Instinct du prédateur"], [/\bhumain/i, "Adaptation"]];
/** « Voie des Signes 2 » → objet talent de rang 2, catégorie profession ; les autres sont des talents généraux. */
function talents(p) {
  const out = [];
  const kin = TALENT_PEUPLE.find(([re]) => re.test(p.peuple ?? ""))?.[1];
  if (kin) out.push({ name: kin, type: "talent", system: { category: "kin", rank: 1, description: "" } });
  for (const t of p.talents ?? []) {
    const m = String(t).match(/^(.*?)\s+(\d)$/); const name = (m?.[1] ?? t).trim(); const rank = Number(m?.[2] ?? 1);
    out.push({ name, type: "talent", system: { category: /^Voie/i.test(name) ? "profession" : "general", rank, description: "" } });
  }
  return out;
}

/* ---------------- portraits : un dossier de vos données Foundry, images nommées comme les PNJ (perceval.webp…) */
let PORTRAITS = {};
export async function chercherPortraits() {
  try {
    const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const r = await FP.browse("data", game.settings.get(MOD, "portraits"));
    const map = {};
    for (const f of r.files ?? []) { const b = decodeURIComponent(f.split("/").pop()).replace(/\.[^.]+$/, "").toLowerCase(); if (!/-token$/.test(b)) map[b] = f; else map[b] ??= f; }
    PORTRAITS = map;
  } catch { PORTRAITS = {}; }
  return PORTRAITS;
}
export const portraitDe = (p) => PORTRAITS[p.id] ?? null;
const jetonDe = (p) => PORTRAITS[`${p.id}-token`] ?? PORTRAITS[p.id] ?? null;
/** Le texte à coller dans un générateur d'images, dans le même style que les gardes du Marchand. */
export function promptImage(p) {
  return [
    `Portrait d'un personnage de jeu de rôle dark fantasy, pour une fiche de PNJ.`,
    `Qui : ${p.nom}, ${String(p.peuple).toLowerCase()}${Number(p.age) ? `, ${p.age} ans` : ""}, ${String(p.metier).toLowerCase()} dans un village.`,
    p.visage ? `Apparence : ${p.visage}` : "",
    (p.equipement ?? []).length ? `Équipement visible : ${p.equipement.join(", ").toLowerCase()}.` : "",
    `Ce qu'il faut sentir dans l'expression : ${p.veut} ${p.citation}`,
    `Style : dessin à la main en noir et blanc uniquement, à la plume et à l'encre de Chine, traits fins, hachures et contre-hachures pour les ombres, comme les illustrations intérieures des livres de jeu de rôle des années 1970-1980 ; aucune couleur, aucun gris lavé, aucun rendu numérique ni photographique ; ambiance médiévale nordique rude ; pas de texte, pas de logo, pas de cadre.`,
    `Cadrage : portrait vertical en buste (format 2:3), le personnage regarde vers le spectateur, sur fond de papier blanc avec très peu de décor.`,
  ].filter(Boolean).join("\n");
}

/* ---------------- où vit chaque PNJ (réglage du monde) */
export const installes = () => game.settings.get(MOD, "installes") ?? {};
export async function installer(liste, lieu) {
  const e = foundry.utils.deepClone(installes()); let n = 0;
  for (const id of liste) if (!e[id]) { e[id] = { lieu }; n++; }
  if (n) await game.settings.set(MOD, "installes", e);
  return n;
}
export async function liberer(id) { const e = foundry.utils.deepClone(installes()); delete e[id]; await game.settings.set(MOD, "installes", e); }

/* ---------------- fiche d'un PNJ du chapitre */
/** Données d'acteur Forbidden Lands pour un PNJ (format du module privé). */
export async function dataPNJ(p) {
  const T = await tarifs();
  const system = { subtype: { type: "npc" }, attribute: {}, skill: {}, bio: {
    kin: { value: p.peuple }, profession: { value: p.metier }, age: { value: Number(p.age) || 0 },
    pride: { value: p.veut }, darkSecret: { value: p.secret }, face: { value: p.visage ?? "" }, body: { value: "" }, clothing: { value: p.tenue ?? "" },
    note: { value: [
      `<p><i>${esc(p.citation)}</i></p>`,
      `<p>${esc(p.histoire)}</p>`,
      `<p><b>Ce qu'il ou elle veut :</b> ${esc(p.veut)}</p>`,
      `<p><b>Secret (MJ) :</b> ${esc(p.secret)}</p>`,
      (p.lieuNom ?? installes()[p.id]?.lieu) ? `<p><b>Vit à :</b> ${esc(p.lieuNom ?? installes()[p.id]?.lieu)}</p>` : "",
      p.talents?.length ? `<p><b>Talents :</b> ${esc(p.talents.join(", "))}</p>` : "",
      `<p class="flv-src">Profil de base : ${esc(p.profil)} (Guide du MJ p. 183-184), ajusté.${p.adaptation ? ` ${esc(p.adaptation)}` : ""}</p>`,
    ].join("") } } };
  ATTR.forEach((k, i) => { system.attribute[k] = { value: p.attributs[i], max: p.attributs[i] }; });
  for (const [k, v] of Object.entries(p.competences ?? {})) system.skill[k] = { value: v };
  return {
    name: p.nom, type: "character", system, items: [...talents(p), ...griffes(p), ...(p.equipement ?? []).map((n) => objet(n, T))],
    flags: { [MOD]: { pnj: p.id, groupe: p.groupe, version: VERSION_PNJ } },
    ...(portraitDe(p) ? { img: portraitDe(p) } : {}),
    prototypeToken: { name: p.nom, disposition: 0, actorLink: true, ...(jetonDe(p) ? { texture: { src: jetonDe(p) } } : {}) },
  };
}

/** Compendium « PNJ des villages » du monde, avec les fiches manquantes rangées par métier. */
export async function compendiumPNJ(liste) {
  if (!game.user.isGM || !liste?.length) return null;
  const CC = foundry.documents?.collections?.CompendiumCollection ?? globalThis.CompendiumCollection;
  let pack = game.packs.get(`world.${PACK}`);
  if (!pack) pack = await CC.createCompendium({ type: "Actor", label: PACK_LABEL, name: PACK, package: "world" });
  await chercherPortraits();
  const idx = await pack.getIndex({ fields: [`flags.${MOD}.pnj`, `flags.${MOD}.version`] });
  const parId = new Map([...idx].map((e) => [foundry.utils.getProperty(e, `flags.${MOD}.pnj`), e]).filter(([k]) => k));
  // fiches d'une ancienne version (avant les nouveaux noms, les talents…) : on les remplace
  const vieux = [...parId.entries()].filter(([id, e]) => (foundry.utils.getProperty(e, `flags.${MOD}.version`) ?? 1) < VERSION_PNJ && liste.some((p) => p.id === id));
  if (vieux.length) { await Actor.deleteDocuments(vieux.map(([, e]) => e._id), { pack: pack.collection }); for (const [id] of vieux) parId.delete(id); }
  const manquants = liste.filter((p) => !parId.has(p.id));
  if (!manquants.length) { ui.notifications.info(`Le compendium « ${PACK_LABEL} » est déjà complet (${liste.length} PNJ).`); return pack; }
  // dossiers par groupe, dans le compendium (si la version de Foundry le permet)
  const dossiers = {};
  try {
    for (const g of [...new Set(manquants.map((p) => p.groupe))]) {
      dossiers[g] = pack.folders?.find((f) => f.name === g)?.id
        ?? (await Folder.create({ name: g, type: "Actor" }, { pack: pack.collection }))?.id;
    }
  } catch { /* pas de dossiers : tant pis, tout est à la racine */ }
  const data = [];
  for (const p of manquants) data.push({ ...(await dataPNJ(p)), folder: dossiers[p.groupe] ?? null });
  await Actor.createDocuments(data, { pack: pack.collection });
  ui.notifications.info(vieux.length ? `Compendium « ${PACK_LABEL} » mis à jour : ${vieux.length} fiches renouvelées, ${manquants.length - vieux.length} ajoutées.` : `${manquants.length} PNJ ajoutés au compendium « ${PACK_LABEL} ».`);
  return pack;
}

async function dossierMonde(nom) {
  const parent = game.folders.find((f) => f.type === "Actor" && f.name === DOSSIER && !f.folder) ?? await Folder.create({ name: DOSSIER, type: "Actor" });
  if (!nom) return parent;
  return game.folders.find((f) => f.type === "Actor" && f.name === nom && f.folder?.id === parent.id) ?? Folder.create({ name: nom, type: "Actor", folder: parent.id });
}

/** Fiche d'un PNJ dans le monde (dossier « PNJ des villages / groupe »), ouverte. Pas de doublon. */
export async function fichePNJ(p, ouvrir = true) {
  const deja = game.actors.find((a) => a.getFlag?.(MOD, "pnj") === p.id);
  if (deja) { if (ouvrir) deja.sheet?.render(true); return deja; }
  await chercherPortraits();
  const folder = (await dossierMonde(p.groupe))?.id;
  const actor = await Actor.create({ ...(await dataPNJ(p)), folder });
  if (ouvrir) actor?.sheet?.render(true);
  return actor;
}

/* ---------------- fiche du chef d'un lieu généré */
/** Lit « Force 3, Agilité 3… » / « Artisanat 2, Endurance 1 » d'un profil du Guide du MJ. */
function lirePaires(txt, table) {
  const out = {};
  for (const morceau of String(txt ?? "").split(",")) {
    const m = morceau.trim().match(/^(.+?)\s+(\d+)$/); if (!m) continue;
    const k = table[sansAccent(m[1])]; if (k) out[k] = Number(m[2]);
  }
  return out;
}
/** Crée la fiche du chef d'un lieu à partir de son profil (ligne « Profil du chef » de la fiche). */
export async function ficheChef(fiche, profils) {
  const i = fiche.lignes.findIndex((l) => l.id === "profil_chef");
  const profil = profils?.[fiche.lignes[i]?.resultats?.[0]?.profil];
  if (!profil) return ui.notifications.warn("Ce lieu n'a pas de profil de chef.");
  const T = await tarifs();
  const lc = fiche.lignes[i - 1];
  const complet = lc?.resultats?.[0]?.nom ?? profil.nom;
  const role = String(complet).split(" · ").pop();
  const nom = `${role} de ${fiche.nom}`;
  const deja = game.actors.find((a) => a.getFlag?.(MOD, "chef") === (fiche.creee ?? fiche.nom));
  if (deja) { deja.sheet?.render(true); return deja; }
  const attr = lirePaires(profil.attributs, ATTR_FR);
  const comp = lirePaires(profil.competences, COMP_FR);
  const system = { subtype: { type: "npc" }, attribute: {}, skill: {}, bio: {
    kin: { value: [fiche.lignes.find((l) => /^peuple/.test(l.id ?? ""))?.resultats?.[0]?.nom ?? ""].filter((k) => !/peuples|plusieurs/i.test(k))[0] ?? "" }, profession: { value: role }, age: { value: 0 }, pride: { value: "" }, darkSecret: { value: "" },
    face: { value: "" }, body: { value: "" }, clothing: { value: "" },
    note: { value: `<p><b>${esc(complet)}</b> de ${esc(fiche.nom)} (${esc(fiche.typeNom ?? "")}).</p>`
      + (lc?.resultats?.[0]?.texte ? `<p>${esc(lc.resultats[0].texte)}</p>` : "")
      + `<p><b>Profil :</b> ${esc(profil.nom)}. ${esc(profil.attributs)}. ${esc(profil.competences)}.${profil.talents ? ` Talents : ${esc(profil.talents)}.` : ""}</p>`
      + `<p><b>Équipement :</b> ${esc(profil.equipement)}</p><p class="flv-src">${esc(profil.source)}.${profil.note ? ` ${esc(profil.note)}` : ""}</p>` } } };
  ATTR.forEach((k) => { const v = attr[k] ?? 3; system.attribute[k] = { value: v, max: v }; });
  for (const [k, v] of Object.entries(comp)) system.skill[k] = { value: v };
  const items = String(profil.equipement ?? "").split(",").map((s) => s.trim())
    .filter((s) => s && !/pi[eè]ce|d6|d8|\bou\b/i.test(s))
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .filter((s) => T.TARIFS?.some((t) => t.nom === s)).map((s) => objet(s, T));
  const folder = (await dossierMonde("Chefs des lieux"))?.id;
  const actor = await Actor.create({ name: nom, type: "character", system, items, folder,
    flags: { [MOD]: { chef: fiche.creee ?? fiche.nom } }, prototypeToken: { name: nom, disposition: 0, actorLink: true } });
  actor?.sheet?.render(true);
  return actor;
}
