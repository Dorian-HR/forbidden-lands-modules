/**
 * Forbidden Lands – Effets
 * Joue des animations (via Sequencer) quand un jet d'arme ou de sort du système Forbidden Lands arrive dans le tchat,
 * et quand un personnage ou un monstre perd des points d'attribut.
 */
import { FX, fileOf, SCHOOLS, SPELLS, WEAPONS, CREATURE, ELEMENTS, DEFAULTS, DAMAGE, CUSTOM_DB, SONS, VARIANTES, sonsPour, impactDe, ACTIONS, REALISTE, REALISTE_ECOLE, SUR_PLACE, TAILLES, BOUCLES, DUREE_MAX, SIGNATURES, TALENTS, TALENT_DEFAUT, ATOUT } from "./recipes.mjs";

const MOD = "fl-effets";
const setting = (k) => game.settings.get(MOD, k);
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const SPELL_INDEX = new Map();
for (const s of SPELLS) for (const n of s.names) if (!SPELL_INDEX.has(norm(n))) SPELL_INDEX.set(norm(n), s);

const SIGNATURE_INDEX = new Map(Object.entries(SIGNATURES).map(([n, s]) => [SPELL_INDEX.get(norm(n)), s]));
const TALENT_INDEX = new Map(TALENTS.flatMap((t) => t.noms.map((n) => [norm(n), t])));
/** Un talent, avec ou sans son rang à la fin du nom (« Voie de l'Épée 2 »). */
const sceneTalent = (nom) => TALENT_INDEX.get(norm(nom).replace(/\s*[\(:–-]?\s*(rang|rank)?\s*\d\)?$/, "")) ?? null;

/** Une étape en version réaliste (si le réglage est actif) : l'effet, et parfois la façon de le jouer. */
function traduire(step, school = null) {
  if (!setting("realistes")) return { ...step };
  const r = REALISTE_ECOLE[school]?.[step.fx] ?? REALISTE[step.fx];
  const s = { ...step };
  if (typeof r === "string") s.fx = r;
  else if (r) {
    s.fx = r.fx;
    const surPlace = ["self", "area"].includes(step.kind) || (step.kind === "target" && r.kind !== "oriente");
    if (surPlace) s.fx = SUR_PLACE[r.fx] ?? r.fx;
    else {
      s.kind = step.kind === "beamback" ? "beamback" : r.kind;
      if (r.wait != null && step.wait != null) s.wait = r.wait;
      s.scale = r.scale || step.scale ? (r.scale ?? 1) * (r.scale && step.kind === "orb" ? 1 : step.scale ?? 1) : undefined;
      if (r.speed) s.speed = r.speed;
    }
  }
  return s;
}
/** Deux étapes devenues identiques n'en font qu'une. */
function sansDoublon(steps) {
  const vus = new Set();
  return steps.filter((s) => {
    const cle = `${s.kind}|${s.fx}`;
    if (vus.has(cle) && s.fx !== "Magie.foudre" && setting("realistes")) return false;
    vus.add(cle);
    return true;
  });
}
/** Les étapes d'un sort : sa mise en scène à lui, sinon la recette de base. */
function etapesSort(known, school) {
  const base = (setting("realistes") && SIGNATURE_INDEX.get(known)) || known?.steps || SCHOOLS[school].fallback;
  return sansDoublon(base.map((s) => traduire(s, school)));
}

const KINDS = {
  auto: "Automatique",
  melee: "Mêlée (vers la cible)",
  projectile: "Projectile (vers la cible)",
  orb: "Orbe qui vole vers la cible",
  beam: "Rayon (du lanceur vers la cible)",
  beamback: "Rayon (de la cible vers le lanceur)",
  target: "Sur la cible",
  oriente: "Sur la cible, tourné vers l'attaquant",
  self: "Sur le lanceur",
  area: "Zone autour du lanceur",
  none: "Aucune animation"
};
const DIRECTIONAL = ["melee", "projectile", "orb", "beam", "beamback"];

/* -------------------------------------------- */
/*  Réglages et base d'effets                   */
/* -------------------------------------------- */

