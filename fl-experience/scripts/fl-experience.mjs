// Forbidden Lands – L'Expérience
// Dépenser ses points d'expérience selon le Manuel du joueur (p. 39-40, « Dépenser ses points d'expérience », et p. 116, « Apprentissage magique »).
//   Compétence : niveau visé × 5 EXP, un seul niveau à la fois (max 5). Nouvelle compétence : 5 EXP, après l'avoir réussie sans la posséder
//                ou après une leçon d'un Quart de jour avec un professeur.
//   Talent : rang visé × 3 EXP (max 3). Nouveau talent : 3 EXP, un Quart de jour d'entraînement et un jet d'Esprit réussi
//            (une tentative par Quart de jour) ; pas de jet avec un professeur. Jamais les talents des autres professions ni des autres peuples.
//   Magie : sans maître de rang supérieur, le coût pour monter ou apprendre un talent magique est triplé.
//   On ne dépense ses EXP qu'en se reposant ou en dormant pendant un Quart de jour.
const MOD = "fl-experience";
const H = foundry.utils.escapeHTML ?? ((s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]));
// On ignore ce qui est entre parenthèses : « Dur à cuire (Nain) » = « Dur à cuire ».
const norm = (s) => String(s ?? "").replace(/\([^)]*\)/g, " ").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Les seize compétences, dans l'ordre de la fiche, avec leur nom français (Manuel du joueur). */
const COMPETENCES = [
  ["might", "Vigueur", "strength"], ["endurance", "Endurance", "strength"], ["melee", "Mêlée", "strength"], ["crafting", "Artisanat", "strength"],
  ["stealth", "Furtivité", "agility"], ["sleight-of-hand", "Dextérité", "agility"], ["move", "Souplesse", "agility"], ["marksmanship", "Tir", "agility"],
  ["scouting", "Perception", "wits"], ["lore", "Érudition", "wits"], ["survival", "Survie", "wits"], ["insight", "Intuition", "wits"],
  ["manipulation", "Manipulation", "empathy"], ["performance", "Représentation", "empathy"], ["healing", "Soins", "empathy"], ["animal-handling", "Dressage", "empathy"]
];
const ATTR = { strength: "Force", agility: "Agilité", wits: "Esprit", empathy: "Empathie" };

/** Les talents de chaque profession (Manuel du joueur, chapitre IV), en français et en anglais. */
const PROFESSIONS = {
  druide: { noms: ["druide", "druidesse", "druid"], talents: ["voie de la guerison", "path of healing", "voie de la metamorphose", "path of shifting shapes", "voie de la clairvoyance", "path of sight"] },
  guerrier: { noms: ["guerrier", "guerriere", "fighter", "warrior"], talents: ["voie de l epee", "path of the blade", "voie du bouclier", "path of the shield", "voie de l ennemi", "path of the enemy"] },
  chasseur: { noms: ["chasseur", "chasseresse", "hunter"], talents: ["voie de la bete", "path of the beast", "voie de la fleche", "path of the arrow", "voie de la foret", "path of the forest"] },
  menestrel: { noms: ["menestrel", "minstrel"], talents: ["voie du chant", "path of the song", "voie de l hymne", "path of the hymn", "voie du cri de guerre", "path of the warcry"] },
  colporteur: { noms: ["colporteur", "colporteuse", "peddler"], talents: ["voie de l or", "path of gold", "voie de l abondance", "path of many things", "voie du mensonge", "path of lies"] },
  cavalier: { noms: ["cavalier", "cavaliere", "rider"], talents: ["voie du compagnon", "path of the companion", "voie du chevalier", "path of the knight", "voie des plaines", "path of the plains"] },
  voleur: { noms: ["voleur", "voleuse", "rogue"], talents: ["voie des masques", "path of the face", "voie du poison", "path of poison", "voie de l assassin", "path of the killer"] },
  sorcier: { noms: ["sorcier", "sorciere", "sorcerer"], talents: ["voie des signes", "path of signs", "voie de la pierre", "path of stone", "voie du sang", "path of blood", "voie de la mort", "path of death"] }
};
const MAGIQUES = new Set([...PROFESSIONS.druide.talents, ...PROFESSIONS.sorcier.talents]);
// Talents magiques : ceux du Druide et du Sorcier, et tout talent nommé « Magie … » (par exemple Magie du Feu).
const estMagique = (nom) => MAGIQUES.has(norm(nom)) || norm(nom).startsWith("magie ");
const MAGICIENS = ["druide", "sorcier"];
const professionDe = (actor) => {
  const p = norm(actor?.system?.bio?.profession?.value);
  return Object.entries(PROFESSIONS).find(([, v]) => v.noms.some((n) => p === n || p.split(" ").includes(n)))?.[0] ?? null;
};
const professionDuTalent = (nom) => Object.entries(PROFESSIONS).find(([, v]) => v.talents.includes(norm(nom)))?.[0] ?? null;

/** Talent de profession : par son nom (talents du livre de base), sinon par la catégorie de l'objet. */
const estDeProfession = (nom, cat) => !!professionDuTalent(nom) || cat === "profession";

const exp = (a) => Number(a?.system?.bio?.experience?.value) || 0;
const niveau = (a, k) => Number(a?.system?.skill?.[k]?.value) || 0;
const talents = (a) => a.items.filter((i) => i.type === "talent");
/** Talents de peuple (Manuel du joueur p. 62-63) : un seul rang, jamais achetés. Reconnus par leur nom ou leur catégorie. */
const PEUPLES = new Set(["adaptation", "adaptive", "paix interieure", "inner peace", "energie psychique", "psychic power", "dur a cuire", "true grit",
  "insaisissable", "hard to catch", "instinct du predateur", "hunting instincts", "inebranlable", "unbreakable", "nocturne", "nocturnal"]);
const categorie = (i) => PEUPLES.has(norm(i.name)) ? "kin" : (i.system?.category || "general");

