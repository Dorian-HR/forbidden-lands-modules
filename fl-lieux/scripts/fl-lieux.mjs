/**
 * Forbidden Lands – Ambiances des lieux.
 * Les ambiances sont de vrais sons d'ambiance de Foundry (portée, murs, atténuation) posés sur la scène ;
 * le module change leur fichier selon le Quart de la journée et baisse les lieux en plein air sous la pluie.
 */
import { LIEUX, GROUPS, BOOK_SCENES, COMBATS } from "./lieux.mjs";
import * as Musique from "./musique.mjs";
import * as Bruitages from "./bruitages.mjs";

const MOD = "fl-lieux";
const SRC = (f) => `modules/${MOD}/assets/sons/${f}.ogg`;
const esc = (s) => foundry.utils.escapeHTML?.(String(s)) ?? String(s);

/* -------------------------------------------- */
/*  Le temps qu'il fait                         */
/* -------------------------------------------- */

/** Quart, saison et météo : du module « Le Temps des Contrées » s'il est là, sinon depuis l'heure du monde. */
function now() {
  const c = globalThis.flTemps?.current;
  if (c) return c;
  const s = ((game.time.worldTime % 86400) + 86400) % 86400;
  return { quarter: Math.floor(s / 21600), weather: null, season: null };
}

/** Volume du lieu selon la météo : la pluie et le vent couvrent les lieux en plein air. */
function weatherFactor(lieu, w) {
  if (!lieu.outdoor || !w) return 1;
  let k = 1;
  if (w.precip === 3) k *= 0.5; else if (w.precip === 2) k *= 0.75;
  if (w.wind === 3) k *= 0.6; else if (w.wind === 2) k *= 0.85;
  return k;
}

/** Qui entend les ambiances, cloches et musiques : le MJ seul (par défaut) ou toute la table. */
const ecouteTous = () => { try { return game.settings.get(MOD, "ecoute") === "tous"; } catch { return false; } };
const master = () => (game.settings.get(MOD, "volume") ?? 100) / 100;

function wanted(doc, t = now()) {
  const f = doc.getFlag(MOD, "lieu");
  const lieu = LIEUX[f?.id];
  if (!lieu) return null;
  return { path: SRC(lieu.file(t.quarter, t.season, t.day ?? Math.floor(game.time.worldTime / 86400))), volume: Math.round((f.volume ?? 0.6) * master() * weatherFactor(lieu, t.weather) * 100) / 100 };
}

/* -------------------------------------------- */
/*  Mise à jour des sons de la scène (MJ)       */
/* -------------------------------------------- */

const isActiveGM = () => game.user.isGM && (game.users.activeGM ? game.users.activeGM.isSelf : true);
let lastQuarter = null;

async function sync(volumeOnly = false) {
  if (!isActiveGM() || !canvas.scene) return;
  const t = now();
  const updates = [];
  for (const doc of canvas.scene.sounds) {
    const w = wanted(doc, t);
    if (!w) continue;
    if (doc.path !== w.path || Math.abs((doc.volume ?? 0) - w.volume) > 0.01) updates.push({ _id: doc.id, path: w.path, volume: w.volume });
  }
  // la tension et la musique de combat suivent aussi le volume général
  for (const [flag, base] of [["tension", 0.55], ["combat", 0.5]]) {
    const tdoc = canvas.scene.sounds.find((d) => d.getFlag(MOD, flag));
    if (tdoc) { const v = Math.round(base * master() * 100) / 100; if (Math.abs(tdoc.volume - v) > 0.01) updates.push({ _id: tdoc.id, volume: v }); }
  }
  if (updates.length) await canvas.scene.updateEmbeddedDocuments("AmbientSound", updates);
  if (volumeOnly) return;

  // Cloches du Matin et du Soir, s'il y a un lieu à cloche sur la scène
  const key = `${t.day ?? Math.floor(game.time.worldTime / 86400)}-${t.quarter}`;
  if (lastQuarter !== null && lastQuarter !== key && (t.quarter === 0 || t.quarter === 2) && game.settings.get(MOD, "bells")) {
    const hasBell = canvas.scene.sounds.some((d) => LIEUX[d.getFlag(MOD, "lieu")?.id]?.bells);
    if (hasBell) ringBell("cloche");
  }
  lastQuarter = key;
}

