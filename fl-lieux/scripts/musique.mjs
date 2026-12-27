/**
 * Musiques d'ambiance par humeur (calme, exploration, discussion, combat…), jouées sur l'ordinateur du MJ
 * (ou pour toute la table, selon le réglage « Qui entend »).
 *
 * Les morceaux viennent d'un dossier des données Foundry choisi par le MJ (par exemple la bande originale
 * officielle de Forbidden Lands, que l'on ne peut pas distribuer avec le module), plus les musiques de combat
 * libres de droits fournies avec le module.
 */

const MOD = "fl-lieux";

/** Les humeurs proposées. */
export const HUMEURS = [
  { id: "calme", label: "Calme", icon: "fa-leaf" },
  { id: "exploration", label: "Exploration", icon: "fa-compass" },
  { id: "voyage", label: "Voyage", icon: "fa-person-hiking" },
  { id: "discussion", label: "Discussion", icon: "fa-comments" },
  { id: "enquete", label: "Enquête", icon: "fa-magnifying-glass" },
  { id: "mystere", label: "Mystère", icon: "fa-eye" },
  { id: "tension", label: "Tension", icon: "fa-heart-pulse" },
  { id: "combat", label: "Combat", icon: "fa-khanda" },
  { id: "tristesse", label: "Tristesse", icon: "fa-feather" }
];

/**
 * Humeur proposée pour les morceaux de la bande originale officielle, d'après leur titre seulement
 * (réglage maison : le MJ peut changer l'humeur de chaque morceau dans la fenêtre).
 */
const DEVINE = [
  [/iron.?dogs|blood.?in.?the.?mud|battle|bataille|combat|fight|boss/i, "combat"],
  [/dwarven.?council|council|conseil|tavern|taverne|inn|feast|festin/i, "discussion"],
  [/ravens?.?lament|lament|complainte|deuil|sorrow/i, "tristesse"],
  [/ride.?into.?dawn|ravens?.?flight|journey|voyage|road/i, "voyage"],
  [/dark.?woods|blood.?mist|dread|tension|danger/i, "tension"],
  [/investigat|detective|enqu[eê]te|enigm|puzzle/i, "enquete"],
  [/stillmist|mist|brume|mystery|myst/i, "mystere"],
  [/druids?.?cove|stonegarden|calm|calme|peace/i, "calme"],
  [/forbb?idden.?lands|theme|explor/i, "exploration"]
];
const devine = (nom) => {
  // musiques libres du module fl-lieux-musique-libre : « humeur--titre.ogg »
  const pre = nom.split("/").pop().match(/^([a-z]+)--/)?.[1];
  if (pre && HUMEURS.some((h) => h.id === pre)) return pre;
  return DEVINE.find(([re]) => re.test(nom))?.[1] ?? "exploration";
};

/** Musiques de combat libres de droits fournies avec le module. */
const COMBATS_MODULE = [0, 1, 2, 3, 4].map((i) => `modules/${MOD}/assets/sons/combat_${i}.ogg`);

const titre = (path) => decodeURIComponent(path.split("/").pop()).replace(/\.(ogg|mp3|wav|webm|m4a|flac|opus)$/i, "").replace(/^[a-z]+--/, "")
  .replace(/^\d+[-_ .]*/, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

let morceaux = [];     // { path, titre, humeur, officiel }
let courant = null;    // { sound, path, humeur }
let humeurActive = null;
let derniers = [];
const listeners = new Set();
export const onMusique = (f) => listeners.add(f);
const prevenir = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });

const reglage = (k, d) => { try { return game.settings.get(MOD, k) ?? d; } catch { return d; } };
const volume = () => Math.max(0, Math.min(1, Number(reglage("musiqueVolume", 50)) / 100));
const pourTous = () => reglage("ecoute", "mj") === "tous";

/** Lit le dossier de musique choisi par le MJ. */
/** Module privé du MJ contenant sa musique (jamais publié), utilisé si aucun dossier n'est choisi. */
const DOSSIER_PRIVE = "modules/fl-lieux-musique/musique";
const dossierMusique = () => String(reglage("musiqueDossier", "")).trim() || (game.modules?.get("fl-lieux-musique")?.active ? DOSSIER_PRIVE : "");