Hooks.once("init", () => {
  const reg = (key, name, hint, type, def, extra = {}) =>
    game.settings.register(MOD, key, { name, hint, scope: "world", config: true, type, default: def, ...extra });
  reg("weapons", "Animer les attaques d'armes", "", Boolean, true);
  reg("monsters", "Animer les attaques des monstres", "", Boolean, true);
  reg("spells", "Animer les sorts", "", Boolean, true);
  reg("castCircle", "Cercle d'incantation de l'école", "Un cercle magique aux couleurs de l'école apparaît sous le lanceur avant le sort.", Boolean, true);
  reg("realistes", "Animations réalistes", "Armes en relief, feu, glace, runes, ombres… : les effets créés pour ce module à la place de ceux du pack. Désactivé : l'ancienne version.", Boolean, true);
  reg("talents", "Animer les talents et l'Atout", "Un talent envoyé dans le tchat joue sa scène ; le jet d'Atout aussi.", Boolean, true);
  reg("actions", "Animer les actions de combat", "Bousculer, désarmer, empoigner, esquiver, courir, soigner… quand le jet réussit.", Boolean, true);
  reg("defenses", "Montrer les défenses", "Étincelles d'une parade, éclats d'un bouclier, pas de côté d'une esquive, armure qui arrête le coup (avec le module Combat automatisé).", Boolean, true);
  reg("puissants", "Coups puissants", "À partir de trois succès (défense déduite), le coup est souligné et l'écran tremble légèrement.", Boolean, true);
  reg("tremble", "Tremblement de l'écran", "Pendant les coups puissants et la mort d'un monstre.", Boolean, true);
  reg("hitImpact", "Impact quand l'attaque touche", "", Boolean, true);
  reg("missed", "Montrer les attaques ratées", "Une attaque sans succès part à côté de la cible.", Boolean, true);
  reg("pushes", "Rejouer l'animation quand on pousse un jet", "", Boolean, false);
  reg("blood", "Sang quand on perd de la Force", "Le sang gicle sur le jeton quand la Force (ou l'Agilité) baisse ; à 0 (Brisé), une flaque.", Boolean, true);
  reg("mindDamage", "Effets pour l'Esprit et l'Empathie", "Étoiles quand l'Esprit baisse, effroi quand l'Empathie baisse.", Boolean, true);
  reg("pushBlood", "Sang aussi quand on pousse un jet", "Les dégâts subis en poussant un jet font aussi saigner.", Boolean, false);
  reg("scale", "Taille des effets", "", Number, 1, { range: { min: 0.5, max: 2, step: 0.1 } });
  reg("sons", "Sons", "Bruitages des attaques, des sorts, des parades et des blessures, entendus par toute la table.", Boolean, true);
  reg("volumeSons", "Volume des sons", "", Number, 0.6, { range: { min: 0, max: 1, step: 0.05 } });
  reg("dossierSons", "Vos propres sons (dossier)", "Facultatif. Un dossier de vos données Foundry contenant des fichiers portant le nom d'un son du module (par exemple lame.ogg, parade.mp3) : ils remplacent les sons d'origine. Liste des noms : bouton « Écouter les sons ».", String, "", { filePicker: "folder", onChange: () => indexerSons() });
  game.settings.registerMenu(MOD, "ecouter", { name: "Écouter les sons", label: "Écouter les sons", hint: "Écoutez chaque son et voyez le nom de fichier à utiliser pour le remplacer.", icon: "fa-solid fa-volume-high", type: FenetreSons, restricted: false });

  game.modules.get(MOD).api = { play: playForItem, resolve: resolveRecipe, FX, SPELLS, SCHOOLS, SONS, son: jouerSon, surJeton };
  globalThis.FLEffets = game.modules.get(MOD).api;
});

Hooks.once("sequencerReady", () => {
  Sequencer.Database.registerEntries("fl", CUSTOM_DB);
});

Hooks.once("ready", () => {
  indexerSons();
  if (!game.user.isGM) return;
  if (!game.modules.get("sequencer")?.active) {
    ui.notifications.error("Forbidden Lands – Effets : le module Sequencer doit être activé.");
    return;
  }
  // Le pack d'animations est-il activé ? (vérification sur le module lui-même, pas sur la base de Sequencer,
  // qui peut se remplir un peu après le chargement du monde)
  const packActive = ["JB2A_DnD5e", "jb2a_patreon"].some((id) => game.modules.get(id)?.active);
  if (!packActive) {
    ui.notifications.warn("Forbidden Lands – Effets : le pack d'animations requis n'est pas activé dans ce monde (Gérer les modules). Seuls les effets maison seront joués.");
  }
});

/* -------------------------------------------- */
/*  Sons                                         */
/* -------------------------------------------- */

let sonsPerso = {}; // nom -> [chemins], pris dans le dossier choisi par le MJ
async function indexerSons() {
  sonsPerso = {};
  const dossier = String(game.settings.get(MOD, "dossierSons") ?? "").trim();
  if (!dossier) return;
  try {
    const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const res = await FP.browse("data", dossier);
    for (const f of res.files ?? []) {
      // lame.mp3, lame-2.mp3, lame 3.wav… : plusieurs versions possibles, tirées au hasard
      const m = decodeURIComponent(f.split("/").pop()).match(/^(.+?)(?:[-_ ]\d+)?\.(ogg|mp3|wav|webm|m4a|flac|opus)$/i);
      const id = m?.[1].toLowerCase();
      if (id && SONS[id]) (sonsPerso[id] ??= []).push(f);
    }
  } catch (e) { console.warn("fl-effets | dossier de sons illisible :", dossier, e); }
}
function fichierSon(id) {
  const perso = sonsPerso[id];
  if (perso?.length) return perso[Math.floor(Math.random() * perso.length)];
  const n = Math.floor(Math.random() * (VARIANTES[id] ?? 1)) + 1;
  return `modules/${MOD}/sons/${id}${n > 1 ? `-${n}` : ""}.ogg`;
}

/** Ajoute un son à une séquence (entendu par tous). Renvoie 1 si ajouté. */
function ajouterSon(seq, id, delay = 0) {
  if (!id || !SONS[id] || !setting("sons")) return 0;
  const v = Number(setting("volumeSons"));
  const s = seq.sound().file(fichierSon(id)).volume(Number.isFinite(v) ? v : 0.6);
  if (delay) s.delay(delay);
  return 1;
}

/** API : joue un effet du catalogue sur un jeton, avec un son (ex. FLEffets.surJeton("Magie.explosion", jeton, "feu")). */
export function surJeton(fx, jeton, son = null) {
  if (!jeton || !game.modules.get("sequencer")?.active || !canvas?.ready) return;
  return play({ source: jeton, targets: [jeton], recipe: { isSpell: true, cast: null, son, steps: [traduire({ kind: "target", fx })] } });
}

/** API : joue un son pour toute la table (ex. FLEffets.son("parade")). */
export function jouerSon(id) {
  if (!game.modules.get("sequencer")?.active) return;
  const seq = new Sequence({ moduleName: MOD });
  if (ajouterSon(seq, id)) return seq.play();
}

