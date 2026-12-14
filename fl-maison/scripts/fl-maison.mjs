// Forbidden Lands – La Maison
// Un onglet « Maison » dans la barre de gauche, qui regroupe les boutons de tous les modules maison installés.
const MOD = "fl-maison";
const actif = (id) => !!game.modules.get(id)?.active;

/** [module, nom, icône, action, MJ seulement] — un bouton n'apparaît que si son module est activé. */
/** Recentre les tuiles sur le centre de la case (hexagone ou carré) la plus proche : les sélectionnées, sinon toutes. */
async function centrerTuiles() {
  if (!canvas?.scene) return ui.notifications.warn("Aucune scène affichée.");
  const tuiles = canvas.tiles.controlled.length ? canvas.tiles.controlled : canvas.tiles.placeables;
  const maj = tuiles.map((t) => {
    const d = t.document;
    const c = canvas.grid.getCenterPoint({ x: d.x + d.width / 2, y: d.y + d.height / 2 });
    return { _id: d.id, x: Math.round(c.x - d.width / 2), y: Math.round(c.y - d.height / 2) };
  });
  await canvas.scene.updateEmbeddedDocuments("Tile", maj);
  ui.notifications.info(`${maj.length} tuile(s) recentrée(s)${canvas.tiles.controlled.length ? "" : " (toutes celles de la scène)"}. Ctrl/Cmd+Z pour annuler.`);
}

const OUTILS = [
  ["fl-temps", "Le Temps des Contrées", "fa-solid fa-hourglass-half", () => globalThis.FLTemps?.togglePanel?.(), false, "Maj+T"],
  ["fl-temps", "L'Almanach", "fa-solid fa-book-atlas", () => globalThis.FLTemps?.showAlmanac?.()],
  [null, "Centrer les tuiles sur la grille", "fa-solid fa-crosshairs", () => centrerTuiles(), true],
  ["fl-toxicite", "Toxicité : poisons et maladies", "fa-solid fa-flask", () => globalThis.FLToxicite?.open?.()],
  ["fl-regles", "Rappel des règles", "fa-solid fa-scroll", () => globalThis.FLRegles?.open?.(), false, "Alt/⌥+R"],
  ["reforged-power-sorts-fr", "Sorts de Reforged Power", "fa-solid fa-wand-sparkles", () => game.packs.get("reforged-power-sorts-fr.sorts-reforged-power")?.render(true)],
  ["reforged-power-sorts-fr", "Guide de la magie", "fa-solid fa-hat-wizard", () => game.packs.get("reforged-power-sorts-fr.guide-magie")?.render(true)],
  ["fl-savoir", "Ce que savent les PJ", "fa-solid fa-book-bookmark", () => globalThis.FLSavoir?.open?.(), false, "Alt/⌥+S"],
  ["fl-lieux", "Bruitages en un clic", "fa-solid fa-volume-high", () => globalThis.flLieux?.bruitages?.(), true, "Maj+B"],
  ["fl-lieux", "Ambiances et musique", "fa-solid fa-landmark", () => globalThis.flLieux?.open?.(), true, "Maj+L"],
  ["fl-campagne", "Suivi de campagne", "fa-solid fa-feather", () => globalThis.flCampagne?.open?.(), true, "Alt/⌥+C"],
  ["fl-cornechamps", "Cornechamps : le scénario", "fa-solid fa-wheat-awn", () => cornechamps(), true],
  ["journal-de-groupe", "Journal de groupe", "fa-solid fa-book-open", () => globalThis.JournalDeGroupe?.open?.(), false, "Maj+J"],
  ["fl-experience", "L'Expérience : dépenser ses EXP", "fa-solid fa-arrow-up-right-dots", () => globalThis.FLExperience?.open?.(), false, "Alt/⌥+X"],
  ["fl-compagnons", "Compagnons de route", "fa-solid fa-people-group", () => globalThis.FLCompagnons?.open?.(), false, "Alt/⌥+K"],
  ["fl-marchand", "Le Marchand", "fa-solid fa-scale-balanced", () => globalThis.FLMarchand?.open?.(), false, "Alt/⌥+M"],
  ["fl-villages", "Villages et comptoirs", "fa-solid fa-house-chimney", () => globalThis.FLVillages?.open?.(), true, "Alt/⌥+V"],
  ["fl-pieges", "Pièges et énigmes", "fa-solid fa-puzzle-piece", () => globalThis.FLPieges?.open?.(), true, "Alt/⌥+P"],
  ["fl-encyclopedie", "Encyclopédie du MJ", "fa-solid fa-book-skull", () => game.packs.get("fl-encyclopedie.encyclopedie")?.render(true), true],
  ["fl-danger", "Le Danger", "fa-solid fa-skull-crossbones", () => globalThis.FLDanger?.open?.(), true, "Alt/⌥+D"],
  ["fl-actions", "Barre d'actions", "fa-solid fa-hand-fist", () => globalThis.flActions?.render?.(), false, "Maj+H"],
  ["fl-effets", "Écouter les sons des effets", "fa-solid fa-volume-high", () => menu("fl-effets.ecouter")],
  [null, "Réglages des modules", "fa-solid fa-gears", () => (game.settings.sheet ?? new foundry.applications.settings.SettingsConfig()).render(true), true]
];
/** Le journal du scénario de Cornechamps : l'ouvre s'il est installé, sinon propose de l'installer. */
async function cornechamps() {
  const j = game.journal.find((x) => x.getFlag?.("fl-cornechamps", "cree"));
  if (j) return j.sheet.render(true);
  const DV = foundry.applications.api.DialogV2;
  if (await DV.confirm({ window: { title: "Cornechamps" }, content: "<p>Le scénario n'est pas encore installé dans ce monde. L'installer maintenant ?</p>" })) await globalThis.FLCornechamps?.installer?.();
}
function menu(cle) { const m = game.settings.menus.get(cle); if (m) new m.type().render(true); }

