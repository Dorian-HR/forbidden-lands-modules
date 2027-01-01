// Forbidden Lands – Bruitages en un clic (porte en pierre, pleurs, hurlement de loup…).
import { CATEGORIES, BRUITAGES } from "./bruitages-liste.mjs";

const MOD = "fl-lieux";
const SRC = (id) => `modules/${MOD}/assets/bruitages/${id}.ogg`;
const enCours = new Map(); // id -> son local (pour l'arrêter)

const pourTous = () => { try { return game.settings.get(MOD, "bruitagesTous"); } catch { return false; } };
const volume = () => { try { return (game.settings.get(MOD, "bruitagesVolume") ?? 80) / 100; } catch { return 0.8; } };

export function enregistrer() {
  game.settings.register(MOD, "bruitagesVolume", { name: "Volume des bruitages (%)", scope: "world", config: false, type: Number, default: 80 });
  game.settings.register(MOD, "bruitagesTous", { name: "Bruitages entendus par toute la table", scope: "world", config: false, type: Boolean, default: false });
  game.keybindings.register(MOD, "bruitages", { name: "Ouvrir les bruitages", editable: [{ key: "KeyB", modifiers: ["Shift"] }], restricted: true, onDown: () => { ouvrir(); return true; } });
}

/** Joue un bruitage (pour soi, ou pour toute la table selon le réglage). */
export async function jouer(id) {
  const b = BRUITAGES.find((x) => x.id === id);
  if (!b) return;
  const s = await foundry.audio.AudioHelper.play({ src: SRC(id), volume: volume(), loop: false, channel: "environment" }, pourTous());
  if (s) { enCours.set(id, s); s.addEventListener?.("end", () => enCours.delete(id)); }
  app?.marquer(id);
}
export function toutArreter() {
  for (const s of enCours.values()) try { s.stop(); } catch { /* déjà fini */ }
  enCours.clear();
  if (pourTous()) game.socket.emit(`module.${MOD}`, { t: "stopBruitages" });
}

class Bruitages extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-bruitages", classes: ["fl-bruitages"], window: { title: "Bruitages", icon: "fa-solid fa-volume-high", resizable: true }, position: { width: 460, height: 620 } };
  filtre = "";

  async _renderHTML() {
    const el = document.createElement("div"); el.className = "flb";
    const f = this.filtre.trim().toLowerCase();
    const cats = CATEGORIES.map((c) => {
      const items = BRUITAGES.filter((b) => b.cat === c.id && (!f || b.label.toLowerCase().includes(f)));
      if (!items.length) return "";
      return `<h3><i class="fa-solid ${c.icon}"></i> ${c.label}</h3><div class="fllb-grille">${items.map((b) => `<button type="button" data-b="${b.id}"><i class="fa-solid fa-play"></i> ${b.label}</button>`).join("")}</div>`;
    }).join("");
    el.innerHTML = `
      <div class="fllb-barre">
        <input type="search" placeholder="Chercher (porte, cri, loup…)" value="${foundry.utils.escapeHTML(this.filtre)}">
        <button type="button" class="fllb-stop" title="Arrêter tous les bruitages"><i class="fa-solid fa-stop"></i></button>
      </div>
      <div class="fllb-reglages">
        <label><i class="fa-solid fa-volume-low"></i> <input type="range" class="fllb-vol" min="0" max="150" step="5" value="${Math.round(volume() * 100)}"> <span>${Math.round(volume() * 100)} %</span></label>
        <label class="fllb-tous"><input type="checkbox" ${pourTous() ? "checked" : ""}> Toute la table l'entend</label>
      </div>
      <div class="fllb-liste">${cats || "<p><i>Aucun bruitage trouvé.</i></p>"}</div>`;
    return el;
  }

  _replaceHTML(result, content) {
    const focus = document.activeElement?.matches?.(".fllb-barre input");
    content.replaceChildren(result);
    const input = result.querySelector(".fllb-barre input");
    if (focus) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    input.addEventListener("input", () => { this.filtre = input.value; this.render(); });
    result.querySelectorAll("[data-b]").forEach((b) => b.addEventListener("click", () => jouer(b.dataset.b)));
    result.querySelector(".fllb-stop").addEventListener("click", () => toutArreter());
    const v = result.querySelector(".fllb-vol"), lab = v.nextElementSibling;
    v.addEventListener("input", () => { lab.textContent = `${v.value} %`; });
    v.addEventListener("change", () => game.settings.set(MOD, "bruitagesVolume", Number(v.value)));
    result.querySelector(".fllb-tous input").addEventListener("change", (e) => game.settings.set(MOD, "bruitagesTous", e.target.checked));
  }

  /** Le bouton cliqué s'allume un instant. */
  marquer(id) {
    const b = this.element?.querySelector(`[data-b="${id}"]`);
    if (!b) return;
    b.classList.add("joue"); setTimeout(() => b.classList.remove("joue"), 1200);
  }
}

let app = null;
export function ouvrir() {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ lance les bruitages.");
  app ??= new Bruitages();
  app.rendered ? app.close() : app.render(true);
}

Hooks.once("ready", () => {
  game.socket.on(`module.${MOD}`, (d) => {
    if (d?.t !== "stopBruitages") return;
    for (const s of game.audio.playing?.values?.() ?? []) if (String(s.src ?? "").includes(`/${MOD}/assets/bruitages/`)) try { s.stop(); } catch { /* rien */ }
  });
});