/** Fenêtre « Écouter les sons » (réglages du module). */
class FenetreSons extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-effets-sons", window: { title: "Forbidden Lands – Sons", icon: "fa-solid fa-volume-high" }, position: { width: 460, height: 620 } };
  async _renderHTML() {
    const lignes = Object.entries(SONS).map(([id, label]) => `<li>
      <button type="button" data-son="${id}" title="Écouter"><i class="fa-solid fa-play"></i></button>
      <span class="nom">${esc(label)}</span><code>${id}</code>${sonsPerso[id] ? `<em title="Vos fichiers">perso (${sonsPerso[id].length})</em>` : (VARIANTES[id] ?? 1) > 1 ? `<small>${VARIANTES[id]} versions</small>` : ""}</li>`).join("");
    return `<div class="fle-sons"><p class="hint">Pour remplacer un son, mettez dans votre dossier de sons un fichier qui porte ce nom
      (par exemple <code>lame.mp3</code>, ou plusieurs versions : <code>lame-1.mp3</code>, <code>lame-2.mp3</code>…), puis choisissez ce dossier dans les réglages.
      Le bouton ▶ ne joue le son que pour vous, et tire une version au hasard à chaque clic.</p><ul>${lignes}</ul></div>`;
  }
  _replaceHTML(html, content) {
    content.innerHTML = html;
    content.querySelectorAll("[data-son]").forEach((b) => b.addEventListener("click", () => {
      const v = Number(setting("volumeSons"));
      foundry.audio.AudioHelper.play({ src: fichierSon(b.dataset.son), volume: Number.isFinite(v) ? v : 0.6, loop: false }, false);
    }));
  }
}

/**
 * Avec fl-combat : la défense déjà lancée arrête-t-elle complètement cette attaque ?
 * Renvoie "parade", "esquive" ou null.
 */
function defenseReussie(message, roll) {
  const fc = message.flags?.["fl-combat"];
  if (!fc?.fight || fc.role !== "attack") return null;
  const A = roll.successCount ?? 0;
  if (A <= 0) return null;
  const msgs = game.messages.contents;
  const def = msgs.filter((m) => m.flags?.["fl-combat"]?.fight === fc.fight && m.flags["fl-combat"].role === "defense").at(-1);
  const D = def?.rolls?.[0]?.successCount ?? 0;
  if (!def || D < A) return null;
  const carte = msgs.find((m) => m.flags?.["fl-combat"]?.card && m.flags["fl-combat"].id === fc.fight);
  const choix = String(carte?.flags["fl-combat"].defense?.choice ?? "");
  return choix.startsWith("dodge") ? "esquive" : "parade";
}

const has = (ref) => {
  const file = fileOf(ref);
  if (!file) return false;
  if (file.includes("/")) return true;
  try { return Sequencer.Database.entryExists(file); } catch { return false; }
};

/* -------------------------------------------- */
/*  Choix de l'animation                        */
/* -------------------------------------------- */

function schoolOf(item) {
  const forced = item.getFlag(MOD, "school");
  if (forced && SCHOOLS[forced]) return forced;
  const img = item.img ?? "";
  for (const [k, s] of Object.entries(SCHOOLS)) if (s.icon && img.includes(s.icon)) return k;
  return SPELL_INDEX.get(norm(item.name))?.school ?? "generic";
}

const elementOf = (name) => ELEMENTS.find((e) => e.re.test(name ?? "")) ?? null;

/**
 * Recette pour un objet (arme, attaque de monstre, sort) ou une attaque à mains nues (item = null).
 * Retour : { steps: [...], cast?, isSpell } ou null.
 */
export function resolveRecipe(item, { unarmed = false, type = null } = {}) {
  const override = item?.getFlag(MOD, "anim");
  if (override?.kind === "none") return null;
  let recipe;

  if (!item) {
    if (!unarmed) return null;
    recipe = { steps: [{ kind: "melee", fx: DEFAULTS.unarmed, wait: -600 }, { kind: "oriente", fx: "Combat.choc", onHit: true, impact: true }].map((s) => traduire(s)) };
  } else if (item.type === "spell") {
    const school = schoolOf(item);
    const known = SPELL_INDEX.get(norm(item.name));
    recipe = { isSpell: true, school, cast: SCHOOLS[school].cast, steps: etapesSort(known, school) };
  } else {
    recipe = { steps: sansDoublon(weaponSteps(item, type).map((s) => traduire(s))) };
  }

  if (override?.fx || (override?.kind && override.kind !== "auto")) {
    const main = recipe.steps.find((s) => !s.onHit) ?? recipe.steps[0];
    const kind = override.kind && override.kind !== "auto" ? override.kind : main.kind;
    const fxRef = override.fx || main.fx;
    recipe.steps = [{ kind, fx: fxRef, wait: DIRECTIONAL.includes(kind) ? -500 : undefined }];
    if (!recipe.isSpell && DIRECTIONAL.includes(kind)) recipe.steps.push({ kind: "oriente", fx: impactDe(item, { type, distance: kind !== "melee" }), onHit: true, impact: true });
  }
  return recipe;
}

