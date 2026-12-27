/* Journal de groupe — journal partagé pour tous les systèmes Foundry VTT (v11 à v14) */

const MODULE_ID = "journal-de-groupe";
const OWNER = 3; // CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER
const HTML = 1;  // CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML

/* ---------- Outils ---------- */

/** Le MJ « principal » (évite que deux MJ connectés créent chacun un journal). */
function isMainGM() {
  const activeGM = game.users.activeGM;
  return activeGM ? activeGM.isSelf : game.user.isGM;
}

/** Ouvre une fenêtre, que Foundry utilise l'ancien (v11-12) ou le nouveau système de fenêtres (v13+). */
async function renderApp(app, options = {}) {
  const AppV2 = foundry.applications?.api?.ApplicationV2;
  if (AppV2 && app instanceof AppV2) return app.render({ force: true, ...options });
  return app.render(true, options);
}

function isGroupJournal(doc) {
  return !!doc?.getFlag?.(MODULE_ID, "isGroupJournal");
}

function getJournal() {
  const id = game.settings.get(MODULE_ID, "journalId");
  return game.journal.get(id) ?? game.journal.find((j) => isGroupJournal(j)) ?? null;
}

/** Nom affiché de l'auteur : « Personnage (Joueur) » ou juste « Joueur ». */
function authorName(user = game.user) {
  const perso = user.character?.name;
  return perso && !user.isGM ? `${perso} (${user.name})` : user.name;
}

/* ---------- Réglages, raccourci, commande de chat ---------- */

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "journalId", {
    scope: "world", config: false, type: String, default: ""
  });

  game.settings.register(MODULE_ID, "journalName", {
    name: "Nom du journal",
    hint: "Le nom du journal partagé dans l'onglet Journaux.",
    scope: "world", config: true, type: String, default: "Journal de groupe",
    onChange: (value) => renameJournal(value)
  });

  game.settings.register(MODULE_ID, "protectPages", {
    name: "Protéger les entrées des joueurs",
    hint: "Si coché, un joueur ne peut supprimer que ses propres entrées (le MJ peut tout supprimer). Tout le monde peut quand même écrire partout.",
    scope: "world", config: true, type: Boolean, default: true
  });

  game.settings.register(MODULE_ID, "notifyNew", {
    name: "Prévenir des nouvelles entrées",
    hint: "Affiche un petit message à tout le monde quand quelqu'un ajoute une entrée au journal.",
    scope: "world", config: true, type: Boolean, default: true
  });

  game.settings.register(MODULE_ID, "gameDate", {
    name: "Ajouter la date du monde aux entrées",
    hint: "Avec le module « Calendrier & temps » (fl-temps), le nom d'une nouvelle entrée porte aussi la date du calendrier du jeu.",
    scope: "world", config: true, type: Boolean, default: true
  });

  game.keybindings.register(MODULE_ID, "open", {
    name: "Ouvrir le journal de groupe",
    editable: [{ key: "KeyJ", modifiers: ["Shift"] }],
    onDown: () => { openJournal(); return true; }
  });

  game.keybindings.register(MODULE_ID, "new", {
    name: "Nouvelle entrée dans le journal de groupe",
    editable: [],
    onDown: () => { newEntry(); return true; }
  });

  // Accès pour les macros et pour le module « La Maison »
  const api = { open: openJournal, newEntry, get: getJournal };
  game.modules.get(MODULE_ID).api = api;
  globalThis.JournalDeGroupe = api;
});

// Commandes de chat : /journal (ouvrir) et /entree (nouvelle entrée)
Hooks.on("chatMessage", (log, message) => {
  const cmd = message.trim().toLowerCase();
  if (cmd === "/journal") { openJournal(); return false; }
  if (cmd === "/entree" || cmd === "/entrée") { newEntry(); return false; }
});

/* ---------- Création et réparation automatiques par le MJ ---------- */