/* ---------- Le catalogue des talents (compendiums + monde) ---------- */
// Les compendiums contiennent aussi des capacités de monstres ou de PNJ rangées comme « talents » (Ailes…) :
// on ne garde que les vrais talents de personnage, ceux qui ont des rangs, ou ceux de la liste du Manuel du joueur (p. 60-61).
const GENERAUX = new Set(["ambidextre", "batisseur", "berserker", "bourreau", "chanceux", "charge percutante", "chasseur", "chef de camp", "combat a cheval",
  "crochetage", "cuisinier", "defenseur", "empoisonneur", "explorateur", "facteur d arc", "forgeron", "frondeur", "herboriste", "impassible", "impitoyable",
  "intimidation", "langue de vipere", "maitre des couteaux", "maitre des haches", "maitre des marteaux", "maitre du bouclier", "maitre epeiste", "maitre lancier",
  "marin", "methodique", "pecheur", "pisteur", "poigne ferme", "preste", "pret a degainer", "pugilat", "reflexes fulgurants", "resistance a la douleur",
  "sixieme sens", "stabilite", "tailleur", "tanneur", "tir rapide", "tireur d elite", "tueur de dragons", "vaillance"]);
const aDesRangs = (desc) => /(rang|rank)\s*[123]/i.test(String(desc ?? "").replace(/<[^>]+>/g, " "));
const talentDePersonnage = (nom, desc) => GENERAUX.has(norm(nom)) || !!professionDuTalent(nom) || PEUPLES.has(norm(nom)) || aDesRangs(desc);
let catalogue = null;
async function chargerCatalogue() {
  if (catalogue) return catalogue;
  const vus = new Map();
  const ajouter = (nom, uuid, cat) => { const k = norm(nom); if (k && !vus.has(k)) vus.set(k, { nom, uuid, cat: PEUPLES.has(k) ? "kin" : (cat || "general") }); };
  for (const i of game.items.filter((i) => i.type === "talent" && talentDePersonnage(i.name, i.system?.description))) ajouter(i.name, i.uuid, categorie(i));
  for (const p of game.packs.filter((p) => p.documentName === "Item")) {
    try {
      const index = await p.getIndex({ fields: ["type", "system.category", "system.description"] });
      for (const e of index) if (e.type === "talent" && talentDePersonnage(e.name, e.system?.description)) ajouter(e.name, e.uuid ?? `Compendium.${p.collection}.Item.${e._id}`, e.system?.category);
    } catch (e) { console.warn(`${MOD} | compendium ${p.collection} illisible`, e); }
  }
  catalogue = [...vus.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  return catalogue;
}

/* ---------- Les descriptions ---------- */
// Talents : la description de l'objet (compendium ou fiche), avec tous ses rangs. Rien n'est écrit ici.
const descriptions = new Map();
async function descriptionTalent(uuid) {
  if (descriptions.has(uuid)) return descriptions.get(uuid);
  const doc = await fromUuid(uuid);
  const brut = doc?.system?.description || "";
  const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
  const html = brut ? await TE.enrichHTML(brut, { async: true }) : "<p class='flx-vide'>Pas de description pour ce talent.</p>";
  descriptions.set(uuid, html);
  return html;
}
// Compétences : le résumé du module « Rappel des règles » (fl-regles), s'il est activé.
let resumes = null;
async function resumesCompetences() {
  if (resumes) return resumes;
  resumes = {};
  if (!game.modules.get("fl-regles")?.active) return resumes;
  try {
    const route = foundry.utils.getRoute("modules/fl-regles/scripts/contenu.mjs");
    const { CHAPITRES } = await import(new URL(route, window.location.origin).href);
    const ch = CHAPITRES.find((c) => c.id === "competences");
    for (const s of ch?.sections ?? []) for (const m of s.h.matchAll(/<li><b>([^<]+)<\/b>\s*:\s*([\s\S]*?)<\/li>/g)) {
      const ref = s.h.match(/<p class="flr-ref">([^<]+)<\/p>/)?.[1] ?? "";
      resumes[norm(m[1])] = `<p>${m[2].replace(/flr-r/g, "flx-r").replace(/flr-e/g, "flx-e")}</p>${ref ? `<p class="flx-ref">${ref}</p>` : ""}`;
    }
  } catch (e) { console.warn(`${MOD} | résumés des compétences illisibles`, e); }
  return resumes;
}

/* ---------- Compétences débloquées (réussie sans la posséder, ou leçon) : enregistrées sur le personnage ---------- */
const debloquees = (a) => a.getFlag(MOD, "debloquees") ?? [];
async function debloquer(a, k, oui) {
  const l = new Set(debloquees(a)); oui ? l.add(k) : l.delete(k);
  await a.setFlag(MOD, "debloquees", [...l]);
}

/* ---------- Historique, chat ---------- */
const historique = (a) => a.getFlag(MOD, "historique") ?? [];
async function noter(actor, entree) {
  const h = [...historique(actor), { id: foundry.utils.randomID(), date: Date.now(), ...entree }].slice(-60);
  await actor.setFlag(MOD, "historique", h);
}
async function annoncer(actor, texte) {
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="flx-chat"><h3><i class="fa-solid fa-arrow-up-right-dots"></i> Expérience</h3><p>${texte}</p></div>` });
}
async function confirmer(titre, html) {
  return foundry.applications.api.DialogV2.confirm({ window: { title: titre }, content: html, rejectClose: false });
}

/* ---------- Les achats ---------- */
async function payer(actor, cout) {
  const reste = exp(actor) - cout;
  if (reste < 0) { ui.notifications.warn(`${actor.name} n'a que ${exp(actor)} EXP : il en faut ${cout}.`); return false; }
  await actor.update({ "system.bio.experience.value": reste });
  return true;
}

async function monterCompetence(actor, k, nouvelle) {
  const [, nom] = COMPETENCES.find(([c]) => c === k);
  const avant = niveau(actor, k), vise = avant + 1, cout = vise * 5;
  if (vise > 5) return ui.notifications.warn("Une compétence ne dépasse pas le niveau 5.");
  if (!await confirmer("Monter une compétence", `<p><b>${H(nom)}</b> : niveau ${avant} → ${vise}, pour <b>${cout} EXP</b>.</p>`
    + (nouvelle ? "<p>Nouvelle compétence : le personnage l'a réussie cette session sans la posséder, ou a pris une leçon d'un Quart de jour avec un professeur.</p>" : ""))) return;
  if (exp(actor) < cout) return ui.notifications.warn(`${actor.name} n'a que ${exp(actor)} EXP : il en faut ${cout}.`);
  await actor.update({ "system.bio.experience.value": exp(actor) - cout, [`system.skill.${k}.value`]: vise });
  if (debloquees(actor).includes(k)) await debloquer(actor, k, false);
  await noter(actor, { quoi: "competence", cle: k, avant, cout, texte: `${nom} ${avant} → ${vise}` });
  await annoncer(actor, `<b>${H(actor.name)}</b> ${avant ? "monte" : "apprend"} <b>${H(nom)}</b> au niveau ${vise} (${cout} EXP).`);
}

async function monterTalent(actor, item, maitre) {
  if (!item) return ui.notifications.warn("Ce talent n'est plus sur la fiche.");
  const avant = Number(item.system.rank) || 1, vise = avant + 1, magie = estMagique(item.name);
  const cout = vise * 3 * (magie && !maitre ? 3 : 1);
  if (vise > 3) return ui.notifications.warn("Un talent ne dépasse pas le rang 3.");
  if (!await confirmer("Monter un talent", `<p><b>${H(item.name)}</b> : rang ${avant} → ${vise}, pour <b>${cout} EXP</b>.</p>`
    + (magie ? (maitre ? "<p>Avec un maître de rang supérieur.</p>" : "<p>Sans maître : coût triplé.</p>") : ""))) return;
  if (!await payer(actor, cout)) return;
  await item.update({ "system.rank": vise });
  await noter(actor, { quoi: "rang", item: item.id, avant, cout, texte: `${item.name} rang ${avant} → ${vise}` });
  await annoncer(actor, `<b>${H(actor.name)}</b> passe <b>${H(item.name)}</b> au rang ${vise} (${cout} EXP${magie && !maitre ? ", sans maître" : ""}).`);
}

async function apprendreTalent(actor, t, { professeur, maitre }) {
  const magie = estMagique(t.nom), cout = 3 * (magie && !maitre ? 3 : 1);
  const sansJet = professeur || (magie && maitre);
  if (exp(actor) < cout) return ui.notifications.warn(`${actor.name} n'a que ${exp(actor)} EXP : il en faut ${cout}.`);
  if (!await confirmer("Apprendre un talent", `<p><b>${H(t.nom)}</b> au rang 1, pour <b>${cout} EXP</b>${magie && !maitre ? " (sans maître : coût triplé)" : ""}.</p>`
    + (sansJet ? "<p>Avec un professeur : pas de jet.</p>" : `<p>Un Quart de jour d'entraînement, puis un <b>jet d'Esprit</b> (${Number(actor.system?.attribute?.wits?.value) || 0} dés). Une seule tentative par Quart de jour. En cas d'échec, les EXP ne sont pas dépensés.</p>`))) return;
  if (!sansJet) {
    const reussi = await jetEsprit(actor, `Entraînement : ${t.nom}`);
    if (!reussi) { await noter(actor, { quoi: "echec", cout: 0, texte: `${t.nom} : entraînement raté` }); return ui.notifications.info(`${actor.name} n'a pas réussi à apprendre ${t.nom}. Nouvelle tentative possible au prochain Quart de jour.`); }
  }
  const doc = await fromUuid(t.uuid);
  if (!doc) return ui.notifications.error(`Talent introuvable : ${t.nom}.`);
  if (!await payer(actor, cout)) return;
  const data = doc.toObject(); delete data._id; data.system.rank = 1;
  const [cree] = await actor.createEmbeddedDocuments("Item", [data]);
  await noter(actor, { quoi: "talent", item: cree?.id, cout, texte: `${t.nom} appris (rang 1)` });
  await annoncer(actor, `<b>${H(actor.name)}</b> apprend le talent <b>${H(t.nom)}</b> (${cout} EXP).`);
}

/** Jet d'Esprit (dés de base seulement, valeur actuelle de l'attribut), avec la possibilité de mettre le paquet
 *  (Manuel du joueur p. 44-46) : on relance tous les dés qui ne montrent ni 6 ni 1, une seule fois ; chaque 1 inflige
 *  1 point de dégâts d'Esprit et rapporte 1 point de Volonté (10 au plus). Nains (Dur à cuire, p. 62) : 1 Volonté par relance de plus. */
async function jetEsprit(actor, titre) {
  const n = Math.max(0, Number(actor.system?.attribute?.wits?.value) || 0);
  if (!n) { await annoncer(actor, `${H(titre)} : Esprit à 0, pas de jet possible.`); return false; }
  const de = (v) => `<span class="flx-de ${v === 6 ? "flx-six" : v === 1 ? "flx-un" : ""}">${v}</span>`;
  const lancer = async (k) => (await new Roll(`${k}d6`).evaluate()).dice[0].results.map((d) => d.result);
  let des = await lancer(n), paquets = 0;
  const montrer = (txt) => annoncer(actor, `${H(titre)} – jet d'Esprit${txt}<br>${des.map(de).join(" ")} : <b>${des.includes(6) ? "réussi" : "raté"}</b>`);
  await montrer("");
  const durACuire = talents(actor).some((i) => ["dur a cuire", "true grit"].includes(norm(i.name)));
  while (!des.includes(6) && des.some((v) => v !== 1)) {
    const vol = Number(actor.system?.bio?.willpower?.value) || 0;
    const encore = paquets > 0;
    if (encore && (!durACuire || vol < 1)) break;
    const q = encore ? `<p>Raté. Mettre le paquet une fois de plus (Dur à cuire : 1 point de Volonté) ?</p>`
      : `<p>Raté. Mettre le paquet ? On relance les dés qui ne montrent ni 6 ni 1. Chaque 1 coûte 1 point de dégâts d'Esprit et rapporte 1 point de Volonté.</p>`;
    if (!await confirmer("Mettre le paquet", q)) break;
    if (encore) await actor.update({ "system.bio.willpower.value": vol - 1 });
    const garder = des.filter((v) => v === 1);
    des = [...garder, ...await lancer(des.length - garder.length)];
    paquets++;
    await montrer(paquets > 1 ? ` (paquet n° ${paquets})` : " (on met le paquet)");
  }
  if (paquets) {
    const uns = des.filter((v) => v === 1).length;
    if (uns) {
      const esprit = Math.max(0, n - uns), vol = Math.min(10, (Number(actor.system?.bio?.willpower?.value) || 0) + uns);
      await actor.update({ "system.attribute.wits.value": esprit, "system.bio.willpower.value": vol });
      await annoncer(actor, `${H(actor.name)} subit ${uns} point(s) de dégâts d'Esprit et gagne ${uns} point(s) de Volonté.${esprit === 0 ? " Il est <b>Brisé</b> (sans blessure critique)." : ""}`);
    }
  }
  return des.includes(6);
}

/** Le MJ annule un achat : remet l'ancienne valeur et rend les EXP. */
async function annuler(actor, id) {
  if (!game.user.isGM) return;
  const h = historique(actor), e = h.find((x) => x.id === id);
  if (!e || e.annule) return;
  if (!await confirmer("Annuler", e.quoi === "don" ? `<p>Annuler « ${H(e.texte)} » et retirer ${e.cout} EXP à ${H(actor.name)} ?</p>`
    : `<p>Annuler « ${H(e.texte)} » et rendre ${e.cout} EXP à ${H(actor.name)} ?</p>`)) return;
  if (e.quoi === "competence") await actor.update({ [`system.skill.${e.cle}.value`]: e.avant, "system.bio.experience.value": exp(actor) + e.cout });
  else if (e.quoi === "don") await actor.update({ "system.bio.experience.value": Math.max(0, exp(actor) - e.cout) });
  else {
    if (e.quoi === "rang") await actor.items.get(e.item)?.update({ "system.rank": e.avant });
    else if (e.quoi === "talent") await actor.items.get(e.item)?.delete();
    await actor.update({ "system.bio.experience.value": exp(actor) + e.cout });
  }
  await actor.setFlag(MOD, "historique", h.map((x) => x.id === id ? { ...x, annule: true } : x));
  await annoncer(actor, `Le MJ annule : ${H(e.texte)}${e.quoi === "don" ? "" : ` (${e.cout} EXP rendus)`}.`);
}

/* ---------- Le bilan de fin de session (Manuel du joueur p. 39) ---------- */
/** Une question = 1 EXP par « oui ». Un clic sur la question coche toute la ligne. */
const QUESTIONS = [
  ["present", "A participé à la session"], ["case", "Une case de la carte jamais visitée"], ["site", "Un nouveau site d'aventure"],
  ["monstre", "Au moins un monstre vaincu"], ["tresor", "Un trésor d'une pièce d'or ou plus"], ["forteresse", "Une installation bâtie dans la forteresse"],
  ["atout", "A activé son Atout"], ["secret", "A souffert de son terrible secret"], ["risque", "A risqué sa vie pour un autre PJ"], ["exploit", "A réalisé un exploit"]
];
/** Les personnages des joueurs, sans les gardes engagés chez Le Marchand. */
const joueurs = () => game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner && !a.flags?.["fl-marchand"]?.garde).sort((a, b) => a.name.localeCompare(b.name, "fr"));
/** Les cases cochées, gardées sur ce poste jusqu'au don : on peut cocher au fil de la partie. */
function bilan() {
  const b = game.settings.get(MOD, "bilan");
  return b?.coches ? b : { coches: { present: Object.fromEntries(joueurs().map((a) => [a.id, true])) }, plus: {} };
}
/** Un autre module a vu la réponse arriver en jeu (un hexagone nouveau, un monstre vaincu…) : la case se coche toute seule.
 *  Une case que le MJ a décochée reste décochée. ids : null pour tout le groupe. */