function weaponSteps(item, type = null) {
  const isMonster = item.type === "monsterAttack";
  const name = item.name ?? "";
  const el = elementOf(name);
  const category = item.system?.category ?? item.category;
  const breath = isMonster && /souffle|haleine|crach|breath|spit/i.test(name);
  const ranged = breath || category === "ranged" || (isMonster && /long|loin|distant|ranged/i.test(item.system?.range ?? ""));
  const table = isMonster ? CREATURE.concat(WEAPONS) : WEAPONS;
  const match = breath ? null : table.find((w) => w.re.test(name));
  const steps = [];
  // Attaque de peur : la vague part du monstre, l'effroi s'abat sur la cible
  if (isMonster && item.system?.damageType === "fear") return [
    { kind: "area", fx: "Combat.peur", wait: -700 }, { kind: "target", fx: "Ombre.peur", onHit: true }
  ];
  const impact = match?.impact ?? impactDe(item, { type, distance: ranged });
  const toucher = () => {
    steps.push({ kind: "oriente", fx: impact, onHit: true, impact: true });
    if (el?.impact) steps.push({ kind: "target", fx: el.impact, onHit: true });
    if (match?.sol) steps.push({ kind: "target", fx: match.sol, below: true, scale: 1.4, onHit: true });
    if (el?.linger) steps.push({ kind: "target", fx: el.linger, onHit: true, delay: 200 });
  };

  if (breath) {
    steps.push({ kind: "projectile", fx: el?.breath ?? "Feu.souffle", wait: -700 });
    steps.push({ kind: "target", fx: el?.impact ?? "Feu.impact", onHit: true });
    if (el?.linger) steps.push({ kind: "target", fx: el.linger, onHit: true, delay: 200 });
  } else if (ranged) {
    const bolt = el?.bolt ?? match?.ranged ?? DEFAULTS.ranged;
    const kind = el?.boltKind ?? (el ? null : match?.rangedKind) ?? "projectile";
    steps.push({ kind, fx: bolt, wait: kind === "orb" ? -50 : -500, scale: el ? undefined : match?.rangedScale, speed: el ? undefined : match?.speed });
    toucher();
  } else if (match?.frappe) {
    // l'effet est déjà le coup lui-même (mâchoires, tentacule, dard…)
    steps.push({ kind: "oriente", fx: match.frappe, scale: match.frappeScale, wait: -450 });
    if (match.sol) steps.push({ kind: "target", fx: match.sol, below: true, scale: 1.2, onHit: true });
    if (el?.impact) steps.push({ kind: "target", fx: el.impact, onHit: true });
    if (el?.linger) steps.push({ kind: "target", fx: el.linger, onHit: true, delay: 200 });
  } else {
    const lame = /^Arme\.(epee|fauchon|cimeterre|rapiere|glaive)/.test(match?.melee ?? ""); // une lame de feu frappe en flammes
    const melee = (lame ? el?.melee : null) ?? match?.melee ?? el?.melee ?? (isMonster ? DEFAULTS.creature : DEFAULTS.melee);
    steps.push({ kind: "melee", fx: melee, wait: -650 });
    toucher();
  }
  return steps;
}

/* -------------------------------------------- */
/*  Lecture des jets du système                 */
/* -------------------------------------------- */

function resolveActor(o, speaker) {
  if (o?.sceneId && o?.tokenId) return game.scenes.get(o.sceneId)?.tokens.get(o.tokenId)?.actor ?? null;
  if (o?.actorId) return game.actors.get(o.actorId) ?? null;
  return ChatMessage.getSpeakerActor?.(speaker) ?? null;
}

function sourceToken(actor, o) {
  if (o?.tokenId) {
    const t = canvas.tokens?.get(o.tokenId);
    if (t) return t;
  }
  return actor?.getActiveTokens?.()[0] ?? canvas.tokens?.controlled[0] ?? null;
}

const derniersJets = new Map(); // acteur + nom du jet -> succès du dernier jet

/** La carte de fl-combat à laquelle ce jet est relié (ses drapeaux), ou null. */
function carteCombat(message) {
  const id = message.flags?.["fl-combat"]?.fight;
  return id ? game.messages.contents.find((m) => m.flags?.["fl-combat"]?.card && m.flags["fl-combat"].id === id)?.flags["fl-combat"] ?? null : null;
}
/** Succès de l'attaque, moins ceux de la défense s'il y en a une. */
function succesNets(message, roll) {
  const id = message.flags?.["fl-combat"]?.fight;
  const def = id ? game.messages.contents.filter((m) => m.flags?.["fl-combat"]?.fight === id && m.flags["fl-combat"].role === "defense").at(-1) : null;
  return Math.max(0, (roll.successCount ?? 0) - (def?.rolls?.[0]?.successCount ?? 0));
}
function pareAuBouclier(message) {
  const c = carteCombat(message), id = String(c?.defense?.choice ?? "").match(/^parry:(.+)$/)?.[1];
  const cible = [...game.user.targets][0]?.actor, i = id && cible?.items.get(id);
  return !!i && (i.system?.part === "shield" || !!i.system?.features?.shield);
}

/** Bousculer, désarmer, esquiver, courir… : une animation quand le jet réussit. */
async function jouerAction(message, roll, o) {
  const a = ACTIONS[o.mishapType];
  if (!a || !setting("actions") || !((roll.successCount ?? 0) > 0)) return;
  if (message.flags?.["fl-combat"]?.role === "defense") return; // la défense s'anime avec l'attaque
  const source = sourceToken(resolveActor(o, message.speaker), o);
  const cibles = a.cible ? [...game.user.targets] : [source].filter(Boolean);
  if (!source || !cibles.length) return;
  const seq = new Sequence({ moduleName: MOD });
  let n = ajouterSon(seq, a.son);
  const step = traduire({ kind: a.cible ? "oriente" : "target", fx: a.cible ?? a.soi });
  if (has(step.fx)) n += addStep(seq, step, { source, targets: cibles, hit: true, isAttack: false, main: false, scale: Number(setting("scale")) || 1 });
  if (n) return seq.play();
}

