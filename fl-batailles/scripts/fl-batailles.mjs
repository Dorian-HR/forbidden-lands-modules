// Forbidden Lands – Batailles et sièges
// La fenêtre du MJ : champ de bataille, armées, siège, campagne, événements, place forte et règles.
// Aucun texte des livres dans ce module : unités toutes prêtes, événements et règles viennent du module privé « fl-batailles-prive ».
import * as M from "./moteur.mjs";
const MOD = "fl-batailles";
const PRIVE = "fl-batailles-prive";
const SYS_ART = "systems/forbidden-lands/assets/journal-art";
const DOSSIER = "Batailles et sièges";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const copie = (x) => JSON.parse(JSON.stringify(x));
const signe = (n) => n > 0 ? `+${n}` : `${n}`;

/* ------------------------------------------------------------------ données du module privé */
let DATA = null, CHARGE = false;
async function charger() {
  CHARGE = true; DATA = null;
  if (!game.modules.get(PRIVE)?.active) return;
  try { const r = await fetch(`modules/${PRIVE}/donnees/batailles.json`, { cache: "no-cache" }); // les règles du contenu privé portent encore l'ancien nom de styles
    const d = r.ok ? JSON.parse((await r.text()).replace(/\bflb-(?=[a-z])/g, "flba-")) : null; if (d?.format === MOD) DATA = d; }
  catch (e) { console.warn("fl-batailles | contenu privé illisible", e); }
}

/* ------------------------------------------------------------------ état, gardé dans le monde */
let E = null, AVANT = [];
function lire() { const x = game.settings.get(MOD, "bataille"); return x?.version ? copie(x) : M.nouvelEtat(); }
const garder = () => game.settings.set(MOD, "bataille", copie(E));
const retenir = () => { AVANT.push(copie(E)); AVANT = AVANT.slice(-15); };

/* ------------------------------------------------------------------ rendu des jets et du récit */
const deHTML = (v, cls = "", faces = 6) => `<span class="flba-de ${cls}${M.reussites(v) ? " flba-six" : v === 1 && !/av|prot/.test(cls) ? " flba-d-un" : ""}"${faces > 6 ? ` title="D${faces}"` : ""}>${v}</span>`;
function jetHTML(j) {
  const l = [...(j.base ?? []).map((v) => deHTML(v)), ...(j.av ?? []).map((v) => deHTML(v, "flba-d-av")), ...(j.heros ? [deHTML(j.heros, "flba-d-heros")] : []), ...(j.sp ?? []).map((x) => deHTML(x.v, "flba-d-heros", x.faces)),
    ...(j.prot ?? []).map((v) => deHTML(v, "flba-d-prot")), ...(j.siege ?? []).map((v) => deHTML(v, "flba-d-siege"))];
  return l.length ? `<div><span>${esc(j.nom)}${j.prot ? " (protection)" : ""}</span>${l.join("")}</div>` : "";
}
const blocHTML = (b) => `<div class="flba-bloc"><h4>${esc(b.titre)}</h4>${b.jets?.length ? `<div class="flba-jets">${b.jets.map(jetHTML).join("")}</div>` : ""}${b.lignes.map((x) => `<p>${esc(x)}</p>`).join("")}</div>`;
const LEGENDE = `<div class="flba-legende"><span><span class="flba-de">4</span> base</span><span><span class="flba-de flba-d-av">4</span> avantage</span><span><span class="flba-de flba-d-heros">4</span> personnage, artefact</span><span><span class="flba-de flba-d-prot">4</span> protection</span></div>`;
const MJ = () => game.users.filter((u) => u.isGM).map((u) => u.id);
async function auChat(titre, corps, { tous = null } = {}) {
  const visible = tous ?? game.settings.get(MOD, "public");
  return ChatMessage.create({ content: `<div class="flba-chat"><h3>${esc(titre)}</h3>${corps}</div>`, speaker: { alias: "La bataille" }, ...(visible ? {} : { whisper: MJ() }) });
}

/* ------------------------------------------------------------------ rendu sans clignotement (repris de fl-pieges) */
function morphKey(n) { if (n.nodeType !== 1) return null; for (const a of ["data-k", "data-tab"]) { const v = n.getAttribute(a); if (v != null) return `${n.tagName}|${a}|${v}`; } return null; }
const sameKind = (a, b) => a.nodeType === b.nodeType && (a.nodeType !== 1 || a.tagName === b.tagName);
function morphNode(from, to) {
  if (from.nodeType === 3 || from.nodeType === 8) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return; }
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  if (from.tagName === "INPUT") {
    if (from.type === "checkbox") { const c = to.hasAttribute("checked"); if (from.checked !== c) from.checked = c; }
    else { const v = to.getAttribute("value") ?? ""; if (from.value !== v && !(from === document.activeElement && from.type === "search")) from.value = v; }
    return;
  }
  morphChildren(from, to);
  if (from.tagName === "SELECT") { const o = to.querySelector("option[selected]") ?? to.querySelector("option"); if (o && from.value !== o.value) from.value = o.value; }
}
function morphChildren(from, to) {
  const keyed = new Map();
  for (let n = from.firstChild; n; n = n.nextSibling) { const k = morphKey(n); if (k && !keyed.has(k)) keyed.set(k, n); }
  let cur = from.firstChild;
  for (const t of [...to.childNodes]) {
    const k = morphKey(t); let m = null;
    if (k && keyed.has(k)) { m = keyed.get(k); keyed.delete(k); } else if (!k && cur && !morphKey(cur) && sameKind(cur, t)) m = cur;
    if (m && !sameKind(m, t)) m = null;
    if (m) { if (m === cur) cur = cur.nextSibling; else from.insertBefore(m, cur); morphNode(m, t); } else from.insertBefore(t, cur);
  }
  while (cur) { const nx = cur.nextSibling; from.removeChild(cur); cur = nx; }
}

/** À l'ouverture d'un siège, les troupes trop nombreuses des défenseurs sont scindées. */
function enSiege() {
  if (E.mode !== "siege") return; const n = M.ajuster(E);
  if (n) ui.notifications.info(`En siège, une troupe à pied des défenseurs compte 50 combattants au plus : ${n} troupe(s) scindée(s), les nouvelles attendent en réserve.`);
}

/* ------------------------------------------------------------------ petits morceaux de formulaire */
const opts = (l, v) => l.map(([k, n]) => `<option value="${esc(k)}" ${String(v ?? "") === String(k) ? "selected" : ""}>${esc(n)}</option>`).join("");
const noms = (o) => Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? v : v.nom]);
const champ = (lib, corps, large = false) => `<label${large ? ` class="flba-large"` : ""}>${esc(lib)}${corps}</label>`;
const nombre = (attr, v, min = 0, max = 99999) => `<input type="number" ${attr} value="${esc(v)}" min="${min}" max="${max}" step="1">`;
const coche = (attr, v, lib) => `<label><input type="checkbox" ${attr} ${v ? "checked" : ""}><span>${esc(lib)}</span></label>`;
const bouton = (act, icone, lib, { cls = "flba-small", extra = "" } = {}) => `<button type="button" class="${cls}" data-act="${act}" ${extra}><i class="fa-solid ${icone}"></i> ${esc(lib)}</button>`;

/** Demande quelques nombres. Rend null si l'on ferme la fenêtre. */
async function demander(titre, champs, note = "") {
  const DV = foundry.applications.api.DialogV2;
  const content = `${note ? `<p>${esc(note)}</p>` : ""}${champs.map(([k, lib, v]) => `<div class="form-group"><label>${esc(lib)}</label><div class="form-fields"><input type="number" name="${k}" value="${v}" min="0" step="1"></div></div>`).join("")}`;
  return DV.prompt({ window: { title: titre }, classes: ["fl-batailles"], content, rejectClose: false,
    ok: { label: "Valider", callback: (ev, b) => Object.fromEntries(champs.map(([k]) => [k, Math.max(0, Math.floor(Number(b.form.elements[k].value) || 0))])) } });
}
const confirmer = (titre, texte) => foundry.applications.api.DialogV2.confirm({ window: { title: titre }, content: `<p>${esc(texte)}</p>`, rejectClose: false });