export async function indexer() {
  const dossier = dossierMusique();
  const tags = reglage("musiqueTags", {}) ?? {};
  const liste = [];
  const FPc = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  // Tous les modules de musiques libres activés : fl-lieux-musique-libre, fl-lieux-musique-libre-2, -3…
  const libres = reglage("musiqueLibre", true) ? [...(game.modules?.values?.() ?? [])].filter((m) => /^fl-lieux-musique-libre(-\d+)?$/.test(m.id) && m.active) : [];
  for (const m of libres) {
    try {
      const res = await FPc.browse("data", `modules/${m.id}/musique`);
      for (const f of (res.files ?? []).filter((f) => /\.ogg$/i.test(f)).sort())
        liste.push({ path: f, titre: titre(f), humeur: tags[f] ?? devine(decodeURIComponent(f)), officiel: false });
    } catch (e) { console.warn(`fl-lieux | musiques libres introuvables (${m.id})`, e); }
  }
  if (dossier) {
    try {
      const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
      const res = await FP.browse("data", dossier);
      for (const f of (res.files ?? []).filter((f) => /\.(ogg|mp3|wav|webm|m4a|flac|opus)$/i.test(f)).sort())
        liste.push({ path: f, titre: titre(f), humeur: tags[f] ?? devine(decodeURIComponent(f)), officiel: true });
    } catch (e) {
      console.warn("fl-lieux | dossier de musique illisible :", dossier, e);
      ui.notifications?.warn(`Ambiances : le dossier de musique « ${dossier} » est introuvable dans vos données Foundry.`);
    }
  }
  if (reglage("musiqueCombatModule", true))
    COMBATS_MODULE.forEach((path, i) => liste.push({ path, titre: `Combat libre ${i + 1}`, humeur: tags[path] ?? "combat", officiel: false }));
  morceaux = liste;
  prevenir();
  return morceaux;
}

export const etat = () => ({
  humeur: humeurActive,
  titre: courant ? (morceaux.find((m) => m.path === courant.path)?.titre ?? titre(courant.path)) : null,
  morceaux: morceaux.map((m) => ({ ...m, joue: courant?.path === m.path })),
  parHumeur: Object.fromEntries(HUMEURS.map((h) => [h.id, morceaux.filter((m) => m.humeur === h.id).length])),
  dossier: dossierMusique(),
  libre: game.modules?.get("fl-lieux-musique-libre") ? (game.modules.get("fl-lieux-musique-libre").active ? "actif" : "inactif") : "absent"
});

/** Choisit un morceau de l'humeur, sans rejouer les derniers entendus. */
function choisir(humeur) {
  const pool = morceaux.filter((m) => m.humeur === humeur);
  if (!pool.length) return null;
  const frais = pool.filter((m) => !derniers.includes(m.path) && m.path !== courant?.path);
  const p = (frais.length ? frais : pool.filter((m) => m.path !== courant?.path).length ? pool.filter((m) => m.path !== courant?.path) : pool);
  return p[Math.floor(Math.random() * p.length)];
}

async function eteindre(c, ms = 2500) {
  if (!c?.sound) return;
  try { await c.sound.fade?.(0, { duration: ms }); } catch { /* déjà arrêté */ }
  setTimeout(() => { try { c.sound.stop?.(); } catch { /* rien */ } }, ms + 50);
}

/** Joue une humeur (ou un morceau précis), en fondu enchaîné. */
export async function jouer(humeur, path = null) {
  if (!game.user.isGM) return;
  if (!morceaux.length) await indexer();
  const m = path ? morceaux.find((x) => x.path === path) : choisir(humeur);
  if (!m) {
    const h = HUMEURS.find((x) => x.id === humeur);
    if (!dossierMusique())
      ui.notifications.warn(`Aucune musique « ${h?.label ?? humeur} » : vous n'avez pas encore choisi de dossier de musique. Cliquez sur « Choisir le dossier de musique… » dans la fenêtre des ambiances.`, { permanent: false });
    else ui.notifications.warn(`Aucune musique « ${h?.label ?? humeur} » dans votre dossier. Ouvrez la liste des morceaux pour donner cette humeur à l'un d'eux.`);
    return;
  }
  humeurActive = m.humeur;
  const ancien = courant;
  derniers = [m.path, ...derniers].slice(0, 3);
  if (pourTous()) game.socket.emit(`module.${MOD}`, { t: "musique", path: m.path });
  const sound = await foundry.audio.AudioHelper.play({ src: m.path, volume: 0, loop: false, channel: "music" }, false);
  const moi = { sound, path: m.path, humeur: m.humeur };
  courant = moi;
  try { sound?.fade?.(volume(), { duration: 2500, from: 0 }); } catch { /* rien */ }
  // à la fin du morceau, un autre de la même humeur
  sound?.addEventListener?.("end", () => { if (courant === moi && humeurActive) jouer(humeurActive); });
  eteindre(ancien);
  prevenir();
}