async function cocher(question, ids = null, pourquoi = "") {
  if (!game.user.isGM || !QUESTIONS.some(([k]) => k === question)) return 0;
  const b = bilan(), l = joueurs().filter((a) => (!ids || ids.includes(a.id)) && !b.coches[question]?.[a.id] && !b.refus?.[question]?.[a.id]); if (!l.length) return 0;
  for (const a of l) (b.coches[question] ??= {})[a.id] = true;
  if (pourquoi) { const p = ((b.auto ??= {})[question] ??= []); if (!p.includes(pourquoi)) p.push(pourquoi); }
  await garderBilan(b); if (fenetre?.rendered && fenetre.onglet === "session") fenetre.render();
  return l.length;
}
const garderBilan = (b) => game.settings.set(MOD, "bilan", b);
const totalBilan = (b, id) => QUESTIONS.filter(([k]) => b.coches[k]?.[id]).length + (Number(b.plus?.[id]) || 0);
async function donnerBilan() {
  if (!game.user.isGM) return;
  const b = bilan(), l = joueurs().map((a) => [a, totalBilan(b, a.id)]).filter(([, n]) => n > 0);
  if (!l.length) return ui.notifications.warn("Rien n'est coché : aucun EXP à donner.");
  if (!await confirmer("Fin de session", `<p>Donner ces EXP ?</p><ul>${l.map(([a, n]) => `<li><b>${H(a.name)}</b> : ${n} EXP</li>`).join("")}</ul>`)) return;
  for (const [a, n] of l) {
    await a.update({ "system.bio.experience.value": exp(a) + n });
    await noter(a, { quoi: "don", cout: n, texte: `Fin de session : ${n} EXP` });
  }
  await ChatMessage.create({ content: `<div class="flx-chat"><h3><i class="fa-solid fa-flag-checkered"></i> Fin de session</h3>${l.map(([a, n]) => {
    const quoi = QUESTIONS.filter(([k]) => b.coches[k]?.[a.id]).map(([, t]) => t.toLowerCase()), plus = Number(b.plus?.[a.id]) || 0;
    return `<p><b>${H(a.name)}</b> : +${n} EXP<br><small>${H([...quoi, ...(plus ? [`${plus} de plus, au choix du MJ`] : [])].join(", "))}</small></p>`; }).join("")}</div>` });
  await garderBilan({});
  fenetre?.rendered && fenetre.render();
}

