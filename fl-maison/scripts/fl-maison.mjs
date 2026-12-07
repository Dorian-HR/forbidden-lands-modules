// Forbidden Lands – La Maison
// Un onglet « Maison » dans la barre de gauche, qui regroupe les boutons de tous les modules maison installés.
const MOD = "fl-maison";
const actif = (id) => !!game.modules.get(id)?.active;

/** [module, nom, icône, action, MJ seulement] — un bouton n'apparaît que si son module est activé. */
const OUTILS = [
  ["fl-temps", "Le Temps des Contrées", "fa-solid fa-hourglass-half", () => globalThis.FLTemps?.togglePanel?.()],
  ["fl-temps", "L'Almanach", "fa-solid fa-book-atlas", () => globalThis.FLTemps?.showAlmanac?.()],
  ["fl-lieux", "Ambiances et musique", "fa-solid fa-landmark", () => globalThis.flLieux?.open?.(), true],
  ["fl-campagne", "Suivi de campagne", "fa-solid fa-feather", () => globalThis.flCampagne?.open?.(), true],
  ["fl-compagnons", "Compagnons de route", "fa-solid fa-people-group", () => globalThis.FLCompagnons?.open?.()],
  ["fl-marchand", "Le Marchand", "fa-solid fa-scale-balanced", () => globalThis.FLMarchand?.open?.()],
  ["fl-villages", "Villages et comptoirs", "fa-solid fa-house-chimney", () => globalThis.FLVillages?.open?.(), true],
  ["fl-pieges", "Pièges et énigmes", "fa-solid fa-puzzle-piece", () => globalThis.FLPieges?.open?.(), true],
  ["fl-danger", "Le Danger", "fa-solid fa-skull-crossbones", () => globalThis.FLDanger?.open?.(), true]
];

Hooks.on("getSceneControlButtons", (controls) => {
  const tools = {
    selection: { name: "selection", order: 0, title: "Sélectionner les jetons", icon: "fa-solid fa-expand" }
  };
  OUTILS.forEach(([id, title, icon, action, mj], i) => {
    if (!actif(id) || (mj && !game.user.isGM)) return;
    const name = `${id}-${i}`;
    tools[name] = { name, order: i + 1, title, icon, button: true, onChange: () => action() };
  });
  controls.maison = {
    name: "maison", order: 99, title: "Maison : nos modules Forbidden Lands", icon: "fa-solid fa-house",
    activeTool: "selection", tools,
    onChange: (event, active) => { if (active) canvas.tokens?.activate(); }
  };
});