const recetteTalent = (t) => ({ isSpell: true, cast: null, son: t.son, steps: t.steps.map((s) => traduire(s)) });

/** Le d12 d'Atout : éclat doré s'il réussit ; l'ombre s'il échoue (l'Atout est alors perdu). */
async function jouerAtout(message, roll, o) {
  const source = setting("talents") && sourceToken(resolveActor(o, message.speaker), o);
  // le d12 réussit à partir de 6 (le système ne compte pas toujours ce dé comme un dé de succès)
  const ok = (roll.successCount ?? 0) > 0 || (roll.dice ?? []).some((x) => x.faces === 12 && x.results?.some((r) => r.result >= 6));
  if (source) return play({ source, recipe: recetteTalent(ok ? ATOUT.reussi : ATOUT.perdu) });
}

// Un talent envoyé dans le tchat (fiche ou barre d'actions) : le système accroche l'objet au message juste après l'avoir créé.
Hooks.on("updateChatMessage", (message, changes, options, userId) => {
  try {
    if (userId !== game.user.id || !setting("talents") || !game.modules.get("sequencer")?.active || !canvas?.ready) return;
    const d = foundry.utils.getProperty(changes, "flags.forbidden-lands.itemData");
    if (!d || !["talent", "monsterTalent"].includes(d.type)) return;
    const t = sceneTalent(d.name) ?? (d.type === "talent" ? TALENT_DEFAUT : null);
    if (!t) return;
    const porte = (a) => !!a?.items?.get(d._id);
    const source = canvas.tokens.controlled.find((x) => porte(x.actor)) ?? canvas.tokens.placeables.find((x) => x.actor?.isOwner && porte(x.actor));
    if (source) play({ source, targets: [...game.user.targets], recipe: recetteTalent(t) });
  } catch (err) { console.error("fl-effets |", err); }
});

Hooks.on("createChatMessage", async (message) => {
  try {
    if (!(message.isAuthor ?? message.author?.id === game.user.id)) return;
    if (!game.modules.get("sequencer")?.active || !canvas?.ready) return;
    const roll = message.rolls?.[0];
    const o = roll?.options;
    if (!o) return;
    // Un jet poussé ne rejoue pas l'animation… sauf s'il transforme un échec en réussite : le premier coup était parti à côté.
    const cle = `${o.actorId}|${o.name}`, succ = roll.successCount ?? 0, avant = derniersJets.get(cle);
    derniersJets.set(cle, succ);
    if (roll.pushed && !setting("pushes") && !(succ > 0 && avant === 0)) return;

    if (o.name === game.i18n.localize("BIO.PRIDE") && !o.itemId) return await jouerAtout(message, roll, o);
    const isSpell = o.type === "spell";
    const isAttack = !!o.isAttack || (o.damage && !isSpell);
    if (!isSpell && !isAttack) return await jouerAction(message, roll, o);

    const actor = resolveActor(o, message.speaker);
    if (!actor) return;
    const itemId = Array.isArray(o.itemId) ? null : o.itemId;
    const item = itemId ? actor.items.get(itemId) : null;

    if (isSpell && !setting("spells")) return;
    if (isAttack && item?.type === "monsterAttack" && !setting("monsters")) return;
    if (isAttack && item?.type !== "monsterAttack" && !setting("weapons")) return;

    // Un sort prend toujours effet (un 1 ou le hasard = incident magique) ; une attaque touche avec au moins un succès,
    // sauf si la défense (fl-combat) l'a entièrement arrêtée.
    const bloque = isSpell ? null : defenseReussie(message, roll);
    const hit = isSpell ? true : (roll.successCount ?? 0) > 0 && !bloque;
    const mishap = isSpell && !!roll.isMishap;

    await play({ item, source: sourceToken(actor, o), targets: [...game.user.targets], hit, mishap, unarmed: isAttack && !item, bloque,
      net: isSpell ? 0 : succesNets(message, roll), type: carteCombat(message)?.type ?? null, bouclier: bloque === "parade" && pareAuBouclier(message) });
  } catch (err) {
    console.error("fl-effets |", err);
  }
});

/* -------------------------------------------- */
/*  Construction de la séquence                 */
/* -------------------------------------------- */