/** Le MJ donne des EXP aux personnages. */
async function donner() {
  if (!game.user.isGM) return;
  const pjs = joueurs();
  if (!pjs.length) return ui.notifications.warn("Aucun personnage joueur.");
  const lignes = pjs.map((a) => `<tr><td>${H(a.name)}</td><td class="flx-c">${exp(a)}</td><td><input type="number" name="${a.id}" value="0" min="0" step="1"></td></tr>`).join("");
  const res = await foundry.applications.api.DialogV2.prompt({
    window: { title: "Donner des EXP" }, rejectClose: false,
    content: `<div class="flx flx-don"><p>Le MJ décide des EXP gagnés à la fin de la session (Manuel du joueur p. 39).</p>
      <table class="flx-t"><thead><tr><th>Personnage</th><th>EXP</th><th>Gagnés</th></tr></thead><tbody>${lignes}</tbody></table></div>`,
    ok: { label: "Donner", callback: (ev, b) => Object.fromEntries(pjs.map((a) => [a.id, Number(b.form.elements[a.id].value) || 0])) }
  });
  if (!res) return;
  for (const a of pjs) {
    const n = res[a.id]; if (n <= 0) continue;
    await a.update({ "system.bio.experience.value": exp(a) + n });
    await noter(a, { quoi: "don", cout: n, texte: `${n} EXP gagnés` });
  }
  const t = pjs.filter((a) => res[a.id] > 0).map((a) => `${H(a.name)} +${res[a.id]}`).join(", ");
  if (t) await ChatMessage.create({ content: `<div class="flx-chat"><h3><i class="fa-solid fa-arrow-up-right-dots"></i> Expérience</h3><p>${t}</p></div>` });
  fenetre?.rendered && fenetre.render();
}