/* ------------------------------------------------------------------ fenêtre */
const TABS = [["bataille", "Bataille"], ["armees", "Armées"], ["siege", "Siège"], ["campagne", "Campagne"], ["evenements", "Événements"], ["place", "Place forte"], ["regles", "Règles"]];
const EVT = { monstres: "Contre des monstres", cavalerie: "Contre de la cavalerie", infanterie: "Contre de l'infanterie", assaillant: "Siège : côté assaillants", defenseur: "Siège : côté défenseurs" };

class BataillesApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "fl-batailles", classes: ["fl-batailles"], tag: "div", window: { title: "Batailles et sièges", icon: "fa-solid fa-shield-halved", resizable: true }, position: { width: 1040, height: 800 } };
  tab = "bataille";
  sel = null;          // troupe choisie
  evt = { table: "infanterie", jet: null };
  regle = 0;
  village = 100;
  fourrage = {};       // troupes envoyées au fourrage

  async _renderHTML() {
    if (!CHARGE) await charger();
    E ??= lire();
    const nav = TABS.map(([id, l]) => `<a class="flba-tab${this.tab === id ? " active" : ""}" data-tab="${id}"><span>${l}</span></a>`).join("");
    const body = { bataille: () => this.#bataille(), armees: () => this.#armees(), siege: () => this.#siege(), campagne: () => this.#campagne(), evenements: () => this.#evenements(), place: () => this.#place(), regles: () => this.#regles() }[this.tab]();
    return `<nav class="flba-nav">${nav}</nav><section class="flba-body">${body}</section>`;
  }
  _replaceHTML(html, content) {
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    const cle = `${this.tab}|${this.sel}|${this.regle}`;
    morphChildren(content, tpl.content);
    if (this._last !== cle) content.querySelector(".flba-detail")?.scrollTo?.(0, 0);
    if (this._last?.split("|")[0] !== this.tab) { const b = content.querySelector(".flba-body"); b?.classList.remove("flba-enter"); void b?.offsetWidth; b?.classList.add("flba-enter"); }
    this._last = cle;
  }
  _onRender() {
    const el = this.element; if (el.dataset.flbBound) return; el.dataset.flbBound = "1";
    el.addEventListener("click", (ev) => this.#click(ev));
    el.addEventListener("change", (ev) => this.#change(ev));
  }
  _onClose(o) { super._onClose?.(o); delete this.element?.dataset?.flbBound; }

  get troupe() { return E.troupes.find((t) => t.id === this.sel) ?? null; }
  #prive(quoi) {
    return `<div class="flba-empty"><img class="flba-raven" src="${SYS_ART}/ravens/raven4.webp" alt=""><h2>${esc(quoi)}</h2>
      <p>Ce module ne contient aucun texte des livres. Cette page se remplit avec le module privé <b>fl-batailles-prive</b> : activez-le dans ce monde, puis réessayez.</p>
      ${bouton("recharger", "fa-rotate", "Réessayer", { cls: "flba-official" })}</div>`;
  }

  /* ---------------- bataille */
  #carte(t, reserve = false) {
    const n = M.desBase(E, t);
    const signes = [t.pj && t.pj.etat !== "mort" ? `<span class="flba-heros" title="${esc(t.pj.nom)}${t.pj.etat ? " (Brisé)" : ""}"><i class="fa-solid ${t.pj.etat ? "fa-user-injured" : "fa-crown"}"></i></span>` : "", t.tir ? `<i class="fa-solid fa-bullseye" title="${esc(M.TIR[t.tir].nom)}"></i>` : "", t.faim ? `<i class="fa-solid fa-bowl-food" title="Affamée"></i>` : "",
      t.fuyards.length ? `<span title="Fuyards"><i class="fa-solid fa-person-running"></i> ${t.fuyards.reduce((s, f) => s + f.hommes, 0)}</span>` : ""].filter(Boolean).join(" ");
    return `<div class="flba-troupe${reserve ? " flba-reserve" : ""}${this.sel === t.id ? " sel" : ""}" data-troupe="${t.id}" data-k="t:${t.id}"><b>${esc(t.nom)}</b>
      <div class="flba-infos"><span>${t.effectif}</span><span class="flba-pions" title="${n} dé(s) de base">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span><span class="flba-moral" title="Moral"><i class="fa-solid fa-flag"></i> ${t.moral}</span>${signes}</div></div>`;
  }
  #etatSection(i) {
    const a = M.front(E, 0, i), b = M.front(E, 1, i), sec = E.sections[i], m = sec.mur;
    const mur = E.mode === "siege" ? (m.ouvert ? ["flba-breche", "brèche ouverte"] : m.pris ? ["flba-breche", "on se bat sur le mur"] : ["flba-mur", `mur${m.des ? ` (${signe(m.des)})` : ""}`]) : null;
    let etat = !a && !b ? "personne" : !a || !b ? "champ libre" : sec.cle !== `${a.id}|${b.id}` ? "face à face" : sec.approche ? `approche, ${sec.approche} tour${sec.approche > 1 ? "s" : ""} de tir` : "au contact";
    return `<div class="flba-etat ${mur ? mur[0] : etat === "au contact" ? "flba-choc" : ""}">${esc(sec.nom)}<br>${esc(mur ? `${mur[1]} · ${etat}` : etat)}</div>`;
  }
  #bataille() {
    const n = E.sections.length, cellule = (camp, i) => {
      const l = M.enLigne(E, camp, i), f = l[0], r = l.slice(1), front = f ? this.#carte(f) : `<div class="flba-vide-case">vide</div>`, res = (camp === 1 ? [...r].reverse() : r).map((t) => this.#carte(t, true)).join("");
      return `<div class="flba-colonne${camp === 1 ? " flba-haut-camp" : ""}">${camp === 1 ? res + front : front + res}</div>`;
    };
    const camp = (c) => {
      const b = M.bilan(E, c), arr = E.troupes.filter((t) => t.camp === c && (t.section < 0 || t.detruite) && (t.effectif > 0 || t.fuyards.length) && !(t.detruite && !t.fuyards.length));
      const nom = `<div class="flba-camp-nom">${esc(E.camps[c].nom)} <small>${b.hommes} combattants</small></div>`;
      const front = `<div class="flba-front" style="--flba-n:${n}">${E.sections.map((_, i) => cellule(c, i)).join("")}</div>`;
      const arriere = arr.length ? `<div class="flba-arriere">${arr.map((t) => this.#carte(t, true)).join("")}</div>` : "";
      return c === 1 ? nom + arriere + front : front + arriere + nom;
    };
    const dernier = E.journal[0];
    const vide = !E.troupes.length;
    const gauche = vide ? `<div class="flba-accueil"><h2>Le champ est vide</h2><p class="flba-sub">Levez d'abord vos armées</p><p>Allez dans « Armées » pour créer les troupes des deux camps et les placer. Revenez ensuite ici lancer les tours de bataille.</p>
        <p class="flba-center">${bouton("vers-armees", "fa-people-group", "Lever les armées", { cls: "flba-official" })}</p></div>`
      : `${camp(1)}<div class="flba-front" style="--flba-n:${n}">${E.sections.map((_, i) => this.#etatSection(i)).join("")}</div>${camp(0)}
        ${dernier ? `<div class="flba-recit"><h3>Tour ${dernier.tour}</h3>${LEGENDE}${dernier.blocs.map(blocHTML).join("")}</div>` : `<p class="flba-hint flba-center">Avant le premier tour : le discours du général, puis « Lancer le tour ». Chaque tour dure un quart d'heure.</p>`}`;
    return `<div class="flba-barre"><span class="flba-tour">${E.tour ? `Tour ${E.tour}` : "Avant la bataille"}<small>${E.mode === "siege" ? "assaut d'une place forte" : "bataille rangée"}</small></span>
        <select data-e="mode">${opts([["champ", "Bataille rangée"], ["siege", "Siège"]], E.mode)}</select>
        ${bouton("discours", "fa-bullhorn", "Discours")}
        ${bouton("tour", "fa-dice", "Lancer le tour", { cls: "flba-official", extra: vide ? "disabled" : "" })}
        ${bouton("annuler", "fa-rotate-left", "Annuler", { extra: AVANT.length ? "" : "disabled" })}
        ${bouton("nouvelle", "fa-flag", "Nouvelle bataille")}</div>
      <div class="flba-split flba-champ-split"><div class="flba-gauche">${gauche}</div><div class="flba-detail">${this.#resume()}</div></div>`;
  }
  /** Le volet de droite : la troupe choisie, ses dés et ses ordres. */
  #resume() {
    const t = this.troupe;
    if (!t) return `<div class="flba-accueil"><h3>Une troupe</h3><p>Cliquez sur une troupe pour voir ses dés et lui donner des ordres.</p>
      <div class="flba-coches">${coche(`data-pub="1"`, game.settings.get(MOD, "public"), "Montrer les résultats aux joueurs")}</div><p class="flba-hint">Décoché, les jets et le récit n'arrivent que chez le MJ.</p></div>`;
    const f = t.section >= 0 ? M.front(E, 1 - t.camp, t.section) : null, sec = E.sections[t.section];
    const phase = f && t.tir && sec && !(sec.contact && sec.cle.includes(t.id)) ? "tir" : "contact";
    const c = M.composer(E, t, f, { phase }), li = (l, v) => `<li><span>${esc(l)}</span><b>${esc(v)}</b></li>`;
    const p = ["", "projectile", "jet"].map((g) => M.protection(t, g));
    const fu = t.fuyards.reduce((s, x) => s + x.des, 0), auFront = M.estAuFront(E, t);
    const persos = E.troupes.filter((x) => x.camp === t.camp && x.id !== t.id && x.pj && x.pj.etat !== "mort" && x.pj.etat !== "brise");
    return `<div class="flba-fiche" data-k="r:${t.id}"><header class="flba-tete"><h1 style="font-size:26px">${esc(t.nom)}</h1><p class="flba-soustitre">${esc(M.TYPES[t.type].nom)}</p></header>
      <p class="flba-center">${t.effectif} combattants · moral ${t.moral}${f ? ` · face à ${esc(f.nom)}` : ""}</p>
      <ul class="flba-des-detail">${li("Dés de base", c.base)}${c.liste.map((x) => li(x.nom, signe(x.n))).join("")}${li(`Dés d'avantage${c.total > c.avantage ? ` (${c.total}, limités par la base)` : ""}`, c.avantage)}
        ${c.libres.map((x) => li(`${x.nom} (hors limite)`, signe(x.n))).join("")}${c.speciaux.map((x) => li(x.nom, `D${x.faces}`)).join("")}
        ${li("Protection (mêlée, tir, jet)", p.join(" / "))}${li("Flanche sur", M.seuilPeur(t) > 1 ? `1 à ${M.seuilPeur(t)}` : "1")}</ul>
      <h4>Ordres</h4><div class="flba-buttons">
        ${!t.detruite && t.section >= 0 && !auFront ? bouton("devant", "fa-arrow-up", "Relever la première ligne") : ""}
        ${!t.detruite && auFront ? bouton("replier", "fa-arrow-down", "Se replier") : ""}
        ${fu ? bouton("rallier", "fa-bullhorn", `Rallier les fuyards (${fu} dé${fu > 1 ? "s" : ""})`) + bouton("executer", "fa-skull", "Mort aux lâches") : ""}
        ${!t.detruite ? bouton("moral", "fa-flag", "Jet de moral") + bouton("scinder", "fa-code-branch", "Scinder") : ""}
        ${bouton("modifier", "fa-pen", "Modifier")}</div>
      ${t.detruite ? "" : `<div class="flba-grille">
        ${champ("Section", `<select data-place>${opts([[-1, "À l'arrière"], ...E.sections.map((x, i) => [i, x.nom])], t.section)}</select>`)}
        ${champ("Arme de mêlée tenue", `<select data-t="melee">${opts(noms(M.MELEE), t.melee)}</select>`)}
        ${champ("Manœuvre", `<select data-t="manoeuvre">${opts([["", "Aucune"], ["flanc", "Attaque de flanc"], ["revers", "Attaque à revers"]], t.manoeuvre)}</select>`)}
        ${champ("Si personne en face, vise", `<select data-t="cible">${opts([["", "Le plus proche"], ...E.sections.map((x, i) => [i, x.nom])], t.cible)}</select>`)}
        ${champ("Dés en plus au prochain jet", nombre(`data-t="coup"`, t.coup, -5, 10))}
        ${champ("Moral", nombre(`data-t="moral"`, t.moral, 0, 99))}</div>
      <div class="flba-coches">${coche(`data-t="survie"`, t.survie, "Lutte pour sa survie")}
        ${coche(`data-t="second"`, t.second, "Frappe en second ce tour")}
        ${t.camp === 1 && E.mode === "siege" ? coche(`data-t="sansPremier"`, t.sansPremier, "Ne frappe pas en premier ce tour") : ""}
        ${t.tir ? coche(`data-t="soutien"`, t.soutien, "En seconde ligne, tirer dans la mêlée") + coche(`data-t="tirContact"`, t.tirContact, "Garder l'arme de tir au contact") : ""}
        ${t.type === "cavalerie" && t.cavalier ? coche(`data-t="charge"`, t.charge, "Charger au prochain choc (1 moral)") : ""}
        ${t.type === "cavalerie" && t.tir ? coche(`data-t="mobilite"`, t.mobilite, "Avantage de mobilité") : ""}</div>`}
      ${persos.length && !t.pj && !t.detruite ? `<h4>Faire venir un personnage</h4><div class="flba-buttons">${persos.map((x) => bouton("venir", "fa-crown", x.pj.nom || "Personnage", { extra: `data-de="${x.id}"` })).join("")}</div>` : ""}</div>`;
  }

  /* ---------------- armées */
  #armees() {
    const col = (c) => {
      const l = E.troupes.filter((t) => t.camp === c);
      return `<label class="flba-row" style="margin:6px 0"><input type="text" data-camp="${c}" value="${esc(E.camps[c].nom)}"></label><ul class="flba-liste">${l.map((t) => `<li class="${this.sel === t.id ? "sel" : ""}" data-troupe="${t.id}" data-k="l:${t.id}"><span>${esc(t.nom)}</span><span class="flba-tag">${t.detruite ? "hors de combat" : `${t.effectif} · ${M.desBase(E, t)} D`}</span>
        <span class="flba-res">${esc(M.TYPES[t.type].nom)}, ${esc(t.section < 0 ? "à l'arrière" : E.sections[t.section]?.nom ?? "")}</span></li>`).join("") || `<li class="flba-rien">Aucune troupe.</li>`}</ul>
        <p class="flba-center">${DATA ? `<select data-unite="${c}"><option value="">Ajouter une unité toute prête…</option>${DATA.unites.map((u, i) => `<option value="${i}">${esc(u.nom)}</option>`).join("")}</select>` : ""}</p>
        <p class="flba-center">${bouton("ajouter", "fa-plus", "Nouvelle troupe", { extra: `data-c="${c}"` })}</p>`;
    };
    return `<div class="flba-split"><div class="flba-gauche">${col(0)}<hr>${col(1)}</div><div class="flba-detail">${this.#formulaire()}</div></div>`;
  }
  #formulaire() {
    const t = this.troupe;
    if (!t) return `<div class="flba-accueil"><h2>Lever les armées</h2><p class="flba-sub">Une troupe par section, des réserves derrière</p>
      <p>${DATA ? "Choisissez une unité toute prête dans la liste, ou créez" : "Créez"} une troupe et réglez son type, ses armes et ses protections. Une troupe ne mélange pas les genres : à chaque genre sa troupe. Il faut 20 fantassins ou tirailleurs, 5 cavaliers ou 1 monstre par dé, et 5 dés au plus.</p></div>`;
    const max = M.maximum(E, t), u = t.pj;
    return `<div class="flba-fiche" data-k="f:${t.id}"><div class="flba-buttons flba-haut">${bouton("dupliquer", "fa-copy", "Dupliquer")}${bouton("scinder", "fa-code-branch", "Scinder")}${bouton("supprimer", "fa-trash", "Supprimer")}</div>
      <h2>${esc(t.nom)}</h2><p class="flba-sub">${M.desBase(E, t)} dé(s) de base · ${M.coutJour(t)} pièces de cuivre par jour et par combattant</p>
      ${t.effectif > max ? `<p class="flba-alerte">Maximum ${max} : cliquez sur « Scinder ».</p>` : ""}
      ${t.note ? `<p class="flba-hint flba-center">${esc(t.note)}</p>` : ""}
      <h4>La troupe</h4><div class="flba-grille">
        ${champ("Nom", `<input type="text" data-t="nom" value="${esc(t.nom)}">`, true)}
        ${champ("Genre", `<select data-t="type">${opts(noms(M.TYPES), t.type)}</select>`)}
        ${champ("Combattants", nombre(`data-t="effectif"`, t.effectif))}
        ${champ("Moral", nombre(`data-t="moral"`, t.moral, 0, 99))}
        ${champ("Peuple", `<select data-t="peuple">${opts(noms(M.PEUPLES), t.peuple)}</select>`)}
        ${champ("Taille", `<select data-t="taille">${opts([["", `D'après le genre (${M.TYPES[t.type].taille})`], ...noms(M.TAILLES)], t.taille)}</select>`)}
        ${champ("Section", `<select data-place>${opts([[-1, "À l'arrière"], ...E.sections.map((x, i) => [i, x.nom])], t.section)}</select>`)}</div>
      <h4>Armes et protections</h4><div class="flba-grille">
        ${champ("Mêlée", `<select data-t="melee">${opts(noms(M.MELEE), t.melee)}</select>`)}
        ${champ("Tir", `<select data-t="tir">${opts([["", "Aucune"], ...noms(M.TIR)], t.tir)}</select>`)}
        ${champ("Armes de jet (volées)", nombre(`data-t="jet"`, t.jet, 0, 5))}
        ${champ("Bouclier", `<select data-t="bouclier">${opts([["", "Aucun"], ...noms(M.BOUCLIERS)], t.bouclier)}</select>`)}
        ${champ("Armure", `<select data-t="armure">${opts([["", "Aucune"], ...noms(M.ARMURES)], t.armure)}</select>`)}
        ${champ("Solde du livre, si différente", nombre(`data-t="cout"`, t.cout ?? "", 0, 999))}</div>
      <p class="flba-hint">Le bouclier ne sert pas avec une arme à deux mains, une arme d'hast ou un arc en main.</p>
      <div class="flba-coches">${coche(`data-t="contondant"`, t.contondant, "Armes contondantes")}</div>
      <h4>Avantages</h4><div class="flba-coches">
        ${coche(`data-t="entrainee"`, t.entrainee, "Bien entraînée")}${coche(`data-t="demoniaque"`, t.demoniaque, "Démons ou Difformes")}
        ${coche(`data-t="ferveur"`, t.ferveur, "Ferveur contre tous")}${coche(`data-t="survie"`, t.survie, "Lutte pour sa survie")}</div>
      <p class="flba-hint">Ferveur seulement contre :</p><div class="flba-coches">${Object.entries(M.PEUPLES).map(([k, n]) => coche(`data-contre="${k}"`, t.contre?.includes(k), n)).join("")}</div>
      <h4>Chefs</h4><div class="flba-grille">${[["commandant", "Commandant"], ["general", "Général"], ["cavalier", "Chef des cavaliers"]].map(([k, n]) => champ(n, `<select data-t="${k}">${opts([[0, "Non"], [1, "Rang 1"], [2, "Rang 2"], [3, "Rang 3"]], t[k])}</select>`)).join("")}</div>
      <div class="flba-coches">${coche(`data-heros="1"`, !!u, "Un personnage important combat ici")}</div>
      ${u ? `<div class="flba-grille">${champ("Personnage", `<input type="text" data-pj="nom" list="flba-acteurs" value="${esc(u.nom)}">`)}${champ("Force actuelle", nombre(`data-pj="force"`, u.force, 0, 20))}
        ${champ("Son dé", `<select data-pj="de">${opts([[6, "D6"], [8, "D8 (artefact)"], [10, "D10 (artefact)"], [12, "D12 (artefact)"]], u.de)}</select>`)}
        ${champ("État", `<select data-pj="etat">${opts([["", "Debout"], ["brise", "Brisé"], ["mort", "Mort"]], u.etat)}</select>`)}</div>
        <datalist id="flba-acteurs">${game.actors.filter((a) => a.type === "character").map((a) => `<option value="${esc(a.name)}"></option>`).join("")}</datalist>` : ""}
      <h4>Fatigue</h4><div class="flba-coches">${coche(`data-t="marche"`, t.marche, "Marche forcée")}${coche(`data-t="fatigue"`, t.fatigue, "Manque de sommeil")}${coche(`data-t="privee"`, t.privee, "Privée de vivres")}</div></div>`;
  }

  /* ---------------- siège */
  #siege() {
    if (E.mode !== "siege") return `<div class="flba-empty"><h2>Pas de siège en cours</h2><p>En siège, « ${esc(E.camps[0].nom)} » attaque la place forte et « ${esc(E.camps[1].nom)} » la défend. Les défenseurs à pied comptent un dé de base pour 10 combattants, au lieu de 20.</p><p class="flba-hint">Si c'est l'inverse, échangez les deux camps.</p>
      <p>${bouton("siege", "fa-chess-rook", "Commencer un siège", { cls: "flba-official" })} ${bouton("echanger", "fa-right-left", "Échanger les camps")}</p></div>`;
    const S = E.siege, sk = (k, l) => coche(`data-s="${k}"`, S[k], l);
    const sections = E.sections.map((x, i) => `<tr data-k="sec:${x.id}"><td><input type="text" data-sec="${i}" data-m="nom" value="${esc(x.nom)}"></td><td>${nombre(`data-sec="${i}" data-m="des"`, x.mur.des, 0, 4)}</td><td>${nombre(`data-sec="${i}" data-m="max"`, x.mur.max, 0, 4)}</td>
      <td><select data-sec="${i}" data-m="etat">${opts([["", "Tient"], ["pris", "Escaladé"], ["ouvert", "Brèche"]], x.mur.ouvert ? "ouvert" : x.mur.pris ? "pris" : "")}</select></td>
      <td>${bouton("reparer", "fa-hammer", "Réparer", { extra: `data-i="${i}"` })} ${E.sections.length > 1 ? bouton("sec-moins", "fa-xmark", "", { extra: `data-i="${i}" title="Retirer cette section"` }) : ""}</td></tr>`).join("");
    const troupes = E.troupes.filter((t) => t.camp === 0 && !t.detruite);
    const engins = E.engins.map((g) => { const def = M.ENGINS[g.type], tun = g.type === "tunnel"; return `<tr data-k="eng:${g.id}"><td><b>${def.nom}</b>${g.fini ? " (percé)" : g.detruit ? " (détruit)" : ""}</td>
      <td><select data-g="${g.id}" data-m="section">${opts(E.sections.map((x, i) => [i, x.nom]), g.section)}</select></td>
      <td>${tun ? `${g.avance} / ${g.but}, stabilité ${g.stabilite}<br><select data-g="${g.id}" data-m="troupe">${opts([["", "Qui creuse ?"], ...troupes.map((t) => [t.id, t.nom])], g.troupe)}</select>` : g.jours ? `${nombre(`data-g="${g.id}" data-m="jours"`, g.jours, 0, 99)} jour(s)` : `${g.des} dés`}</td>
      <td><label class="flba-row"><input type="checkbox" data-g="${g.id}" data-m="ingenieur" ${g.ingenieur ? "checked" : ""}> <select data-g="${g.id}" data-m="rang">${opts([[1, "rang 1"], [2, "rang 2"], [3, "rang 3"]], g.rang)}</select></label></td>
      <td>${bouton("eng-moins", "fa-xmark", "", { extra: `data-g="${g.id}" title="Retirer"` })}</td></tr>`; }).join("");
    return `<div class="flba-scroll"><div class="flba-large-page"><h2>Le siège</h2><p class="flba-sub">Assaillants : ${esc(E.camps[0].nom)} · Défenseurs : ${esc(E.camps[1].nom)}</p>
      <h4>Les murs, section par section</h4><table class="flba-table"><thead><tr><th>Section</th><th>Dés</th><th>Intact</th><th>État</th><th></th></tr></thead><tbody>${sections}</tbody></table>
      <p>${bouton("sec-plus", "fa-plus", "Ajouter une section")}</p>
      <h4>Défenses de la place</h4><div class="flba-coches">${sk("premier", "Murs ou palissade : frapper en premier")}${sk("tour", "Tour de garde (+1)")}${sk("donjon", "Maître-tour (+1)")}${sk("douves", "Douves (−2 aux béliers et tours)")}${sk("herse", "Herse (−1 aux béliers)")}${sk("egout", "Égouts (moins de maladies)")}</div>
      <h4>Engins et tunnels</h4>${engins ? `<table class="flba-table"><thead><tr><th>Engin</th><th>Contre</th><th>État</th><th>Ingénieur</th><th></th></tr></thead><tbody>${engins}</tbody></table>` : `<p class="flba-hint">Aucun engin pour l'instant.</p>`}
      <div class="flba-buttons">${Object.entries(M.ENGINS).map(([k, g]) => bouton("engin", "fa-plus", g.nom, { extra: `data-type="${k}"` })).join("")}</div>
      <p class="flba-center" style="margin-top:14px">${bouton("jour-siege", "fa-sun", "Passer un jour de siège", { cls: "flba-official" })} ${bouton("champ", "fa-flag", "Lever le siège")}</p>
      <p class="flba-hint">Un jour de siège fait avancer les chantiers et les tunnels, et tirer les catapultes et trébuchets. Béliers et tours, eux, jouent pendant les tours de bataille, avec l'infanterie de leur section.</p>
      ${this.#compteRendu()}</div></div>`;
  }
  #compteRendu() { return this.rendu ? `<div class="flba-card" style="margin-top:14px" data-k="rendu">${blocHTML(this.rendu)}</div>` : ""; }

  /* ---------------- campagne */
  #campagne() {
    const camp = (c) => {
      const b = M.bilan(E, c), l = E.troupes.filter((t) => t.camp === c && !t.detruite), tenir = b.vivres ? Math.floor(E.camps[c].vivres / b.vivres) : null;
      return `<div class="flba-card"><h3>${esc(E.camps[c].nom)}</h3><ul class="flba-des-detail"><li><span>Combattants</span><b>${b.hommes}</b></li><li><span>Vivres mangés par jour</span><b>${b.vivres}</b></li><li><span>Coût par jour (cuivre)</span><b>${b.solde}</b></li><li><span>De quoi tenir</span><b>${tenir == null ? "·" : `${tenir} jour${tenir > 1 ? "s" : ""}`}</b></li></ul>
        <div class="flba-grille">${champ("Vivres en réserve", nombre(`data-c="${c}" data-m="vivres"`, E.camps[c].vivres, 0, 999999))}${champ("Dés de maladie", nombre(`data-c="${c}" data-m="malades"`, E.camps[c].malades, 0, 99))}</div>
        <p class="flba-hint">Troupes privées de vivres (elles désertent et dépérissent) :</p><div class="flba-coches">${l.map((t) => coche(`data-prive="${t.id}"`, t.privee, `${t.nom}${t.faim ? ` (${t.faim} j.)` : ""}`)).join("") || "·"}</div>
        <p class="flba-hint">Troupes envoyées au fourrage :</p><div class="flba-coches">${l.map((t) => coche(`data-fourrage="${t.id}"`, this.fourrage[t.id], t.nom)).join("") || "·"}</div>
        <div class="flba-buttons">${bouton("vivres", "fa-bowl-food", "Un jour passe", { extra: `data-c="${c}"` })}${bouton("fourrager", "fa-wheat-awn", "Fourrager", { extra: `data-c="${c}"` })}${bouton("semaine", "fa-virus", "Fin de semaine", { extra: `data-c="${c}"` })}</div></div>`;
    };
    const v = this.village;
    return `<div class="flba-scroll"><div class="flba-large-page"><h2>L'armée en campagne</h2><p class="flba-sub">Vivres, solde et maladies</p>${this.#compteRendu()}
      <div class="flba-deux">${camp(0)}${camp(1)}</div>
      <h4>L'hexagone fouillé</h4><div class="flba-grille">${champ("Épuisement (retiré à chaque dé)", nombre(`data-e="epuisement"`, E.epuisement, 0, 6))}</div><p class="flba-hint">Il baisse de 1 par semaine de repos. Remettez 0 en changeant d'hexagone.</p>
      <h4>Le tribut d'un village</h4><div class="flba-grille">${champ("Habitants", nombre("data-village", v))}</div>
      <table class="flba-table"><thead><tr><th>Par semaine</th><th>Supportable</th><th>Le maximum, à marche forcée</th></tr></thead><tbody><tr><td>Vivres</td><td>${v * 3}</td><td>${v * 10}</td></tr><tr><td>Pièces de cuivre</td><td>${v * 5}</td><td>${v * 10}</td></tr></tbody></table>
      <p class="flba-hint">Au-delà de trois fois sa population en vivres, le village meurt de faim : 1D6 % de morts par semaine pour chaque multiple demandé (quatre fois : 4D6 %).</p></div></div>`;
  }

  /* ---------------- événements */
  #evenements() {
    if (!DATA) return this.#prive("Les événements");
    const l = DATA.evenements[this.evt.table], j = this.evt.jet, ligne = j ? l.find((x) => j >= x.de && j <= x.a) : null;
    return `<div class="flba-scroll"><div class="flba-large-page"><h2>Événements</h2><p class="flba-sub">Ce qui arrive à un personnage important, à chaque tour</p>
      <div class="flba-barre" style="justify-content:center;border:0"><select data-evt>${opts(noms(EVT), this.evt.table)}</select>${bouton("evt", "fa-dice", "Lancer un D66", { cls: "flba-official" })}</div>
      ${ligne ? `<div class="flba-essai" data-k="evt"><p><b>${j}.</b> ${esc(ligne.texte)}</p><div class="flba-buttons">${bouton("evt-chat", "fa-comment", "Montrer aux joueurs")}</div></div>` : ""}
      <table class="flba-table"><thead><tr><th>D66</th><th>Effet</th></tr></thead><tbody>${l.map((x) => `<tr><td class="flba-plage">${x.de === x.a ? x.de : `${x.de}-${x.a}`}</td><td>${esc(x.texte)}</td></tr>`).join("")}</tbody></table>
      <p class="flba-hint">Un événement remplace la blessure que le dé du personnage lui aurait value ce tour-là. Pour « dés en plus », « frappe en second » ou un jet de moral, servez-vous du volet de la troupe dans « Bataille ».</p></div></div>`;
  }

  /* ---------------- place forte */
  #place() {
    if (!DATA) return this.#prive("La place forte");
    const B = (E.place ??= {}), l = DATA.bastion; let cuivre = 0;
    const lignes = l.map((f) => { const n = Number(B[f.id]) || 0; cuivre += n * (f.cuivre || 0); return `<tr data-k="b:${f.id}"><td>${f.multiple ? nombre(`data-b="${f.id}"`, n, 0, 99) : `<input type="checkbox" data-b="${f.id}" ${n ? "checked" : ""}>`}</td><td><b>${esc(f.nom)}</b></td><td>${f.cout}</td><td>${f.jours} j</td><td>${esc(f.effet)}</td></tr>`; }).join("");
    return `<div class="flba-scroll"><div class="flba-large-page"><h2>La place forte</h2><p class="flba-sub">Ses installations, vues du côté de la guerre</p>
      <div class="flba-card"><p class="flba-center"><b>${cuivre} pièces de cuivre par semaine</b>, salaires des ouvriers compris.</p>
        <p class="flba-center">${bouton("place-siege", "fa-chess-rook", "Reporter ses défenses dans le siège")}</p></div>
      <table class="flba-table"><thead><tr><th></th><th>Installation</th><th>Cuivre</th><th>Chantier</th><th>Effet</th></tr></thead><tbody>${lignes}</tbody></table></div></div>`;
  }

  /* ---------------- règles */
  #regles() {
    const R = [...(DATA?.regles ?? []), { titre: "Ce module", h: AIDE }], r = R[this.regle] ?? R[0], k = R.indexOf(r);
    return `<div class="flba-split"><div class="flba-gauche"><ul class="flba-liste flba-menu-regles">${R.map((x, i) => `<li class="${i === k ? "sel" : ""}" data-regle="${i}" data-k="rg:${i}"><span>${esc(x.titre)}</span></li>`).join("")}</ul>
      ${DATA ? `<div class="flba-buttons">${bouton("journal", "fa-book", "Tout en journal")}${bouton("talents", "fa-medal", "Créer les 4 talents")}</div>` : `<p class="flba-hint">Les règles rédigées s'ajoutent avec le module privé.</p>`}</div>
      <div class="flba-detail"><div class="flba-fiche flba-regle" data-k="regle:${k}"><header class="flba-tete"><h1 style="font-size:28px">${esc(r.titre)}</h1></header>${r.h}</div></div></div>`;
  }

  /* ---------------- changements */
  async #change(ev) {
    const x = ev.target, d = x.dataset, t = this.troupe;
    const val = () => x.type === "checkbox" ? x.checked : x.type === "number" ? (x.value === "" ? null : Math.min(Number(x.max || 1e9), Math.max(Number(x.min || 0), Math.floor(Number(x.value) || 0)))) : x.value;
    if (d.pub) { await game.settings.set(MOD, "public", x.checked); return this.render(); }
    if (d.evt != null) { this.evt = { table: x.value, jet: null }; return this.render(); }
    if (d.village != null) { this.village = val() ?? 0; return this.render(); }
    if (d.fourrage) { this.fourrage[d.fourrage] = x.checked; return; }
    retenir();
    if (d.e === "mode") { E.mode = x.value; enSiege(); }
    else if (d.e) E[d.e] = val() ?? 0;
    else if (d.camp != null) E.camps[d.camp].nom = x.value || `Camp ${Number(d.camp) + 1}`;
    else if (d.unite != null && x.value !== "") {
      const u = DATA.unites[Number(x.value)], n = M.nouvelleTroupe(Number(d.unite), { ...copie(u), effectif: 5 * M.TYPES[u.type].seuil });
      if (E.mode === "siege" && n.camp === 1) n.effectif = M.maximum(E, n);
      this.#poser(n); x.value = "";
    }
    else if (d.place != null && t) M.placer(E, t, Number(x.value));
    else if (d.contre && t) t.contre = x.checked ? [...new Set([...(t.contre ?? []), d.contre])] : (t.contre ?? []).filter((k) => k !== d.contre);
    else if (d.heros && t) t.pj = x.checked ? { nom: "", force: 4, de: 6, etat: "" } : null;
    else if (d.pj && t?.pj) {
      t.pj[d.pj] = d.pj === "de" ? Number(x.value) : val() ?? 0;
      if (d.pj === "nom") { const a = game.actors.find((q) => q.name === x.value), f = a?.system?.attribute?.strength?.value; if (f != null) t.pj.force = Number(f); }
    }
    else if (d.t && t) this.#regler(t, d.t, val());
    else if (d.s) E.siege[d.s] = x.checked;
    else if (d.sec != null) {
      const sec = E.sections[d.sec];
      if (d.m === "nom") sec.nom = x.value || sec.nom;
      else if (d.m === "etat") { sec.mur.ouvert = x.value === "ouvert"; sec.mur.pris = x.value === "pris"; }
      else { sec.mur[d.m] = val() ?? 0; if (d.m === "max") sec.mur.des = sec.mur.max; else sec.mur.max = Math.max(sec.mur.max, sec.mur.des); }
    }
    else if (d.g) { const g = E.engins.find((q) => q.id === d.g); if (g) { const avant = M.joursEngin(g.type, g.rang); g[d.m] = ["section", "rang"].includes(d.m) ? Number(x.value) : val() ?? 0; if (d.m === "rang" && g.jours === avant) g.jours = M.joursEngin(g.type, g.rang); } }
    else if (d.c != null && d.m) E.camps[d.c][d.m] = val() ?? 0;
    else if (d.prive) { const q = E.troupes.find((y) => y.id === d.prive); if (q) q.privee = x.checked; }
    else if (d.b) (E.place ??= {})[d.b] = x.type === "checkbox" ? (x.checked ? 1 : 0) : val() ?? 0;
    else { AVANT.pop(); return; }
    await garder(); this.render();
  }
  #regler(t, k, v) {
    // Avant la bataille, le moral suit l'équipement et le talent du chef.
    const suit = ["bouclier", "armure", "commandant"].includes(k), avant = M.moralDepart(t);
    if (k === "taille") v = v === "" ? null : Number(v);
    if (["commandant", "general", "cavalier"].includes(k)) v = Number(v);
    if (["effectif", "moral", "jet", "coup"].includes(k)) v ??= 0;
    if (k === "nom") v ||= "Troupe";
    t[k] = v;
    if (suit) t.moral = Math.max(0, t.moral + M.moralDepart(t) - avant);
    if (k === "type" && t.type === "tirailleurs" && !t.tir) t.tir = "leger";
    if (k === "tir" && v && t.type === "infanterie") t.type = "tirailleurs";
    if (k === "effectif" && M.desBase(E, { ...t, detruite: false })) t.detruite = false;
    if (k !== "cout" && ["melee", "tir", "jet", "bouclier", "armure", "type"].includes(k) && !t.note) t.cout = null;
  }
  /** Place une nouvelle troupe dans la section la moins garnie. */
  #poser(n) {
    const i = E.sections.map((_, k) => [E.troupes.filter((t) => t.camp === n.camp && t.section === k && !t.detruite).length, k]).sort((a, b) => a[0] - b[0] || (a[1] === 1 ? -1 : b[1] === 1 ? 1 : a[1] - b[1]))[0][1];
    const memes = E.troupes.filter((t) => t.camp === n.camp && t.nom.replace(/ \(\d+\)$/, "") === n.nom).length; if (memes) n.nom += ` (${memes + 1})`;
    E.troupes.push(n); M.placer(E, n, i); this.sel = n.id;
  }

  /* ---------------- clics */
  async #click(ev) {
    const a = ev.target.closest("[data-tab],[data-act],[data-troupe],[data-regle]"); if (!a) return;
    if (a.dataset.tab) { this.tab = a.dataset.tab; return this.render(); }
    if (a.dataset.regle != null) { this.regle = Number(a.dataset.regle); return this.render(); }
    if (a.dataset.troupe) { this.sel = this.sel === a.dataset.troupe && this.tab === "bataille" ? null : a.dataset.troupe; return this.render(); }
    if (this._occupe) return; this._occupe = true;
    try { await this.#agir(a.dataset.act, a.dataset); } finally { this._occupe = false; }
  }
  /** Joue une action qui raconte quelque chose : l'état d'avant est gardé pour « Annuler ». */
  async #raconter(f, { panneau = false } = {}) {
    retenir(); const r = f();
    if (!r || r.erreur) { AVANT.pop(); if (r?.erreur) ui.notifications.warn(r.erreur.join(" ")); return; }
    if (panneau) this.rendu = r;
    await garder(); this.render();
    return auChat(r.titre, `${r.jets.length ? `<div class="flba-jets">${r.jets.map(jetHTML).join("")}</div>` : ""}${r.lignes.map((x) => `<p>${esc(x)}</p>`).join("")}`);
  }
  async #agir(act, d) {
    const t = this.troupe, sauver = async (f) => { retenir(); f(); await garder(); this.render(); };
    switch (act) {
      case "recharger": CHARGE = false; return this.render();
      case "vers-armees": this.tab = "armees"; return this.render();
      case "modifier": this.tab = "armees"; return this.render();
      case "annuler": if (!AVANT.length) return; E = AVANT.pop(); this.rendu = null; await garder(); return this.render();
      case "nouvelle": {
        if (E.troupes.length && !await confirmer("Nouvelle bataille", "Effacer les deux armées, le siège et le récit, et repartir de zéro ? (« Annuler » permet encore de revenir en arrière tant que la page n'est pas rechargée.)")) return;
        const place = E.place; this.sel = null; this.rendu = null; return sauver(() => { E = M.nouvelEtat(); if (place) E.place = place; });
      }
      case "tour": {
        retenir(); const r = M.jouerTour(E);
        if (r.erreur) { AVANT.pop(); return ui.notifications.warn(r.erreur.join(" ")); }
        await garder(); this.render();
        return auChat(`Tour ${r.tour}`, r.blocs.map(blocHTML).join(""));
      }
      case "discours": {
        const r = await demander("Le discours du général", [["a", E.camps[0].nom, 0], ["b", E.camps[1].nom, 0]], "Chaque général harangue ses troupes et lance Représentation (il peut mettre le paquet). Notez ses réussites : chaque troupe de son armée gagne autant de points de moral.");
        if (!r || (!r.a && !r.b)) return;
        return this.#raconter(() => { const l = []; [r.a, r.b].forEach((n, c) => { if (!n) return; for (const x of E.troupes) if (x.camp === c && !x.detruite) x.moral += n; l.push(`${E.camps[c].nom} : ${n} point${n > 1 ? "s" : ""} de moral pour chaque troupe.`); }); return { titre: "Le discours du général", lignes: l, jets: [] }; });
      }
      case "ajouter": return sauver(() => this.#poser(M.nouvelleTroupe(Number(d.c), { nom: "Troupe", effectif: E.mode === "siege" && d.c === "1" ? 50 : 100 })));
      case "dupliquer": return t && sauver(() => { const n = M.nouvelleTroupe(t.camp, { ...copie(t), pj: null, fuyards: [], detruite: false, nom: t.nom.replace(/ \(\d+\)$/, "") }); this.#poser(n); });
      case "supprimer": if (!t || !await confirmer("Supprimer la troupe", `Retirer « ${t.nom} » de la bataille ?`)) return; return sauver(() => { E.troupes = E.troupes.filter((x) => x.id !== t.id); this.sel = null; });
      case "scinder": return t && sauver(() => M.scinder(E, t));
      case "devant": return t && sauver(() => M.placer(E, t, t.section, true));
      case "replier": return t && sauver(() => M.placer(E, t, -1));
      case "moral": return t && this.#raconter(() => M.jetMoral(E, t));
      case "executer": return t && this.#raconter(() => M.executer(E, t));
      case "rallier": {
        if (!t) return; const r = await demander("Rallier les fuyards", [["ok", "Réussites", 0], ["uns", "Résultats de 1", 0]], "Le général ou le chef de la troupe, s'il n'est pas au combat, lance Représentation ou Manipulation. Chaque réussite ramène un dé de fuyards, chaque 1 (même sur les dés de compétence) en perd un.");
        return r && this.#raconter(() => M.rallier(E, t, r.ok, r.uns));
      }
      case "venir": return t && sauver(() => { const s = E.troupes.find((x) => x.id === d.de); if (!s?.pj) return; t.pj = { ...s.pj, arriere: false }; s.pj = null; for (const k of ["commandant", "general", "cavalier"]) { if (s[k] > t[k]) t[k] = s[k]; s[k] = 0; } });
      case "siege": return sauver(() => { E.mode = "siege"; enSiege(); });
      case "champ": return sauver(() => { E.mode = "champ"; });
      case "echanger": return sauver(() => { E.camps.reverse(); for (const x of E.troupes) x.camp = 1 - x.camp; for (const s of E.sections) s.cle = ""; });
      case "sec-plus": return sauver(() => E.sections.push(M.nouvelleSection(`Section ${E.sections.length + 1}`, E.sections[0]?.mur.max ?? 1)));
      case "sec-moins": return sauver(() => { const i = Number(d.i); E.sections.splice(i, 1); for (const x of E.troupes) { if (x.section === i) x.section = -1; else if (x.section > i) x.section -= 1; x.cible = ""; } for (const g of E.engins) g.section = g.section === i ? 0 : g.section > i ? g.section - 1 : g.section; });
      case "engin": return sauver(() => E.engins.push(M.nouvelEngin(d.type)));
      case "eng-moins": return sauver(() => { E.engins = E.engins.filter((g) => g.id !== d.g); });
      case "jour-siege": return this.#raconter(() => M.jourDeSiege(E), { panneau: true });
      case "reparer": { const i = Number(d.i), n = M.enLigne(E, 1, i).reduce((s, x) => s + M.desBase(E, x), 0); if (!n) return ui.notifications.warn("Aucun défenseur dans cette section pour réparer."); return this.#raconter(() => M.reparer(E, i, n), { panneau: true }); }
      case "vivres": return this.#raconter(() => M.jourDeVivres(E, Number(d.c)), { panneau: true });
      case "semaine": return this.#raconter(() => M.semaine(E, Number(d.c)), { panneau: true });
      case "fourrager": {
        const ids = E.troupes.filter((x) => x.camp === Number(d.c) && this.fourrage[x.id]).map((x) => x.id); if (!ids.length) return ui.notifications.warn("Cochez d'abord les troupes envoyées au fourrage.");
        return this.#raconter(() => M.fourrager(E, Number(d.c), ids), { panneau: true });
      }
      case "evt": this.evt.jet = 10 * M.de(6) + M.de(6); return this.render();
      case "evt-chat": { const x = DATA?.evenements[this.evt.table].find((y) => this.evt.jet >= y.de && this.evt.jet <= y.a); return x && auChat("Au cœur de la bataille", `<p>${esc(x.texte)}</p>`, { tous: true }); }
      case "place-siege": return sauver(() => {
        const B = E.place ?? {}, S = E.siege; S.tour = !!B.tour; S.donjon = !!B.donjon; S.douves = !!B.douves; S.herse = !!B.herse; S.egout = !!B.egout; S.premier = !!(B.murs || B.palissade);
        for (const s of E.sections) { s.mur.max = B.murs ? Math.max(1, s.mur.max) : 0; s.mur.des = s.mur.max; } E.mode = "siege"; enSiege(); this.tab = "siege";
      });
      case "journal": return journalRegles();
      case "talents": return creerTalents();
    }
  }
}

const AIDE = `<p>Ce module mène la bataille à votre place : vous placez les troupes, il lance les dés, compte les pertes, le moral et les fuites, et raconte le tour.</p>
  <h3>Mener une bataille</h3><ol><li><b>Armées</b> : créez les troupes des deux camps, réglez leurs armes et leurs protections, et placez-les dans une section. La première arrivée tient le front, les autres attendent derrière.</li>
  <li><b>Discours</b> : le général lance Représentation sur sa fiche, vous notez ses réussites.</li>
  <li><b>Lancer le tour</b> : tirs pendant l'approche, armes de jet, puis mêlée, section par section. Quand une troupe tombe ou s'enfuit, la suivante la remplace au tour d'après.</li>
  <li>Entre deux tours, cliquez sur une troupe pour la replier, la relever, rallier ses fuyards, changer d'arme ou déplacer un personnage.</li></ol>
  <h3>Bon à savoir</h3><ul><li><b>Annuler</b> revient en arrière, jusqu'à quinze actions.</li><li>Les résultats n'arrivent que chez le MJ, sauf si vous cochez « Montrer les résultats aux joueurs » (volet de droite, sans troupe choisie).</li>
  <li>En siège, le premier camp attaque et le second défend. « Échanger les camps » les inverse avant de commencer.</li><li>Dans « Châteaux et forteresses », quand une armée se met en marche, « Mener l'assaut » prépare le siège ici : défenses de la forteresse et assaillants.</li><li>Alt+T (⌥+T sur Mac) ouvre cette fenêtre. Elle est aussi dans la Maison.</li></ul>
  <h3>Là où le livre laisse un doute</h3><ul><li>Chaque troupe ne lance ses dés d'avantage qu'une fois par choc, même quand l'une frappe avant l'autre.</li>
  <li>Une réussite de bélier ou de tour de siège retire un dé au mur, comme un tir de catapulte. À zéro, la brèche est ouverte.</li>
  <li>Une troupe attaquée par deux ennemis ne riposte qu'à celui d'en face : elle n'a qu'un jet par tour.</li>
  <li>Des tireurs qui passent à leur arme de mêlée ne sont plus démoralisés ; ils le sont s'ils gardent l'arc en main.</li>
  <li>Le D8 du Général se compte avec les réussites d'avantage, sans la limite des dés de base.</li><li>Des soldats ralliés reviennent sans point de moral. Changez-le si vous voulez.</li></ul>
  <p class="flba-hint">D'après « Battles &amp; Sieges » de Xiphos Games Studio.</p>`;

