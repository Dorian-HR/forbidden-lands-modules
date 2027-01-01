// Forbidden Lands – Ce que savent les PJ
// Installe les journaux : ce que croient les gens du Corvan, une fiche par PJ (visibles des joueurs),
// et « Le vrai et le faux », réservé au MJ. Les légendes du livre viennent du module privé « fl-savoir-prive ».
const MOD = "fl-savoir";
const PRIVE = "fl-savoir-prive";

async function lire(mod, fichier) {
  try { const r = await fetch(`modules/${mod}/donnees/${fichier}`, { cache: "no-cache" }); return r.ok ? await r.json() : null; }
  catch (e) { console.warn(`${MOD} | ${fichier} illisible`, e); return null; }
}

async function dossier(nom) {
  return (game.folders.find((f) => f.type === "JournalEntry" && f.getFlag?.(MOD, "dossier"))
    ?? await Folder.create({ name: nom, type: "JournalEntry", flags: { [MOD]: { dossier: true } } }))?.id;
}

const nos = () => game.journal.filter((j) => j.getFlag?.(MOD, "cree"));
/** Les pages que vous avez ajoutées dans nos journaux (nos pages sont marquées depuis la version 1.8). */
const ajoutees = (j) => (j.pages.some((p) => p.getFlag?.(MOD, "page")) ? j.pages.filter((p) => !p.getFlag?.(MOD, "page")) : []);

function journal(j, folder, sort) {
  const L = CONST.DOCUMENT_OWNERSHIP_LEVELS;
  return { name: j.nom, folder, sort, ownership: { default: j.joueurs ? L.OBSERVER : L.NONE }, flags: { [MOD]: { cree: true } },
    pages: j.pages.map((p, i) => ({ name: p.name, type: "text", sort: (i + 1) * 100000, title: { show: false, level: 1 }, flags: { [MOD]: { page: true } },
      text: { format: 1, content: `<div class="fls-page">${p.html}</div>` } })) };
}

async function installer({ ouvrir = true } = {}) {
  if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
  const D = await lire(MOD, "savoir.json");
  if (D?.format !== "fl-savoir") return ui.notifications.error("Ce que savent les PJ : données introuvables.");
  const P = game.modules.get(PRIVE)?.active ? await lire(PRIVE, "legendes.json") : null;
  const anciens = nos().map((j) => j.id);
  const gardees = new Map(nos().map((j) => [j.name, ajoutees(j).map((p) => p.toObject())]));
  if (anciens.length) await JournalEntry.deleteDocuments(anciens);
  const folder = await dossier(D.dossier);
  const liste = D.journaux.map((j) => structuredClone(j));
  if (P?.format === "fl-savoir-legendes") {
    liste.splice(1, 0, P.journal);
    liste.find((j) => !j.joueurs)?.pages.push(...P.pagesMJ);
  }
  const crees = await JournalEntry.createDocuments(liste.map((j, i) => journal(j, folder, (i + 1) * 1000)));
  for (const j of crees) if (gardees.get(j.name)?.length) await j.createEmbeddedDocuments("JournalEntryPage", gardees.get(j.name));
  await game.settings.set(MOD, "installe", D.version);
  ui.notifications.info(`Ce que savent les PJ : ${crees.length} journaux installés dans le dossier « ${D.dossier} »${P ? ", avec les légendes du livre" : ""}.`);
  if (ouvrir) crees.find((j) => j.getFlag(MOD, "cree") && j.ownership.default === CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE)?.sheet?.render(true);
  return crees;
}

async function confirmer(texte) {
  const DV = foundry.applications?.api?.DialogV2;
  return DV ? DV.confirm({ window: { title: "Ce que savent les PJ" }, content: texte }) : Dialog.confirm({ title: "Ce que savent les PJ", content: texte });
}