export async function suivant() { if (humeurActive) return jouer(humeurActive); }

export async function arreter() {
  humeurActive = null;
  const c = courant; courant = null;
  if (pourTous()) game.socket.emit(`module.${MOD}`, { t: "musiqueStop" });
  await eteindre(c, 2000);
  prevenir();
}

/** Chez les joueurs (réglage « Toute la table ») : même morceau, même fondu ; le curseur « Musique » de Foundry règle leur volume. */
let recu = 0;
export async function recevoir(d) {
  // un joueur vient d'arriver : le MJ lui dit quel morceau joue en ce moment
  if (d?.t === "musiqueOu") {
    if (game.user.isGM && courant?.path && humeurActive && pourTous()) game.socket.emit(`module.${MOD}`, { t: "musique", path: courant.path, pour: d.de });
    return;
  }
  if (d?.t !== "musique" && d?.t !== "musiqueStop") return;
  if (d.pour && d.pour !== game.user.id) return;
  const n = ++recu, ancien = courant;
  courant = null;
  eteindre(ancien);
  if (d.t === "musiqueStop") return;
  const sound = await foundry.audio.AudioHelper.play({ src: d.path, volume: 0, loop: false, channel: "music" }, false);
  if (n !== recu) { try { sound?.stop?.(); } catch { /* rien */ } return; } // arrêtée ou changée pendant le chargement
  courant = { sound, path: d.path };
  try { sound?.fade?.(volume(), { duration: 2500, from: 0 }); } catch { /* rien */ }
}

/** À la connexion d'un joueur : demander ce qui joue (réglage « Toute la table »). */
export function demander() { if (!game.user.isGM && pourTous()) game.socket.emit(`module.${MOD}`, { t: "musiqueOu", de: game.user.id }); }

export function regleVolume() { try { courant?.sound?.fade?.(volume(), { duration: 300 }); } catch { /* rien */ } }

export async function changerHumeur(path, humeur) {
  const tags = { ...(reglage("musiqueTags", {}) ?? {}) };
  tags[path] = humeur;
  await game.settings.set(MOD, "musiqueTags", tags);
  const m = morceaux.find((x) => x.path === path); if (m) m.humeur = humeur;
  prevenir();
}

export function enregistrerReglages(onChange) {
  game.settings.register(MOD, "musiqueDossier", { name: "Dossier de musique", hint: "Dossier de vos données Foundry contenant vos musiques (par exemple la bande originale de Forbidden Lands). Les morceaux sont rangés par humeur d'après leur titre ; vous pouvez changer l'humeur de chacun dans la fenêtre des ambiances.", scope: "world", config: true, type: String, default: "", filePicker: "folder", onChange: () => indexer().then(onChange) });
  game.settings.register(MOD, "musiqueVolume", { name: "Volume de la musique (%)", scope: "client", config: false, type: Number, default: 50, onChange: () => { regleVolume(); onChange(); } });
  game.settings.register(MOD, "musiqueCombatModule", { name: "Ajouter les musiques de combat du module", hint: "Cinq musiques de combat libres de droits, en plus de celles de votre dossier.", scope: "world", config: true, type: Boolean, default: true, onChange: () => indexer().then(onChange) });
  game.settings.register(MOD, "musiqueLibre", { name: "Ajouter les musiques libres de droits", hint: "Si les modules « Musiques libres » sont activés : leurs morceaux (CC0) s'ajoutent à ceux de votre dossier.", scope: "world", config: true, type: Boolean, default: true, onChange: () => indexer().then(onChange) });
  game.settings.register(MOD, "musiqueTags", { scope: "world", config: false, type: Object, default: {} });
}