function ringBell(kind = "cloche") {
  const data = { src: SRC(kind), volume: Math.min(1, (kind === "glas" ? 0.75 : 0.55) * master()), loop: false, channel: "environment" };
  foundry.audio.AudioHelper.play(data, ecouteTous());
}

/* -------------------------------------------- */
/*  Création des sons                           */
/* -------------------------------------------- */

const gridDistance = () => canvas.scene.grid?.distance ?? canvas.scene.gridDistance ?? canvas.dimensions?.distance ?? 1;

async function createLieu(id, { x, y, whole = false, volume = 0.6 }) {
  const lieu = LIEUX[id];
  const t = now();
  const d = canvas.dimensions;
  const r = d.sceneRect ?? d.rect;
  const data = {
    x: whole ? r.x + r.width / 2 : x,
    y: whole ? r.y + r.height / 2 : y,
    radius: whole ? (Math.hypot(r.width, r.height) / 2 / d.size) * gridDistance() * 1.05 : lieu.radius * gridDistance(),
    path: SRC(lieu.file(t.quarter, t.season, t.day ?? Math.floor(game.time.worldTime / 86400))),
    repeat: true,
    volume: Math.round(volume * master() * weatherFactor(lieu, t.weather) * 100) / 100,
    easing: !whole,
    walls: !whole,
    hidden: false,
    flags: { [MOD]: { lieu: { id, volume, whole } } }
  };
  const [doc] = await canvas.scene.createEmbeddedDocuments("AmbientSound", [data]);
  ui.notifications.info(`Ambiance « ${lieu.label} » ${whole ? "sur toute la scène" : "placée"}.`);
  return doc;
}