async function play({ item, source, targets = [], hit = true, mishap = false, unarmed = false, recipe = null, bloque = null, net = 1, type = null, bouclier = false }) {
  recipe ??= resolveRecipe(item, { unarmed, type });
  if (!recipe || !source) return;
  const scale = Number(setting("scale")) || 1;
  const seq = new Sequence({ moduleName: MOD });
  let count = 0;
  const sons = sonsPour(item, recipe);
  let departJoue = false, impactJoue = false;

  // Cercle d'incantation de l'école
  if (recipe.isSpell && setting("castCircle") && has(recipe.cast)) {
    count += ajouterSon(seq, "incantation");
    seq.effect().file(fileOf(recipe.cast)).atLocation(source).belowTokens().scaleToObject(2.4 * scale).fadeIn(250).fadeOut(500);
    seq.wait(800);
    count++;
  }

  let first = true;
  for (const step of recipe.steps) {
    if (!step.onHit && !departJoue) { departJoue = true; count += ajouterSon(seq, sons.depart, step.delay ?? 0); }
    if (step.onHit && !impactJoue) {
      impactJoue = true;
      if (hit && targets.length) count += ajouterSon(seq, sons.impact);
      else if (bloque === "parade" && targets.length) count += ajouterSon(seq, "parade");
    }
    if (step.onHit && (!hit || (!setting("hitImpact") && step.impact))) continue;
    if (!has(step.fx)) {
      console.warn(`fl-effets | effet introuvable : ${fileOf(step.fx)}`);
      continue;
    }
    // Sort sans cible : les effets « sur la cible » se jouent sur le lanceur (soin de soi, etc.)
    const tg = targets.length ? targets : recipe.isSpell && step.kind === "target" ? [source] : [];
    // plus il y a de succès, plus l'impact est grand
    const s2 = step.impact ? scale * Math.min(1.7, 1 + 0.15 * Math.max(0, net - 1)) : scale;
    count += addStep(seq, step, { source, targets: tg, hit, bloque, isAttack: !recipe.isSpell, main: first && [...DIRECTIONAL, "oriente"].includes(step.kind), scale: s2 });
    if (!step.onHit) first = false;
  }

  if (!recipe.isSpell) count += suitesDuCoup(seq, { source, targets, hit, bloque, bouclier, net, scale });

  // Incident magique : contrecoup rouge sur le lanceur
  if (mishap) {
    seq.wait(300);
    count += ajouterSon(seq, "incident");
  }
  if (mishap) {
    const rate = traduire({ kind: "self", fx: DEFAULTS.mishap });
    if (has(rate.fx)) count += addStep(seq, rate, { source, targets: [], hit: true, isAttack: false, main: false, scale });
  }
  if (count) return seq.play();
}

const visible = (t) => !t.document?.hidden;

/** Après le coup : la cible encaisse, pare ou esquive ; un coup puissant est souligné. */
function suitesDuCoup(seq, { source, targets, hit, bloque, bouclier, net, scale }) {
  let n = 0;
  if (bloque && setting("defenses")) {
    if (bloque === "esquive") for (const t of targets) {
      seq.effect().file(fileOf("Combat.esquive")).atLocation(t).scaleToObject(taille("Combat.esquive") * scale).fadeOut(200);
      if (visible(t)) seq.effect().copySprite(t).atLocation(t).opacity(0.45).animateProperty("sprite", "position.x", { from: 0, to: 0.55, duration: 260, ease: "easeOutCubic", gridUnits: true }).duration(420).fadeOut(220);
      n += 2;
    } else n += addStep(seq, { kind: "oriente", fx: bouclier ? "Combat.bois" : "Combat.parade" }, { source, targets, hit: true, isAttack: false, main: false, scale });
    return n;
  }
  if (!hit || !targets.length) return n;
  // la cible accuse le coup : un éclair rouge et une secousse
  if (setting("hitImpact")) for (const t of targets) if (visible(t)) {
    seq.effect().copySprite(t).atLocation(t).tint("#b01515").opacity(0.55)
      .loopProperty("sprite", "position.x", { from: -0.05, to: 0.05, duration: 45, pingPong: true, gridUnits: true }).duration(280).fadeOut(130);
    n++;
  }
  if (net >= 3 && setting("puissants")) {
    for (const t of targets) seq.effect().file(fileOf("Combat.lignes")).atLocation(t).scaleToObject(taille("Combat.lignes") * scale);
    if (setting("tremble")) seq.canvasPan().shake({ duration: 260, strength: Math.min(14, 4 + 2 * net), frequency: 12, fadeOutDuration: 160, rotation: false });
    n++;
  }
  return n;
}

// L'armure a tout arrêté (fl-combat le sait après avoir lancé ses dés) : c'est le poste du MJ qui joue l'effet.
const armuresVues = new Set();
Hooks.on("updateChatMessage", (message, changes) => {
  try {
    if (!game.users.activeGM?.isSelf || !changes.flags?.["fl-combat"]?.resolved) return;
    const f = message.flags?.["fl-combat"];
    if (f?.card !== "attack" || f.dealt || !(f.armor?.six > 0) || armuresVues.has(f.id)) return;
    armuresVues.add(f.id);
    if (!setting("defenses") || !game.modules.get("sequencer")?.active || !canvas?.ready) return;
    const t = canvas.tokens?.placeables.find((x) => x.document?.uuid === f.target?.uuid);
    if (!t) return;
    const seq = new Sequence({ moduleName: MOD });
    ajouterSon(seq, "parade");
    seq.effect().file(fileOf("Combat.armure")).atLocation(t).scaleToObject(taille("Combat.armure") * (Number(setting("scale")) || 1));
    seq.play();
  } catch (err) { console.error("fl-effets |", err); }
});

/** Largeur d'un effet sur un jeton (en jetons) : sa taille propre, ou la taille habituelle du pack. */
function taille(ref, defaut, facteur = 1) {
  const t = TAILLES[ref] ?? TAILLES[String(ref).split(".")[0]];
  return t ? t * Math.min(1.5, Math.max(0.7, facteur)) : defaut * facteur;
}

