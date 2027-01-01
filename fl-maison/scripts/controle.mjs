// Forbidden Lands – La Maison : le contrôle des modules.
// Garde les erreurs de nos modules, les signale clairement, et compare les versions installées à celles du dépôt.

/** L'objet que chaque module pose au démarrage : absent, c'est que le module n'a pas démarré. */
export const PORTES = { "fl-temps": "FLTemps", "fl-lieux": "flLieux", "fl-savoir": "FLSavoir", "fl-experience": "FLExperience", "fl-compagnons": "FLCompagnons", "journal-de-groupe": "JournalDeGroupe",
  "fl-marchand": "FLMarchand", "fl-regles": "FLRegles", "fl-toxicite": "FLToxicite", "fl-campagne": "flCampagne", "fl-villages": "FLVillages", "fl-chateaux": "FLChateaux", "fl-rencontres": "FLRencontres",
  "fl-bourgs": "FLBourgs", "fl-pieges": "FLPieges", "fl-batailles": "FLBatailles", "fl-danger": "FLDanger", "fl-cornechamps": "FLCornechamps", "fl-combat": "flCombat", "fl-actions": "flActions", "fl-effets": "FLEffets" };
/** Les modules qui ont besoin d'un contenu privé pour se remplir. */
const PRIVES = ["fl-villages", "fl-pieges", "fl-rencontres", "fl-chateaux"];
const NOTRE = /modules\/((?:fl-|journal-de-groupe|reforged-power-|spells-sorcerers-)[a-z0-9-]*)/;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nosModules = () => [...game.modules.values()].filter((m) => /^(fl-|journal-de-groupe$|reforged-power-|spells-sorcerers-)/.test(m.id)).sort((a, b) => a.title.localeCompare(b.title, "fr"));
const court = (t) => String(t).replace(/^Forbidden Lands\s*[–-]\s*/, "");