/** Attend un clic sur la carte et renvoie sa position. */
function pickPoint(label) {
  return new Promise((resolve) => {
    ui.notifications.info(`Cliquez sur la carte pour placer « ${label} » (clic droit ou Échap pour annuler).`);
    const stage = canvas.stage;
    const done = (pos) => {
      stage.off("pointerdown", onDown); window.removeEventListener("keydown", onKey);
      resolve(pos);
    };
    const onDown = (ev) => {
      if (ev.button === 2) return done(null);
      const p = ev.getLocalPosition?.(stage) ?? canvas.mousePosition;
      done(p ? { x: Math.round(p.x), y: Math.round(p.y) } : null);
    };
    const onKey = (ev) => { if (ev.key === "Escape") done(null); };
    stage.on("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
  });
}

/* -------------------------------------------- */
/*  Tension                                     */
/* -------------------------------------------- */

const tensionDoc = () => canvas.scene?.sounds.find((d) => d.getFlag(MOD, "tension"));
async function toggleTension() {
  const doc = tensionDoc();
  if (doc) { await doc.delete(); ui.notifications.info("La tension retombe."); return; }
  const d = canvas.dimensions, r = d.sceneRect ?? d.rect;
  await canvas.scene.createEmbeddedDocuments("AmbientSound", [{
    x: r.x + r.width / 2, y: r.y + r.height / 2, radius: (Math.hypot(r.width, r.height) / 2 / d.size) * gridDistance() * 1.05,
    path: SRC("tension"), repeat: true, volume: Math.round(0.55 * master() * 100) / 100, easing: false, walls: false, flags: { [MOD]: { tension: true } }
  }]);
  ui.notifications.info("La tension monte…");
}

/* -------------------------------------------- */
/*  Musique de combat                           */
/* -------------------------------------------- */

const combatDoc = () => canvas.scene?.sounds.find((d) => d.getFlag(MOD, "combat"));
/** Lance une musique de combat (au hasard, ou la n°idx) ; si une joue déjà et qu'on ne demande rien, l'arrête. */
async function toggleCombat(idx = null, { quiet = false } = {}) {
  // La musique de combat passe désormais par le lecteur de musique (humeur « Combat »).
  const old = combatDoc(); if (old) await old.delete();
  if (Musique.etat().humeur === "combat" && idx === null) { await Musique.arreter(); if (!quiet) ui.notifications.info("La musique de combat s'arrête."); return; }
  return Musique.jouer("combat");
}
async function toggleCombatAncien(idx = null, { quiet = false } = {}) {
  if (!canvas.scene) return;
  const doc = combatDoc();
  if (doc && idx === null) { await doc.delete(); if (!quiet) ui.notifications.info("La musique de combat s'arrête."); return; }
  const prev = doc?.getFlag(MOD, "combat")?.idx;
  if (idx === null) { idx = Math.floor(Math.random() * COMBATS.length); if (idx === prev) idx = (idx + 1) % COMBATS.length; }
  const vol = Math.round(0.5 * master() * 100) / 100;
  if (doc) { await doc.update({ path: SRC(`combat_${idx}`), volume: vol, [`flags.${MOD}.combat`]: { idx } }); }
  else {
    const d = canvas.dimensions, r = d.sceneRect ?? d.rect;
    await canvas.scene.createEmbeddedDocuments("AmbientSound", [{
      x: r.x + r.width / 2, y: r.y + r.height / 2, radius: (Math.hypot(r.width, r.height) / 2 / d.size) * gridDistance() * 1.05,
      path: SRC(`combat_${idx}`), repeat: true, volume: vol, easing: false, walls: false, flags: { [MOD]: { combat: { idx } } }
    }]);
  }
  if (!quiet) ui.notifications.info(`Musique de combat : ${COMBATS[idx]}`);
}
async function stopCombat() { const doc = combatDoc(); if (doc) await doc.delete(); if (Musique.etat().humeur === "combat") await Musique.arreter(); }

/* -------------------------------------------- */
/*  La fenêtre                                  */
/* -------------------------------------------- */

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

class LieuxApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "fl-lieux",
    classes: ["fl-lieux"],
    window: { title: "Ambiances des lieux", icon: "fa-solid fa-landmark", resizable: true },
    position: { width: 420, height: 640 },
    actions: {
      place: LieuxApp.#place,
      whole: LieuxApp.#whole,
      remove: LieuxApp.#remove,
      removeGroup: LieuxApp.#removeGroup,
      toggleGroup: LieuxApp.#toggleGroup,
      pan: LieuxApp.#pan,
      tension: () => toggleTension().then(() => app?.render()),
      combat: () => toggleCombat().then(() => app?.render()),
      combatNext: () => Musique.suivant(),
      musique: (e, t) => Musique.etat().humeur === t.dataset.humeur ? Musique.arreter() : Musique.jouer(t.dataset.humeur),
      musiqueSuivant: () => Musique.suivant(),
      musiqueStop: () => Musique.arreter(),
      musiqueDossier: LieuxApp.#choisirDossier,
      musiqueListe: function () { this.listeOuverte = !this.listeOuverte; this.render(); },
      musiqueMorceau: (e, t) => Musique.jouer(null, t.dataset.path),
      cloche: () => ringBell("cloche"),
      glas: () => ringBell("glas"),
      bruitages: () => Bruitages.ouvrir()
    }
  };
  ouverts = new Set();
  static PARTS = { main: { template: `modules/${MOD}/templates/lieux.hbs`, scrollable: [".fll-scroll"] } };

  async _prepareContext() {
    const t = now();
    const QN = ["Matin", "Journée", "Soir", "Nuit"];
    const list = (canvas.scene?.sounds ?? []).filter((d) => d.getFlag(MOD, "lieu")).map((d) => {
      const f = d.getFlag(MOD, "lieu"); const l = LIEUX[f.id];
      return { id: d.id, key: `${f.id}|${f.whole ? 1 : 0}`, label: l?.label ?? f.id, icon: l?.icon ?? "fa-music", whole: f.whole, vol: Math.round((f.volume ?? 0.6) * 100),
        playing: d.path?.split("/").pop().replace(".ogg", "").replace(/_/g, " ") };
    });
    // Les ambiances identiques (ex. 12 « Rivière, gué » le long d'un cours d'eau) sont regroupées sur une ligne :
    // un seul curseur règle tout le groupe ; on peut déplier pour régler chacune.
    const byKey = new Map();
    for (const s of list) { if (!byKey.has(s.key)) byKey.set(s.key, []); byKey.get(s.key).push(s); }
    const sounds = [...byKey.entries()].map(([key, items], i) => {
      const vols = items.map((x) => x.vol);
      return { key, gi: i, label: items[0].label, icon: items[0].icon, whole: items[0].whole, playing: items[0].playing, count: items.length, nombre: items.length,
        multi: items.length > 1, ids: items.map((x) => x.id).join(","), id: items[0].id,
        vol: Math.round(vols.reduce((a, b) => a + b, 0) / vols.length), mixed: new Set(vols).size > 1,
        open: this.ouverts.has(key), items: items.map((x, k) => ({ ...x, num: k + 1 })) };
    });
    return {
      quarter: QN[t.quarter] ?? "",
      linked: !!globalThis.flTemps?.current,
      scene: canvas.scene?.name ?? "—",
      sounds,
      tension: !!tensionDoc(),
      combat: Musique.etat().humeur === "combat" ? (Musique.etat().titre ?? "Combat") : null,
      musique: (() => { const m = Musique.etat(); return { ...m,
        humeurs: Musique.HUMEURS.map((h) => ({ ...h, n: m.parHumeur[h.id] ?? 0, active: m.humeur === h.id })),
        liste: this.listeOuverte ? m.morceaux.map((x) => ({ ...x, ecarte: x.humeur === "aucune",
          choix: [...Musique.HUMEURS, { id: "aucune", label: "— Écartée —" }].map((h) => ({ ...h, sel: h.id === x.humeur })) })) : null,
        listeOuverte: !!this.listeOuverte, nb: m.morceaux.length, volume: game.settings.get(MOD, "musiqueVolume"), ecoute: ecouteTous() ? "toute la table" : "vous seul" }; })(),
      master: game.settings.get(MOD, "volume"),
      groups: GROUPS.map((g) => ({ ...g, lieux: Object.entries(LIEUX).filter(([, l]) => l.group === g.id).map(([id, l]) => ({ id, ...l })) }))
    };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const el = this.element;
    // volume général de toutes les ambiances de lieux
    const m = el.querySelector(".fll-master");
    if (m) {
      const lab = el.querySelector(".fll-master-val");
      m.addEventListener("input", () => { if (lab) lab.textContent = `${m.value} %`; });
      m.addEventListener("change", async () => { await game.settings.set(MOD, "volume", Number(m.value)); await sync(true); });
    }
    const mv = el.querySelector(".fll-music-vol");
    if (mv) {
      const lab = el.querySelector(".fll-music-vol-val");
      mv.addEventListener("input", () => { if (lab) lab.textContent = `${mv.value} %`; });
      mv.addEventListener("change", () => game.settings.set(MOD, "musiqueVolume", Number(mv.value)));
    }
    for (const sel of el.querySelectorAll(".fll-humeur")) sel.addEventListener("change", () => Musique.changerHumeur(sel.dataset.path, sel.value));
    // volume d'une ambiance, ou de tout un groupe d'ambiances identiques (data-ids)
    for (const r of el.querySelectorAll(".fll-vol")) {
      const lab = r.parentElement.querySelector(".fll-vol-val");
      r.addEventListener("input", () => { if (lab) lab.textContent = `${r.value} %`; });
      r.addEventListener("change", async () => {
        const ids = (r.dataset.ids ?? r.dataset.id ?? "").split(",").filter(Boolean);
        const updates = ids.map((id) => canvas.scene.sounds.get(id)).filter(Boolean)
          .map((doc) => ({ _id: doc.id, [`flags.${MOD}.lieu.volume`]: Number(r.value) / 100 }));
        if (updates.length) await canvas.scene.updateEmbeddedDocuments("AmbientSound", updates);
        await sync(true);
        if (ids.length > 1 || r.dataset.inGroup) this.render();
      });
    }
  }

  static async #place(event, target) {
    const id = target.closest("[data-lieu]").dataset.lieu;
    this.minimize?.();
    const p = await pickPoint(LIEUX[id].label);
    this.maximize?.();
    if (p) { await createLieu(id, p); this.render(); }
  }
  static async #whole(event, target) {
    const id = target.closest("[data-lieu]").dataset.lieu;
    await createLieu(id, { whole: true }); this.render();
  }
  static async #remove(event, target) {
    const doc = canvas.scene.sounds.get(target.dataset.id);
    if (doc) await doc.delete();
    this.render();
  }
  static async #choisirDossier() {
    const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    new FP({ type: "folder", current: game.settings.get(MOD, "musiqueDossier") || "",
      callback: async (path) => { await game.settings.set(MOD, "musiqueDossier", path); } }).render(true);
  }
  static async #removeGroup(event, target) {
    const ids = target.dataset.ids.split(",");
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Retirer le groupe" },
      content: `<p>Retirer les <b>${ids.length}</b> ambiances « ${target.dataset.label} » de cette scène ?</p>` });
    if (!ok) return;
    await canvas.scene.deleteEmbeddedDocuments("AmbientSound", ids.filter((id) => canvas.scene.sounds.has(id)));
    this.render();
  }
  static #toggleGroup(event, target) {
    const k = target.dataset.key;
    this.ouverts.has(k) ? this.ouverts.delete(k) : this.ouverts.add(k);
    this.render();
  }
  static #pan(event, target) {
    const doc = canvas.scene.sounds.get(target.dataset.id);
    if (doc) canvas.animatePan({ x: doc.x, y: doc.y });
  }
}