/** Ajoute une étape à la séquence ; renvoie le nombre d'effets ajoutés. */
function addStep(seq, step, { source, targets, hit, bloque = null, isAttack, main, scale }) {
  const s = (step.scale ?? 1) * scale;
  const sur = (defaut) => taille(step.fx, defaut, step.scale ?? 1) * scale;
  const file = fileOf(step.fx);
  const showMiss = isAttack && main && setting("missed") && bloque !== "parade"; // un coup paré arrive bien sur l'arme adverse
  const made = [];
  const base = (e) => {
    if (step.below) e.belowTokens();
    if (step.delay) e.delay(step.delay);
    if (BOUCLES.test(step.fx)) e.duration(DUREE_MAX);
    made.push(e);
    return e;
  };

  switch (step.kind) {
    case "self":
      base(seq.effect().file(file).atLocation(source).scaleToObject(sur(1.8)).fadeOut(500));
      break;
    case "area":
      base(seq.effect().file(file).atLocation(source).scaleToObject(4 * s).fadeIn(200).fadeOut(600));
      break;
    case "target":
      for (const t of targets) base(seq.effect().file(file).atLocation(t).scaleToObject(sur(1.6)).fadeOut(500));
      break;
    case "oriente": // dessiné avec l'attaquant à droite : on tourne l'image vers lui
      for (const t of targets) {
        const e = base(seq.effect().file(file).atLocation(t).scaleToObject(sur(1.6)).fadeOut(150));
        if (t !== source) e.rotateTowards(source).anchor({ x: 0.5, y: 0.5 });
        if (showMiss) e.missed(!hit);
      }
      break;
    case "beamback":
      for (const t of targets) base(seq.effect().file(file).atLocation(t).stretchTo(source));
      break;
    case "orb":
      for (const t of targets) {
        const e = base(seq.effect().file(file).atLocation(source).moveTowards(t, { ease: "easeInOutSine" }).moveSpeed(step.speed ?? 500)
          .scaleToObject((/^fl\./.test(file) && step.fx.includes(".orbe") ? 1.2 : 0.8) * s).fadeIn(100).fadeOut(150));
        if (showMiss) e.missed(!hit);
      }
      break;
    default: // melee, projectile, beam
      for (const t of targets) {
        const e = base(seq.effect().file(file).atLocation(source).stretchTo(t));
        if (showMiss) e.missed(!hit);
      }
  }
  if (made.length && step.wait != null) made[made.length - 1].waitUntilFinished(step.wait);
  return made.length;
}

/** API : joue l'animation d'un objet depuis le jeton sélectionné vers les cibles (pour tester). */
export async function playForItem(item, hit = true) {
  const source = canvas.tokens.controlled[0] ?? item?.actor?.getActiveTokens()[0];
  if (!source) return ui.notifications.warn("Sélectionnez un jeton.");
  return play({ item, source, targets: [...game.user.targets], hit, net: 3 });
}

/* -------------------------------------------- */
/*  Bouton « Animation » sur la fiche d'objet   */
/* -------------------------------------------- */

const ANIMATED_TYPES = ["weapon", "spell", "monsterAttack"];

function fxOptions(selected) {
  const groups = {};
  for (const [id, f] of Object.entries(FX)) (groups[f.group] ??= []).push([id, f.label]);
  return Object.entries(groups).map(([g, list]) =>
    `<optgroup label="${esc(g)}">${list.map(([id, label]) => `<option value="${id}" ${id === selected ? "selected" : ""}>${esc(label)}</option>`).join("")}</optgroup>`).join("");
}

function describe(recipe) {
  if (!recipe) return "aucune";
  return recipe.steps.filter((s) => !s.onHit).map((s) => FX[s.fx]?.label ?? "effet personnalisé").join(" → ");
}

async function openAnimationDialog(item) {
  const ov = item.getFlag(MOD, "anim") ?? {};
  const isSpell = item.type === "spell";
  const known = FX[ov.fx] ? ov.fx : "";
  const custom = ov.fx && !FX[ov.fx] ? ov.fx : "";
  const kindOpts = Object.entries(KINDS).map(([k, l]) => `<option value="${k}" ${k === (ov.kind ?? "auto") ? "selected" : ""}>${l}</option>`).join("");
  const schoolOpts = isSpell
    ? `<div class="form-group"><label>École</label><select name="school"><option value="">Automatique</option>${Object.entries(SCHOOLS).filter(([k]) => k !== "generic")
      .map(([k, sc]) => `<option value="${k}" ${item.getFlag(MOD, "school") === k ? "selected" : ""}>${sc.label}</option>`).join("")}</select></div>`
    : "";
  const content = `
    <div class="fle-dialog">
      <p class="hint">Animation actuelle : <strong>${esc(describe(resolveRecipe(item)))}</strong></p>
      ${schoolOpts}
      <div class="form-group"><label>Effet</label><select name="fx"><option value="">Automatique</option>${fxOptions(known)}</select></div>
      <div class="form-group"><label>Type</label><select name="kind">${kindOpts}</select></div>
      <details ${custom ? "open" : ""}><summary>Avancé</summary>
        <div class="form-group"><label>Chemin</label><input type="text" name="custom" value="${esc(custom)}" placeholder="chemin d'un effet de la base Sequencer"></div>
      </details>
      <p class="hint">Choisir un effet remplace l'animation automatique par cet effet seul.
      Pour tester : sélectionnez un jeton, ciblez-en un autre, puis « Tester ».</p>
    </div>`;
  const { DialogV2 } = foundry.applications.api;
  const read = (btn) => {
    const f = btn.form.elements;
    return { kind: f.kind.value, fx: f.custom.value.trim() || f.fx.value, school: f.school?.value ?? null };
  };
  const result = await DialogV2.wait({
    window: { title: `Animation : ${item.name}`, icon: "fa-solid fa-wand-sparkles" },
    position: { width: 500 },
    content,
    buttons: [
      { action: "test", icon: "fa-solid fa-play", label: "Tester", callback: async (ev, btn) => {
        const d = read(btn);
        const source = canvas.tokens.controlled[0] ?? item.actor?.getActiveTokens()[0];
        if (!source) { ui.notifications.warn("Sélectionnez un jeton."); return "test"; }
        // recette temporaire (sans enregistrer)
        const fake = { ...item, name: item.name, type: item.type, img: item.img, system: item.system,
          getFlag: (m, k) => (k === "anim" ? { kind: d.kind, fx: d.fx } : k === "school" ? d.school : item.getFlag(m, k)) };
        await play({ item: fake, source, targets: [...game.user.targets], hit: true, recipe: d.kind === "none" ? null : resolveRecipe(fake) });
        return "test";
      } },
      { action: "save", icon: "fa-solid fa-floppy-disk", label: "Enregistrer", default: true, callback: (ev, btn) => ({ save: read(btn) }) },
      { action: "reset", icon: "fa-solid fa-rotate-left", label: "Automatique", callback: () => ({ reset: true }) }
    ],
    rejectClose: false
  });
  if (result === "test") return openAnimationDialog(item);
  if (result?.reset) {
    await item.unsetFlag(MOD, "anim");
    await item.unsetFlag(MOD, "school");
    return ui.notifications.info(`${item.name} : animation automatique.`);
  }
  if (result?.save) {
    const { kind, fx, school } = result.save;
    if (kind === "auto" && !fx) await item.unsetFlag(MOD, "anim");
    else await item.setFlag(MOD, "anim", { kind, fx });
    if (school !== null) school ? await item.setFlag(MOD, "school", school) : await item.unsetFlag(MOD, "school");
    ui.notifications.info(`${item.name} : animation enregistrée.`);
  }
}