/* ------------------------------------------------------------------ journal et talents */
const dossier = async (type) => (game.folders.find((x) => x.type === type && x.name === DOSSIER) ?? await Folder.create({ name: DOSSIER, type }))?.id;
async function journalRegles() {
  if (!DATA) return;
  const deja = game.journal.find((j) => j.getFlag?.(MOD, "regles")); if (deja) { ui.notifications.info("Ce journal existe déjà : je l'ouvre."); return deja.sheet?.render(true); }
  const page = (nom, h, i) => ({ name: nom, type: "text", sort: (i + 1) * 1000, title: { show: true, level: 1 }, text: { format: 1, content: `<div class="flba-fiche flba-regle">${h}</div>` } });
  const evts = Object.entries(EVT).map(([k, n]) => [`Événements : ${n}`, `<table><thead><tr><th>D66</th><th>Effet</th></tr></thead><tbody>${DATA.evenements[k].map((x) => `<tr><td>${x.de}-${x.a}</td><td>${esc(x.texte)}</td></tr>`).join("")}</tbody></table>`]);
  const j = await JournalEntry.create({ name: "Batailles et sièges : les règles", folder: await dossier("JournalEntry"), ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE }, flags: { [MOD]: { regles: true } }, pages: [...DATA.regles.map((r) => [r.titre, r.h]), ...evts].map(([n, h], i) => page(n, h, i)) });
  ui.notifications.info(`Journal créé dans le dossier « ${DOSSIER} », visible du MJ seulement.`); j?.sheet?.render(true);
}
async function creerTalents() {
  if (!DATA) return;
  const neufs = DATA.talents.filter((x) => !game.items.some((i) => i.getFlag?.(MOD, "talent") === x.nom)); if (!neufs.length) return ui.notifications.info("Les quatre talents sont déjà dans vos objets.");
  await Item.create((await dossier("Item").then((folder) => neufs.map((x) => ({ name: x.nom, type: "talent", folder, system: { category: "general", rank: 1, description: x.h }, flags: { [MOD]: { talent: x.nom } } })))));
  ui.notifications.info(`${neufs.length} talent(s) créé(s) dans vos objets, dossier « ${DOSSIER} ». Glissez-les sur les fiches.`);
}

