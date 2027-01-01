// Forbidden Lands – La Maison
// Un onglet « Maison » dans la barre de gauche, qui regroupe les boutons de tous les modules maison installés.
import { lancer, controler } from "./controle.mjs";
import { aJouer, agir, inscrireMonde } from "./monde.mjs";
const MOD = "fl-maison";
const actif = (id) => !!game.modules.get(id)?.active;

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

// [module, nom, icône, action, MJ seulement, raccourci, rubrique]
const OUTILS = [
  ["fl-temps", "Le Temps des Contrées", "fa-solid fa-hourglass-half", () => globalThis.FLTemps?.togglePanel?.(), false, "Maj+T", "Le monde"],
  ["fl-temps", "L'Almanach", "fa-solid fa-book-atlas", () => globalThis.FLTemps?.showAlmanac?.(), false, null, "Le monde"],
  ["fl-lieux", "Ambiances et musique", "fa-solid fa-landmark", () => globalThis.flLieux?.open?.(), true, "Maj+L", "Le monde"],
  ["fl-lieux", "Bruitages", "fa-solid fa-volume-high", () => globalThis.flLieux?.bruitages?.(), true, "Maj+B", "Le monde"],
  ["fl-effets", "Sons des effets", "fa-solid fa-music", () => menu("fl-effets.ecouter"), false, null, "Le monde"],
  ["fl-savoir", "Ce que savent les PJ", "fa-solid fa-book-bookmark", () => globalThis.FLSavoir?.open?.(), false, "Alt+S", "Les personnages"],
  ["fl-experience", "L'Expérience", "fa-solid fa-arrow-up-right-dots", () => globalThis.FLExperience?.open?.(), false, "Alt+X", "Les personnages"],
  ["fl-compagnons", "Compagnons de route", "fa-solid fa-people-group", () => globalThis.FLCompagnons?.open?.(), false, "Alt+K", "Les personnages"],
  ["journal-de-groupe", "Journal de groupe", "fa-solid fa-book-open", () => globalThis.JournalDeGroupe?.open?.(), false, "Maj+J", "Les personnages"],
  ["fl-marchand", "Le Marchand", "fa-solid fa-scale-balanced", () => globalThis.FLMarchand?.open?.(), false, "Alt+M", "Les personnages"],
  ["fl-actions", "Barre d'actions", "fa-solid fa-hand-fist", () => barreActions(), false, "Maj+H", "Les personnages"],
  ["fl-regles", "Rappel des règles", "fa-solid fa-scroll", () => globalThis.FLRegles?.open?.(), false, "Alt+R", "Règles et magie"],
  ["fl-toxicite", "Poisons et maladies", "fa-solid fa-flask", () => globalThis.FLToxicite?.open?.(), false, null, "Règles et magie"],
  ["reforged-power-sorts-fr", "Sorts de Reforged Power", "fa-solid fa-wand-sparkles", () => game.packs.get("reforged-power-sorts-fr.sorts-reforged-power")?.render(true), false, null, "Règles et magie"],
  ["reforged-power-sorts-fr", "Guide de la magie", "fa-solid fa-hat-wizard", () => game.packs.get("reforged-power-sorts-fr.guide-magie")?.render(true), false, null, "Règles et magie"],
  ["spells-sorcerers-fr-prive", "Sorts de Spells & Sorcerers", "fa-solid fa-book-journal-whills", () => game.packs.get("spells-sorcerers-fr-prive.sorts-spells-sorcerers")?.render(true), false, null, "Règles et magie"],
  ["fl-campagne", "Suivi de campagne", "fa-solid fa-feather", () => globalThis.flCampagne?.open?.(), true, "Alt+C", "Pour le MJ"],
  ["fl-cornechamps", "Cornechamps", "fa-solid fa-wheat-awn", () => cornechamps(), true, null, "Pour le MJ"],
  ["fl-villages", "Villages et comptoirs", "fa-solid fa-house-chimney", () => globalThis.FLVillages?.open?.(), true, "Alt+V", "Pour le MJ"],
  ["fl-chateaux", "Châteaux et forteresses", "fa-solid fa-chess-rook", () => globalThis.FLChateaux?.open?.(), true, "Alt+B", "Pour le MJ"],
  ["fl-rencontres", "Voyage et rencontres", "fa-solid fa-compass", () => globalThis.FLRencontres?.open?.(), true, "Alt+E", "Pour le MJ"],
  ["fl-bourgs", "Bourgs et habitants", "fa-solid fa-city", () => globalThis.FLBourgs?.open?.(), true, "Alt+G", "Pour le MJ"],
  ["fl-pieges", "Pièges et énigmes", "fa-solid fa-puzzle-piece", () => globalThis.FLPieges?.open?.(), true, "Alt+P", "Pour le MJ"],
  ["fl-batailles", "Batailles et sièges", "fa-solid fa-shield-halved", () => globalThis.FLBatailles?.open?.(), true, "Alt+T", "Pour le MJ"],
  ["fl-danger", "Le Danger", "fa-solid fa-skull-crossbones", () => globalThis.FLDanger?.open?.(), true, "Alt+D", "Pour le MJ"],
  ["fl-encyclopedie", "Encyclopédie du MJ", "fa-solid fa-book-skull", () => game.packs.get("fl-encyclopedie.encyclopedie")?.render(true), true, null, "Pour le MJ"],
  [null, "Centrer les tuiles", "fa-solid fa-crosshairs", () => centrerTuiles(), true, null, "Pour le MJ"],
  [null, "Contrôle des modules", "fa-solid fa-stethoscope", () => controler(), true, null, "Pour le MJ"],
  [null, "Réglages des modules", "fa-solid fa-gears", () => (game.settings.sheet ?? new foundry.applications.settings.SettingsConfig()).render(true), true, null, "Pour le MJ"]
];
/** Le journal du scénario de Cornechamps : l'ouvre s'il est installé, sinon propose de l'installer. */
async function cornechamps() {
  const j = game.journal.find((x) => x.getFlag?.("fl-cornechamps", "cree"));
  if (j) return j.sheet.render(true);
  const DV = foundry.applications.api.DialogV2;
  if (await DV.confirm({ window: { title: "Cornechamps" }, content: "<p>Le scénario n'est pas encore installé dans ce monde. L'installer maintenant ?</p>" })) await globalThis.FLCornechamps?.installer?.();
}
/** Affiche ou masque la barre d'actions (comme Maj+H). */
async function barreActions() {
  const oui = !game.settings.get("fl-actions", "enabled");
  await game.settings.set("fl-actions", "enabled", oui);
  ui.notifications.info(oui ? "Barre d'actions affichée : sélectionnez un de vos jetons." : "Barre d'actions masquée.");
}
function menu(cle) { const m = game.settings.menus.get(cle); if (m) new m.type().render(true); }

