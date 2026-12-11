/* Journal de groupe — journal partagé pour tous les systèmes Foundry VTT */

const MODULE_ID = "journal-de-groupe";
const OWNER = 3; // CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER

/* ---------- Réglages et raccourci clavier ---------- */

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

  game.keybindings.register(MODULE_ID, "open", {
    name: "Ouvrir le journal de groupe",
    editable: [{ key: "KeyJ", modifiers: ["Shift"] }],
    onDown: () => { openJournal(); return true; }
  });
});

/* ---------- Création automatique par le MJ ---------- */

Hooks.once("ready", async () => {
  const activeGM = game.users.activeGM;
  const isMainGM = activeGM ? activeGM.isSelf : game.user.isGM;
  if (isMainGM) await ensureJournal();

  // Accès pour les macros : game.modules.get("journal-de-groupe").api.open()
  game.modules.get(MODULE_ID).api = { open: openJournal, newEntry };
});

function isGroupJournal(doc) {
  return !!doc?.getFlag?.(MODULE_ID, "isGroupJournal");
}

function getJournal() {
  const id = game.settings.get(MODULE_ID, "journalId");
  return game.journal.get(id) ?? game.journal.find((j) => isGroupJournal(j)) ?? null;
}

async function ensureJournal() {
  let journal = getJournal();

  if (journal) {
    // S'assure que tous les joueurs restent propriétaires (donc peuvent écrire)
    if ((journal.ownership?.default ?? 0) < OWNER) {
      await journal.update({ "ownership.default": OWNER });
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
        format: 1,
        content:
          "<h2>Journal de groupe</h2>" +
          "<p>Ce journal est partagé : <strong>tous les joueurs peuvent écrire dedans</strong>.</p>" +
          "<ul>" +
          "<li>Cliquez sur <strong>Nouvelle entrée</strong> (onglet Journaux) pour ajouter une page à votre nom.</li>" +
          "<li>Raccourci clavier : <strong>Maj + J</strong> pour ouvrir le journal.</li>" +
          "<li>Vous pouvez aussi modifier n'importe quelle page existante.</li>" +
          "</ul>"
      }
    }]
  });

  await game.settings.set(MODULE_ID, "journalId", journal.id);
  ui.notifications.info("Journal de groupe créé : tous les joueurs peuvent y écrire.");
  return journal;
}

async function renameJournal(name) {
  if (!game.user.isGM || !name) return;
  const journal = getJournal();
  if (journal && journal.name !== name) await journal.update({ name });
}

/* ---------- Ouvrir / écrire ---------- */

function openJournal(pageId) {
  const journal = getJournal();
  if (!journal) {
    ui.notifications.warn("Le journal de groupe n'existe pas encore : le MJ doit se connecter une fois avec le module activé.");
    return null;
  }
  const options = pageId ? { pageId } : {};
  journal.sheet.render(true, options);
  return journal;
}

async function newEntry() {
  const journal = getJournal();
  if (!journal) return openJournal();

  if (!journal.isOwner) {
    ui.notifications.warn("Vous n'avez pas le droit d'écrire dans ce journal. Le MJ doit se reconnecter pour réparer les droits.");
    return;
  }

  const date = new Date().toLocaleDateString("fr-FR");
  const perso = game.user.character?.name;
  const auteur = perso ? `${perso} (${game.user.name})` : game.user.name;

  const maxSort = Math.max(0, ...journal.pages.map((p) => p.sort ?? 0));

  const [page] = await journal.createEmbeddedDocuments("JournalEntryPage", [{
    name: `${date} — ${auteur}`,
    type: "text",
    sort: maxSort + 100000,
    text: { format: 1, content: "<p></p>" },
    flags: { [MODULE_ID]: { author: game.user.id } }
  }]);

  if (!page) return;
  openJournal(page.id);
  // Ouvre directement l'éditeur de la nouvelle page
  setTimeout(() => page.sheet?.render(true), 150);
}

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
  const author = page.getFlag(MODULE_ID, "author");
  if (author !== game.user.id) {
    ui.notifications.warn("Vous ne pouvez supprimer que vos propres entrées.");
    return false;
  }
});

/* ---------- Boutons dans l'onglet Journaux ---------- */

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