/* ------------------------------------------------------------------ ouverture, raccourci, bouton */
let app = null;
async function open(o) {
  if (!game.user.isGM) return ui.notifications.warn("Les batailles sont menées par le MJ.");
  if (o?.assaut && !await preparerAssaut(o.assaut)) return;
  app ??= new BataillesApp(); if (o?.assaut) { app.tab = "armees"; app.sel = null; app.rendu = null; }
  return app.render({ force: true });
}
const peupleDe = (nom) => [[/rouill/i, "rouille"], [/elfe/i, "elfe"], [/nain/i, "nain"], [/orque/i, "orque"], [/gobelin/i, "gobelin"], [/halfelin/i, "halfelin"], [/humain/i, "humain"]].find(([re]) => re.test(nom))?.[1] ?? "autre";
/**
 * L'assaut d'une forteresse suivie dans « Châteaux et forteresses » : ses défenses deviennent celles du siège, et l'armée en marche est levée.
 * { nom, defenses: { murs, palissade, tour, donjon, douves, herse, egout }, assaillants: [{ nom, nb }] }
 */
async function preparerAssaut({ nom, defenses: B = {}, assaillants = [] }) {
  E ??= lire();
  if (E.troupes.length && !await confirmer("Préparer l'assaut", `Remplacer la bataille en cours par l'assaut de « ${nom} » ? (« Annuler » permet d'y revenir tant que la page n'est pas rechargée.)`)) return false;
  retenir(); const place = E.place; E = M.nouvelEtat(); if (place) E.place = place;
  E.mode = "siege"; E.camps[0].nom = assaillants.map((g) => g.nom).join(" et ") || "Les assaillants"; E.camps[1].nom = nom;
  for (const k of ["tour", "donjon", "douves", "herse", "egout"]) E.siege[k] = !!B[k];
  E.siege.premier = !!(B.murs || B.palissade);
  for (const s of E.sections) { s.mur.max = B.murs ? Math.max(1, s.mur.max) : 0; s.mur.des = s.mur.max; }
  let i = 1;
  for (const g of assaillants) for (let reste = Math.floor(Number(g.nb) || 0), k = 1; reste > 0; k++) {
    const t = M.nouvelleTroupe(0, { nom: k > 1 ? `${g.nom} (${k})` : g.nom, peuple: peupleDe(g.nom) });
    t.effectif = Math.min(reste, M.maximum(E, t)); reste -= t.effectif;
    E.troupes.push(t); M.placer(E, t, i++ % E.sections.length);
  }
  await garder();
  ui.notifications.info("Les assaillants sont levés avec une simple arme à une main : réglez leurs armes, puis ajoutez les défenseurs.");
  return true;
}