/** Les outils accessibles à cet utilisateur, prêts à afficher. */
function liste() {
  return OUTILS.map(([id, nom, icon, action, mj, touche, rubrique], i) => {
    const title = touche ? `${nom} (${touche})` : nom;
    if (mj && !game.user.isGM) return null;
    if (id?.endsWith("-prive") && !game.modules.get(id)) return null; // module personnel : on ne le montre pas s'il n'est pas installé
    const on = !id || actif(id), installe = !id || !!game.modules.get(id);
    return { i, on, installe, icon, nom, touche, rubrique, title: on ? title : `${title} (${installe ? "module non activé" : "module non installé"})`,
      run: () => on ? lancer(nom, id, action) : ui.notifications.warn(game.modules.get(id) ? `« ${game.modules.get(id).title} » n'est pas activé : Paramètres › Gérer les modules.` : `Le module ${id} n'est pas installé.`) };
  }).filter(Boolean);
}

/** Petite fenêtre « La Maison » : un bouton par module, toujours accessible depuis l'onglet des jetons. */
class Maison extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-maison-fenetre", classes: ["fl-maison-fenetre"], window: { title: "La Maison (Alt+H)", icon: "fa-solid fa-house" }, position: { width: 320, height: "auto" } };
  async _renderHTML() {
    const el = document.createElement("div"); el.className = `flmz-liste ${colonnes() > 1 ? "flmz-large" : ""}`; el.style.setProperty("--flmz-colonnes", colonnes());
    const attend = aJouer();
    if (attend.length) {
      const h = document.createElement("h3"); h.className = "flmz-rubrique"; h.textContent = "Le temps a passé";
      const p = document.createElement("p"); p.className = "flmz-attend"; p.textContent = `${attend.map((x) => `${x.nom} : ${x.quoi}`).join(" · ")}.`; el.append(h, p);
      for (const [quoi, icone, nom] of [["jouer", "fa-solid fa-dice", "Tout jouer"], ["rien", "fa-solid fa-forward", "Sans rien jouer"]]) {
        const b = document.createElement("button"); b.type = "button"; b.innerHTML = `<i class="${icone}"></i><span class="flmz-nom">${nom}</span>`;
        b.addEventListener("click", async () => { b.disabled = true; await agir(quoi); fenetre?.rendered && fenetre.render(); }); el.append(b);
      }
    }
    let rubrique = null;
    for (const o of liste().filter((o) => o.installe)) {
      if (o.rubrique !== rubrique) {
        rubrique = o.rubrique;
        const h = document.createElement("h3"); h.className = "flmz-rubrique"; h.textContent = rubrique; el.append(h);
      }
      const b = document.createElement("button"); b.type = "button"; b.className = o.on ? "" : "fl-maison-off"; b.title = o.title;
      b.innerHTML = `<i class="${o.icon}"></i><span class="flmz-nom"></span><kbd class="flmz-touche"></kbd>`;
      b.querySelector(".flmz-nom").textContent = o.nom;
      if (o.touche) b.querySelector(".flmz-touche").textContent = o.touche; else b.querySelector(".flmz-touche").remove();
      b.addEventListener("click", () => o.run()); el.append(b);
    }
    return el;
  }
  _replaceHTML(result, content) { content.replaceChildren(result); }
}
/** Beaucoup de modules : la fenêtre passe sur deux ou trois colonnes pour tenir à l'écran sans défiler. */
const colonnes = () => { const n = liste().filter((o) => o.installe).length; return n > 24 && window.innerWidth >= 1000 ? 3 : n > 14 ? 2 : 1; };
let fenetre = null;
const ouvrir = () => { if (fenetre?.rendered) return fenetre.close(); fenetre = new Maison({ position: { width: [320, 320, 620, 900][colonnes()], height: "auto" } }); return fenetre.render({ force: true }); };
globalThis.FLMaison = { open: ouvrir, controler, aJouer };
inscrireMonde(() => { if (fenetre?.rendered) fenetre.render(); });

Hooks.on("getSceneControlButtons", (controls) => {
  const tools = {
    selection: { name: "selection", order: 0, title: "Sélectionner les jetons", icon: "fa-solid fa-expand", visible: true }
  };
  for (const o of liste()) tools[`outil-${o.i}`] = { name: `outil-${o.i}`, order: o.i + 1, title: o.title, icon: o.on ? o.icon : `${o.icon} fl-maison-off`, button: true, visible: true, onChange: () => o.run() };
  console.log("fl-maison | boutons :", OUTILS.map(([id]) => `${id ?? "réglages"}=${id ? (actif(id) ? "actif" : game.modules.get(id) ? "inactif" : "absent") : "ok"}`).join(", "));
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