function addHeaderButton(sheet, buttons) {
  const item = sheet.item ?? sheet.document;
  if (!item || !ANIMATED_TYPES.includes(item.type) || !item.isOwner) return;
  if (buttons.some((b) => b.class === "fl-effets-anim")) return;
  buttons.unshift({ label: "Animation", class: "fl-effets-anim", icon: "fas fa-wand-sparkles", onclick: () => openAnimationDialog(item) });
}
Hooks.on("getItemSheetHeaderButtons", addHeaderButton);

/* -------------------------------------------- */
/*  Sang et dégâts                              */
/* -------------------------------------------- */

const ATTRS = ["strength", "agility", "wits", "empathy"];
let lastPushAt = 0;

// Repère le clic sur « Pousser » dans le tchat pour reconnaître les dégâts dus à un jet poussé.
document.addEventListener("click", (ev) => {
  if (ev.target?.closest?.(".fbl-button.push")) lastPushAt = Date.now();
}, true);

Hooks.on("preUpdateActor", (actor, changes, options) => {
  if (!ATTRS.some((a) => foundry.utils.hasProperty(changes, `system.attribute.${a}.value`))) return;
  options.flEffetsPrev = Object.fromEntries(ATTRS.map((a) => [a, actor.system?.attribute?.[a]?.value ?? null]));
  options.flEffetsPush = Date.now() - lastPushAt < 4000;
});

Hooks.on("updateActor", (actor, changes, options, userId) => {
  try {
    if (userId !== game.user.id || !options.flEffetsPrev) return;
    if (!game.modules.get("sequencer")?.active || !canvas?.ready) return;
    if (options.flEffetsPush && !setting("pushBlood")) return;
    const token = actor.getActiveTokens?.()[0];
    if (!token) return;
    const scale = Number(setting("scale")) || 1;
    const seq = new Sequence({ moduleName: MOD });
    let any = false;
    const SON_PERTE = { strength: "sang", agility: "sang", wits: "esprit", empathy: "peur" };
    let sonPerte = null;
    for (const a of ATTRS) {
      const before = options.flEffetsPrev[a];
      const after = actor.system?.attribute?.[a]?.value;
      if (before == null || after == null || after >= before) continue;
      const physical = a === "strength" || a === "agility";
      if (after === 0) sonPerte = "brise";
      else sonPerte ??= SON_PERTE[a];
      if (physical ? !setting("blood") : !setting("mindDamage")) continue;
      const loss = before - after;
      const size = Math.min(1 + 0.25 * (loss - 1), 2) * scale;
      for (const ref of new Set(DAMAGE[a].map((fx) => traduire({ kind: "self", fx }).fx))) {
        if (!has(ref)) continue;
        const e = seq.effect().file(fileOf(ref)).atLocation(token).scaleToObject((TAILLES[ref] ? taille(ref) * 0.85 : physical ? 1.3 : 1.1) * size).fadeOut(500);
        if (physical) e.randomRotation();
        any = true;
      }
      if (after === 0 && physical && has(DAMAGE.broken)) {
        seq.effect().file(fileOf(DAMAGE.broken)).atLocation(token).belowTokens().scaleToObject(2 * scale).randomRotation().fadeOut(2500);
        any = true;
      }
      if (after === 0) {
        // Brisé : un crâne pour un personnage, la fumée noire pour un monstre ou un PNJ ; l'effroi si c'est l'Esprit ou l'Empathie
        const ennemi = actor.type === "monster" || actor.system?.subtype?.type === "npc";
        const ref = !physical ? "Combat.peur" : ennemi ? "Combat.mort" : "Combat.crane";
        seq.effect().file(fileOf(ref)).atLocation(token).scaleToObject(taille(ref) * scale).delay(250).fadeOut(200);
        if (physical && actor.type === "monster" && setting("puissants") && setting("tremble")) seq.canvasPan().shake({ duration: 450, strength: 12, frequency: 10, fadeOutDuration: 300, rotation: false });
        any = true;
      }
    }
    if (ajouterSon(seq, sonPerte)) any = true;
    if (any) seq.play();
  } catch (err) {
    console.error("fl-effets |", err);
  }
});