let app = null;
function open() {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ place les ambiances des lieux.");
  if (!canvas.scene) return ui.notifications.warn("Ouvrez d'abord une scène.");
  app ??= new LieuxApp();
  Musique.indexer(); // relit les musiques (module de musiques libres activé entre-temps, nouveau dossier…)
  app.render({ force: true });
}

/* -------------------------------------------- */
/*  Scènes des livres                           */
/* -------------------------------------------- */

function suggestForBookScene() {
  if (!isActiveGM() || !canvas.scene || !game.settings.get(MOD, "suggest")) return;
  const scene = canvas.scene;
  if (scene.getFlag(MOD, "suggested")) return;
  if (scene.sounds.some((d) => d.getFlag(MOD, "lieu"))) return;
  const match = BOOK_SCENES.find(([re]) => re.test(scene.name));
  if (!match) return;
  scene.setFlag(MOD, "suggested", true);
  const lieu = LIEUX[match[1]];
  ChatMessage.create({
    content: `<div class="fll-chat"><h3><i class="fa-solid fa-landmark"></i> ${esc(scene.name)}</h3>
      <p>Cette scène vient des livres. Lui donner l'ambiance <b>${esc(lieu.label)}</b> ?</p>
      <p><button type="button" data-fll-add="${match[1]}" data-fll-scene="${scene.id}"><i class="fa-solid fa-volume-high"></i> Toute la scène</button>
      <button type="button" data-fll-open="1"><i class="fa-solid fa-landmark"></i> Choisir moi-même</button></p></div>`,
    whisper: game.users.filter((u) => u.isGM).map((u) => u.id),
    speaker: { alias: "Ambiances des lieux" }
  });
}