/** Les outils accessibles à cet utilisateur, prêts à afficher. */
function liste() {
  return OUTILS.map(([id, nom, icon, action, mj, touche], i) => {
    const title = touche ? `${nom} (${touche})` : nom;
    if (mj && !game.user.isGM) return null;
    const on = !id || actif(id);
    return { i, on, icon, title: on ? title : `${title} (${game.modules.get(id) ? "module non activé" : "module non installé"})`,
      run: () => on ? action() : ui.notifications.warn(game.modules.get(id) ? `« ${game.modules.get(id).title} » n'est pas activé : Paramètres › Gérer les modules.` : `Le module ${id} n'est pas installé.`) };
  }).filter(Boolean);
}

/** Petite fenêtre « La Maison » : un bouton par module, toujours accessible depuis l'onglet des jetons. */
class Maison extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-maison-fenetre", classes: ["fl-maison-fenetre"], window: { title: "La Maison (Alt/⌥+H)", icon: "fa-solid fa-house" }, position: { width: 300, height: "auto" } };
  async _renderHTML() {
    const el = document.createElement("div"); el.className = "flmz-liste";
    for (const o of liste()) {
      const b = document.createElement("button"); b.type = "button"; b.className = o.on ? "" : "fl-maison-off";
      b.innerHTML = `<i class="${o.icon}"></i> <span></span>`; b.querySelector("span").textContent = o.title;
      b.addEventListener("click", () => o.run()); el.append(b);
    }
    return el;
  }
  _replaceHTML(result, content) { content.replaceChildren(result); }
}
let fenetre = null;
const ouvrir = () => { fenetre ??= new Maison(); fenetre.rendered ? fenetre.close() : fenetre.render(true); };
globalThis.FLMaison = { open: ouvrir };

Hooks.on("getSceneControlButtons", (controls) => {
  const tools = {
    selection: { name: "selection", order: 0, title: "Sélectionner les jetons", icon: "fa-solid fa-expand", visible: true }
  };
  for (const o of liste()) tools[`outil-${o.i}`] = { name: `outil-${o.i}`, order: o.i + 1, title: o.title, icon: o.on ? o.icon : `${o.icon} fl-maison-off`, button: true, visible: true, onChange: () => o.run() };
  console.log("fl-maison 1.10 | boutons :", OUTILS.map(([id]) => `${id ?? "réglages"}=${id ? (actif(id) ? "actif" : game.modules.get(id) ? "inactif" : "absent") : "ok"}`).join(", "));
  controls.maison = {
    name: "maison", order: 99, title: "Maison : nos modules Forbidden Lands", icon: "fa-solid fa-house", visible: true,
    activeTool: "selection", tools,
    onChange: (event, active) => { if (active) canvas.tokens?.activate(); }
  };
  // Le même menu en un bouton, en tête de l'onglet des jetons : il reste visible même si la barre est trop haute pour l'écran.
  const tokens = controls.tokens ?? controls.token;
  if (tokens?.tools) tokens.tools["fl-maison"] = { name: "fl-maison", order: 1, title: "La Maison : tous nos modules (Alt/⌥+H)", icon: "fa-solid fa-house", button: true, visible: true, onChange: () => ouvrir() };
});

Hooks.once("init", () => {
  game.keybindings.register(MOD, "ouvrir", { name: "Ouvrir la Maison", editable: [{ key: "KeyH", modifiers: ["Alt"] }], onDown: () => { ouvrir(); return true; } });
});