Hooks.once("ready", async () => {
  if (isMainGM()) await ensureJournal();
});

async function ensureJournal() {
  let journal = getJournal();

  if (journal) {
    // Remet tous les joueurs propriétaires (donc ils peuvent écrire) si les droits ont été changés
    if ((journal.ownership?.default ?? 0) < OWNER) {
      await journal.update({ "ownership.default": OWNER });
      ui.notifications.info("Journal de groupe : droits d'écriture des joueurs rétablis.");
    }
    if (game.settings.get(MODULE_ID, "journalId") !== journal.id) {
      await game.settings.set(MODULE_ID, "journalId", journal.id);
    }
    return journal;
  }

  journal = await JournalEntry.create({
    name: game.settings.get(MODULE_ID, "journalName") || "Journal de groupe",
    ownership: { default: OWNER },
    flags: { [MODULE_ID]: { isGroupJournal: true } },
    pages: [{
      name: "Bienvenue",
      type: "text",
      sort: 0,
      text: {
        format: HTML,
        content:
          "<h2>Journal de groupe</h2>" +
          "<p>Ce journal est partagé : <strong>tous les joueurs peuvent écrire dedans</strong>, même en même temps.</p>" +
          "<ul>" +
          "<li><strong>Nouvelle entrée</strong> : bouton dans l'onglet Journaux, ou tapez <strong>/entree</strong> dans le chat. Une page à votre nom et à la date du jour s'ouvre.</li>" +
          "<li><strong>Ouvrir le journal</strong> : <strong>Maj + J</strong>, le bouton livre dans l'onglet des jetons, ou <strong>/journal</strong> dans le chat.</li>" +
          "<li>Vous pouvez aussi compléter n'importe quelle page existante.</li>" +
          "</ul>"
      }
    }]
  });

  await game.settings.set(MODULE_ID, "journalId", journal.id);
  ui.notifications.info("Journal de groupe créé : tous les joueurs peuvent y écrire.");
  return journal;
}

async function renameJournal(name) {
  if (!isMainGM() || !name) return;
  const journal = getJournal();
  if (journal && journal.name !== name) await journal.update({ name });
}

/* ---------- Ouvrir / écrire ---------- */

async function openJournal(pageId) {
  let journal = getJournal();
  // Le MJ peut recréer le journal s'il a été supprimé
  if (!journal && game.user.isGM) journal = await ensureJournal();
  if (!journal) {
    ui.notifications.warn("Le journal de groupe n'existe pas encore : le MJ doit se connecter avec le module activé.");
    return null;
  }

  const sheet = journal.sheet;
  await renderApp(sheet, pageId ? { pageId } : {});
  if (pageId) {
    try { sheet.goToPage?.(pageId); } catch (e) { /* page affichée quand même */ }
  }
  return journal;
}

/** La date dans le monde du jeu, si fl-temps est actif (sinon rien). */
function gameDate() {
  if (!game.settings.get(MODULE_ID, "gameDate")) return "";
  try {
    const d = globalThis.FLTemps?.getState?.()?.date;
    return d?.shortLabel ?? d?.label ?? "";
  } catch { return ""; }
}

async function newEntry() {
  const journal = getJournal() ?? (game.user.isGM ? await ensureJournal() : null);
  if (!journal) return openJournal();

  if (!journal.isOwner) {
    ui.notifications.warn("Vous n'avez pas le droit d'écrire dans ce journal. Le MJ doit se reconnecter pour réparer les droits.");
    return;
  }

  const date = new Date().toLocaleDateString("fr-FR");
  const maxSort = Math.max(0, ...journal.pages.map((p) => p.sort ?? 0));

  const [page] = await journal.createEmbeddedDocuments("JournalEntryPage", [{
    name: [date, gameDate(), authorName()].filter(Boolean).join(" — "),
    type: "text",
    sort: maxSort + 100000,
    text: { format: HTML, content: "<p></p>" }
  }]);
  if (!page) return;

  await openJournal(page.id);
  // Ouvre directement l'éditeur de la nouvelle page
  try { await renderApp(page.sheet); } catch (e) { console.warn(`${MODULE_ID} |`, e); }
}