function bindChat(msg, html) {
  if (!game.user.isGM || !html?.querySelectorAll) return;
  for (const b of html.querySelectorAll("[data-fll-add], [data-fll-open]")) {
    if (b.dataset.bound) continue;
    b.dataset.bound = "1";
    b.addEventListener("click", async () => {
      if (b.dataset.fllOpen) return open();
      if (canvas.scene?.id !== b.dataset.fllScene) return ui.notifications.warn("Ouvrez d'abord cette scène.");
      await createLieu(b.dataset.fllAdd, { whole: true });
      b.disabled = true;
    });
  }
}

/* -------------------------------------------- */
/*  Démarrage                                   */
/* -------------------------------------------- */

Hooks.once("init", () => {
  // Raccourci clavier (modifiable dans Paramètres → Configurer les contrôles)
  game.keybindings.register(MOD, "open", {
    name: "Ouvrir les ambiances des lieux",
    editable: [{ key: "KeyL", modifiers: ["Shift"] }],
    restricted: true,
    onDown: () => { open(); return true; }
  });
  game.settings.register(MOD, "volume", { name: "Volume des ambiances de lieux (%)", hint: "Volume général de toutes les ambiances de lieux, pour toute la table. Chaque joueur peut aussi régler son propre niveau avec le curseur « Environnement » de Foundry.", scope: "world", config: true, type: Number, default: 100, range: { min: 0, max: 150, step: 5 }, onChange: () => { sync(true); app?.rendered && app.render(); } });
  game.settings.register(MOD, "bells", { name: "Cloches du Matin et du Soir", hint: "Quand une scène contient un village, une chapelle ou un château, la cloche sonne au début du Matin et du Soir, pour tout le monde.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MOD, "suggest", { name: "Proposer l'ambiance des scènes des livres", hint: "À l'ouverture d'une scène des livres (Les Fossés, Âprepierre, Pélagie…), le MJ reçoit un message pour lui donner son ambiance.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MOD, "ecoute", { name: "Qui entend les ambiances et la musique", hint: "« Seulement le MJ » : les ambiances des lieux, la tension, les cloches et la musique ne sortent que sur l'ordinateur du MJ (pratique si vous jouez autour d'une table ou partagez votre son). « Toute la table » : chaque joueur les entend chez lui.", scope: "world", config: true, type: String, choices: { mj: "Seulement le MJ", tous: "Toute la table" }, default: "mj", requiresReload: true });
  Musique.enregistrerReglages(() => app?.rendered && app.render());
  Bruitages.enregistrer();
  patchEcoute();
  game.settings.register(MOD, "combatAuto", { name: "Musique de combat automatique", hint: "Quand le MJ lance un combat (Commencer le combat), une musique de combat démarre au hasard ; elle s'arrête quand le combat est terminé.", scope: "world", config: true, type: Boolean, default: true });
});

let avantCombat = null; // humeur à reprendre après le combat
Hooks.on("combatStart", (combat) => {
  if (!isActiveGM() || !game.settings.get(MOD, "combatAuto") || combat.scene?.id !== canvas.scene?.id) return;
  const h = Musique.etat().humeur; if (h === "combat") return;
  avantCombat = h; Musique.jouer("combat");
});
Hooks.on("deleteCombat", () => {
  if (!isActiveGM() || !game.settings.get(MOD, "combatAuto") || Musique.etat().humeur !== "combat") return;
  const h = avantCombat; avantCombat = null;
  h ? Musique.jouer(h) : Musique.arreter();
});

/**
 * « Seulement le MJ » : chez les joueurs, les sons posés par ce module (ambiances, tension, ancienne musique de combat)
 * ne sont jamais audibles. Les autres sons d'ambiance de Foundry ne changent pas.
 */
function patchEcoute() {
  // À l'« init », Foundry ne sait pas encore qui est connecté : on décide à chaque fois, au moment d'écouter.
  const cls = foundry.canvas?.placeables?.AmbientSound ?? CONFIG.AmbientSound?.objectClass;
  if (!cls) return;
  let proto = cls.prototype, desc = null;
  while (proto && !(desc = Object.getOwnPropertyDescriptor(proto, "isAudible"))) proto = Object.getPrototypeOf(proto);
  if (!desc?.get) return console.warn("fl-lieux | impossible de réserver les ambiances au MJ (isAudible introuvable)");
  Object.defineProperty(cls.prototype, "isAudible", {
    configurable: true,
    get() { return this.document?.flags?.[MOD] && !game.user?.isGM && !ecouteTous() ? false : desc.get.call(this); }
  });
}

Hooks.once("ready", () => {
  if (game.user.isGM) Musique.indexer();
  Musique.onMusique(() => app?.rendered && app.render());
  globalThis.flLieux = { open, bruitages: Bruitages.ouvrir, jouerBruitage: Bruitages.jouer, ringBell, toggleTension, toggleCombat, stopCombat, sync, LIEUX, musique: Musique };
  sync(); suggestForBookScene();
});

Hooks.on("canvasReady", () => { lastQuarter = null; sync(); suggestForBookScene(); app?.rendered && app.render(); });
Hooks.on("flTempsRefresh", () => { sync(); app?.rendered && app.render(); });
Hooks.on("updateWorldTime", () => { if (!globalThis.flTemps?.current) sync(); });
Hooks.on("renderChatMessageHTML", bindChat);
for (const h of ["createAmbientSound", "deleteAmbientSound"]) Hooks.on(h, () => app?.rendered && app.render());

// Bouton dans les outils des sons d'ambiance (barre de gauche)
Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const tool = { name: "flLieux", title: "Ambiances des lieux", icon: "fa-solid fa-landmark", order: 99, button: true, visible: true,
    onChange: () => open(), onClick: () => open() };
  if (Array.isArray(controls)) controls.find((c) => c.name === "sounds")?.tools.push(tool);
  else if (controls?.sounds?.tools) controls.sounds.tools.flLieux = tool;
});
