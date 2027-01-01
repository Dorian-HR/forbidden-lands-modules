// Forbidden Lands – La Maison : le monde avance avec le calendrier.
// Quand la date change, les modules qui vivent au fil du temps (bourgs, forteresses) disent ce qu'il reste à jouer.
// Le MJ le voit dans le chat et dans la Maison, et joue tout d'un clic.
const MOD = "fl-maison";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/** Un module suivi offre aJouer() → [{ id, nom, quoi }], jouer(id) et recaler(id). */
const SUIVIS = [["fl-bourgs", "FLBourgs"], ["fl-chateaux", "FLChateaux"]];
const modules = () => SUIVIS.filter(([id]) => game.modules.get(id)?.active).map(([, g]) => globalThis[g]).filter((m) => m?.aJouer);

/** Tout ce que le calendrier demande de jouer, tous modules confondus. */
export function aJouer() {
  if (!game.user.isGM) return [];
  return modules().flatMap((m) => { try { return m.aJouer(); } catch (e) { console.warn(`${MOD} | suivi du monde`, e); return []; } });
}
export async function toutJouer() { for (const m of modules()) if (m.aJouer().length) await m.jouer(); await ranger(); }
export async function rienJouer() { for (const m of modules()) if (m.aJouer().length) await m.recaler(); await ranger(); ui.notifications.info("Les bourgs et les forteresses reprennent à la date d'aujourd'hui, sans rien jouer."); }

/* ------------------------------------------------------------------ le message au MJ */
const messages = () => game.messages.filter((m) => m.flags?.[MOD]?.monde);
/** Un seul message à la fois : l'ancien s'efface quand il ne dit plus vrai. */
async function ranger() { for (const m of messages()) await m.delete(); rafraichir?.(); }
async function annoncer() {
  if (!game.users.activeGM?.isSelf) return;
  const mode = game.settings.get(MOD, "monde"), l = aJouer(), texte = l.map((x) => `${x.nom} : ${x.quoi}`).join("\n");
  if (!l.length) { if (messages().length) await ranger(); return; }
  if (mode === "auto") return toutJouer();
  if (mode !== "demander" || messages().some((m) => m.flags[MOD].monde === texte)) return;
  await ranger();
  await ChatMessage.create({ content: `<div class="flmz-monde"><h3>Le temps a passé</h3><ul>${l.map((x) => `<li><b>${esc(x.nom)}</b> : ${esc(x.quoi)}</li>`).join("")}</ul>
    <div class="flmz-monde-boutons"><button type="button" data-flmz-monde="jouer"><i class="fa-solid fa-dice"></i> Tout jouer</button><button type="button" data-flmz-monde="rien">Sans rien jouer</button></div></div>`,
    speaker: { alias: "La Maison" }, whisper: game.users.filter((u) => u.isGM).map((u) => u.id), flags: { [MOD]: { monde: texte } } });
}

let attente = null, rafraichir = null, occupe = false;
/** Un clic sur « Tout jouer » ou « Sans rien jouer », dans le chat ou dans la Maison. Deux clics rapides n'en font qu'un. */
export async function agir(quoi) {
  if (occupe || !game.user.isGM) return; occupe = true;
  try { await (quoi === "jouer" ? toutJouer() : rienJouer()); } catch (e) { console.error(e); ui.notifications.error("Le suivi du monde a rencontré une erreur (voir la console F12)."); } finally { occupe = false; }
}
export function inscrireMonde(maj) {
  rafraichir = maj;
  Hooks.once("init", () => game.settings.register(MOD, "monde", { name: "Quand le temps passe", hint: "Ce que font les bourgs et les forteresses quand une semaine ou un mois s'achève dans Le Temps des Contrées.", scope: "world", config: true, type: String,
    choices: { demander: "Prévenir le MJ, qui joue d'un clic", auto: "Tout jouer tout de suite", non: "Ne rien dire" }, default: "demander" }));
  // on attend que la date se pose : avancer de dix jours peut se faire en plusieurs pas
  Hooks.on("updateWorldTime", () => { clearTimeout(attente); attente = setTimeout(() => { if (occupe) return; annoncer().catch((e) => console.error(`${MOD} | suivi du monde`, e)); rafraichir?.(); }, 1200); });
  Hooks.on("renderChatMessageHTML", (msg, html) => { const el = html instanceof HTMLElement ? html : html?.[0]; el?.querySelectorAll?.("[data-flmz-monde]").forEach((b) => b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); return agir(b.dataset.flmzMonde); })); });
}
