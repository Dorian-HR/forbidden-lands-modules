// Forbidden Lands – Rappel des règles
// Une fenêtre avec les règles essentielles du Manuel du joueur : dés, mettre le paquet, combat, dégâts, états, voyage, magie, compétences.
import { CHAPITRES } from "./contenu.mjs";

const MOD = "fl-regles";

class Regles extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "fl-regles", classes: ["fl-regles"],
    window: { title: "Rappel des règles", icon: "fa-solid fa-scroll", resizable: true },
    position: { width: 760, height: 640 }
  };
  onglet = "des";
  filtre = "";

  async _renderHTML() {
    const el = document.createElement("div"); el.className = "flr";
    const nav = CHAPITRES.map((c) => `<button type="button" data-onglet="${c.id}" class="${c.id === this.onglet && !this.filtre ? "actif" : ""}"><i class="${c.icone}"></i> ${c.titre}</button>`).join("");
    const f = this.filtre.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const plat = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/<[^>]+>/g, " ");
    let corps;
    if (f) {
      const res = [];
      for (const c of CHAPITRES) for (const [i, s] of c.sections.entries()) if (plat(s.t + " " + s.h).includes(f)) res.push(this.#section(c, s, i, true));
      corps = res.length ? res.join("") : `<p class="flr-vide">Rien trouvé pour « ${foundry.utils.escapeHTML(this.filtre)} ».</p>`;
    } else {
      const c = CHAPITRES.find((x) => x.id === this.onglet) ?? CHAPITRES[0];
      corps = `<h1><i class="${c.icone}"></i> ${c.titre}</h1>` + c.sections.map((s, i) => this.#section(c, s, i)).join("");
    }
    el.innerHTML = `<nav class="flr-nav"><input type="search" placeholder="Chercher (ex. : parade, soif)…" value="${foundry.utils.escapeHTML(this.filtre)}">${nav}</nav><section class="flr-page">${corps}</section>`;
    return el;
  }

  #section(c, s, i, avecChapitre = false) {
    return `<article class="flr-sec"><h2>${avecChapitre ? `<small>${c.titre} ›</small> ` : ""}${s.t}<a class="flr-chat" data-chap="${c.id}" data-i="${i}" title="Montrer dans le chat"><i class="fa-solid fa-comment"></i></a></h2>${s.h}</article>`;
  }

  _replaceHTML(result, content) {
    const focus = document.activeElement?.matches?.(".flr-nav input");
    content.replaceChildren(result);
    const input = result.querySelector(".flr-nav input");
    if (focus) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    result.querySelectorAll("[data-onglet]").forEach((b) => b.addEventListener("click", () => { this.onglet = b.dataset.onglet; this.filtre = ""; this.render(); }));
    input.addEventListener("input", () => { this.filtre = input.value; this.render(); });
    result.querySelectorAll(".flr-chat").forEach((a) => a.addEventListener("click", () => {
      const c = CHAPITRES.find((x) => x.id === a.dataset.chap); const s = c.sections[+a.dataset.i];
      ChatMessage.create({ speaker: ChatMessage.getSpeaker(), content: `<div class="flr flr-carte"><h2><small>${c.titre} ›</small> ${s.t}</h2>${s.h}</div>` });
    }));
  }
}

let fenetre = null;
function ouvrir(onglet) {
  fenetre ??= new Regles();
  if (onglet) { fenetre.onglet = onglet; fenetre.filtre = ""; }
  if (fenetre.rendered && !onglet) fenetre.close(); else fenetre.render(true);
}
globalThis.FLRegles = { open: ouvrir };

Hooks.once("init", () => {
  game.keybindings.register(MOD, "ouvrir", { name: "Ouvrir le rappel des règles", editable: [{ key: "KeyR", modifiers: ["Alt"] }], onDown: () => { ouvrir(); return true; } });
});

// Commande de chat : /regles (ou /regles paquet, combat, degats, etats, voyage, magie, competences)
Hooks.on("chatMessage", (log, texte) => {
  const m = texte.trim().match(/^\/r[eè]gles?\s*(\S*)/i);
  if (!m) return;
  ouvrir(CHAPITRES.find((c) => c.id === m[1].toLowerCase())?.id ?? "des");
  return false;
});