/* ------------------------------------------------------------------ journaux créés avant la version 1.1 */
/** Chaque module a maintenant ses propres noms de styles (ils se mélangeaient avec ceux d'autres modules) : on les corrige une fois dans nos journaux. */
async function moderniser() {
  if (!game.users.activeGM?.isSelf) return;
  for (const j of game.journal) {
    if (!j.flags?.[MOD]) continue;
    const maj = j.pages.filter((p) => /\bflb-[a-z]/.test(p.text?.content ?? "")).map((p) => ({ _id: p.id, "text.content": p.text.content.replace(/\bflb-(?=[a-z])/g, "flba-") }));
    if (maj.length) await j.updateEmbeddedDocuments("JournalEntryPage", maj).catch((e) => console.warn(`${MOD} | journal non mis à jour`, j.name, e));
  }
}

Hooks.once("init", () => {
  game.settings.register(MOD, "bataille", { scope: "world", config: false, type: Object, default: {} });
  game.settings.register(MOD, "public", { name: "Montrer les résultats des batailles aux joueurs", hint: "Décoché, les jets et le récit de chaque tour ne sont envoyés qu'au MJ.", scope: "world", config: true, type: Boolean, default: false });
  game.keybindings.register(MOD, "open", { name: "Ouvrir Batailles et sièges", editable: [{ key: "KeyT", modifiers: ["Alt"] }], restricted: true, onDown: () => { open(); return true; } });
});
Hooks.once("ready", () => { globalThis.FLBatailles = { open }; return moderniser(); });
Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const notes = controls.notes ?? controls.journal; if (!notes?.tools) return;
  notes.tools["fl-batailles"] = { name: "fl-batailles", title: "Batailles et sièges (Alt/⌥+T)", icon: "fa-solid fa-shield-halved", button: true, onChange: () => open(), order: 103 };
});