/* ---------- Auteur de chaque page ---------- */

// Toute page ajoutée au journal (bouton « Nouvelle entrée » ou bouton « + » de Foundry) retient son auteur
Hooks.on("preCreateJournalEntryPage", (page, data, options, userId) => {
  if (!isGroupJournal(page.parent)) return;
  if (!page.getFlag(MODULE_ID, "author")) {
    page.updateSource({ [`flags.${MODULE_ID}.author`]: userId });
  }
});

Hooks.on("createJournalEntryPage", (page, options, userId) => {
  if (!isGroupJournal(page.parent) || userId === game.user.id) return;
  if (!game.settings.get(MODULE_ID, "notifyNew")) return;
  const user = game.users.get(userId);
  if (user) ui.notifications.info(`${authorName(user)} a ajouté une entrée au journal de groupe.`);
});

/* ---------- Protection contre les suppressions ---------- */

Hooks.on("preDeleteJournalEntry", (doc) => {
  if (isGroupJournal(doc) && !game.user.isGM) {
    ui.notifications.warn("Seul le MJ peut supprimer le journal de groupe.");
    return false;
  }
});

Hooks.on("preDeleteJournalEntryPage", (page) => {
  if (game.user.isGM || !isGroupJournal(page.parent)) return;
  if (!game.settings.get(MODULE_ID, "protectPages")) return;
  if (page.getFlag(MODULE_ID, "author") !== game.user.id) {
    ui.notifications.warn("Vous ne pouvez supprimer que vos propres entrées.");
    return false;
  }
});

// Seul le MJ peut retirer aux joueurs le droit d'écrire
Hooks.on("preUpdateJournalEntry", (doc, changes) => {
  if (!isGroupJournal(doc) || game.user.isGM) return;
  if (changes.ownership !== undefined || changes.flags?.[MODULE_ID] !== undefined) {
    ui.notifications.warn("Seul le MJ peut changer les droits du journal de groupe.");
    return false;
  }
});

/* ---------- Boutons ---------- */

// Deux boutons en haut de l'onglet Journaux
Hooks.on("renderJournalDirectory", (app, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".jdg-buttons")) return;

  const wrap = document.createElement("div");
  wrap.className = "jdg-buttons";
  wrap.innerHTML =
    `<button type="button" class="jdg-open"><i class="fas fa-book-open"></i> Journal de groupe</button>` +
    `<button type="button" class="jdg-new"><i class="fas fa-feather-alt"></i> Nouvelle entrée</button>`;

  wrap.querySelector(".jdg-open").addEventListener("click", (ev) => { ev.preventDefault(); openJournal(); });
  wrap.querySelector(".jdg-new").addEventListener("click", (ev) => { ev.preventDefault(); newEntry(); });

  const header = root.querySelector(".directory-header") ?? root.querySelector("header");
  if (header) header.append(wrap);
  else root.prepend(wrap);
});

// Un bouton « livre » dans l'onglet des jetons (barre de gauche), toujours visible
Hooks.on("getSceneControlButtons", (controls) => {
  const tool = {
    name: MODULE_ID,
    title: "Journal de groupe (Maj+J)",
    icon: "fas fa-book-open",
    button: true,
    visible: true
  };

  if (Array.isArray(controls)) {
    // Foundry v11-12
    const tokens = controls.find((c) => c.name === "token");
    if (tokens && !tokens.tools.some((t) => t.name === MODULE_ID)) {
      tokens.tools.push({ ...tool, onClick: () => openJournal() });
    }
  } else {
    // Foundry v13+
    const tokens = controls.tokens ?? controls.token;
    if (tokens?.tools) tokens.tools[MODULE_ID] = { ...tool, order: 50, onChange: () => openJournal() };
  }
});
