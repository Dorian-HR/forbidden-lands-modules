// Forbidden Lands – Cornechamps, la nuit des loups
// Scénario d'introduction : installe le journal du MJ, la scène avec ses repères et les fiches des PNJ.
const MOD = "fl-cornechamps";
const DOSSIER = "Cornechamps";
const ATTR = ["strength", "agility", "wits", "empathy"];

async function donnees() {
  const r = await fetch(`modules/${MOD}/donnees/scenario.json`, { cache: "no-cache" });
  if (!r.ok) throw new Error("scenario.json introuvable");
  return r.json();
}

async function dossier(type) {
  return (game.folders.find((f) => f.type === type && f.name === DOSSIER && f.getFlag?.(MOD, "dossier"))
    ?? await Folder.create({ name: DOSSIER, type, flags: { [MOD]: { dossier: true } } }))?.id;
}

/** Supprime ce qu'une installation précédente a créé (repéré par le drapeau du module). */
async function nettoyer() {
  const a = (c) => c.filter((d) => d.getFlag?.(MOD, "cree")).map((d) => d.id);
  const sc = a(game.scenes), je = a(game.journal), ac = a(game.actors);
  if (sc.length) await Scene.deleteDocuments(sc);
  if (je.length) await JournalEntry.deleteDocuments(je);
  if (ac.length) await Actor.deleteDocuments(ac);
}

function acteur(p, folder) {
  const system = { subtype: { type: "npc" }, attribute: {}, skill: {}, bio: {
    kin: { value: p.peuple }, profession: { value: p.metier }, age: { value: 0 },
    pride: { value: "" }, darkSecret: { value: "" }, face: { value: "" }, body: { value: "" }, clothing: { value: "" },
    note: { value: p.note } } };
  ATTR.forEach((k, i) => { system.attribute[k] = { value: p.attributs[i], max: p.attributs[i] }; });
  for (const [k, v] of Object.entries(p.competences ?? {})) system.skill[k] = { value: v };
  const unique = !/pillard|villageois/i.test(p.nom);
  return { name: p.nom, type: "character", system, folder, items: p.objets ?? [], flags: { [MOD]: { cree: true, armes: true } },
    prototypeToken: { name: p.nom, disposition: /gobelin/i.test(p.peuple) ? -1 : 0, actorLink: unique } };
}

/** Les fiches créées avant la 1.3.5 n'avaient leurs armes que dans les notes : on les ajoute une seule fois, sans toucher au reste. */
async function armer() {
  const vieux = game.actors.filter((a) => a.flags?.[MOD]?.cree && !a.flags[MOD].armes); if (!vieux.length) return;
  const D = await donnees(); let n = 0;
  for (const a of vieux) {
    const o = D.acteurs.find((p) => p.nom === a.name)?.objets ?? [], manque = o.filter((x) => ![...a.items].some((i) => i.type === x.type));
    if (manque.length) { await a.createEmbeddedDocuments("Item", manque); n++; }
    await a.setFlag(MOD, "armes", true);
  }
  if (n) ui.notifications.info(`Cornechamps : ${n} PNJ ont maintenant leurs armes sur leur fiche.`);
}

async function installer({ ouvrir = true } = {}) {
  if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
  const D = await donnees();
  await nettoyer();
  // le journal
  const NONE = CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE;
  const pages = D.pages.map((p, i) => ({ name: p.name, type: "text", sort: (i + 1) * 100000,
    title: { show: true, level: 1 }, text: { format: 1, content: `<div class="flc-page">${p.html}</div>` } }));
  const journal = await JournalEntry.create({ name: D.journal, folder: await dossier("JournalEntry"),
    ownership: { default: NONE }, pages, flags: { [MOD]: { cree: true } } });
  const idPage = (nom) => journal.pages.find((p) => p.name === nom)?.id ?? null;
  // les PNJ
  const folderA = await dossier("Actor");
  await Actor.createDocuments(D.acteurs.map((p) => acteur(p, folderA)));
  // la scène et ses repères
  const S = D.scene;
  const notes = D.notes.map((n) => ({ entryId: journal.id, pageId: idPage(n.page), x: n.x, y: n.y,
    text: `${n.lettre} · ${n.nom}`, iconSize: 64, fontSize: 32, texture: { src: "icons/svg/book.svg" } }));
  const scene = await Scene.create({ name: S.nom, background: { src: S.src }, width: S.largeur, height: S.hauteur,
    padding: 0, grid: { type: 0 }, navigation: false, folder: await dossier("Scene"), notes,
    initial: { x: 4300, y: 1600, scale: 0.4 }, flags: { [MOD]: { cree: true } } });
  // Foundry 14 range l'image de fond dans le « niveau » de la scène : on vérifie qu'elle y est bien
  const niveau = scene?.levels?.contents?.[0];
  if (niveau && !niveau.background?.src) await niveau.update({ "background.src": S.src });
  await game.settings.set(MOD, "installe", D.version);
  ui.notifications.info("Cornechamps est installé : le journal, la scène et les PNJ sont dans les dossiers « Cornechamps ».");
  if (ouvrir) journal?.sheet?.render(true);
  return { journal, scene };
}

async function proposer() {
  const DV = foundry.applications?.api?.DialogV2;
  const texte = `<p>Installer le scénario <b>Cornechamps, la nuit des loups</b> dans ce monde ?</p>
    <p>Cela crée un journal pour le MJ, la scène de Cornechamps avec ses repères et les fiches des PNJ, rangés dans des dossiers « Cornechamps ».</p>
    <p>Vous pourrez le faire plus tard depuis les réglages du module.</p>`;
  const ok = DV ? await DV.confirm({ window: { title: "Cornechamps" }, content: texte })
    : await Dialog.confirm({ title: "Cornechamps", content: texte });
  if (ok) await installer();
  else await game.settings.set(MOD, "installe", -1);
}

class FenetreInstaller extends foundry.applications.api.ApplicationV2 {
  async render() {
    const DV = foundry.applications.api.DialogV2;
    const ok = await DV.confirm({ window: { title: "Cornechamps" },
      content: "<p>Installer ou réinstaller le scénario ?</p><p>Le journal, la scène et les PNJ créés par une installation précédente seront remplacés (vos notes dedans seront perdues).</p>" });
    if (ok) await installer();
    return this;
  }
}

Hooks.once("init", () => {
  game.settings.register(MOD, "installe", { scope: "world", config: false, type: Number, default: 0 });
  game.settings.registerMenu(MOD, "installer", { name: "Installer le scénario", label: "Installer / réinstaller",
    hint: "Crée le journal du MJ, la scène de Cornechamps avec ses repères et les fiches des PNJ.",
    icon: "fa-solid fa-book-open", type: FenetreInstaller, restricted: true });
});
Hooks.once("ready", () => {
  globalThis.FLCornechamps = { installer };
  if (game.users.activeGM?.isSelf) armer().catch((e) => console.warn(`${MOD} | armes des PNJ`, e));
  if (game.user.isGM && game.users.activeGM?.isSelf && game.settings.get(MOD, "installe") === 0) proposer();
});