/* ------------------------------------------------------------------ erreurs */
const ERREURS = []; let clic = null;
/** Note une erreur si elle vient d'un de nos modules (d'après sa trace) ou du bouton qu'on vient de cliquer. */
function noter(e, ou = "") {
  const trace = String(e?.stack ?? ""), module = trace.match(NOTRE)?.[1] ?? null, recent = clic && Date.now() - clic.t < 5000 ? clic : null;
  if (!module && !ou) return;
  const message = String(e?.message ?? e).slice(0, 300), x = ERREURS.find((y) => y.message === message && y.module === module);
  if (x) { x.n++; x.quand = new Date(); } else ERREURS.push({ module, message, ou: ou || (recent ? `ouverture de « ${recent.nom} »` : ""), trace: trace.split("\n").slice(1, 4).map((l) => l.trim().replace(/https?:\/\/[^/]+\//, "")).join(" < "), quand: new Date(), n: 1 });
  if (ERREURS.length > 30) ERREURS.shift();
  if (recent && !recent.dit && game.user?.isGM) { recent.dit = true; ui.notifications.error(`« ${recent.nom} » ne s'est pas ouvert correctement : ${message}. Maison › Contrôle des modules : « Copier le rapport » donne de quoi corriger.`, { permanent: true }); }
  if (fenetre?.rendered) fenetre.render();
}
window.addEventListener("error", (ev) => noter(ev.error ?? ev.message));
window.addEventListener("unhandledrejection", (ev) => noter(ev.reason));
Hooks.on("error", (lieu, e) => noter(e));

/** Lance un outil de la Maison et dit ce qui ne va pas, au lieu de ne rien faire. */
export async function lancer(nom, id, action) {
  clic = { nom, t: Date.now() };
  if (id && PORTES[id] && !globalThis[PORTES[id]]) {
    clic.dit = true; // un seul message à l'écran
    noter(new Error("le module est activé mais n'a pas démarré"), `démarrage de « ${nom} »`);
    return ui.notifications.error(`« ${nom} » est activé mais n'a pas démarré. Rechargez la page (F5) ; si rien ne change, mettez le module à jour ou réinstallez-le.`);
  }
  try { return await action(); } catch (e) { noter(e, `ouverture de « ${nom} »`); console.error(`fl-maison | ${nom}`, e); }
}

/* ------------------------------------------------------------------ versions */
const DEPOT = "https://raw.githubusercontent.com/Dorian-HR/forbidden-lands-modules/main";
const EN_LIGNE = new Map(); let verifie = null;
async function verifier() {
  verifie = "cours"; fenetre?.render();
  const l = nosModules().filter((m) => !m.id.endsWith("-prive"));
  await Promise.all(l.map(async (m) => { try { const r = await fetch(`${DEPOT}/${m.id}/module.json`, { cache: "no-store" }); if (r.ok) EN_LIGNE.set(m.id, (await r.json()).version); } catch { /* hors ligne */ } }));
  verifie = l.length && !EN_LIGNE.size ? "echec" : "fait"; if (fenetre?.rendered) fenetre.render();
}
/** L'état d'un module : [classe, icône, texte]. */
function etat(m) {
  const neuf = EN_LIGNE.get(m.id);
  if (neuf && foundry.utils.isNewerVersion(neuf, m.version)) return ["flmz-neuf", "fa-circle-up", `version ${neuf} disponible`];
  if (!m.active) return ["flmz-off", "fa-circle-minus", "installé, non activé"];
  if (m.id === "fl-effets") { const q = ["sequencer", "JB2A_DnD5e"].filter((x) => !game.modules.get(x)?.active && !(x === "JB2A_DnD5e" && game.modules.get("jb2a_patreon")?.active)); if (q.length) return ["flmz-ko", "fa-triangle-exclamation", `il manque ${q.join(" et ")}`]; }
  if (PORTES[m.id] && !globalThis[PORTES[m.id]] && !(m.id === "fl-cornechamps" && !game.user.isGM)) return ["flmz-ko", "fa-triangle-exclamation", "activé, mais n'a pas démarré"];
  if (PRIVES.includes(m.id) && !game.modules.get(`${m.id}-prive`)?.active) return ["flmz-vide", "fa-box-open", game.modules.get(`${m.id}-prive`) ? "contenu privé installé, à activer" : "contenu privé absent"];
  return ["flmz-ok", "fa-check", neuf ? "à jour" : "activé"];
}
function rapport() {
  const r = game.release ?? {};
  return [`Foundry ${r.version ?? game.version} · ${game.system.title} ${game.system.version} · ${new Date().toLocaleString("fr-FR")}`, "",
    ...nosModules().map((m) => `${m.active ? "[x]" : "[ ]"} ${m.id} ${m.version} : ${etat(m)[2]}`), "",
    ERREURS.length ? "Erreurs depuis le dernier chargement :" : "Aucune erreur depuis le dernier chargement.",
    ...ERREURS.map((e) => `- ${e.quand.toLocaleTimeString("fr-FR")} ${e.module ?? ""} ${e.ou ? `(${e.ou}) ` : ""}: ${e.message}${e.n > 1 ? ` (×${e.n})` : ""}\n    ${e.trace}`)].join("\n");
}
async function copier() {
  const txt = rapport();
  try { await navigator.clipboard.writeText(txt); ui.notifications.info("Rapport copié : collez-le dans la conversation avec Claude."); }
  catch { // presse-papiers refusé (adresse sans https) : on montre le texte à copier à la main
    foundry.applications.api.DialogV2.prompt({ window: { title: "Rapport des modules" }, position: { width: 620 }, rejectClose: false, ok: { label: "Fermer" },
      content: `<p>Sélectionnez tout le texte (Cmd+A dans le cadre), puis copiez-le.</p><textarea rows="14" readonly style="width:100%;font-family:monospace;font-size:12px">${esc(txt)}</textarea>` }).catch(() => {});
  }
}

/* ------------------------------------------------------------------ fenêtre */
class Controle extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-maison-controle", classes: ["fl-maison-fenetre", "fl-maison-controle"], window: { title: "Contrôle des modules", icon: "fa-solid fa-stethoscope", resizable: true }, position: { width: 620, height: 640 } };
  async _renderHTML() {
    const el = document.createElement("div"); el.className = "flmz-controle";
    const l = nosModules().map((m) => [m, etat(m)]), neufs = l.filter(([, e]) => e[0] === "flmz-neuf").length, ko = l.filter(([, e]) => e[0] === "flmz-ko").length;
    const bilan = [verifie === "cours" ? "Je compare avec le dépôt…" : verifie === "echec" ? "Impossible de joindre le dépôt : les versions ne sont pas vérifiées." : neufs ? `${neufs} mise${neufs > 1 ? "s" : ""} à jour disponible${neufs > 1 ? "s" : ""}.` : verifie ? "Tout est à jour." : "",
      ko ? `${ko} module${ko > 1 ? "s" : ""} en panne.` : "", ERREURS.length ? `${ERREURS.length} erreur${ERREURS.length > 1 ? "s" : ""} depuis le dernier chargement.` : "Aucune erreur depuis le dernier chargement."].filter(Boolean).join(" ");
    el.innerHTML = `<p class="flmz-bilan">${esc(bilan)}</p>
      <div class="flmz-actes"><button type="button" data-c="copier"><i class="fa-solid fa-copy"></i> Copier le rapport</button><button type="button" data-c="verifier" ${verifie === "cours" ? "disabled" : ""}><i class="fa-solid fa-rotate"></i> Revérifier</button></div>
      ${neufs ? `<p class="flmz-aide">Pour mettre à jour : retournez à l'écran d'accueil de Foundry, <b>Modules complémentaires</b>, puis <b>Mettre à jour</b>.</p>` : ""}
      ${l.some(([, e]) => e[0] === "flmz-vide") ? `<p class="flmz-aide">« Contenu privé absent » : le module marche, mais ses tables sont dans un module privé à part.</p>` : ""}
      <table class="flmz-table"><thead><tr><th>Module</th><th>Version</th><th>État</th></tr></thead><tbody>${l.map(([m, [c, i, t]]) => `<tr class="${c}"><td>${esc(court(m.title))}</td><td>${esc(m.version)}</td><td><i class="fa-solid ${i}"></i> ${esc(t)}</td></tr>`).join("")}</tbody></table>
      ${ERREURS.length ? `<h3 class="flmz-rubrique">Erreurs</h3><ul class="flmz-erreurs">${[...ERREURS].reverse().map((e) => `<li><b>${esc(court(game.modules.get(e.module)?.title ?? "Foundry"))}</b>${e.ou ? `, ${esc(e.ou)}` : ""} : ${esc(e.message)}${e.n > 1 ? ` (${e.n} fois)` : ""}</li>`).join("")}</ul>` : ""}`;
    el.querySelector("[data-c=copier]").addEventListener("click", copier);
    el.querySelector("[data-c=verifier]").addEventListener("click", verifier);
    return el;
  }
  _replaceHTML(result, content) { const y = content.querySelector(".flmz-controle")?.scrollTop ?? 0; content.replaceChildren(result); result.scrollTop = y; }
}
let fenetre = null;
export function controler() {
  fenetre ??= new Controle();
  if (!verifie || verifie === "echec") verifier();
  return fenetre.render({ force: true });
}