/** La petite fenêtre : un bouton par journal visible, et pour le MJ l'installation. */
class Fenetre extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-savoir-fenetre", classes: ["fl-savoir-fenetre"], window: { title: "Ce que savent les PJ", icon: "fa-solid fa-book-bookmark" }, position: { width: 320, height: "auto" } };
  async _renderHTML() {
    const el = document.createElement("div"); el.className = "fls-liste";
    const visibles = nos().filter((j) => j.testUserPermission(game.user, "OBSERVER")).sort((a, b) => a.sort - b.sort);
    for (const j of visibles) {
      const b = document.createElement("button"); b.type = "button";
      b.innerHTML = `<i class="fa-solid ${j.ownership.default === CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE ? "fa-eye-slash" : "fa-book-open"}"></i> <span></span>`;
      b.querySelector("span").textContent = j.name; b.addEventListener("click", () => j.sheet.render(true)); el.append(b);
    }
    if (!visibles.length) { const p = document.createElement("p"); p.textContent = game.user.isGM ? "Les journaux ne sont pas encore installés." : "Le MJ n'a pas encore installé les journaux."; el.append(p); }
    if (game.user.isGM) {
      const b = document.createElement("button"); b.type = "button"; b.className = "fls-installer";
      b.innerHTML = `<i class="fa-solid fa-rotate"></i> ${visibles.length ? "Réinstaller / mettre à jour" : "Installer les journaux"}`;
      b.addEventListener("click", async () => {
        if (visibles.length && !await confirmer(`<p>Réinstaller les journaux ?</p><p>${visibles.some((j) => j.pages.some((p) => p.getFlag?.(MOD, "page"))) ? "Nos pages seront remplacées : ce que vous avez écrit dedans sera perdu, mais les pages que vous avez ajoutées restent." : "Ceux créés par une installation précédente seront remplacés : les notes et les pages que vous y avez ajoutées seront perdues."}</p>`)) return;
        await installer({ ouvrir: false }); this.render();
      });
      el.append(b);
    }
    return el;
  }
  _replaceHTML(result, content) { content.replaceChildren(result); }
}
let fenetre = null;
const ouvrir = () => { fenetre ??= new Fenetre(); fenetre.render(true); };

class MenuInstaller extends foundry.applications.api.ApplicationV2 {
  async render() { ouvrir(); return this; }
}

Hooks.once("init", () => {
  game.keybindings.register(MOD, "ouvrir", { name: "Ouvrir Ce que savent les PJ", editable: [{ key: "KeyS", modifiers: ["Alt"] }], onDown: () => { ouvrir(); return true; } });
  game.settings.register(MOD, "installe", { scope: "world", config: false, type: Number, default: 0 });
  game.settings.registerMenu(MOD, "installer", { name: "Journaux", label: "Ouvrir / installer",
    hint: "Installe ou met à jour les journaux : le savoir commun, une fiche par PJ, et le vrai et le faux pour le MJ.",
    icon: "fa-solid fa-book-bookmark", type: MenuInstaller, restricted: true });
});

Hooks.once("ready", async () => {
  globalThis.FLSavoir = { open: ouvrir, installer };
  if (!game.user.isGM || !game.users.activeGM?.isSelf) return;
  const D = await lire(MOD, "savoir.json"), deja = game.settings.get(MOD, "installe");
  if (deja === 0) {
    if (await confirmer("<p>Installer les journaux <b>Ce que savent les PJ</b> dans ce monde ?</p><p>Un journal commun et une fiche par personnage, visibles des joueurs, et « Le vrai et le faux », réservé au MJ. Ils seront rangés dans un dossier « Ce que savent les PJ ».</p><p>Vous pourrez le faire plus tard depuis la Maison.</p>")) await installer();
    else await game.settings.set(MOD, "installe", -1);
  } else if (deja > 0 && game.modules.get(PRIVE)?.active && !nos().some((j) => j.name === "Légendes des Contrées Interdites")) {
    ui.notifications.info("Ce que savent les PJ : les légendes du livre sont disponibles. Maison › Ce que savent les PJ › Réinstaller pour les ajouter.");
  } else if (deja > 0 && D?.version > deja) {
    ui.notifications.info("Ce que savent les PJ : une nouvelle version des journaux est disponible (Maison › Ce que savent les PJ › Réinstaller).");
  }
});