/* ---------- La fenêtre ---------- */
const persos = () => game.actors.filter((a) => a.type === "character" && (game.user.isGM ? true : a.isOwner))
  .sort((a, b) => (b.hasPlayerOwner - a.hasPlayerOwner) || a.name.localeCompare(b.name, "fr"));

class Experience extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-experience-fenetre", classes: ["fl-experience"], window: { title: "L'Expérience (Alt+X)", icon: "fa-solid fa-arrow-up-right-dots", resizable: true }, position: { width: 620, height: 660 } };
  acteur = null; onglet = "competences"; maitre = false; professeur = false; filtre = ""; ouverts = new Set();

  get actor() {
    const l = persos();
    return (this.acteur && game.actors.get(this.acteur)?.isOwner ? game.actors.get(this.acteur) : null) ?? game.user.character ?? l[0] ?? null;
  }

  async _renderHTML() {
    const el = document.createElement("div"); el.className = "flx";
    const a = this.actor, l = persos();
    if (!a) { el.innerHTML = `<p class="flx-vide">Aucun personnage à faire progresser.</p>`; return el; }
    this.acteur = a.id;
    this.resumes = await resumesCompetences();
    for (const u of this.ouverts) if (!u.startsWith("comp:")) await descriptionTalent(u);
    const choix = l.map((x) => `<option value="${x.id}" ${x.id === a.id ? "selected" : ""}>${H(x.name)}</option>`).join("");
    const onglets = [["competences", "Compétences", "fa-dice-d6"], ["talents", "Talents", "fa-star"], ["nouveau", "Apprendre", "fa-plus"], ["historique", "Historique", "fa-clock-rotate-left"],
      ...(game.user.isGM ? [["session", "Fin de session", "fa-flag-checkered"]] : [])]
      .map(([k, n, i]) => `<button type="button" data-onglet="${k}" class="${this.onglet === k ? "actif" : ""}"><i class="fa-solid ${i}"></i> ${n}</button>`).join("");
    el.innerHTML = `
      <header class="flx-tete">
        <select name="acteur">${choix}</select>
        <div class="flx-exp"><span>${exp(a)}</span> EXP</div>
        ${game.user.isGM ? `<button type="button" class="flx-donner" title="Donner des EXP aux personnages"><i class="fa-solid fa-gift"></i></button>` : ""}
      </header>
      <p class="flx-rappel">On ne dépense ses EXP qu'en se <b>reposant</b> ou en <b>dormant</b> pendant un Quart de jour (Manuel du joueur p. 40).</p>
      <nav class="flx-onglets">${onglets}</nav>
      <section class="flx-page">${await this[this.onglet](a)}</section>`;
    el.querySelector("select[name=acteur]").addEventListener("change", (ev) => { this.acteur = ev.target.value; this.render(); });
    el.querySelector(".flx-donner")?.addEventListener("click", () => donner());
    el.querySelectorAll("[data-onglet]").forEach((b) => b.addEventListener("click", () => { this.onglet = b.dataset.onglet; this.render(); }));
    el.querySelectorAll("[data-competence]").forEach((b) => b.addEventListener("click", async () => {
      const neuf = !niveau(a, b.dataset.competence);
      if (neuf && !debloquees(a).includes(b.dataset.competence))
        return ui.notifications.warn("Pour apprendre une nouvelle compétence, cochez d'abord « réussie ou leçon » : le personnage l'a réussie sans la posséder, ou a pris une leçon avec un professeur.");
      await monterCompetence(a, b.dataset.competence, neuf); this.render();
    }));
    el.querySelectorAll("[data-condition]").forEach((c) => c.addEventListener("change", () => debloquer(a, c.dataset.condition, c.checked)));
    el.querySelectorAll("input[name=maitre]").forEach((c) => c.addEventListener("change", () => { this.maitre = c.checked; this.render(); }));
    el.querySelectorAll("input[name=professeur]").forEach((c) => c.addEventListener("change", () => { this.professeur = c.checked; this.render(); }));
    el.querySelectorAll("[data-rang]").forEach((b) => b.addEventListener("click", async () => { await monterTalent(a, a.items.get(b.dataset.rang), this.maitre); this.render(); }));
    el.querySelectorAll("[data-apprendre]").forEach((b) => b.addEventListener("click", async () => {
      const t = (await chargerCatalogue()).find((x) => x.uuid === b.dataset.apprendre);
      if (t) await apprendreTalent(a, t, { professeur: this.professeur, maitre: this.maitre }); this.render();
    }));
    const f = el.querySelector("input[name=filtre]");
    f?.addEventListener("input", () => { this.filtre = f.value; el.querySelectorAll("[data-nom]").forEach((tr) => { tr.hidden = !!this.filtre && !tr.dataset.nom.includes(norm(this.filtre)); const d = tr.nextElementSibling; if (d?.classList.contains("flx-desc")) d.hidden = tr.hidden; }); });
    el.querySelectorAll("[data-desc]").forEach((b) => b.addEventListener("click", async () => {
      const u = b.dataset.desc;
      if (this.ouverts.has(u)) this.ouverts.delete(u); else { this.ouverts.add(u); if (!u.startsWith("comp:")) await descriptionTalent(u); }
      this.render();
    }));
    // fin de session
    const bil = (fn) => async () => { const b = bilan(); fn(b); await garderBilan(b); this.render(); };
    el.querySelectorAll("[data-q]").forEach((c) => c.addEventListener("change", bil((b) => { (b.coches[c.dataset.q] ??= {})[c.dataset.pj] = c.checked; ((b.refus ??= {})[c.dataset.q] ??= {})[c.dataset.pj] = !c.checked; })));
    el.querySelectorAll("[data-ligne]").forEach((c) => c.addEventListener("click", bil((b) => { const l = joueurs(), k = c.dataset.ligne, tous = l.every((x) => b.coches[k]?.[x.id]); b.coches[k] = Object.fromEntries(l.map((x) => [x.id, !tous])); (b.refus ??= {})[k] = Object.fromEntries(l.map((x) => [x.id, tous])); })));
    el.querySelectorAll("[data-plus]").forEach((c) => c.addEventListener("change", bil((b) => { (b.plus ??= {})[c.dataset.plus] = Math.max(0, Math.floor(Number(c.value) || 0)); })));
    el.querySelector("[data-bilan=donner]")?.addEventListener("click", () => donnerBilan());
    el.querySelector("[data-bilan=vider]")?.addEventListener("click", async () => { await garderBilan({}); this.render(); });
    el.querySelector("[data-bilan=lire]")?.addEventListener("click", () => ChatMessage.create({ content: `<div class="flx-chat"><h3><i class="fa-solid fa-flag-checkered"></i> Fin de session</h3><p>Pour chaque « oui », 1 EXP :</p><ul>${QUESTIONS.map(([, t]) => `<li>${H(t)}</li>`).join("")}</ul></div>` }));
    el.querySelectorAll("[data-annuler]").forEach((b) => b.addEventListener("click", async () => { await annuler(a, b.dataset.annuler); this.render(); }));
    return el;
  }
  // On garde la position dans la liste quand la fenêtre se redessine (déplier une description, acheter…),
  // sauf quand on change d'onglet ou de personnage.
  _replaceHTML(result, content) {
    const avant = content.querySelector(".flx-page"), cle = `${this.acteur}|${this.onglet}`;
    const y = avant && this._vue === cle ? avant.scrollTop : 0;
    content.replaceChildren(result);
    this._vue = cle;
    const apres = content.querySelector(".flx-page");
    if (apres) apres.scrollTop = y;
  }

  /** Le nom cliquable, et la ligne de description dépliée en dessous. */
  nom(cle, texte) { return `<a class="flx-nom ${this.ouverts.has(cle) ? "ouvert" : ""}" data-desc="${H(cle)}" title="Voir la description"><i class="fa-solid fa-caret-${this.ouverts.has(cle) ? "down" : "right"}"></i> ${H(texte)}</a>`; }
  desc(cle, cols) {
    if (!this.ouverts.has(cle)) return "";
    let html;
    if (cle.startsWith("comp:")) html = this.resumes?.[norm(cle.slice(5))] ?? (game.modules.get("fl-regles")?.active
      ? "<p class='flx-vide'>Pas de résumé pour cette compétence.</p>" : "<p class='flx-vide'>Activez le module « Rappel des règles » (fl-regles) pour voir ce que fait chaque compétence.</p>");
    else html = descriptions.get(cle) ?? "<p class='flx-vide'>Chargement…</p>";
    return `<tr class="flx-desc"><td colspan="${cols}">${html}</td></tr>`;
  }

  competences(a) {
    const x = exp(a);
    const lignes = COMPETENCES.map(([k, nom, att]) => {
      const n = niveau(a, k), cout = (n + 1) * 5, max = n >= 5;
      return `<tr><td>${this.nom(`comp:${nom}`, nom)} <small>${ATTR[att]}</small></td><td class="flx-c">${n}</td>
        <td class="flx-c">${max ? "–" : `${cout}`}</td>
        <td>${!max && n === 0 ? `<label class="flx-cond" title="À cocher si le personnage a réussi un jet de cette compétence sans la posséder, ou s'il a pris une leçon d'un Quart de jour avec un professeur ayant au moins 1 niveau. La case reste cochée jusqu'à l'achat."><input type="checkbox" data-condition="${k}" ${debloquees(a).includes(k) ? "checked" : ""}> réussie ou leçon</label>` : ""}</td>
        <td class="flx-d">${max ? "" : `<button type="button" data-competence="${k}" ${x < cout ? "disabled" : ""}>${n ? `→ ${n + 1}` : "Apprendre"}</button>`}</td></tr>${this.desc(`comp:${nom}`, 5)}`;
    }).join("");
    return `<p class="flx-regle">Cliquez sur un nom pour voir ce que fait la compétence. Niveau visé × 5 EXP, un niveau à la fois. Une nouvelle compétence coûte 5 EXP. Avant, il faut l'avoir réussie sans la posséder, ou avoir pris une leçon d'un Quart de jour avec un professeur : cochez alors « réussie ou leçon ». La case reste cochée d'une séance à l'autre, jusqu'à l'achat.</p>
      <table class="flx-t"><thead><tr><th>Compétence</th><th>Niv.</th><th>Coût</th><th></th><th></th></tr></thead><tbody>${lignes}</tbody></table>`;
  }

  maitreCase() {
    return `<label class="flx-opt"><input type="checkbox" name="maitre" ${this.maitre ? "checked" : ""}> Avec un maître de rang supérieur (talents magiques : sinon coût triplé)</label>`;
  }

  talents(a) {
    const x = exp(a);
    const liste = talents(a).filter((i) => categorie(i) !== "kin").sort((p, q) => p.name.localeCompare(q.name, "fr"));
    const kin = talents(a).filter((i) => categorie(i) === "kin");
    const peuple = kin.map((i) => H(i.name)).join(", ");
    const lignes = liste.map((i) => {
      const r = Number(i.system.rank) || 1, magie = estMagique(i.name), cout = (r + 1) * 3 * (magie && !this.maitre ? 3 : 1), max = r >= 3;
      return `<tr><td>${this.nom(i.uuid, i.name)}${magie ? ` <i class="fa-solid fa-wand-sparkles" title="Talent magique"></i>` : ""} <small>${estDeProfession(i.name, categorie(i)) ? "profession" : "général"}</small></td>
        <td class="flx-c">${r}</td><td class="flx-c">${max ? "–" : cout}</td>
        <td class="flx-d">${max ? "" : `<button type="button" data-rang="${i.id}" ${x < cout ? "disabled" : ""}>→ ${r + 1}</button>`}</td></tr>${this.desc(i.uuid, 4)}`;
    }).join("");
    return `<p class="flx-regle">Cliquez sur un nom pour voir le talent et tous ses rangs. Rang visé × 3 EXP (rang 3 au plus). Talents magiques : il faut un maître de rang supérieur, sinon le coût est triplé.${peuple ? ` Le talent de peuple (${peuple}) n'a qu'un rang.` : ""}</p>
      ${this.maitreCase()}
      ${liste.length ? `<table class="flx-t"><thead><tr><th>Talent</th><th>Rang</th><th>Coût</th><th></th></tr></thead><tbody>${lignes}</tbody></table>` : `<p class="flx-vide">Aucun talent à monter.</p>`}
      ${kin.length ? `<h2>Talent de peuple</h2><table class="flx-t"><tbody>${kin.map((i) => `<tr><td>${this.nom(i.uuid, i.name)}</td><td class="flx-d">rang unique</td></tr>${this.desc(i.uuid, 2)}`).join("")}</tbody></table>` : ""}`;
  }

  async nouveau(a) {
    const x = exp(a), prof = professionDe(a), deja = new Set(talents(a).map((i) => norm(i.name)));
    const cat = await chargerCatalogue();
    // Talents de peuple : jamais. Talents de profession : seulement ceux de sa profession (aucun si la profession n'est pas reconnue).
    // Magie : réservée aux Druides et aux Sorciers.
    const dispo = cat.filter((t) => !deja.has(norm(t.nom)) && t.cat !== "kin").filter((t) => {
      if (estMagique(t.nom) && !MAGICIENS.includes(prof)) return false;
      if (estMagique(t.nom) && !professionDuTalent(t.nom)) return true;
      const p = estDeProfession(t.nom, t.cat) ? (professionDuTalent(t.nom) ?? "?") : null;
      return !p || (prof && p === prof);
    });
    const ligne = (t) => {
      const magie = estMagique(t.nom), cout = 3 * (magie && !this.maitre ? 3 : 1);
      const cache = this.filtre && !norm(t.nom).includes(norm(this.filtre)) ? "hidden" : "";
      return `<tr data-nom="${H(norm(t.nom))}" ${cache}><td>${this.nom(t.uuid, t.nom)}${magie ? ` <i class="fa-solid fa-wand-sparkles" title="Talent magique"></i>` : ""}</td>
        <td class="flx-c">${cout}</td><td class="flx-d"><button type="button" data-apprendre="${H(t.uuid)}" ${x < cout ? "disabled" : ""}>Apprendre</button></td></tr>${cache ? "" : this.desc(t.uuid, 3)}`;
    };
    const profs = dispo.filter((t) => estDeProfession(t.nom, t.cat)), gens = dispo.filter((t) => !estDeProfession(t.nom, t.cat));
    const avert = prof ? "" : `<p class="flx-avert">Profession non reconnue (« ${H(a.system?.bio?.profession?.value || "vide")} ») : aucun talent de profession ni de magie n'est proposé. Écrivez la profession sur la fiche (Druide, Sorcier, Guerrier, Chasseur, Ménestrel, Colporteur, Cavalier ou Voleur).</p>`;
    return `<p class="flx-regle">Cliquez sur un nom pour voir le talent et tous ses rangs. 3 EXP par nouveau talent, au rang 1. Il faut s'entraîner un Quart de jour et réussir un jet d'Esprit (une tentative par Quart de jour) ; avec un professeur, pas de jet. Seuls sont proposés les talents généraux et ceux de la profession du personnage : jamais ceux des autres professions, jamais les talents de peuple (chacun n'a que celui de son peuple), et la magie est réservée aux Druides et aux Sorciers.</p>
      ${avert}
      <label class="flx-opt"><input type="checkbox" name="professeur" ${this.professeur ? "checked" : ""}> Avec un professeur (pas de jet d'Esprit)</label>
      ${this.maitreCase()}
      <input type="search" name="filtre" placeholder="Chercher un talent…" value="${H(this.filtre)}">
      ${cat.length ? "" : `<p class="flx-vide">Aucun talent trouvé dans les compendiums.</p>`}
      ${profs.length ? `<h2>Talents de profession</h2><table class="flx-t"><tbody>${profs.map(ligne).join("")}</tbody></table>` : ""}
      ${gens.length ? `<h2>Talents généraux</h2><table class="flx-t"><tbody>${gens.map(ligne).join("")}</tbody></table>` : ""}`;
  }

  /** Le MJ coche les réponses du groupe, puis donne les EXP d'un coup. */
  session() {
    const l = joueurs(), b = bilan();
    if (!l.length) return `<p class="flx-vide">Aucun personnage joueur : donnez un propriétaire aux fiches des PJ.</p>`;
    const court = (n) => H(n.split(/[\s,«"]/)[0] || n);
    return `<p class="flx-regle">À la fin de la session, posez ces questions au groupe : chaque « oui » rapporte 1 EXP, et le MJ a le dernier mot (Manuel du joueur p. 39). Cliquez sur une question pour la cocher pour tout le monde. Les cases restent cochées jusqu'au don : vous pouvez les remplir au fil de la partie. Un hexagone nouveau (onglet Voyage), un monstre vaincu en combat et un chantier réussi se cochent tout seuls.</p>
      <div class="flx-large"><table class="flx-t flx-bilan"><thead><tr><th>Question</th>${l.map((a) => `<th class="flx-c" title="${H(a.name)}">${court(a.name)}</th>`).join("")}</tr></thead><tbody>
      ${QUESTIONS.map(([k, t]) => `<tr><td><a data-ligne="${k}" title="Cocher ou décocher pour tout le monde">${H(t)}</a>${b.auto?.[k]?.length ? `<br><small class="flx-auto">coché tout seul : ${H(b.auto[k].slice(-3).join(", "))}</small>` : ""}</td>${l.map((a) => `<td class="flx-c"><input type="checkbox" data-q="${k}" data-pj="${a.id}" aria-label="${H(`${t} : ${a.name}`)}" ${b.coches[k]?.[a.id] ? "checked" : ""}></td>`).join("")}</tr>`).join("")}
      <tr><td>En plus, au choix du MJ</td>${l.map((a) => `<td class="flx-c"><input type="number" min="0" step="1" data-plus="${a.id}" aria-label="${H(`En plus : ${a.name}`)}" value="${Number(b.plus?.[a.id]) || 0}"></td>`).join("")}</tr>
      <tr class="flx-total"><td>Total</td>${l.map((a) => `<td class="flx-c"><b>${totalBilan(b, a.id)}</b></td>`).join("")}</tr></tbody></table></div>
      <div class="flx-actes"><button type="button" data-bilan="donner"><i class="fa-solid fa-gift"></i> Donner les EXP</button><button type="button" data-bilan="lire"><i class="fa-solid fa-comment"></i> Questions dans le chat</button><button type="button" data-bilan="vider"><i class="fa-solid fa-eraser"></i> Tout remettre à zéro</button></div>`;
  }

  historique(a) {
    const h = [...historique(a)].reverse();
    // On n'annule que le dernier achat encore valable d'un même élément (sinon on écraserait les achats suivants).
    const cle = (e) => e.quoi === "competence" ? `c:${e.cle}` : (e.quoi === "rang" || e.quoi === "talent") ? `t:${e.item}` : e.quoi === "don" ? `d:${e.id}` : null;
    const vus = new Set(), annulable = new Set();
    for (const e of h) { const k = cle(e); if (!k || e.annule) continue; if (!vus.has(k)) { annulable.add(e.id); vus.add(k); } }
    if (!h.length) return `<p class="flx-vide">Rien pour l'instant.</p>`;
    const lignes = h.map((e) => `<tr class="${e.annule ? "flx-annule" : ""}"><td>${new Date(e.date).toLocaleDateString("fr-FR")}</td><td>${H(e.texte)}</td>
      <td class="flx-c">${e.quoi === "don" ? `+${e.cout}` : e.cout ? `−${e.cout}` : ""}</td>
      <td class="flx-d">${game.user.isGM && annulable.has(e.id) ? `<button type="button" data-annuler="${e.id}" title="Annuler">Annuler</button>` : e.annule ? "annulé" : ""}</td></tr>`).join("");
    return `<table class="flx-t"><thead><tr><th>Date</th><th>Quoi</th><th>EXP</th><th></th></tr></thead><tbody>${lignes}</tbody></table>`;
  }
}

let fenetre = null;
/** Ouvre le bilan de fin de session (appelé aussi par « Suivi de campagne » quand on clôt une session). */
function finDeSession() {
  if (!game.user.isGM) return;
  fenetre ??= new Experience(); fenetre.onglet = "session";
  return fenetre.render(true);
}
function ouvrir(actor) {
  fenetre ??= new Experience();
  if (actor) fenetre.acteur = actor.id;
  fenetre.render(true);
}

Hooks.once("init", () => {
  game.settings.register(MOD, "bilan", { scope: "client", config: false, type: Object, default: {} });
  game.keybindings.register(MOD, "ouvrir", { name: "Ouvrir L'Expérience", editable: [{ key: "KeyX", modifiers: ["Alt"] }], onDown: () => { ouvrir(); return true; } });
});
Hooks.once("ready", () => { globalThis.FLExperience = { open: ouvrir, donner, finDeSession, cocher }; });
// un combat se termine : les monstres à terre comptent pour les personnages qui y étaient
Hooks.on("deleteCombat", (combat) => {
  if (!game.users.activeGM?.isSelf) return;
  const l = [...(combat.combatants ?? [])], monstres = l.filter((c) => c.actor?.type === "monster" && (c.defeated || Number(c.actor.system?.attribute?.strength?.value) <= 0));
  const pj = l.filter((c) => c.actor?.type === "character").map((c) => c.actorId ?? c.actor.id);
  if (monstres.length && pj.length) cocher("monstre", pj, [...new Set(monstres.map((c) => c.name ?? c.actor.name))].join(", ")).catch((e) => console.warn(`${MOD} | bilan`, e));
});

// Rafraîchit la fenêtre quand un personnage ou ses talents changent.
const rafraichir = (doc) => { if (fenetre?.rendered && (doc?.id === fenetre.acteur || doc?.parent?.id === fenetre.acteur)) fenetre.render(); };
Hooks.on("updateActor", rafraichir);
for (const h of ["createItem", "updateItem", "deleteItem"]) Hooks.on(h, rafraichir);
for (const h of ["createItem", "updateItem", "deleteItem"]) Hooks.on(h, (i) => { if (!i.parent && i.type === "talent") catalogue = null; });

// Un bouton « Expérience » dans l'en-tête de la fiche de personnage.
Hooks.on("getActorSheetHeaderButtons", (sheet, boutons) => {
  if (sheet.actor?.type !== "character" || !sheet.actor.isOwner) return;
  boutons.unshift({ label: "Expérience", class: "fl-experience", icon: "fa-solid fa-arrow-up-right-dots", onclick: () => ouvrir(sheet.actor) });
});
Hooks.on("getHeaderControlsApplicationV2", (app, controles) => {
  const a = app.document ?? app.actor;
  if (!(a instanceof Actor) || a.type !== "character" || !a.isOwner) return;
  controles.unshift({ icon: "fa-solid fa-arrow-up-right-dots", label: "Expérience", action: "flExperience", onClick: () => ouvrir(a) });
});
