/**
 * Forbidden Lands – Suivi de campagne (tableau du MJ)
 *
 * Le module ne contient AUCUN texte des livres. Le contenu de la campagne (sites, PNJ, acteurs majeurs, artefacts,
 * légendes, chronologie) s'importe une fois depuis un fichier privé ; l'état de la partie (où est qui, attitudes,
 * événements faits, sessions…) est gardé dans le monde.
 */
const MOD = "fl-campagne";
/** Les illustrations du système Forbidden Lands (déjà installées avec lui). */
const SYS_ART = "systems/forbidden-lands/assets/journal-art";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []);
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const uid = () => foundry.utils.randomID();

/* -------------------------------------------- */
/*  Vocabulaire                                  */
/* -------------------------------------------- */

const SITE_STATUS = [
  ["inconnu", "Inconnu des PJ"], ["rumeur", "Les PJ en ont entendu parler"], ["visite", "Les PJ y sont allés"],
  ["explore", "Exploré à fond"], ["conquis", "Conquis / forteresse des PJ"]
];
const ATTITUDES = [["hostile", "Hostile"], ["mefiant", "Méfiant"], ["neutre", "Neutre"], ["amical", "Amical"], ["allie", "Allié des PJ"], ["ennemi", "Ennemi juré"]];
const VIE = [["vivant", "Vivant"], ["blesse", "Blessé"], ["captif", "Captif"], ["disparu", "Disparu"], ["mort", "Mort"]];
/** « Corbeau p. 49 » / « Guide MJ p. 207 » : où lire dans le livre papier ou le PDF. */
const pageTag = (o) => o?.livre?.p ? ` <span class="flcp-page" data-tooltip="Page du livre (papier ou PDF)">${o.livre.l === "GMJ" ? "Guide MJ" : "Corbeau"} p.&nbsp;${esc(o.livre.p)}</span>` : "";
const lab = (list, k) => list.find(([id]) => id === k)?.[1] ?? k ?? "—";
const attFromText = (t) => {
  const n = norm(t);
  if (/hostile/.test(n)) return "hostile";
  if (/mefian/.test(n)) return "mefiant";
  if (/amic|bienveill/.test(n)) return "amical";
  return "neutre";
};

/* -------------------------------------------- */
/*  Données : contenu importé + état de la partie */
/* -------------------------------------------- */

let CONTENT = null;   // le fichier de campagne, gardé en mémoire (relu seulement quand il change)
const contenu = () => (CONTENT ??= game.settings.get(MOD, "contenu") ?? {});
const etat = () => foundry.utils.mergeObject(defaultEtat(), game.settings.get(MOD, "etat") ?? {}, { inplace: false });
function defaultEtat() {
  return { groupe: { site: "", lieu: "", hex: "", note: "" }, sites: {}, pnj: {}, acteurs: {}, artefacts: {}, legendes: {},
    horloges: [], evenements: [], sessions: [], preparation: {}, pj: {} };
}
/* L'état de la partie vit en mémoire (STATE) : chaque modification s'y applique tout de suite, puis il est écrit
   dans le monde un instant plus tard. Ainsi deux clics rapides ne s'écrasent jamais l'un l'autre. */
let STATE = null, saveTimer = null, writing = 0;
const current = () => (STATE ??= migrate(etat()));
function saveEtat(e) {
  STATE = e;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushEtat, 300);
}
async function flushEtat() {
  clearTimeout(saveTimer); saveTimer = null;
  if (!STATE) return;
  writing++;
  try { await game.settings.set(MOD, "etat", foundry.utils.deepClone(STATE)); }
  catch (err) { console.error(err); ui.notifications.error("Suivi de campagne : la partie n'a pas pu être enregistrée."); }
  finally { writing--; }
}
/** Clé stable d'une légende (son titre), pour que « déjà lue » ne glisse pas si l'ordre change. */
const legKey = (l) => norm(l?.titre).replace(/ /g, "-");
/** Anciennes sauvegardes : les légendes étaient repérées par leur numéro. */
function migrate(e) {
  const L = arr(contenu().campagne?.legendes);
  const num = (k) => /^\d+$/.test(String(k));
  if (L.length && Object.keys(e.legendes ?? {}).some(num)) {
    const out = {};
    for (const [k, v] of Object.entries(e.legendes)) out[num(k) && L[Number(k)] ? legKey(L[Number(k)]) : k] = v;
    e.legendes = out;
  }
  if (L.length && arr(e.snapshot?.legendes).some(num)) e.snapshot.legendes = e.snapshot.legendes.map((k) => (num(k) && L[Number(k)] ? legKey(L[Number(k)]) : k));
  return e;
}

/** Index de tout le contenu, avec les clés uniques. */
function index() {
  const c = contenu();
  if (index.full && index.src === c) return index.full;
  const sites = arr(c.sites).map((s) => ({ ...s.site, _pnj: arr(s.pnj), _ev: arr(s.evenements), _rum: arr(s.rumeurs) }));
  const siteById = Object.fromEntries(sites.map((s) => [s.id, s]));
  index.cache = { siteById };
  const pnj = [];
  for (const s of sites) for (const p of s._pnj) pnj.push({ ...p, _key: `${s.id}:${p.id}`, _site: s.id });
  const majeurs = arr(c.acteurs_majeurs).map((a) => ({ ...a, _key: `majeur:${a.id}` }));
  index.src = c;
  return (index.full = index.cache = { c, sites, siteById, pnj, majeurs, artefacts: arr(c.artefacts), legendes: arr(c.campagne?.legendes), campagne: c.campagne ?? {} });
}

/** Où est un PNJ maintenant (l'état de la partie l'emporte sur le livre). */
function lieuName(siteId, lieu) {
  if (lieu == null || lieu === "") return "";
  const s = index.cache?.siteById?.[siteId];
  const l = arr(s?.lieux).find((x) => String(x.id) === String(lieu));
  return l ? l.nom : String(lieu);
}
function wherePnj(p, e) {
  const s = e.pnj[p._key] ?? {};
  return { site: s.site ?? p._site ?? p.site, lieu: s.lieu ?? lieuName(p._site, p.lieu), attitude: s.attitude ?? attFromText(p.attitude_initiale), vie: s.vie ?? "vivant", rencontre: !!s.rencontre, notes: s.notes ?? "" };
}
function whereMajeur(a, e) {
  const s = e.acteurs[a.id] ?? {};
  return { ou: s.ou ?? a.ou_au_debut ?? "", relation: s.relation ?? attFromText(a.attitude_initiale), vie: s.vie ?? "vivant", rencontre: !!s.rencontre, notes: s.notes ?? "" };
}
const siteName = (I, id) => I.siteById[id]?.nom ?? id ?? "—";
function personName(I, ref) {
  if (!ref) return "";
  const r = String(ref);
  const m = I.majeurs.find((a) => a.id === r || norm(a.nom) === norm(r));
  if (m) return m.nom;
  const p = I.pnj.find((x) => x.id === r || x._key === r || norm(x.nom) === norm(r));
  return p?.nom ?? r;
}

/* -------------------------------------------- */
/*  Date du jeu (fl-temps)                        */
/* -------------------------------------------- */

function today() {
  const T = globalThis.FLTemps;
  if (!T?.getState) return { day: Math.floor(game.time.worldTime / 86400), label: "" };
  const st = T.getState();
  return { day: st.day, label: st.date?.label ?? "", short: st.date?.shortLabel ?? "" };
}
function dayLabel(day) {
  const T = globalThis.FLTemps;
  if (day == null || day === "") return "";
  return T?.dateFromDay ? (T.dateFromDay(Number(day))?.label ?? `jour ${day}`) : `jour ${day}`;
}
function monthNames() {
  const T = globalThis.FLTemps;
  if (!T?.dateFromDay) return [];
  return Array.from({ length: 8 }, (_, i) => T.dateFromDay(i * 45 + 1)?.month?.name ?? `Mois ${i + 1}`);
}

/* -------------------------------------------- */
/*  Ouvrir le livre, un acteur, montrer aux joueurs */
/* -------------------------------------------- */

async function findJournal(names) {
  const wanted = arr(names).filter(Boolean).map(norm);
  if (!wanted.length) return null;
  const hit = game.journal.find((j) => wanted.includes(norm(j.name)));
  if (hit) return hit;
  for (const pack of game.packs.filter((p) => p.documentName === "JournalEntry")) {
    const idx = await pack.getIndex({ fields: ["flags.babele.originalName"] });
    const e = idx.find((x) => wanted.includes(norm(x.name)) || wanted.includes(norm(x.originalName)) || wanted.includes(norm(x.flags?.babele?.originalName)));
    if (e) return pack.getDocument(e._id);
  }
  return null;
}
async function openBook(journals, pages) {
  const j = await findJournal(journals);
  if (!j) return ui.notifications.warn("Page du livre introuvable : importez le Châtiment du Corbeau (ou le livre de base) dans votre monde.");
  const wanted = arr(pages).filter(Boolean).map(norm);
  const page = wanted.length ? j.pages.find((p) => wanted.includes(norm(p.name)) || wanted.includes(norm(p.flags?.babele?.originalName))) : null;
  j.sheet.render(true, page ? { pageId: page.id } : {});
}
/** Les mots qui désignent quelqu'un dans un texte : son nom complet, puis son mot le plus distinctif. */
function nameKeys(names) {
  const stop = ["madame", "monsieur", "frere", "soeur", "dame", "sire", "capitaine", "maitre", "village", "rouille", "alias", "grand", "petit", "vieux", "vieille", "les", "des", "clan"];
  return [...new Set(arr(names).filter(Boolean).flatMap((n) => {
    const clean = norm(String(n).replace(/\(.*?\)/g, ""));
    const words = clean.split(" ").filter((w) => w.length > 3 && !stop.includes(w));
    return [clean, ...words.sort((x, y) => y.length - x.length).slice(0, 1)];
  }))].filter(Boolean);
}
/** Une référence (id ou nom) → clé de fiche « majeur:id » ou « pnj:site:id ». */
function refKey(I, ref, siteId) {
  if (!ref) return null;
  const r = String(ref), n = norm(r);
  const m = I.majeurs.find((a) => a.id === r || norm(a.nom) === n);
  if (m) return `majeur:${m.id}`;
  const local = I.pnj.find((p) => p._site === siteId && (p.id === r || norm(p.nom) === n));
  if (local) return `pnj:${local._key}`;
  const g = I.pnj.find((p) => p._key === r || norm(p.nom) === n);
  return g ? `pnj:${g._key}` : null;
}
/** Tout ce que le livre dit pouvoir arriver en lien avec quelqu'un (événements, fins, chronologie). */
function bookMentions(I, nom, id) {
  const keys = nameKeys([nom]);
  const hit = (...t) => { const x = norm(t.filter(Boolean).join(" ")); return keys.some((k) => x.includes(k)); };
  const out = [];
  for (const s of I.sites) for (const v of s._ev) if (hit(v.titre, v.resume, v.declencheur, v.consequences))
    out.push({ type: "Événement", lieu: s.nom, titre: v.titre, texte: v.consequences || v.resume || "" });
  for (const f of arr(I.campagne.fins_possibles)) if (arr(f.acteurs).includes(id) || hit(f.si, f.alors))
    out.push({ type: "Fin possible", lieu: "Vond", titre: f.si, texte: f.alors });
  for (const c of arr(I.campagne.chronologie)) if ((id && c.acteur === id) || hit(c.evenement, c.acteur))
    out.push({ type: "Chronologie", lieu: c.quand ?? "", titre: c.evenement, texte: "" });
  return out;
}

/** Ouvre la description officielle d'un personnage : la page du livre qui porte son nom, sinon la page qui en parle, sinon sa fiche de jeu. */
const strip = (html) => norm(String(html ?? "").replace(/<[^>]+>/g, " "));
/** Dans un journal ouvert, descend jusqu'au titre ou au mot en gras qui porte le nom, et le surligne un instant. */
function scrollToName(sheet, keys, pageId) {
  const tryOnce = (n) => setTimeout(() => {
    const win = sheet?.element?.[0] ?? sheet?.element;
    const root = (pageId && win?.querySelector?.(`[data-page-id="${pageId}"]`)) || win;
    if (!root?.querySelectorAll) return n > 0 && tryOnce(n - 1);
    const els = [...root.querySelectorAll("h1, h2, h3, h4, h5, h6, strong, b")];
    let hit = null;
    for (const k of keys) { hit = els.find((el) => norm(el.textContent).includes(k)); if (hit) break; }
    if (!hit) { const ps = [...root.querySelectorAll("p")]; for (const k of keys) { hit = ps.find((el) => norm(el.textContent).includes(k)); if (hit) break; } }
    if (!hit) return n > 0 && tryOnce(n - 1);
    hit.scrollIntoView({ block: "start", behavior: "smooth" });
    hit.classList.add("flcp-flash");
    setTimeout(() => hit.classList.remove("flcp-flash"), 2500);
  }, 350);
  tryOnce(4);
}

async function openOfficial({ nom, nom_en, journals = [], acteur, acteurFr }) {
  const names = [nom, nom_en].filter(Boolean);
  // noms à chercher : le nom complet, puis le mot le plus distinctif (« Madame Pollmor » → « pollmor »)
  const keys = [...new Set(names.flatMap((n) => {
    const clean = norm(String(n).replace(/\(.*?\)/g, ""));
    const words = clean.split(" ").filter((w) => w.length > 3 && !["madame", "monsieur", "frere", "soeur", "dame", "sire", "capitaine", "maitre", "village", "rouille"].includes(w));
    return [clean, ...words.sort((x, y) => y.length - x.length).slice(0, 1)];
  }))].filter(Boolean);
  const seen = new Set();
  for (const jn of journals.filter(Boolean)) {
    const j = await findJournal([jn]);
    if (!j || seen.has(j.uuid)) continue;
    seen.add(j.uuid);
    const pages = [...j.pages];
    // 1. une page à son nom
    let page = pages.find((pg) => keys.slice(0, 2).some((k) => norm(pg.name) === k || norm(pg.flags?.babele?.originalName) === k))
      ?? pages.find((pg) => keys.some((k) => norm(pg.name).includes(k)));
    // 2. une page qui parle de lui (le plus de mentions)
    if (!page) {
      let best = 0;
      for (const pg of pages) {
        const t = strip(pg.text?.content);
        const n = keys.reduce((c, k) => c + (t.split(k).length - 1), 0);
        if (n > best) { best = n; page = pg; }
      }
    }
    if (page) {
      await j.sheet.render(true, { pageId: page.id });
      scrollToName(j.sheet, keys, page.id);
      return;
    }
  }
  if (acteur || acteurFr) return openActor(acteur, acteurFr);
  ui.notifications.warn(`Description officielle de « ${nom} » introuvable : importez le livre (Châtiment du Corbeau ou livre de base) dans votre monde.`);
}

async function openActor(name, frName) {
  const base = (n) => String(n ?? "").replace(/^\[base\]\s*/, "").trim();
  const map = contenu().acteurs_fr ?? {};
  const raw = [frName, name, map[name], map[base(name)]].filter(Boolean).map(base);
  const wanted = [...new Set(raw.map(norm))].filter(Boolean);
  const label = raw[0] || "ce PNJ";
  if (!wanted.length) return ui.notifications.info("Pas de fiche de jeu pour ce PNJ.");
  const same = (n) => wanted.includes(norm(n));
  const close = (n) => { const x = norm(n); return x.length >= 4 && wanted.some((w) => w.length >= 4 && (x.startsWith(w) || w.startsWith(x))); };
  const orig = (a) => a?.flags?.babele?.originalName ?? a?.originalName;
  let a = game.actors.find((x) => same(x.name) || same(orig(x))) ?? game.actors.find((x) => close(x.name));
  if (!a) {
    for (const pass of [same, close]) {
      for (const pack of game.packs.filter((p) => p.documentName === "Actor")) {
        const idx = await pack.getIndex({ fields: ["flags.babele.originalName"] });
        const e = idx.find((x) => pass(x.name) || (pass === same && same(orig(x))));
        if (e) { a = await pack.getDocument(e._id); break; }
      }
      if (a) break;
    }
  }
  if (!a) return ui.notifications.warn(`Fiche de jeu « ${label} » introuvable dans le monde ou les compendiums.`);
  a.sheet.render(true);
}
async function showToPlayers(journals, pages) {
  const j = await findJournal(journals);
  if (!j) return ui.notifications.warn("Légende introuvable.");
  if (j.pack) {
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Montrer aux joueurs" },
      content: `<p>« ${esc(j.name)} » est dans un compendium : les joueurs ne peuvent pas le voir tel quel.</p><p>L'importer dans votre monde (une seule fois), puis le montrer ?</p>` });
    if (!ok) return;
    const imported = game.journal.find((x) => x.getFlag("core", "sourceId") === j.uuid || x._stats?.compendiumSource === j.uuid || x.name === j.name)
      ?? await game.journal.importFromCompendium(game.packs.get(j.pack), j.id, {}, { keepId: true });
    if (!imported) return ui.notifications.error("Import impossible : importez ce journal à la main depuis le compendium.");
    return showToPlayers([imported.name], pages);
  }
  const wanted = arr(pages).filter(Boolean).map(norm);
  const page = wanted.length ? j.pages.find((p) => wanted.includes(norm(p.name))) : null;
  const target = page ?? j;
  const J = foundry.documents?.collections?.Journal ?? globalThis.Journal;
  if (J?.show) await J.show(target, { force: true });
  else await target.show?.("text", true);
  ui.notifications.info("Montré aux joueurs.");
}

/** Où lire un lieu : son journal « - Lieux » (ou « Journal :: Page » pour Vond), puis le journal du site. */
function lieuBook(s, l) {
  const journals = [], pages = [];
  for (const raw of [l.page_en, l.page_fr]) {
    if (!raw) continue;
    const [j, p] = String(raw).includes("::") ? String(raw).split("::").map((x) => x.trim()) : [null, raw];
    if (j) journals.push(j);
    pages.push(p);
  }
  journals.push(s.journal_lieux_en, s.journal_lieux_fr, `${s.journal_en} - Locations`, `${s.journal_fr} - Lieux`, s.journal_en, s.journal_fr);
  for (const part of arr(s.parties)) journals.push(part.journal_en, part.journal_fr, `${part.journal_en} - Locations`);
  return { journals: journals.filter(Boolean), pages: pages.filter(Boolean) };
}

/* -------------------------------------------- */
/*  La fenêtre                                   */
/* -------------------------------------------- */

/** Ce qui est coché à un instant donné, pour savoir ce qui a changé pendant une séance. */
function snapshot(I, e) {
  return {
    rencontres: [...I.majeurs.filter((a) => whereMajeur(a, e).rencontre).map((a) => `majeur:${a.id}`), ...I.pnj.filter((p) => wherePnj(p, e).rencontre).map((p) => `pnj:${p._key}`)],
    sites: I.sites.filter((x) => ["visite", "explore", "conquis"].includes(e.sites[x.id]?.statut)).map((x) => x.id),
    legendes: I.legendes.filter((l) => e.legendes[legKey(l)]?.lue).map(legKey),
    secrets: I.sites.reduce((n, x) => n + Object.values(e.sites[x.id]?.secretsSus ?? {}).filter(Boolean).length, 0),
    verites: Object.values(e.verites ?? {}).filter(Boolean).length
  };
}

/* Légendes absentes de Foundry : une page à remplir par le MJ */
const LEG_J = "Légendes des acteurs majeurs";
const legendePerso = (l) => game.journal.find((j) => j.name === LEG_J)?.pages.find((p) => p.name === l.titre);
async function makeLegende(l) {
  let j = game.journal.find((x) => x.name === LEG_J);
  if (!j) j = await JournalEntry.create({ name: LEG_J, ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE } });
  let page = j.pages.find((p) => p.name === l.titre);
  if (!page) [page] = await j.createEmbeddedDocuments("JournalEntryPage", [{ name: l.titre, type: "text", text: { content: "<p><em>Collez ici le texte de la légende (Le Châtiment du Corbeau, fin du livre).</em></p>" } }]);
  page.sheet?.render(true);
}

/* -------------------------------------------- */
/*  Fiche de préparation imprimable               */
/* -------------------------------------------- */
function printSite(siteId) {
  const I = index(), e = current();
  const s = I.siteById[siteId];
  if (!s) return;
  const st = e.sites[s.id] ?? {};
  const pg = (o) => o?.livre?.p ? ` <span class="pg">${o.livre.l === "GMJ" ? "Guide MJ" : "Corbeau"} p. ${esc(o.livre.p)}</span>` : "";
  const ul = (l) => arr(l).filter(Boolean).length ? `<ul>${arr(l).filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
  const ici = I.pnj.filter((p) => wherePnj(p, e).site === s.id && wherePnj(p, e).vie !== "mort");
  const maj = I.majeurs.filter((a) => arr(a.sites_lies).includes(s.id));
  const evs = s._ev.filter((v) => !(st.evenementsFaits ?? {})[v.id]);
  const rums = s._rum.map((r, i) => ({ r, i })).filter(({ i }) => !(st.rumeursDites ?? {})[i]);
  const ctr = arr(I.c.contradictions).filter((c) => c.site === s.id);
  const body = `<h1>${esc(s.nom)}${pg(s)}</h1><p class="sub">${esc([s.categorie, s.terrain].filter(Boolean).join(" · "))} — pour les PJ : ${esc(lab(SITE_STATUS, st.statut ?? "inconnu"))}</p>
    <div class="box"><p><b>En bref.</b> ${esc(s.resume_mj ?? "")}</p>${s.acces ? `<p><b>Comment y aller.</b> ${esc(s.acces)}</p>` : ""}${s.legende ? `<p><b>Légende.</b> ${esc(s.legende)}</p>` : ""}</div>
    ${arr(s.secrets_mj).length ? `<h2>Secrets</h2>${ul(s.secrets_mj)}` : ""}
    <h2>Qui est là (${ici.length})</h2>
    ${maj.length ? `<p><b>Acteurs majeurs liés :</b> ${maj.map((a) => esc(a.nom)).join(", ")}</p>` : ""}
    ${ici.map((p) => { const w = wherePnj(p, e); return `<div class="pnj"><h3>${esc(p.nom)}${pg(p)}</h3><p class="sub">${esc([p.role, w.lieu].filter(Boolean).join(" — "))} · envers les PJ : ${esc(lab(ATTITUDES, w.attitude))}${w.vie !== "vivant" ? ` · ${esc(lab(VIE, w.vie))}` : ""}</p>
      ${arr(p.veut).length ? `<p><b>Veut :</b> ${esc(arr(p.veut).join(" ; "))}</p>` : ""}${arr(p.sait).length ? `<p><b>Sait :</b> ${esc(arr(p.sait).join(" ; "))}</p>` : ""}${w.notes ? `<p><b>Vos notes :</b> ${esc(w.notes)}</p>` : ""}</div>`; }).join("")}
    <h2>Lieux</h2>${arr(s.lieux).map((l) => `<div class="lieu"><h3>${esc(l.id)}. ${esc(l.nom)}${pg(l)}${(st.lieuxVisites ?? {})[l.id] ? " <i>(visité)</i>" : ""}</h3><p>${esc(l.resume ?? "")}</p>${l.tresor ? `<p><b>Trésor :</b> ${esc(l.tresor)}${(st.tresorsPris ?? {})[l.id] ? " <i>(pris)</i>" : ""}</p>` : ""}</div>`).join("")}
    ${evs.length ? `<h2>Événements pas encore joués</h2>${evs.map((v) => `<div class="lieu"><h3>${esc(v.titre)}${pg(v)}</h3>${v.declencheur ? `<p><b>Quand :</b> ${esc(v.declencheur)}</p>` : ""}<p>${esc(v.resume ?? "")}</p>${v.consequences ? `<p><b>Ensuite :</b> ${esc(v.consequences)}</p>` : ""}</div>`).join("")}` : ""}
    ${rums.length ? `<h2>Rumeurs pas encore dites</h2><ul>${rums.map(({ r }) => `<li>« ${esc(r.texte)} » <i>(${r.vraie === true ? "vraie" : r.vraie === false ? "fausse" : "non tranchée"})</i></li>`).join("")}</ul>` : ""}
    ${ctr.length ? `<h2>Points flous du livre</h2><ul>${ctr.map((c) => { const ch = e.contradictions?.[c.id]?.choix; return `<li><b>${esc(c.sujet)}</b> : ${ch != null && c.versions[ch] ? `votre choix — ${esc(c.versions[ch].texte)}` : c.versions.map((v) => esc(v.texte)).join(" / ")}</li>`; }).join("")}</ul>` : ""}
    ${st.notes ? `<h2>Vos notes</h2><p>${esc(st.notes).replace(/\n/g, "<br>")}</p>` : ""}`;
  const css = `body{font-family:"IM Fell DW Pica",Georgia,serif;color:#222;font-size:11pt;margin:14mm}h1{font-size:22pt;margin:0}h2{font-size:14pt;border-bottom:1px solid #222;margin:14px 0 4px;text-transform:uppercase;letter-spacing:.5px}
    h3{font-size:12pt;margin:8px 0 2px}p{margin:2px 0}.sub{color:#666;font-style:italic}.pg{font-size:8.5pt;color:#a00404;border:1px solid #a00404;border-radius:3px;padding:0 3px;font-style:normal;font-weight:normal;margin-left:4px}
    .box{border-left:3px solid #222;padding:4px 10px;margin:8px 0;background:#f7f4ee}.pnj,.lieu{break-inside:avoid;margin-bottom:4px}ul{margin:2px 0;padding-left:18px}`;
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open(); d.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(s.nom)} — préparation</title><style>${css}</style></head><body>${body}</body></html>`); d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 120000); }, 300);
  ui.notifications.info("Fenêtre d'impression : choisissez « Enregistrer au format PDF » pour en faire un PDF.");
}

/* -------------------------------------------- */
/*  Épingles des sites sur la carte                */
/* -------------------------------------------- */
const PIN_TINT = { inconnu: "#9e9a94", rumeur: "#d8a24a", visite: "#4a7fc1", explore: "#4b8a35", conquis: "#a00404" };
const pinIcon = (s) => /ch[aâ]teau/i.test(s?.categorie ?? "") ? "icons/svg/castle.svg" : /donjon/i.test(s?.categorie ?? "") ? "icons/svg/cave.svg" : "icons/svg/village.svg";
async function sitesJournal() {
  const I = index();
  let j = game.journal.find((x) => x.getFlag(MOD, "sites"));
  if (!j) j = await JournalEntry.create({ name: "Sites de la campagne (MJ)", ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE }, flags: { [MOD]: { sites: true } } });
  const missing = I.sites.filter((s) => !j.pages.find((p) => p.getFlag(MOD, "site") === s.id));
  if (missing.length) await j.createEmbeddedDocuments("JournalEntryPage", missing.map((s) => ({ name: s.nom, type: "text", text: { content: "<p>Site de la campagne : ouvrez le suivi de campagne (Alt+C) ou cliquez sur l'épingle.</p>" }, flags: { [MOD]: { site: s.id } } })));
  return j;
}
async function placePin(siteId, app) {
  const I = index();
  const s = I.siteById[siteId];
  if (!canvas?.ready || !canvas.scene) return ui.notifications.warn("Ouvrez d'abord la scène de votre carte.");
  ui.notifications.info(`Cliquez sur la carte à l'emplacement de « ${s.nom} » (Échap pour annuler).`);
  await app?.minimize?.();
  const pos = await new Promise((res) => {
    const done = (v) => { canvas.stage.off("pointerdown", onDown); document.removeEventListener("keydown", onKey); res(v); };
    const onDown = (ev) => done(ev.getLocalPosition ? ev.getLocalPosition(canvas.stage) : ev.data?.getLocalPosition(canvas.stage));
    const onKey = (ev) => { if (ev.key === "Escape") done(null); };
    canvas.stage.on("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
  });
  await app?.maximize?.();
  if (!pos) return;
  const j = await sitesJournal();
  const page = j.pages.find((p) => p.getFlag(MOD, "site") === siteId);
  const statut = current().sites[siteId]?.statut ?? "inconnu";
  for (const old of canvas.scene.notes.filter((n) => n.getFlag(MOD, "site") === siteId)) await old.delete();
  await canvas.scene.createEmbeddedDocuments("Note", [{ x: Math.round(pos.x), y: Math.round(pos.y), entryId: j.id, pageId: page?.id, text: s.nom,
    texture: { src: pinIcon(s), tint: PIN_TINT[statut] }, iconSize: 40, fontSize: 22, flags: { [MOD]: { site: siteId } } }]);
  ui.notifications.info(`« ${s.nom} » épinglé. Sa couleur suit ce que savent les PJ ; un clic ouvre sa fiche.`);
}
async function updatePins(siteId, statut) {
  if (!game.user.isGM) return;
  for (const scene of game.scenes ?? []) {
    const upd = scene.notes.filter((n) => n.getFlag(MOD, "site") === siteId).map((n) => ({ _id: n.id, "texture.tint": PIN_TINT[statut] ?? PIN_TINT.inconnu }));
    if (upd.length) await scene.updateEmbeddedDocuments("Note", upd);
  }
}

/** Demande un jour du calendrier : dans N jours, ou à une date précise (fl-temps). Renvoie le numéro de jour. */
async function askDay(titre, indication) {
  const t = today();
  const T = globalThis.FLTemps;
  const cur = T?.dateFromDay ? T.dateFromDay(t.day) : null;
  const months = monthNames();
  const dateUI = cur && months.length ? `<p>ou à la date : <select name="m">${months.map((m, i) => `<option value="${i}"${i === cur.monthIndex ? " selected" : ""}>${esc(m)}</option>`).join("")}</select>
    jour <input type="number" name="d" min="1" max="45" value="${cur.dayOfMonth}" style="width:55px"> an <input type="number" name="y" value="${cur.year}" style="width:75px">
    <label><input type="checkbox" name="exact"> utiliser cette date</label></p>` : "";
  return foundry.applications.api.DialogV2.prompt({
    window: { title: "Mettre au calendrier" },
    content: `<div class="flcp-dlg"><p><b>${esc(titre)}</b>${indication ? `<br><span class="flcp-hint">Livre : ${esc(indication)}</span>` : ""}</p>
      <p class="flcp-hint">Aujourd'hui : ${esc(t.label || `jour ${t.day}`)}. Un rappel vous sera chuchoté le jour venu.</p>
      <p>Dans <input type="number" name="n" value="7" min="0" style="width:60px"> jours</p>${dateUI}</div>`,
    ok: { label: "Ajouter", callback: (_e, b) => {
      const f = b.form.elements;
      if (f.exact?.checked && cur) return t.day + (Number(f.y.value) - cur.year) * 360 + (Number(f.m.value) - cur.monthIndex) * 45 + (Number(f.d.value) - cur.dayOfMonth);
      return t.day + Number(f.n.value || 0);
    } },
    rejectClose: false
  });
}

/** Le jour d'un événement daté est arrivé : rappel chuchoté au MJ (une seule fois). */
let rappelBusy = false;
async function checkRappels() {
  if (rappelBusy || !game.user.isGM || (game.users?.activeGM && !game.users.activeGM.isSelf)) return;
  rappelBusy = true;
  try { await sendRappels(); } finally { rappelBusy = false; }
}
async function sendRappels() {
  const e = current();
  const t = today();
  const due = e.evenements.filter((v) => !v.fait && !v.rappele && v.jour != null && v.jour !== "" && v.jour <= t.day);
  if (!due.length) return;
  for (const v of due) {
    v.rappele = true;
    ui.notifications.info(`Campagne : « ${v.titre} » arrive aujourd'hui.`, { permanent: true });
    await ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id), speaker: { alias: "Suivi de campagne" },
      content: `<p><i class="fa-solid fa-bell"></i> <b>${esc(v.titre)}</b></p>${v.notes ? `<p>${esc(v.notes)}</p>` : ""}<p><em>Prévu pour ${esc(dayLabel(v.jour))}.</em></p>` });
  }
  saveEtat(e);
  await flushEtat();
  if (app?.rendered) app.render();
}

/** Les conseils du guide à plat, avec leur état. */
function guideItems(I, e) {
  return arr(I.c.guide).flatMap((g, i) => arr(g.conseils).map((c, j) => ({ ...c, etape: g.etape, i, j, fait: !!e.guide?.[i]?.[j] })));
}
const goAttr = (c) => c.site ? `data-sel="site:${c.site}"` : `data-tab-go="${c.aller ?? "tableau"}"`;

/* -------------------------------------------- */
/*  Affichage fluide : on ne remplace que ce qui change */
/* -------------------------------------------- */

/** Clé d'un élément pour le retrouver d'un rafraîchissement à l'autre (lignes, fiches, champs…). */
const MORPH_KEYS = ["data-k", "data-sel", "data-node", "data-tab", "data-path", "data-clock", "data-official"];
function morphKey(n) {
  if (n.nodeType !== 1) return null;
  for (const a of MORPH_KEYS) { const v = n.getAttribute(a); if (v != null) return `${n.tagName}|${a}|${v}`; }
  return null;
}
const sameKind = (a, b) => a.nodeType === b.nodeType && (a.nodeType !== 1 || a.tagName === b.tagName);
/** Met l'élément vivant « from » à l'image de « to », sans le recréer. */
function morphNode(from, to) {
  if (from.nodeType === 3 || from.nodeType === 8) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return; }
  // attributs (on ne referme jamais une section que l'utilisateur a ouverte)
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name) && !(name === "open" && from.tagName === "DETAILS")) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  const focused = from === document.activeElement;
  if (from.tagName === "INPUT") {
    if (from.type === "checkbox" || from.type === "radio") { const c = to.hasAttribute("checked"); if (from.checked !== c) from.checked = c; }
    else if (!focused) { const v = to.getAttribute("value") ?? ""; if (from.value !== v) from.value = v; }
    return;
  }
  if (from.tagName === "TEXTAREA") { if (!focused && from.value !== to.value) from.value = to.value; if (from.textContent !== to.textContent) from.textContent = to.textContent; return; }
  morphChildren(from, to);
  if (from.tagName === "SELECT" && !focused) {
    const opt = [...to.options].find((o) => o.hasAttribute("selected")) ?? to.options[0];
    if (opt && from.value !== opt.value) from.value = opt.value;
  }
}
function morphChildren(from, to) {
  const keyed = new Map();
  for (let n = from.firstChild; n; n = n.nextSibling) { const k = morphKey(n); if (k && !keyed.has(k)) keyed.set(k, n); }
  let cur = from.firstChild;
  for (const t of [...to.childNodes]) {
    const k = morphKey(t);
    let match = null;
    if (k && keyed.has(k)) { match = keyed.get(k); keyed.delete(k); }
    else if (!k && cur && !morphKey(cur) && sameKind(cur, t)) match = cur;
    if (match && !sameKind(match, t)) match = null;
    if (match) {
      if (match === cur) cur = cur.nextSibling;
      else from.insertBefore(match, cur);
      morphNode(match, t);
    } else from.insertBefore(t, cur);
  }
  while (cur) { const next = cur.nextSibling; from.removeChild(cur); cur = next; }
}
/** Rejoue une petite animation CSS sur un élément. */
function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  el.addEventListener("animationend", () => el.classList.remove(cls), { once: true });
}

/** Cinq rubriques, chacune avec quelques onglets. */
const SECTIONS = [
  ["commencer", "Avant de commencer", "fa-solid fa-flag", [["essentiel", "L'essentiel"], ["guide", "Guide pas à pas"]]],
  ["partie", "Ma partie", "fa-solid fa-chess-rook", [["tableau", "En ce moment"], ["sessions", "Sessions"], ["pj", "Les PJ"]]],
  ["livre", "Le livre", "fa-solid fa-book", [["sites", "Sites"], ["qui", "Personnages"], ["acteurs", "Acteurs majeurs"], ["artefacts", "Artefacts"], ["tresors", "Trésors"], ["legendes", "Légendes"], ["contradictions", "Points flous"]]],
  ["monde", "Le monde bouge", "fa-solid fa-earth-europe", [["temps", "Calendrier & horloges"], ["frise", "Frise"], ["relations", "Relations"], ["verites", "Secrets & vérités"]]],
  ["fin", "Vers Vond", "fa-solid fa-chess-king", [["vond", "L'assaut et les fins"]]]
];
const sectionOf = (tab) => SECTIONS.find((x) => x[3].some(([id]) => id === tab)) ?? SECTIONS[1];

class CampagneApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "fl-campagne", classes: ["fl-campagne"], tag: "div",
    window: { title: "Suivi de campagne — Le Châtiment du Corbeau", icon: "fa-solid fa-feather", resizable: true },
    position: { width: 1100, height: 760 }
  };
  tab = (game.settings.get(MOD, "etat")?.sessions ?? []).length ? "tableau" : "essentiel";
  sel = null;           // élément ouvert dans le panneau de droite
  filtre = { texte: "", site: "", attitude: "", vie: "" };
  relSite = "";
  q = "";
  trFiltre = "restants";
  verSite = "";

  async _renderHTML() {
    const I = index();
    const e = current();
    if (!I.sites.length && !I.majeurs.length) return this.#empty();
    const cur = this.tab === "recherche" ? null : sectionOf(this.tab);
    const nav = SECTIONS.map(([id, label, icon, tabs]) => `<a class="flcp-tab${cur?.[0] === id ? " active" : ""}" data-tab="${tabs[0][0]}"><span>${label}</span></a>`).join("");
    const sub = cur && cur[3].length > 1 ? `<nav class="flcp-sub-nav">${cur[3].map(([id, label]) => `<a class="${this.tab === id ? "active" : ""}" data-tab="${id}">${label}</a>`).join("")}</nav>` : "";
    const body = ({ tableau: () => this.#tableau(I, e), essentiel: () => this.#essentiel(I, e), qui: () => this.#qui(I, e), sites: () => this.#sites(I, e), acteurs: () => this.#acteurs(I, e), relations: () => this.#relations(I, e), vond: () => this.#vond(I, e), tresors: () => this.#tresors(I, e), frise: () => this.#frise(I, e), guide: () => this.#guide(I, e), verites: () => this.#verites(I, e), contradictions: () => this.#contradictions(I, e), recherche: () => this.#recherche(I, e),
      artefacts: () => this.#artefacts(I, e), legendes: () => this.#legendes(I, e), temps: () => this.#temps(I, e), sessions: () => this.#sessions(I, e), pj: () => this.#pj(I, e) })[this.tab]();
    return `<nav class="flcp-nav">${nav}<input type="search" class="flcp-search" placeholder="Rechercher partout…" value="${esc(this.q)}" data-q></nav>${sub}<section class="flcp-body">${body}</section>`;
  }
  _replaceHTML(html, content) {
    const tabChanged = this._lastTab !== this.tab;
    const selChanged = this._lastSel !== this.sel;
    // le champ où l'on écrivait : s'il venait à disparaître, on y remet le curseur
    const act = content.contains(document.activeElement) ? document.activeElement : null;
    let focusSel = null, caret = null;
    if (act) for (const at of ["data-path", "data-filter", "data-q", "data-session", "data-session-j", "data-new"]) {
      if (act.hasAttribute(at)) { const v = act.getAttribute(at); focusSel = v ? `[${at}="${CSS.escape(v)}"]` : `[${at}]`; break; }
    }
    try { if (act && typeof act.selectionStart === "number") caret = [act.selectionStart, act.selectionEnd]; } catch { caret = null; }
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    morphChildren(content, tpl.content);
    if (tabChanged) {
      for (const el of content.querySelectorAll(".flcp-scroll, .flcp-detail")) el.scrollTop = 0;
      replay(content.querySelector(".flcp-body"), "flcp-enter");
    } else if (selChanged) {
      const d = content.querySelector(".flcp-detail");
      if (d) { d.scrollTop = 0; replay(d.firstElementChild, "flcp-enter"); }
    }
    if (focusSel && !content.contains(document.activeElement)) {
      const f = content.querySelector(focusSel);
      if (f) { f.focus({ preventScroll: true }); if (caret) try { f.setSelectionRange(caret[0], caret[1]); } catch { /* champ sans curseur */ } }
    }
    this._lastTab = this.tab; this._lastSel = this.sel;
  }

  /** On ne ferme jamais la fenêtre avec une modification pas encore écrite. */
  _onClose(options) { flushEtat(); return super._onClose?.(options); }

  #empty() {
    return `<div class="flcp-empty"><img class="flcp-raven" src="${SYS_ART}/ravens/raven2.webp" alt=""><h2>Aucune campagne chargée</h2>
      <p>Importez le fichier de campagne (<code>campagne-corbeau.json</code>) que Claude vous a préparé. Il reste dans votre monde, jamais en ligne.</p>
      <button type="button" data-act="import"><i class="fa-solid fa-file-import"></i> Importer la campagne</button></div>`;
  }

  /* ---------- Tableau ---------- */
  #tableau(I, e) {
    const t = today();
    const g = e.groupe;
    const siteOpts = `<option value="">— choisir —</option>` + I.sites.map((s) => `<option value="${s.id}"${g.site === s.id ? " selected" : ""}>${esc(s.nom)}</option>`).join("");
    const here = I.siteById[g.site];
    const st = here ? e.sites[here.id] ?? {} : {};
    const ici = here ? I.pnj.filter((p) => wherePnj(p, e).site === here.id && wherePnj(p, e).vie !== "mort") : [];
    const majeursIci = here ? I.majeurs.filter((a) => arr(a.sites_lies).includes(here.id) && norm(whereMajeur(a, e).ou).includes(norm(here.nom))) : [];
    const twoSentences = (txt) => String(txt ?? "").split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
    let qui = [...majeursIci.map((a) => ({ k: `majeur:${a.id}`, nom: a.nom, veut: arr(a.veut)[0], maj: true, att: whereMajeur(a, e).relation })),
      ...ici.filter((p) => !/groupe|gardes|bandits|ogres|orques|morts|squelettes|soldats|milice/i.test(p.nom)).map((p) => ({ k: `pnj:${p._key}`, nom: p.nom, veut: arr(p.veut)[0], att: wherePnj(p, e).attitude }))];
    const evRest = here ? here._ev.filter((v) => !(st.evenementsFaits ?? {})[v.id]) : [];
    const rumRest = here ? here._rum.filter((r, i) => !(st.rumeursDites ?? {})[i]) : [];
    const trRest = here ? arr(here.lieux).filter((l) => l.tresor && !/^(aucun|rien)/i.test(l.tresor) && !(st.tresorsPris ?? {})[l.id]) : [];
    const clocks = e.horloges.filter((h) => h.rempli < h.segments).sort((a, b) => b.rempli / b.segments - a.rempli / a.segments).slice(0, 3);
    const soon = e.evenements.filter((v) => !v.fait && v.jour !== "" && v.jour != null).sort((a, b) => a.jour - b.jour).slice(0, 4);
    const nextLegend = I.legendes.find((l) => !e.legendes[legKey(l)]?.lue);
    const items = guideItems(I, e).filter((c) => c.etape !== "À chaque session");
    const n = items.find((c) => !c.fait);
    const trunc = (x, k = 90) => { x = String(x ?? ""); return x.length > k ? x.slice(0, k - 1) + "…" : x; };
    return `<div class="flcp-scroll"><div class="flcp-now">
      <div class="flcp-now-main">
        <div class="flcp-card">
          <div class="flcp-row"><label><b>Les PJ sont à</b></label><select data-path="groupe.site">${siteOpts}</select>
            <input type="text" placeholder="lieu précis (facultatif)" value="${esc(g.lieu)}" data-path="groupe.lieu"></div>
          <p class="flcp-date">${t.label ? esc(t.label) : ""}</p>
        </div>
        ${here ? `<div class="flcp-card">
          <h3>${esc(here.nom)}${pageTag(here)} <span class="flcp-status ${st.statut ?? "inconnu"}">${lab(SITE_STATUS, st.statut ?? "inconnu")}</span></h3>
          <p class="flcp-lead">${esc(twoSentences(here.resume_mj))}</p>
          <div class="flcp-buttons"><button type="button" data-sel="site:${here.id}"><i class="fa-solid fa-map"></i> Tout sur ce site</button>
            <button type="button" data-print="${here.id}"><i class="fa-solid fa-print"></i> Fiche à imprimer</button></div>
        </div>
        <div class="flcp-card"><h3>Qui est là</h3>
          ${(() => { const vide = (v) => !v || /^(rien d.explicite|le livre ne|non pr[ée]cis)/i.test(v); const autres = qui.filter((q) => vide(q.veut)); qui = qui.filter((q) => !vide(q.veut)); this._autres = autres; return ""; })()}
          ${qui.length ? `<table class="flcp-table"><tbody>${qui.map((q) => `<tr data-sel="${q.k}"><td><b>${esc(q.nom)}</b>${q.maj ? ` <span class="flcp-tag">majeur</span>` : ""}</td><td>${esc(trunc(q.veut))}</td><td><span class="flcp-att ${q.att}">${lab(ATTITUDES, q.att)}</span></td></tr>`).join("")}</tbody></table>
            <p class="flcp-hint">Une ligne = ce qu'il veut. Cliquez pour sa fiche.</p>` : `<p class="flcp-hint">Personne de nommé ici.</p>`}
          ${this._autres?.length ? `<p><span class="flcp-hint">Aussi présents :</span> ${this._autres.map((q) => `<a data-sel="${q.k}">${esc(q.nom)}</a>`).join(", ")}</p>` : ""}
        </div>
        <div class="flcp-card"><h3>Ce qui peut arriver ici</h3>
          <div class="flcp-todo">
            <a data-sel="site:${here.id}"><b>${evRest.length}</b> événement${evRest.length > 1 ? "s" : ""} pas encore joué${evRest.length > 1 ? "s" : ""}</a>
            <a data-rumeur="${here.id}"><b>${rumRest.length}</b> rumeur${rumRest.length > 1 ? "s" : ""} à glisser — <u>en tirer une</u></a>
            <a data-tab-go="tresors"><b>${trRest.length}</b> trésor${trRest.length > 1 ? "s" : ""} encore en place</a>
          </div>
          ${evRest.slice(0, 3).map((v) => `<p>• <b>${esc(v.titre)}</b>${v.declencheur ? ` <span class="flcp-hint">— ${esc(trunc(v.declencheur, 110))}</span>` : ""}</p>`).join("")}
        </div>` : `<div class="flcp-card flcp-next"><h3>Pour commencer</h3><p>Choisissez où sont les PJ ci-dessus : cet écran vous dira <b>qui est là</b>, <b>ce qu'ils veulent</b> et <b>ce qui peut arriver</b>.</p>
          <p>Première fois ? Lisez <a data-tab-go="essentiel">l'essentiel en cinq minutes</a>.</p></div>`}
      </div>
      <div class="flcp-now-side">
        ${n ? `<div class="flcp-card flcp-next"><h3>Prochaine étape</h3><p><b>${esc(n.titre)}</b></p><p>${esc(n.texte)}</p>
          <div class="flcp-buttons"><button type="button" ${goAttr(n)}>J'y vais</button><button type="button" data-guide-done="${n.i}.${n.j}"><i class="fa-solid fa-check"></i> Fait</button></div>
          <p class="flcp-hint">${items.filter((c) => c.fait).length}/${items.length} — <a data-tab-go="guide">tout le guide</a></p></div>` : ""}
        <div class="flcp-card"><h3>Prochaine session</h3>
          ${nextLegend ? `<p>Légende à raconter : <a data-tab-go="legendes">${esc(nextLegend.titre)}</a></p>` : ""}
          <p><a data-tab-go="sessions">Préparer la session →</a></p>
          ${e.sessions.length ? `<p class="flcp-hint">Dernière : ${esc(e.sessions.at(-1).titre || `session ${e.sessions.length}`)}</p>` : ""}</div>
        ${soon.length || clocks.length ? `<div class="flcp-card"><h3>Le monde bouge</h3>
          ${soon.map((v) => `<p class="${v.jour <= t.day ? "flcp-alert" : ""}">${v.jour <= t.day ? `<i class="fa-solid fa-bell"></i> ` : ""}<b>${esc(v.titre)}</b><br><span class="flcp-hint">${esc(dayLabel(v.jour))}</span></p>`).join("")}
          ${clocks.map((h) => this.#clock(h)).join("")}
          <p><a data-tab-go="temps">Calendrier & horloges →</a></p></div>` : ""}
      </div>
    </div></div>`;
  }

  #clock(h) {
    const segs = Array.from({ length: h.segments }, (_, i) => `<span class="${i < h.rempli ? "on" : ""}"></span>`).join("");
    return `<div class="flcp-clock"><span class="flcp-clock-name">${esc(h.nom)}</span><span class="flcp-clock-segs" data-clock="${h.id}">${segs}</span><span class="flcp-hint">${h.rempli}/${h.segments}</span></div>`;
  }

  /* ---------- Qui est où ---------- */
  #qui(I, e) {
    const f = this.filtre;
    const rows = [];
    for (const a of I.majeurs) {
      const w = whereMajeur(a, e);
      rows.push({ key: `majeur:${a.id}`, livre: a.livre, nom: a.nom, role: a.role, majeur: true, site: "", ou: w.ou, veut: arr(a.veut)[0] ?? "", attitude: w.relation, vie: w.vie, rencontre: w.rencontre });
    }
    for (const p of I.pnj) {
      const w = wherePnj(p, e);
      rows.push({ key: `pnj:${p._key}`, livre: p.livre, nom: p.nom, role: p.role, majeur: !!p.majeur, site: w.site, ou: `${siteName(I, w.site)}${w.lieu ? ` — ${w.lieu}` : ""}`, veut: arr(p.veut)[0] ?? "", attitude: w.attitude, vie: w.vie, rencontre: w.rencontre });
    }
    const t = norm(f.texte);
    const list = rows.filter((r) => (!t || norm(`${r.nom} ${r.role} ${r.ou} ${r.veut}`).includes(t)) && (!f.site || r.site === f.site || (r.majeur && norm(r.ou).includes(norm(siteName(I, f.site)))))
      && (!f.attitude || r.attitude === f.attitude) && (!f.vie || r.vie === f.vie));
    const opt = (list, v, all) => `<option value="">${all}</option>` + list.map(([id, l]) => `<option value="${id}"${v === id ? " selected" : ""}>${l}</option>`).join("");
    return `<div class="flcp-split"><div class="flcp-scroll">
      <div class="flcp-filters">
        <input type="search" placeholder="Chercher un nom, un lieu, un objectif…" value="${esc(f.texte)}" data-filter="texte">
        <select data-filter="site">${opt(I.sites.map((s) => [s.id, s.nom]), f.site, "Tous les lieux")}</select>
        <select data-filter="attitude">${opt(ATTITUDES, f.attitude, "Toutes attitudes")}</select>
        <select data-filter="vie">${opt(VIE, f.vie, "Morts et vivants")}</select>
      </div>
      <p class="flcp-hint">${list.length} personnage${list.length > 1 ? "s" : ""}. Cliquez sur un nom pour voir sa fiche ; le bouton « Description officielle » ouvre le livre.</p>
      <table class="flcp-table"><thead><tr><th>Qui</th><th>Où maintenant</th><th>Ce qu'il veut</th><th>Envers les PJ</th></tr></thead><tbody>
      ${list.map((r) => `<tr class="${this.sel === r.key ? "sel" : ""} ${r.vie === "mort" ? "dead" : ""}" data-sel="${r.key}">
        <td><b>${esc(r.nom)}</b>${r.majeur ? ` <span class="flcp-tag">majeur</span>` : ""}${pageTag(r)}${r.rencontre ? ` <i class="fa-solid fa-eye" data-tooltip="Déjà rencontré par les PJ"></i>` : ""}<br><span class="flcp-hint">${esc(r.role ?? "")}</span></td>
        <td>${esc(r.ou)}${r.vie !== "vivant" ? `<br><span class="flcp-tag ${r.vie}">${lab(VIE, r.vie)}</span>` : ""}</td>
        <td>${esc(r.veut)}</td><td><span class="flcp-att ${r.attitude}">${lab(ATTITUDES, r.attitude)}</span></td></tr>`).join("")}
      </tbody></table></div>
      <aside class="flcp-detail">${this.#detail(I, e)}</aside></div>`;
  }

  /* ---------- Fiches ---------- */
  #detail(I, e) {
    if (!this.sel) return `<p class="flcp-hint">Choisissez quelqu'un ou quelque chose à gauche.</p>`;
    const [type, ...rest] = this.sel.split(":");
    const id = rest.join(":");
    if (type === "majeur") return this.#ficheMajeur(I, e, I.majeurs.find((a) => a.id === id));
    if (type === "pnj") return this.#fichePnj(I, e, I.pnj.find((p) => p._key === id));
    if (type === "site") return this.#ficheSite(I, e, I.siteById[id]);
    return "";
  }

  #people(I, list) { return arr(list).map((x) => esc(personName(I, x))).join(", ") || "—"; }
  #bullets(list) { const l = arr(list).filter(Boolean); return l.length ? `<ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="flcp-hint">Le livre ne le précise pas.</p>`; }

  #fichePnj(I, e, p) {
    if (!p) return "";
    const w = wherePnj(p, e);
    const k = p._key;
    const siteOpts = I.sites.map((s) => `<option value="${s.id}"${w.site === s.id ? " selected" : ""}>${esc(s.nom)}</option>`).join("") + `<option value="ailleurs"${w.site === "ailleurs" ? " selected" : ""}>Ailleurs (voir lieu)</option>`;
    const site = I.siteById[p._site];
    return `<div class="flcp-fiche">
      <h2>${esc(p.nom)}</h2>
      <p class="flcp-sub">${esc([p.peuple, p.role, p.faction].filter(Boolean).join(" · "))}${pageTag(p)}</p>
      <button type="button" class="flcp-official" data-official="pnj:${k}"><i class="fa-solid fa-book-open"></i> Description officielle (le livre)</button>
      <div class="flcp-key">
        <p><span>Où</span> ${esc(siteName(I, w.site))}${w.lieu ? ` — ${esc(w.lieu)}` : ""}</p>
        <p><span>Veut</span> ${esc(arr(p.veut).join(" ; ") || "—")}</p>
        <p><span>Envers les PJ</span> <b class="flcp-att ${w.attitude}">${lab(ATTITUDES, w.attitude)}</b></p>
      </div>
      <h4>Ce qu'il sait</h4>${this.#bullets(p.sait)}
      <h4>Alliés</h4><p>${this.#people(I, p.allies)}</p>
      <h4>Ennemis</h4><p>${this.#people(I, p.ennemis)}</p>
      ${p.notes ? `<h4>Pour le jouer</h4><p>${esc(p.notes)}</p>` : ""}
      <h4>Dans votre partie</h4>
      <div class="flcp-edit">
        <label>Où il est maintenant <select data-path="pnj.${k}.site">${siteOpts}</select></label>
        <label>Lieu précis <input type="text" value="${esc(w.lieu)}" data-path="pnj.${k}.lieu"></label>
        <label>Attitude <select data-path="pnj.${k}.attitude">${ATTITUDES.map(([v, l]) => `<option value="${v}"${w.attitude === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>État <select data-path="pnj.${k}.vie">${VIE.map(([v, l]) => `<option value="${v}"${w.vie === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="flcp-check"><input type="checkbox" data-path="pnj.${k}.rencontre" ${w.rencontre ? "checked" : ""}> Déjà rencontré par les PJ</label>
        <label>Vos notes <textarea data-path="pnj.${k}.notes" rows="3">${esc(w.notes)}</textarea></label>
      </div>
      <div class="flcp-buttons">
        ${p.acteur_foundry ? `<button type="button" data-actor="${esc(p.acteur_foundry)}" data-actor-fr="${esc(p.acteur_foundry_fr ?? "")}"><i class="fa-solid fa-id-card"></i> Fiche de jeu</button>` : ""}
        ${site ? `<button type="button" data-book="${esc(site.journal_en)}|${esc(site.journal_fr)}"><i class="fa-solid fa-book"></i> Page du site</button>` : ""}
        ${site ? `<button type="button" data-sel="site:${site.id}"><i class="fa-solid fa-map"></i> Fiche du site</button>` : ""}
      </div></div>`;
  }

  #ficheMajeur(I, e, a) {
    if (!a) return "";
    const w = whereMajeur(a, e);
    const k = a.id;
    return `<div class="flcp-fiche">
      <h2>${esc(a.nom)} <span class="flcp-tag">acteur majeur</span></h2>
      <p class="flcp-sub">${esc([a.type === "faction" ? "Faction" : a.peuple, a.role].filter(Boolean).join(" · "))}${pageTag(a)}</p>
      <button type="button" class="flcp-official" data-official="majeur:${k}"><i class="fa-solid fa-book-open"></i> Description officielle (le livre)</button>
      <div class="flcp-key">
        <p><span>Où</span> ${esc(w.ou || "—")}</p>
        <p><span>Veut</span> ${esc(arr(a.veut).join(" ; ") || "—")}</p>
        <p><span>Si les PJ ne font rien</span> ${esc(a.plan || "—")}</p>
        <p><span>Envers les PJ</span> <b class="flcp-att ${w.relation}">${lab(ATTITUDES, w.relation)}</b></p>
      </div>
      <h4>Ce qu'il sait</h4>${this.#bullets(a.sait)}
      <h4>Ce qu'il possède</h4>${this.#bullets(a.possede)}
      <h4>Alliés</h4><p>${this.#people(I, a.allies)}</p>
      <h4>Ennemis</h4><p>${this.#people(I, a.ennemis)}</p>
      ${a.comment_les_pj_le_rencontrent ? `<h4>Comment les PJ le rencontrent</h4><p>${esc(a.comment_les_pj_le_rencontrent)}</p>` : ""}
      ${a.ce_qu_il_propose_aux_pj ? `<h4>Ce qu'il propose aux PJ</h4><p>${esc(a.ce_qu_il_propose_aux_pj)}</p>` : ""}
      ${arr(a.sites_lies).length ? `<h4>Sites liés</h4><p>${arr(a.sites_lies).map((s) => `<a data-sel="site:${s}">${esc(siteName(I, s))}</a>`).join(", ")}</p>` : ""}
      ${a.notes_mj ? `<h4>Notes du livre</h4><p>${esc(a.notes_mj)}</p>` : ""}
      <h4>Dans votre partie</h4>
      <div class="flcp-edit">
        <label>Où il est maintenant <input type="text" value="${esc(w.ou)}" data-path="acteurs.${k}.ou"></label>
        <label>Relation aux PJ <select data-path="acteurs.${k}.relation">${ATTITUDES.map(([v, l]) => `<option value="${v}"${w.relation === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>État <select data-path="acteurs.${k}.vie">${VIE.map(([v, l]) => `<option value="${v}"${w.vie === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="flcp-check"><input type="checkbox" data-path="acteurs.${k}.rencontre" ${w.rencontre ? "checked" : ""}> Déjà rencontré par les PJ</label>
        <label>Vos notes <textarea data-path="acteurs.${k}.notes" rows="3">${esc(w.notes)}</textarea></label>
      </div>
      <div class="flcp-buttons">
        ${a.acteur_foundry ? `<button type="button" data-actor="${esc(a.acteur_foundry)}" data-actor-fr="${esc(a.acteur_foundry_fr ?? "")}"><i class="fa-solid fa-id-card"></i> Fiche de jeu</button>` : ""}
        ${a.journal_en ? `<button type="button" data-book="${esc(a.journal_en)}|${esc(a.journal_fr ?? "")}" data-page="${esc(a.page_en ?? "")}|${esc(a.page_fr ?? "")}"><i class="fa-solid fa-book"></i> Dans le livre</button>` : ""}
      </div></div>`;
  }

  /* ---------- Sites ---------- */
  #sites(I, e) {
    const list = I.sites.map((s) => {
      const st = e.sites[s.id]?.statut ?? "inconnu";
      const n = I.pnj.filter((p) => wherePnj(p, e).site === s.id && wherePnj(p, e).vie !== "mort").length;
      return `<tr class="${this.sel === `site:${s.id}` ? "sel" : ""}" data-sel="site:${s.id}"><td><b>${esc(s.nom)}</b>${pageTag(s)}<br><span class="flcp-hint">${esc(s.categorie ?? "")}${s.terrain ? ` · ${esc(s.terrain)}` : ""}</span></td>
        <td><span class="flcp-status ${st}">${lab(SITE_STATUS, st)}</span></td><td>${n}</td></tr>`;
    }).join("");
    return `<div class="flcp-split"><div class="flcp-scroll">
      <table class="flcp-table"><thead><tr><th>Site</th><th>Pour les PJ</th><th>PNJ sur place</th></tr></thead><tbody>${list}</tbody></table></div>
      <aside class="flcp-detail">${this.sel?.startsWith("site:") ? this.#detail(I, e) : `<p class="flcp-hint">Choisissez un site.</p>`}</aside></div>`;
  }

  #ficheSite(I, e, s) {
    if (!s) return "";
    const st = e.sites[s.id] ?? {};
    const k = s.id;
    const faits = st.evenementsFaits ?? {};
    const dites = st.rumeursDites ?? {};
    const vus = st.lieuxVisites ?? {};
    const present = I.pnj.filter((p) => wherePnj(p, e).site === s.id);
    const venus = present.filter((p) => p._site !== s.id);
    const partis = I.pnj.filter((p) => p._site === s.id && wherePnj(p, e).site !== s.id);
    const majeurs = I.majeurs.filter((a) => arr(a.sites_lies).includes(s.id));
    return `<div class="flcp-fiche">
      <h2>${esc(s.nom)}</h2>
      <p class="flcp-sub">${esc([s.categorie, s.terrain].filter(Boolean).join(" · "))}${pageTag(s)}</p>
      <div class="flcp-buttons"><button type="button" data-print="${s.id}"><i class="fa-solid fa-print"></i> Fiche de préparation (imprimer / PDF)</button>
        <button type="button" data-pin="${s.id}"><i class="fa-solid fa-location-dot"></i> Placer sur la carte</button></div>
      <div class="flcp-edit flcp-inline">
        <label>Pour les PJ <select data-path="sites.${k}.statut">${SITE_STATUS.map(([v, l]) => `<option value="${v}"${(st.statut ?? "inconnu") === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>Hexagone <input type="text" value="${esc(st.hex ?? "")}" data-path="sites.${k}.hex" placeholder="ex. N12"></label>
      </div>
      <div class="flcp-key">
        <p><span>En bref</span> ${esc(s.resume_mj ?? "")}</p>
        ${s.acces ? `<p><span>Comment y aller</span> ${esc(s.acces)}</p>` : ""}
        ${s.legende ? `<p><span>Légende</span> ${esc(s.legende)}</p>` : ""}
      </div>
      ${arr(s.secrets_mj).length ? `<h4>Secrets (MJ)</h4>${this.#bullets(s.secrets_mj)}` : ""}
      ${arr(s.artefacts).filter(Boolean).length ? `<h4>Artefacts</h4>${this.#bullets(s.artefacts)}` : ""}
      ${majeurs.length ? `<h4>Acteurs majeurs liés</h4><p>${majeurs.map((a) => `<a data-sel="majeur:${a.id}">${esc(a.nom)}</a>`).join(", ")}</p>` : ""}
      <h4>Qui est ici maintenant (${present.length})</h4>
      <ul class="flcp-people">${present.map((p) => { const w = wherePnj(p, e); return `<li class="${w.vie === "mort" ? "dead" : ""}"><a data-sel="pnj:${p._key}">${esc(p.nom)}</a> — <span class="flcp-hint">${esc(w.lieu || p.role || "")}</span> <span class="flcp-att ${w.attitude}">${lab(ATTITUDES, w.attitude)}</span>${w.vie !== "vivant" ? ` <span class="flcp-tag">${lab(VIE, w.vie)}</span>` : ""}</li>`; }).join("") || "<li class='flcp-hint'>personne</li>"}</ul>
      ${venus.length ? `<p class="flcp-hint">Arrivés d'ailleurs : ${venus.map((p) => esc(p.nom)).join(", ")}</p>` : ""}
      ${partis.length ? `<p class="flcp-hint">Partis d'ici : ${partis.map((p) => `${esc(p.nom)} (→ ${esc(siteName(I, wherePnj(p, e).site))})`).join(", ")}</p>` : ""}
      <h4>Lieux (${arr(s.lieux).length})</h4>
      ${arr(s.lieux).map((l) => `<details class="flcp-lieu" data-k="${k}:lieu:${esc(l.id)}"><summary><label class="flcp-check" onclick="event.stopPropagation()"><input type="checkbox" data-path="sites.${k}.lieuxVisites.${esc(l.id)}" ${vus[l.id] ? "checked" : ""}></label> <b>${esc(l.id)}. ${esc(l.nom)}</b>${pageTag(l)}${l.tresor && (e.sites[s.id]?.tresorsPris ?? {})[l.id] ? ` <span class="flcp-tag">trésor pris</span>` : ""}</summary>
        <p>${esc(l.resume ?? "")}</p>
        ${arr(l.pnj).length ? `<p><span class="flcp-hint">PNJ :</span> ${arr(l.pnj).map((x) => esc(personName(I, x))).join(", ")}</p>` : ""}
        ${l.tresor ? `<p><span class="flcp-hint">Trésor :</span> ${esc(l.tresor)}</p>` : ""}
        ${l.page_en || l.page_fr ? (() => { const b = lieuBook(s, l); return `<button type="button" class="flcp-small" data-book="${esc(b.journals.join("|"))}" data-page="${esc(b.pages.join("|"))}"><i class="fa-solid fa-book"></i> Lire dans le livre</button>`; })() : ""}
      </details>`).join("")}
      <h4>Événements</h4>
      ${arr(s._ev).map((v) => `<details class="flcp-lieu" data-k="${k}:ev:${esc(v.id)}"><summary><label class="flcp-check" onclick="event.stopPropagation()"><input type="checkbox" data-path="sites.${k}.evenementsFaits.${esc(v.id)}" ${faits[v.id] ? "checked" : ""}></label> <b>${esc(v.titre)}</b>${pageTag(v)}</summary>
        ${v.declencheur ? `<p><span class="flcp-hint">Quand :</span> ${esc(v.declencheur)}</p>` : ""}<p>${esc(v.resume ?? "")}</p>${v.consequences ? `<p><span class="flcp-hint">Ensuite :</span> ${esc(v.consequences)}</p>` : ""}</details>`).join("") || "<p class='flcp-hint'>—</p>"}
      <h4>Rumeurs à glisser <button type="button" class="flcp-small" data-rumeur="${s.id}"><i class="fa-solid fa-dice"></i> Tirer une rumeur</button></h4>
      ${arr(s._rum).map((r, i) => `<label class="flcp-check flcp-rumeur"><input type="checkbox" data-path="sites.${k}.rumeursDites.${i}" ${dites[i] ? "checked" : ""}> ${esc(r.texte)} ${r.vraie === false ? `<span class="flcp-tag faux">fausse</span>` : ""}${r.menant_a ? ` <span class="flcp-hint">→ ${esc(I.siteById[r.menant_a]?.nom ?? s._pnj.find((p) => p.id === r.menant_a)?.nom ?? personName(I, r.menant_a))}</span>` : ""}</label>`).join("") || "<p class='flcp-hint'>—</p>"}
      ${arr(s.liens).length ? `<h4>Liens avec le reste de la campagne</h4><ul>${arr(s.liens).map((l) => `<li><a data-sel="${I.siteById[l.vers] ? `site:${l.vers}` : I.majeurs.find((a) => a.id === l.vers) ? `majeur:${l.vers}` : ""}">${esc(siteName(I, l.vers) !== l.vers ? siteName(I, l.vers) : personName(I, l.vers))}</a> : ${esc(l.pourquoi)}</li>`).join("")}</ul>` : ""}
      ${(() => { const cs = arr(I.c.contradictions).filter((c) => c.site === s.id); if (!cs.length) return "";
        return `<h4>Points flous du livre (${cs.length})</h4><ul>${cs.map((c) => { const ch = e.contradictions?.[c.id]?.choix;
          return `<li>${esc(c.sujet)} — ${ch != null && c.versions[ch] ? `<b>votre choix :</b> ${esc(c.versions[ch].texte)}` : `<a data-tab-go="contradictions">à trancher</a>`}</li>`; }).join("")}</ul>`; })()}
      <h4>Vos notes</h4><textarea data-path="sites.${k}.notes" rows="4">${esc(st.notes ?? "")}</textarea>
      <div class="flcp-buttons"><button type="button" data-book="${esc(s.journal_en)}|${esc(s.journal_fr)}"><i class="fa-solid fa-book"></i> Ouvrir le site dans le livre</button></div>
    </div>`;
  }

  /* ---------- Acteurs majeurs ---------- */
  #acteurs(I, e) {
    const cards = I.majeurs.map((a) => {
      const w = whereMajeur(a, e);
      return `<div class="flcp-card flcp-click ${this.sel === `majeur:${a.id}` ? "sel" : ""} ${w.vie === "mort" ? "dead" : ""}" data-sel="majeur:${a.id}">
        <h3>${esc(a.nom)}</h3><p class="flcp-hint">${esc(a.role ?? "")}</p>
        <p><b>Où :</b> ${esc(w.ou || "—")}</p><p><b>Veut :</b> ${esc(arr(a.veut)[0] ?? "—")}</p>
        <p><span class="flcp-att ${w.relation}">${lab(ATTITUDES, w.relation)}</span> ${w.rencontre ? `<i class="fa-solid fa-eye" data-tooltip="Déjà rencontré"></i>` : ""}</p></div>`;
    }).join("");
    return `<div class="flcp-split"><div class="flcp-scroll flcp-cards">${cards}</div><aside class="flcp-detail">${this.sel?.startsWith("majeur:") ? this.#detail(I, e) : `<p class="flcp-hint">Choisissez un acteur majeur.</p>`}</aside></div>`;
  }

  /* ---------- Artefacts ---------- */
  #artefacts(I, e) {
    return `<div class="flcp-scroll flcp-cards">${I.artefacts.map((a) => {
      const s = e.artefacts[a.id] ?? {};
      return `<div class="flcp-card flcp-wide2"><h3>${esc(a.nom)}${pageTag(a)}</h3><p>${esc(a.description_courte ?? "")}</p>
        ${arr(a.pouvoirs).length ? `<h4>Pouvoirs</h4>${this.#bullets(a.pouvoirs)}` : ""}
        <p><b>Dans le livre :</b> ${esc(a.emplacement_par_defaut ?? "—")}</p>
        <p><b>Qui le cherche :</b> ${this.#people(I, a.qui_le_cherche)}</p>
        <div class="flcp-edit">
          <label>Où il est dans votre partie <input type="text" value="${esc(s.ou ?? "")}" placeholder="${esc(a.emplacement_par_defaut ?? "")}" data-path="artefacts.${a.id}.ou"></label>
          <label>Qui le détient <input type="text" value="${esc(s.detenteur ?? "")}" placeholder="personne" data-path="artefacts.${a.id}.detenteur"></label>
          <label>Notes <textarea rows="2" data-path="artefacts.${a.id}.notes">${esc(s.notes ?? "")}</textarea></label>
        </div>
        ${a.journal_en ? `<button type="button" class="flcp-small" data-book="${esc(a.journal_en)}|${esc(a.journal_fr ?? "")}" data-page="${esc(a.page_en ?? "")}|${esc(a.page_fr ?? "")}"><i class="fa-solid fa-book"></i> Dans le livre</button>` : ""}
      </div>`;
    }).join("")}</div>`;
  }

  /* ---------- Légendes ---------- */
  #legendes(I, e) {
    return `<div class="flcp-scroll">
      <p class="flcp-hint">Le livre conseille de présenter <b>une légende par session</b> : c'est ainsi que les joueurs apprennent ce qui se joue. Cochez-les au fur et à mesure.</p>
      <table class="flcp-table"><thead><tr><th></th><th>Légende</th><th>Sujet</th><th></th></tr></thead><tbody>
      ${I.legendes.map((l, i) => { const s = e.legendes[legKey(l)] ?? {}; return `<tr class="${s.lue ? "done" : ""}"><td><input type="checkbox" data-path="legendes.${legKey(l)}.lue" ${s.lue ? "checked" : ""}></td>
        <td><b>${esc(l.titre)}</b>${pageTag(l)}</td><td>${esc(l.sujet ?? "")}<br><span class="flcp-hint">${esc(l.site_ou_acteur ?? "")}</span></td>
        <td class="flcp-nowrap">${l.journal_en ? `<button type="button" class="flcp-small" data-book="${esc(l.journal_en)}|${esc(l.journal_fr ?? "")}" data-page="${esc(l.page_en ?? "")}|${esc(l.page_fr ?? "")}">Lire</button>
          <button type="button" class="flcp-small" data-show="${esc(l.journal_en)}|${esc(l.journal_fr ?? "")}" data-page="${esc(l.page_en ?? "")}|${esc(l.page_fr ?? "")}">Montrer aux joueurs</button>`
          : legendePerso(l) ? `<button type="button" class="flcp-small" data-book="${LEG_J}" data-page="${esc(l.titre)}">Lire</button>
          <button type="button" class="flcp-small" data-show="${LEG_J}" data-page="${esc(l.titre)}">Montrer aux joueurs</button>`
          : `<button type="button" class="flcp-small" data-mklegend="${i}" data-tooltip="Cette légende n'existe pas dans Foundry : crée une page vide où coller le texte du livre">Créer la page</button>`}</td></tr>`; }).join("")}
      </tbody></table>
      <p class="flcp-hint">« Créer la page » : ces légendes sont dans le livre (p. 217-224) mais pas dans la version Foundry. Le module crée une page vide à leur nom dans le journal « ${LEG_J} » ; collez-y le texte de votre livre, et « Lire » / « Montrer aux joueurs » fonctionneront.</p></div>`;
  }

  /* ---------- Horloges & événements ---------- */
  #temps(I, e) {
    const t = today();
    const chrono = arr(I.campagne.chronologie);
    return `<div class="flcp-scroll flcp-board">
      <div class="flcp-card flcp-wide">
        <h3>Horloges</h3>
        <p class="flcp-hint">Une horloge = une menace ou un projet qui avance. Cliquez sur une case pour la remplir ou la vider.</p>
        ${e.horloges.map((h) => `<div class="flcp-clock-row">${this.#clock(h)}<button type="button" class="flcp-small" data-del-clock="${h.id}" data-tooltip="Supprimer"><i class="fa-solid fa-trash"></i></button></div>`).join("") || "<p class='flcp-hint'>Aucune horloge.</p>"}
        <div class="flcp-row"><input type="text" placeholder="Nom de l'horloge (ex. « Zytera rassemble son armée »)" data-new="clock-nom"><select data-new="clock-seg">${[4, 6, 8, 10, 12].map((n) => `<option value="${n}"${n === 6 ? " selected" : ""}>${n} cases</option>`).join("")}</select><button type="button" data-act="add-clock">Ajouter</button></div>
      </div>
      <div class="flcp-card flcp-wide">
        <h3>Événements datés</h3>
        <p class="flcp-hint">Aujourd'hui : ${esc(t.label || `jour ${t.day}`)}. Un événement daté s'affiche sur le tableau quand sa date approche, et un rappel vous est chuchoté le jour venu.</p>
        <table class="flcp-table"><tbody>${e.evenements.slice().sort((a, b) => (a.jour ?? 1e9) - (b.jour ?? 1e9)).map((v) => `<tr class="${v.fait ? "done" : v.jour <= t.day ? "due" : ""}">
          <td><input type="checkbox" data-ev-done="${v.id}" ${v.fait ? "checked" : ""}></td><td><b>${esc(v.titre)}</b>${v.notes ? `<br><span class="flcp-hint">${esc(v.notes)}</span>` : ""}</td>
          <td>${esc(dayLabel(v.jour))}</td><td><button type="button" class="flcp-small" data-del-ev="${v.id}"><i class="fa-solid fa-trash"></i></button></td></tr>`).join("") || "<tr><td class='flcp-hint'>Aucun événement daté.</td></tr>"}</tbody></table>
        <div class="flcp-row"><input type="text" placeholder="Ce qui arrive" data-new="ev-titre"><button type="button" data-act="add-ev">Mettre au calendrier…</button></div>
      </div>
      ${chrono.length ? `<div class="flcp-card flcp-wide"><h3>Chronologie du livre</h3><p class="flcp-hint">Ce qui se passe dans le monde si les PJ n'interviennent pas. Ajoutez-en à votre calendrier avec le bouton.</p>
        <table class="flcp-table"><tbody>${chrono.map((c, i) => `<tr><td>${esc(c.quand ?? "")}</td><td>${esc(c.evenement ?? "")}${c.acteur ? `<br><span class="flcp-hint">${esc(personName(I, c.acteur))}</span>` : ""}</td>
          <td><button type="button" class="flcp-small" data-chrono="${i}">Dater</button></td></tr>`).join("")}</tbody></table></div>` : ""}
    </div>`;
  }

  /* ---------- Sessions ---------- */
  #sessions(I, e) {
    const p = e.preparation;
    const t = today();
    const here = I.siteById[e.groupe.site];
    const ideas = [];
    const nl = I.legendes.findIndex((l) => !e.legendes[legKey(l)]?.lue);
    if (nl >= 0) ideas.push(`Légende à présenter : <b>${esc(I.legendes[nl].titre)}</b>`);
    if (here) {
      const ev = arr(here._ev).filter((v) => !(e.sites[here.id]?.evenementsFaits ?? {})[v.id]);
      if (ev.length) ideas.push(`Événements pas encore joués à ${esc(here.nom)} : ${ev.slice(0, 4).map((v) => esc(v.titre)).join(", ")}`);
      const rum = arr(here._rum).filter((r, i) => !(e.sites[here.id]?.rumeursDites ?? {})[i]);
      if (rum.length) ideas.push(`Rumeurs à glisser ici : ${rum.length}`);
    }
    if (here) { const keys = nameKeys([here.nom]).filter((k) => k.length >= 5);
      for (const c of arr(I.campagne.conseils_mj)) if (keys.some((k) => norm(c).includes(k))) ideas.push(`Conseil du livre : ${esc(c)}`); }
    const near = e.horloges.filter((h) => h.rempli >= h.segments - 1 && h.rempli < h.segments);
    if (near.length) ideas.push(`Horloges presque pleines : ${near.map((h) => esc(h.nom)).join(", ")}`);
    const soon = e.evenements.filter((v) => !v.fait && v.jour != null && v.jour <= t.day + 7);
    if (soon.length) ideas.push(`Événements datés dans la semaine : ${soon.map((v) => esc(v.titre)).join(", ")}`);
    const f = (key, label, hint) => `<label class="flcp-prep"><b>${label}</b><span class="flcp-hint">${hint}</span><textarea rows="2" data-path="preparation.${key}">${esc(p[key] ?? "")}</textarea></label>`;
    return `<div class="flcp-split flcp-split-even"><div class="flcp-scroll">
      <h3>Préparer la prochaine session</h3>
      <p class="flcp-hint">Les étapes que conseille le Guide du MJ, avec ce que l'outil a repéré pour vous.</p>
      ${ideas.length ? `<div class="flcp-card flcp-ideas"><h4>À ne pas oublier</h4><ul>${ideas.map((x) => `<li>${x}</li>`).join("")}</ul></div>` : ""}
      ${f("suite", "1. Un événement qui découle de la dernière session", "Une conséquence directe de ce que les PJ ont fait.")}
      ${f("sites", "2. Le site où ils vont, ou un ou deux sites proches", "Relisez-le ; faites-leur entendre la légende. Présentez-leur des choix.")}
      ${f("rencontre", "3. Une rencontre prête", "Choisie ou tirée aux dés à l'avance, pour ne pas vous interrompre.")}
      ${f("pj", "4. Un ou deux événements pour un PJ précis", "Son passé, son serment, sa quête personnelle.")}
      ${f("legende", "5. La légende de la session", "Une par session, comme le conseille Le Châtiment du Corbeau.")}
      ${f("notes", "Autres notes", "")}
      <div class="flcp-buttons"><button type="button" data-act="session-end"><i class="fa-solid fa-flag-checkered"></i> Clore la session et l'inscrire au journal</button></div>
    </div>
    <div class="flcp-scroll"><h3>Journal des sessions</h3>
      ${e.sessions.slice().reverse().map((s) => `<div class="flcp-card flcp-session"><h4>Session ${s.numero} — ${esc(s.titre || "")}</h4><p class="flcp-hint">${esc(s.dateLabel || "")}${s.lieu ? ` · ${esc(s.lieu)}` : ""}</p>
        <label class="flcp-hint">Pour vous (privé)</label>
        <textarea rows="3" data-session="${s.id}" placeholder="Ce qui s'est passé, vos notes de MJ…">${esc(s.resume ?? "")}</textarea>
        <label class="flcp-hint">Pour les joueurs (publié dans la chronique)</label>
        <textarea rows="2" data-session-j="${s.id}" placeholder="Ce que les PJ ont vécu, sans secret…">${esc(s.resumeJoueurs ?? "")}</textarea></div>`).join("") || "<p class='flcp-hint'>Aucune session au journal.</p>"}
      <div class="flcp-buttons"><button type="button" data-act="chronique"><i class="fa-solid fa-book-journal-whills"></i> Publier la chronique aux joueurs</button></div>
      <p class="flcp-hint">La chronique est un journal visible par les joueurs : vos textes « pour les joueurs », les personnes rencontrées, les lieux visités et les légendes entendues. Jamais vos notes privées ni les secrets.</p>
    </div></div>`;
  }

  /* ---------- Les PJ ---------- */
  #pj(I, e) {
    const pcs = game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner);
    return `<div class="flcp-scroll flcp-cards">${pcs.map((a) => {
      const s = e.pj[a.id] ?? {};
      const serment = a.flags?.["fl-temps"]?.serment?.text;
      return `<div class="flcp-card flcp-wide2"><h3>${esc(a.name)}</h3><p class="flcp-hint">${esc([a.system.bio?.kin?.value, a.system.bio?.profession?.value].filter(Boolean).join(" · "))}</p>
        ${serment ? `<p><b>Serment de la Mi-hiver :</b> « ${esc(serment)} »</p>` : ""}
        <div class="flcp-edit">
          <label>Son passé et ses secrets <textarea rows="3" data-path="pj.${a.id}.passe">${esc(s.passe ?? "")}</textarea></label>
          <label>Ce qu'il cherche <textarea rows="2" data-path="pj.${a.id}.buts">${esc(s.buts ?? "")}</textarea></label>
          <label>Fils à tirer pour lui <textarea rows="2" data-path="pj.${a.id}.fils">${esc(s.fils ?? "")}</textarea></label>
        </div><button type="button" class="flcp-small" data-tab="pj"><i class="fa-solid fa-magnifying-glass"></i> Chercher des pistes dans le livre</button>
        ${this.#pistes(I, [s.passe, s.buts, s.fils, serment].filter(Boolean).join(" "))}</div>`;
    }).join("") || "<p class='flcp-hint'>Aucun personnage joueur.</p>"}</div>`;
  }

  /* ---------- Interactions ---------- */
  _onRender() {
    const el = this.element;
    // Les écouteurs sont posés sur la fenêtre, qui survit aux rafraîchissements : une seule fois
    if (el.dataset.flcBound) return;
    el.dataset.flcBound = "1";
    el.addEventListener("click", (ev) => this.#click(ev));
    el.addEventListener("change", (ev) => this.#change(ev));
    el.addEventListener("mouseover", (ev) => {
      const n = ev.target.closest?.(".flcp-node");
      const svg = el.querySelector(".flcp-graph");
      if (!svg) return;
      svg.querySelectorAll(".hi").forEach((x) => x.classList.remove("hi"));
      svg.classList.toggle("focus", !!n);
      if (!n) return;
      const k = n.dataset.node;
      n.classList.add("hi");
      svg.querySelectorAll(".flcp-edge").forEach((l) => {
        if (l.dataset.a !== k && l.dataset.b !== k) return;
        l.classList.add("hi");
        svg.querySelector(`.flcp-node[data-node="${CSS.escape(l.dataset.a === k ? l.dataset.b : l.dataset.a)}"]`)?.classList.add("hi");
      });
    });
    el.addEventListener("input", (ev) => {
      const t = ev.target;
      if (t.dataset.q !== undefined) { this.q = t.value; clearTimeout(this._fq); this._fq = setTimeout(() => { if (this.q.trim().length >= 2) this.tab = "recherche"; this.render(); }, 250); return; }
      if (t.dataset.filter === "texte") { this.filtre.texte = t.value; clearTimeout(this._ft); this._ft = setTimeout(() => this.render(), 250); return; }
      // notes et champs libres : enregistrés au fil de la frappe (sans redessiner), même si l'on ferme la fenêtre sans cliquer ailleurs
      const isText = t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && t.type === "text");
      if (!isText) return;
      const e = current();
      if (t.dataset.path) { foundry.utils.setProperty(e, t.dataset.path, t.value); saveEtat(e); return; }
      if (t.dataset.session) { const x = e.sessions.find((y) => y.id === t.dataset.session); if (x) { x.resume = t.value; saveEtat(e); } return; }
      if (t.dataset.sessionJ) { const x = e.sessions.find((y) => y.id === t.dataset.sessionJ); if (x) { x.resumeJoueurs = t.value; saveEtat(e); } }
    });
  }

  /** Ce qui, dans le livre, rejoint ce que vous avez écrit sur un PJ (mots en commun). */
  #pistes(I, texte) {
    const STOP = new Set(["avoir", "etre", "fait", "faire", "veut", "pour", "dans", "avec", "sans", "elle", "leur", "leurs", "cette", "celui", "comme", "apres", "avant", "depuis", "encore", "toujours", "jamais", "aussi", "entre", "autre", "autres", "parce", "quand", "chercher", "cherche", "trouver", "retrouver", "veulent", "pouvoir", "village", "monde", "temps", "grand", "petit", "jeune", "vieux", "famille", "personne", "quelque", "chose"]);
    const words = [...new Set(norm(texte).split(" ").filter((w) => w.length >= 5 && !STOP.has(w)))];
    if (!words.length) return `<p class="flcp-hint">Écrivez son passé, ses buts ou ses fils : le module cherchera ce qui y répond dans le livre.</p>`;
    const cands = [
      ...I.sites.map((x) => ({ k: `site:${x.id}`, nom: x.nom, type: "Site", txt: [x.nom, x.resume_mj, x.legende], o: x })),
      ...I.majeurs.map((x) => ({ k: `majeur:${x.id}`, nom: x.nom, type: "Acteur majeur", txt: [x.nom, x.role, x.veut], o: x })),
      ...I.pnj.map((x) => ({ k: `pnj:${x._key}`, nom: x.nom, type: `PNJ — ${siteName(I, x._site)}`, txt: [x.nom, x.role], o: x })),
      ...I.artefacts.map((x) => ({ k: null, tab: "artefacts", nom: x.nom, type: "Artefact", txt: [x.nom, x.description_courte, x.pouvoirs], o: x })),
      ...I.legendes.map((x) => ({ k: null, tab: "legendes", nom: x.titre, type: "Légende", txt: [x.titre, x.sujet], o: x }))];
    const hits = cands.map((c) => {
      const nameW = new Set(norm(c.nom).split(" ")), all = new Set(norm(arr(c.txt).flat().filter(Boolean).join(" ")).split(" "));
      const shared = words.filter((w) => all.has(w)), named = words.filter((w) => nameW.has(w));
      return { ...c, shared, score: shared.length + named.length * 3 + shared.filter((w) => w.length >= 7).length };
    }).filter((c) => c.score >= 2).sort((a, b) => b.score - a.score).slice(0, 8);
    if (!hits.length) return `<p class="flcp-hint">Aucun élément du livre ne partage ces mots.</p>`;
    return `<h4>Pistes dans le livre</h4><p class="flcp-hint">Éléments qui partagent des mots avec ce que vous avez écrit — à vous de juger s'ils s'y prêtent.</p><ul class="flcp-results">${hits.map((h) =>
      `<li>${h.k ? `<a data-sel="${h.k}">${esc(h.nom)}</a>` : `<a data-tab-go="${h.tab}">${esc(h.nom)}</a>`}${pageTag(h.o)} <span class="flcp-hint">${esc(h.type)} · mots : ${h.shared.map(esc).join(", ")}</span></li>`).join("")}</ul>`;
  }

  /* ---------- Avant de commencer : l'essentiel ---------- */
  #essentiel(I, e) {
    const E = I.c.essentiel ?? {};
    const maj = (id) => I.majeurs.find((a) => a.id === id);
    const art = I.artefacts.slice(0, 4);
    const cond = arr(I.campagne.conditions_confrontation_finale).filter((c) => !/^conseil/i.test(c));
    const groups = [...new Set(arr(E.sites).map((x) => x.groupe))];
    const firstSentence = (t) => String(t ?? "").replace(/^Emplacement suggéré\s*:\s*/i, "").split(/(?<=\.)\s/)[0];
    return `<div class="flcp-scroll flcp-essentiel">
      <div class="flcp-hero"><img class="flcp-raven" src="${SYS_ART}/ravens/raven7.webp" alt=""><h1>Le Châtiment du Corbeau</h1><p class="flcp-hero-sub">en cinq minutes</p><p class="flcp-lead">${esc(E.en_une_phrase ?? "")}</p></div>
      <div class="flcp-board">
        <div class="flcp-card flcp-wide"><h3>1. L'histoire</h3>${arr(E.histoire).map((x) => `<p>${esc(x)}</p>`).join("")}</div>
        <div class="flcp-card flcp-wide"><h3>2. Ce que doivent faire les PJ</h3><p>${esc(E.but_des_pj ?? "")}</p>
          ${cond.length ? `<p class="flcp-hint">Le livre : la confrontation finale peut avoir lieu quand…</p><ul>${cond.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}</div>
        <div class="flcp-card flcp-wide"><h3>3. Qui compte</h3><table class="flcp-table"><tbody>${arr(E.qui_compte).map((q) => { const a = maj(q.id);
          return `<tr data-sel="majeur:${q.id}"><td class="flcp-nowrap"><b>${esc(a?.nom.replace(/\s*\(.*\)$/, "") ?? q.id)}</b>${pageTag(a)}</td><td>${esc(q.ligne)}</td></tr>`; }).join("")}</tbody></table>
          <p class="flcp-hint">Cliquez sur une ligne pour sa fiche complète.</p></div>
        <div class="flcp-card flcp-wide"><h3>4. Les quatre objets à trouver</h3><table class="flcp-table"><tbody>${art.map((a) => { const st = e.artefacts[a.id] ?? {};
          return `<tr><td class="flcp-nowrap"><b>${esc(a.nom.split(/[(,]/)[0].trim())}</b>${pageTag(a)}</td><td>${esc(a.description_courte ?? "")}<br><span class="flcp-hint">Le livre suggère : ${esc(firstSentence(a.emplacement_par_defaut))}</span>
            ${st.ou ? `<br><b>Dans votre partie :</b> ${esc(st.ou)}` : `<br><a data-tab-go="artefacts">Choisir où il est dans votre partie →</a>`}</td></tr>`; }).join("")}</tbody></table></div>
        <div class="flcp-card flcp-wide"><h3>5. Les lieux</h3>${groups.map((g) => `<h4>${esc(g)}</h4><table class="flcp-table"><tbody>${arr(E.sites).filter((x) => x.groupe === g).map((x) =>
          `<tr data-sel="site:${x.id}"><td class="flcp-nowrap"><b>${esc(siteName(I, x.id))}</b>${pageTag(I.siteById[x.id])}</td><td>${esc(x.ligne)}</td></tr>`).join("")}</tbody></table>`).join("")}</div>
        <div class="flcp-card flcp-wide"><h3>6. Les règles d'or</h3><ol>${arr(E.regles_or).map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>
        ${arr(E.votre_debut).length ? `<div class="flcp-card flcp-wide flcp-next"><h3>7. Votre début de campagne</h3>${arr(E.votre_debut).map((x) => `<p>${esc(x)}</p>`).join("")}</div>` : ""}
        <div class="flcp-card flcp-wide"><h3>Comment se servir du module</h3><table class="flcp-table"><tbody>${arr(E.mode_emploi).map(([a, b]) => `<tr><td class="flcp-nowrap"><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join("")}</tbody></table>
          <p class="flcp-hint">La barre « Rechercher partout », en haut à droite, trouve n'importe quel nom. Le raccourci Alt+C (⌥C) ouvre cette fenêtre.</p>
          <div class="flcp-buttons"><button type="button" data-tab-go="guide"><i class="fa-solid fa-compass"></i> Suivre le guide pas à pas</button><button type="button" data-tab-go="tableau"><i class="fa-solid fa-chess-rook"></i> Aller à ma partie</button></div></div>
        <div class="flcp-card flcp-wide"><h3>Fichiers</h3>
          <p class="flcp-hint">Le contenu du livre vient de votre fichier privé ; votre partie (qui est où, notes, sessions…) est gardée dans le monde.</p>
          <div class="flcp-buttons"><button type="button" data-act="import"><i class="fa-solid fa-file-import"></i> Mettre à jour la campagne</button>
            <button type="button" data-act="export"><i class="fa-solid fa-floppy-disk"></i> Sauvegarder ma partie</button>
            <button type="button" data-act="restore"><i class="fa-solid fa-clock-rotate-left"></i> Restaurer une sauvegarde</button></div></div>
      </div></div>`;
  }

  /* ---------- Guide de campagne ---------- */
  #guide(I, e) {
    const groups = arr(I.c.guide);
    const book = arr(I.campagne.conseils_mj);
    return `<div class="flcp-scroll">
      <p class="flcp-hint">Par où commencer et quoi faire ensuite. <b>Ces conseils sont ceux de Claude, pas du livre</b> : ils s'appuient sur le contenu vérifié du livre et sur les outils du module. Cochez ce qui est fait ; la prochaine étape s'affiche dans Ma partie → En ce moment.</p>
      ${groups.map((g, i) => { const done = arr(g.conseils).filter((_, j) => e.guide?.[i]?.[j]).length;
        return `<h3>${esc(g.etape)} <span class="flcp-hint">${done}/${arr(g.conseils).length}</span></h3>${arr(g.conseils).map((c, j) => { const f = !!e.guide?.[i]?.[j];
          return `<div class="flcp-guide ${f ? "done" : ""}"><label class="flcp-check"><input type="checkbox" data-path="guide.${i}.${j}" ${f ? "checked" : ""}> <span><b>${esc(c.titre)}</b><br>${esc(c.texte)}</span></label>
            <button type="button" class="flcp-small" ${goAttr({ ...c })}>Ouvrir</button></div>`; }).join("")}`; }).join("")}
      ${book.length ? `<h3>Les conseils du livre (${book.length})</h3><p class="flcp-hint">Tirés du Châtiment du Corbeau, vérifiés contre le PDF.</p><ul class="flcp-livre">${book.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
    </div>`;
  }

  /* ---------- Frise chronologique ---------- */
  #frise(I, e) {
    const t = today();
    const chrono = arr(I.campagne.chronologie);
    const futur = /pendant|bient[oô]t|f[eê]te|à l.aube|si algarod|si les pj/i;
    const passe = chrono.filter((c) => !futur.test(c.quand ?? "")), pendant = chrono.filter((c) => futur.test(c.quand ?? ""));
    const pt = (cls, quand, titre, sous = "", extra = "") => `<li class="flcp-fr ${cls}"><span class="flcp-fr-dot"></span><div class="flcp-fr-when">${quand}</div><div class="flcp-fr-what"><b>${titre}</b>${sous ? `<br><span class="flcp-hint">${sous}</span>` : ""}${extra}</div></li>`;
    const pg = (c) => c.page ? ` <span class="flcp-page">Corbeau p.&nbsp;${esc(c.page)}</span>` : "";
    const ev = e.evenements.filter((v) => v.jour != null && v.jour !== "").sort((a, b) => a.jour - b.jour);
    const avant = ev.filter((v) => v.jour < t.day), apres = ev.filter((v) => v.jour >= t.day);
    const sessions = e.sessions.map((x) => ({ j: x.jour ?? 0, html: pt("session", esc(x.dateLabel || `Session ${x.numero}`), `Session ${x.numero}${x.titre ? ` — ${esc(x.titre)}` : ""}`, esc(x.lieu ?? "")) }));
    const vecu = [...sessions, ...avant.map((v) => ({ j: v.jour, html: pt(v.fait ? "fait" : "manque", esc(dayLabel(v.jour)), esc(v.titre), v.fait ? "fait" : "date passée, pas coché") }))].sort((a, b) => a.j - b.j).map((x) => x.html).join("");
    return `<div class="flcp-scroll"><ol class="flcp-frise">
      <li class="flcp-fr-sec">Le passé, selon le livre</li>
      ${passe.map((c) => pt("livre", esc(c.quand ?? ""), esc(c.evenement ?? ""), c.acteur ? esc(personName(I, c.acteur)) : "", pg(c))).join("")}
      <li class="flcp-fr-sec">Votre campagne</li>
      ${vecu || `<li class="flcp-fr-vide flcp-hint">Pas encore de session au journal.</li>`}
      ${pt("now", "Aujourd'hui", esc(t.label || `jour ${t.day}`), e.groupe.site ? `Les PJ sont à ${esc(siteName(I, e.groupe.site))}` : "")}
      <li class="flcp-fr-sec">À venir</li>
      ${apres.map((v) => pt("futur", esc(dayLabel(v.jour)), esc(v.titre), esc(v.notes ?? ""))).join("") || `<li class="flcp-fr-vide flcp-hint">Aucun événement daté. Utilisez « Dater » ci-dessous ou « Calendrier & horloges ».</li>`}
      ${e.horloges.filter((h) => h.rempli < h.segments).map((h) => pt("horloge", `${h.rempli}/${h.segments}`, esc(h.nom), "horloge en cours")).join("")}
      <li class="flcp-fr-sec">Ce qui arrive si les PJ n'agissent pas (livre)</li>
      ${pendant.map((c, i) => pt("livre-futur", esc(c.quand ?? ""), esc(c.evenement ?? ""), c.acteur ? esc(personName(I, c.acteur)) : "", `${pg(c)} <button type="button" class="flcp-small" data-chrono="${chrono.indexOf(c)}">Dater</button>`)).join("")}
    </ol></div>`;
  }

  /* ---------- Croyances & vérité, secrets ---------- */
  #verites(I, e) {
    const site = this.verSite;
    const cr = arr(I.c.croyances).filter((c) => !site || c.site === site);
    const st = e.verites ?? {};
    const sus = cr.filter((c) => st[c.id]).length;
    const qui = (c) => arr(c.refs).length ? arr(c.refs).map((r) => { const [ty, ...rest] = r.split(":"); const id = rest.join(":");
      const o = ty === "majeur" ? I.majeurs.find((a) => a.id === id) : I.pnj.find((p) => p._key === id); return o ? `<a data-sel="${r}">${esc(o.nom.replace(/\s*\(.*\)$/, ""))}</a>` : ""; }).filter(Boolean).join(", ") || esc(c.qui) : esc(c.qui);
    const sites = I.sites.filter((x) => !site || x.id === site);
    const secrets = sites.map((x) => {
      const done = e.sites[x.id]?.secretsSus ?? {};
      const list = arr(x.secrets_mj);
      if (!list.length) return "";
      return `<h4><a data-sel="site:${x.id}">${esc(x.nom)}</a> <span class="flcp-hint">${list.filter((_, i) => done[i]).length}/${list.length} découverts</span></h4>
        ${list.map((txt, i) => `<label class="flcp-check flcp-secret ${done[i] ? "su" : ""}"><input type="checkbox" data-path="sites.${x.id}.secretsSus.${i}" ${done[i] ? "checked" : ""}> <span>${esc(txt)}</span></label>`).join("")}`;
    }).join("");
    const opts = `<option value="">Toute la campagne</option>` + I.sites.map((x) => `<option value="${x.id}"${site === x.id ? " selected" : ""}>${esc(x.nom)}</option>`).join("");
    return `<div class="flcp-scroll"><div class="flcp-row"><label>Montrer</label><select data-ver-site>${opts}</select></div>
      <h3>Ce que l'on croit… et ce qui est vrai <span class="flcp-hint">${sus}/${cr.length} percés à jour par les PJ</span></h3>
      <p class="flcp-hint">D'après le livre. Cochez quand les PJ découvrent la vérité : vous voyez quels mensonges tiennent encore.</p>
      <table class="flcp-table flcp-ver"><thead><tr><th></th><th>Qui</th><th>Croit ou affirme</th><th>La vérité</th></tr></thead><tbody>
      ${cr.map((c) => `<tr class="${st[c.id] ? "done" : ""}"><td><input type="checkbox" data-path="verites.${c.id}" ${st[c.id] ? "checked" : ""} data-tooltip="Les PJ savent la vérité"></td>
        <td>${qui(c)}${c.site ? `<br><span class="flcp-hint">${esc(siteName(I, c.site))}</span>` : ""}</td><td class="flcp-croit">« ${esc(c.croit)} »</td>
        <td>${esc(c.verite)}${c.p ? ` <span class="flcp-page">${c.l === "GMJ" ? "Guide MJ" : "Corbeau"} p.&nbsp;${esc(c.p)}</span>` : ""}</td></tr>`).join("") || `<tr><td class="flcp-hint">Rien pour ce site.</td></tr>`}
      </tbody></table>
      <h3>Les secrets des sites — ce que les PJ ont découvert</h3>
      <p class="flcp-hint">Cochez un secret quand les PJ l'apprennent : vous savez ainsi ce que vous pouvez évoquer sans rien dévoiler.</p>
      ${secrets || "<p class='flcp-hint'>—</p>"}</div>`;
  }

  /* ---------- Recherche partout ---------- */
  #recherche(I, e) {
    const q = norm(this.q);
    if (q.length < 2) return `<div class="flcp-scroll"><p class="flcp-hint">Tapez au moins deux lettres dans « Rechercher partout ».</p></div>`;
    const has = (...t) => norm(t.flat().filter(Boolean).join(" ")).includes(q);
    const G = [];
    const add = (titre, items) => { if (items.length) G.push(`<h3>${titre} (${items.length})</h3><ul class="flcp-results">${items.slice(0, 40).join("")}</ul>${items.length > 40 ? `<p class="flcp-hint">… et ${items.length - 40} autres : précisez la recherche.</p>` : ""}`); };
    add("Personnages", [
      ...I.majeurs.filter((a) => has(a.nom, a.role, a.veut, a.ou_au_debut)).map((a) => `<li><a data-sel="majeur:${a.id}">${esc(a.nom)}</a> <span class="flcp-tag">majeur</span>${pageTag(a)} <span class="flcp-hint">${esc(a.role ?? "")}</span></li>`),
      ...I.pnj.filter((p) => has(p.nom, p.role, p.veut, p.lieu)).map((p) => `<li><a data-sel="pnj:${p._key}">${esc(p.nom)}</a>${pageTag(p)} <span class="flcp-hint">${esc(siteName(I, p._site))} — ${esc(p.role ?? "")}</span></li>`)]);
    add("Sites", I.sites.filter((s) => has(s.nom, s.resume_mj, s.terrain)).map((s) => `<li><a data-sel="site:${s.id}">${esc(s.nom)}</a>${pageTag(s)}</li>`));
    add("Lieux", I.sites.flatMap((s) => arr(s.lieux).filter((l) => has(l.nom, l.resume, l.tresor)).map((l) => `<li><a data-sel="site:${s.id}">${esc(s.nom)} — ${esc(l.id)}. ${esc(l.nom)}</a>${pageTag(l)}</li>`)));
    add("Événements", I.sites.flatMap((s) => s._ev.filter((v) => has(v.titre, v.resume, v.declencheur, v.consequences)).map((v) => `<li><a data-sel="site:${s.id}">${esc(s.nom)} — ${esc(v.titre)}</a>${pageTag(v)}</li>`)));
    add("Rumeurs", I.sites.flatMap((s) => s._rum.filter((r) => has(r.texte)).map((r) => `<li><a data-sel="site:${s.id}">${esc(s.nom)}</a> : « ${esc(r.texte)} »</li>`)));
    add("Artefacts", I.artefacts.filter((a) => has(a.nom, a.description_courte, a.pouvoirs, a.emplacement_par_defaut)).map((a) => `<li><a data-tab-go="artefacts">${esc(a.nom)}</a>${pageTag(a)}</li>`));
    add("Légendes", I.legendes.filter((l) => has(l.titre, l.sujet)).map((l) => `<li><a data-tab-go="legendes">${esc(l.titre)}</a>${pageTag(l)}</li>`));
    add("Points flous du livre", arr(I.c.contradictions).filter((c) => has(c.sujet, c.versions.map((v) => v.texte))).map((c) => `<li><a data-tab-go="contradictions">${esc(c.sujet)}</a> <span class="flcp-hint">${esc(siteName(I, c.site))}</span></li>`));
    return `<div class="flcp-scroll"><p class="flcp-hint">Résultats pour « ${esc(this.q)} ». Cliquez pour ouvrir.</p>${G.join("") || "<p>Rien trouvé.</p>"}</div>`;
  }

  /* ---------- Trésors ---------- */
  #tresors(I, e) {
    const vide = (t) => !t || /^(aucun|rien|néant|—|-)\b/i.test(String(t).trim());
    let total = 0, pris = 0;
    const blocs = I.sites.map((s) => {
      const lieux = arr(s.lieux).filter((l) => !vide(l.tresor));
      const done = e.sites[s.id]?.tresorsPris ?? {};
      total += lieux.length; pris += lieux.filter((l) => done[l.id]).length;
      const rows = lieux.filter((l) => this.trFiltre === "tous" || !done[l.id]).map((l) => `<tr class="${done[l.id] ? "done" : ""}"><td><input type="checkbox" data-path="sites.${s.id}.tresorsPris.${l.id}" ${done[l.id] ? "checked" : ""}></td>
        <td><b>${esc(l.id)}. ${esc(l.nom)}</b>${pageTag(l)}</td><td>${esc(l.tresor)}</td></tr>`).join("");
      return rows ? `<h3><a data-sel="site:${s.id}">${esc(s.nom)}</a> <span class="flcp-hint">${lieux.filter((l) => done[l.id]).length}/${lieux.length} récupérés</span></h3><table class="flcp-table"><tbody>${rows}</tbody></table>` : "";
    }).join("");
    return `<div class="flcp-scroll"><div class="flcp-row"><label>Montrer</label><select data-tr-filtre><option value="restants"${this.trFiltre === "restants" ? " selected" : ""}>Les trésors encore en place</option><option value="tous"${this.trFiltre === "tous" ? " selected" : ""}>Tous les trésors</option></select>
      <span class="flcp-hint">${pris} récupérés sur ${total}. Cochez quand les PJ prennent un trésor. Les artefacts ont leur propre onglet.</span></div>${blocs || "<p class='flcp-hint'>Rien à montrer.</p>"}</div>`;
  }

  /* ---------- Points flous du livre ---------- */
  #contradictions(I, e) {
    const list = arr(I.c.contradictions);
    if (!list.length) return `<div class="flcp-scroll"><p class="flcp-hint">Importez la dernière version du fichier de campagne.</p></div>`;
    const bySite = {};
    for (const c of list) (bySite[c.site ?? "_"] ??= []).push(c);
    const order = [...I.sites.map((s) => s.id), "_"];
    const tranches = list.filter((c) => e.contradictions?.[c.id]?.choix != null).length;
    return `<div class="flcp-scroll"><p class="flcp-hint">Les endroits où le livre se contredit ou reste flou, relevés pendant la vérification contre les PDF. Choisissez la version que vous gardez : votre choix s'affiche ensuite dans la fiche du site. ${tranches}/${list.length} tranchés.</p>
      ${order.filter((k) => bySite[k]).map((k) => `<h3>${k === "_" ? "Toute la campagne" : `<a data-sel="site:${k}">${esc(siteName(I, k))}</a>`}</h3>${bySite[k].map((c) => {
        const st = e.contradictions?.[c.id] ?? {};
        return `<div class="flcp-card flcp-ctr ${st.choix != null ? "done" : ""}"><b>${esc(c.sujet)}</b>
          ${c.versions.map((v, i) => `<label class="flcp-check"><input type="radio" name="ctr-${c.id}" value="${i}" data-path="contradictions.${c.id}.choix" ${String(st.choix) === String(i) ? "checked" : ""}> <span>${esc(v.texte)} ${v.p ? `<span class="flcp-page">${v.l === "GMJ" ? "Guide MJ" : "Corbeau"} p.&nbsp;${esc(v.p)}</span>` : ""}</span></label>`).join("")}
          <input type="text" placeholder="Votre décision ou note…" value="${esc(st.note ?? "")}" data-path="contradictions.${c.id}.note"></div>`;
      }).join("")}`).join("")}</div>`;
  }

  /* ---------- Relations ---------- */
  #relations(I, e) {
    const site = this.relSite;
    const keys = new Set();
    if (site) {
      for (const p of I.pnj) if (p._site === site) keys.add(`pnj:${p._key}`);
      for (const a of I.majeurs) if (arr(a.sites_lies).includes(site)) keys.add(`majeur:${a.id}`);
    } else for (const a of I.majeurs) keys.add(`majeur:${a.id}`);
    const info = (k) => {
      const [type, ...r] = k.split(":"); const id = r.join(":");
      if (type === "majeur") { const a = I.majeurs.find((x) => x.id === id); const w = whereMajeur(a, e); return { k, nom: a.nom, allies: a.allies, ennemis: a.ennemis, site: null, att: w.relation, vie: w.vie, majeur: true }; }
      const p = I.pnj.find((x) => x._key === id); const w = wherePnj(p, e); return { k, nom: p.nom, allies: p.allies, ennemis: p.ennemis, site: p._site, att: w.attitude, vie: w.vie, majeur: !!p.majeur };
    };
    // ajoute les acteurs majeurs cités par les PNJ du site
    if (site) for (const k of [...keys]) { const n = info(k); for (const r of [...arr(n.allies), ...arr(n.ennemis)]) { const rk = refKey(I, r, n.site ?? site); if (rk?.startsWith("majeur:")) keys.add(rk); } }
    const nodes = [...keys].map(info);
    const byKey = Object.fromEntries(nodes.map((n) => [n.k, n]));
    const edges = new Map();
    for (const n of nodes) for (const [list, kind] of [[n.allies, "allie"], [n.ennemis, "ennemi"]]) for (const r of arr(list)) {
      const rk = refKey(I, r, n.site ?? site);
      if (!rk || !byKey[rk] || rk === n.k) continue;
      const id = [n.k, rk].sort().join("|");
      const prev = edges.get(id);
      edges.set(id, { a: n.k, b: rk, kind: prev && prev.kind !== kind ? "mixte" : kind });
    }
    const W = 1000, H = 660, cx = W / 2, cy = H / 2;
    const linked = new Set([...edges.values()].flatMap((x) => [x.a, x.b]));
    const shown = nodes.filter((n) => linked.has(n.k) || n.majeur || site);
    const inner = shown.filter((n) => n.majeur && site), outer = shown.filter((n) => !(n.majeur && site));
    const place = (list, rx, ry) => list.forEach((n, i) => { const a = (i / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2; n.x = cx + rx * Math.cos(a); n.y = cy + ry * Math.sin(a); });
    place(outer, W / 2 - 110, H / 2 - 50); place(inner, 170, 120);
    const pos = Object.fromEntries(shown.map((n) => [n.k, n]));
    const lines = [...edges.values()].filter((x) => pos[x.a] && pos[x.b]).map((x) => `<line class="flcp-edge ${x.kind}" data-a="${esc(x.a)}" data-b="${esc(x.b)}" x1="${pos[x.a].x}" y1="${pos[x.a].y}" x2="${pos[x.b].x}" y2="${pos[x.b].y}"/>`).join("");
    const dots = shown.map((n) => `<g class="flcp-node ${n.vie === "mort" ? "dead" : ""}" data-node="${esc(n.k)}" transform="translate(${n.x},${n.y})">
      <circle r="${n.majeur ? 9 : 6}" class="att-${n.att}"/><text y="${n.majeur ? -14 : -10}" text-anchor="middle">${esc(n.nom.replace(/\s*\(.*\)$/, "").slice(0, 28))}</text></g>`).join("");
    const opts = `<option value="">Acteurs majeurs (toute la campagne)</option>` + I.sites.map((x) => `<option value="${x.id}"${site === x.id ? " selected" : ""}>${esc(x.nom)}</option>`).join("");
    return `<div class="flcp-scroll">
      <div class="flcp-row"><label>Montrer</label><select data-rel-site>${opts}</select>
        <span class="flcp-legend"><i class="l allie"></i> alliés <i class="l ennemi"></i> ennemis <i class="l mixte"></i> les deux</span></div>
      <p class="flcp-hint">D'après le livre (champs alliés/ennemis des fiches). La couleur du point = leur attitude envers les PJ dans votre partie. Survolez pour isoler ses liens, cliquez pour ouvrir sa fiche.</p>
      <svg class="flcp-graph" viewBox="0 0 ${W} ${H}">${lines}${dots}</svg></div>`;
  }

  /* ---------- Vers Vond : assaut et fins ---------- */
  #vond(I, e) {
    const A = I.campagne.assaut_vond ?? {};
    const st = e.assaut ?? {};
    const maj = (id) => I.majeurs.find((a) => a.id === id);
    const etatDe = (id) => { const a = maj(id); return a ? whereMajeur(a, e) : null; };
    const vivant = (id) => { const w = etatDe(id); return !w || !["mort", "captif", "disparu"].includes(w.vie); };
    const defOn = (x, i) => st.def?.[i] ?? (x.acteur ? vivant(x.acteur) && etatDe(x.acteur)?.relation !== "allie" : true);
    const attOn = (x, i) => st.att?.[i] ?? (x.acteur ? (etatDe(x.acteur)?.relation === "allie" && vivant(x.acteur)) : false);
    const badge = (id) => { const w = etatDe(id); if (!w) return ""; return `<span class="flcp-att ${w.relation}">${lab(ATTITUDES, w.relation)}</span>${w.vie !== "vivant" ? ` <span class="flcp-tag">${lab(VIE, w.vie)}</span>` : ""}`; };
    const row = (side, x, i, on) => `<tr class="${on ? "" : "off"}"><td><input type="checkbox" data-path="assaut.${side}.${i}" ${on ? "checked" : ""}></td>
      <td><b>${x.acteur && maj(x.acteur) ? `<a data-sel="majeur:${x.acteur}">${esc(x.qui)}</a>` : esc(x.qui)}</b>${x.condition ? `<br><span class="flcp-hint">${esc(x.condition)}</span>` : ""}</td>
      <td>${x.acteur ? badge(x.acteur) : ""}</td><td class="flcp-bonus">${x.bonus > 0 ? "+" : ""}${x.bonus ?? ""}</td><td class="flcp-hint flcp-nowrap">${x.page ? `p. ${x.page}` : ""}</td></tr>`;
    const def = arr(A.defense), att = arr(A.attaque);
    const totDef = (A.defense_base ?? 0) + def.reduce((t, x, i) => t + (defOn(x, i) ? Number(x.bonus) || 0 : 0), 0);
    const totAtt = (A.attaque_base ?? 0) + att.reduce((t, x, i) => t + (attOn(x, i) ? Number(x.bonus) || 0 : 0), 0);
    const fins = arr(I.campagne.fins_possibles);
    const touche = (f) => arr(f.acteurs).some((id) => { const w = etatDe(id); return w && (w.vie !== "vivant" || ["allie", "ennemi"].includes(w.relation)); });
    const cond = arr(I.campagne.conditions_confrontation_finale);
    const condDone = e.preparation.conditions ?? {};
    return `<div class="flcp-scroll flcp-board">
      ${cond.length ? `<div class="flcp-card flcp-wide"><h3>Conditions de la confrontation finale</h3>
        ${cond.map((c, i) => `<label class="flcp-check"><input type="checkbox" data-path="preparation.conditions.${i}" ${condDone[i] ? "checked" : ""}> ${esc(c)}</label>`).join("")}</div>` : ""}
      ${A.defense || A.attaque ? `<div class="flcp-card flcp-wide"><h3>L'assaut de Vond</h3>
        ${A.regles ? `<p>${esc(A.regles)}</p>` : ""}
        <p class="flcp-hint">Cochez qui participe. Par défaut : les défenseurs encore en vie, et les attaquants que vous avez marqués « Allié des PJ ». Les bonus sont ceux du livre.</p>
        <div class="flcp-assaut">
          <div><h4>Défense de Vond — total <b class="flcp-total">${totDef}</b></h4>
            <p class="flcp-hint">Base : ${A.defense_base ?? "—"}</p>
            <table class="flcp-table"><tbody>${def.map((x, i) => row("def", x, i, defOn(x, i))).join("")}</tbody></table></div>
          <div><h4>Attaque des alliés — total <b class="flcp-total">${totAtt}</b></h4>
            <p class="flcp-hint">${A.attaque_base != null ? `Base : ${A.attaque_base}` : "Pas de base : la somme des forces rassemblées."}</p>
            <table class="flcp-table"><tbody>${att.map((x, i) => row("att", x, i, attOn(x, i))).join("")}</tbody></table></div>
        </div>
        ${A.seuils_pertes ? `<p><b>Résultats :</b> ${esc(A.seuils_pertes)}</p>` : ""}
      </div>` : `<div class="flcp-card flcp-wide"><p class="flcp-hint">Le tableau de l'assaut n'est pas dans votre fichier de campagne : importez la dernière version.</p></div>`}
      <div class="flcp-card flcp-wide"><h3>Les fins possibles (${fins.length})</h3>
        <p class="flcp-hint">Ce que le livre prévoit selon ce qui arrive à Vond. <span class="flcp-touche-ex">Surlignées</span> : un personnage concerné a changé dans votre partie (mort, allié, ennemi…).</p>
        ${fins.map((f, i) => `<div class="flcp-fin ${touche(f) ? "touche" : ""} ${e.fins?.[i] ? "done" : ""}">
          <label class="flcp-check"><input type="checkbox" data-path="fins.${i}" ${e.fins?.[i] ? "checked" : ""}> <span><b>Si</b> ${esc(f.si)}<br><b>Alors</b> ${esc(f.alors)}</span></label>
          ${arr(f.acteurs).length ? `<p class="flcp-fin-who">${arr(f.acteurs).map((id) => maj(id) ? `<a data-sel="majeur:${id}">${esc(maj(id).nom.replace(/\s*\(.*\)$/, ""))}</a> ${badge(id)}` : esc(id)).join(" · ")}</p>` : ""}
        </div>`).join("")}
      </div></div>`;
  }

  /* ---------- Ce que le livre prévoit ensuite ---------- */
  async #suitesEvenement(siteId, evId) {
    const I = index();
    const s = I.siteById[siteId];
    const v = arr(s?._ev).find((x) => String(x.id) === String(evId));
    if (!v?.consequences) return;
    const choix = await foundry.applications.api.DialogV2.wait({
      window: { title: `Ensuite — ${v.titre}` },
      content: `<div class="flcp-dlg"><p class="flcp-hint">D'après le livre (${esc(s.nom)}) :</p><p>${esc(v.consequences)}</p></div>`,
      buttons: [{ action: "date", label: "Mettre au calendrier", icon: "fa-solid fa-calendar-plus" }, { action: "clock", label: "Créer une horloge", icon: "fa-solid fa-clock" }, { action: "close", label: "Fermer", default: true }],
      rejectClose: false
    });
    const e = current();
    if (choix === "date") {
      const jour = await askDay(`Suite : ${v.titre}`);
      if (jour == null) return;
      e.evenements.push({ id: uid(), titre: `Suite : ${v.titre}`, notes: v.consequences, jour, fait: false });
    } else if (choix === "clock") e.horloges.push({ id: uid(), nom: `Suite : ${v.titre}`, segments: 6, rempli: 0 });
    else return;
    saveEtat(e); this.render();
  }

  async #suitesPersonne(key, value) {
    const I = index();
    const [type, ...r] = key.split(":"); const id = r.join(":");
    const who = type === "majeur" ? I.majeurs.find((a) => a.id === id) : I.pnj.find((p) => p._key === id);
    if (!who) return;
    const list = bookMentions(I, who.nom, type === "majeur" ? who.id : null);
    if (!list.length) return;
    const quoi = lab([...VIE, ...ATTITUDES], value).toLowerCase();
    const res = await foundry.applications.api.DialogV2.wait({
      window: { title: `${who.nom} : ${quoi}` },
      content: `<div class="flcp-dlg"><p class="flcp-hint">Le livre parle de ${esc(who.nom)} ici. Vérifiez ce qui change dans votre partie ; cochez ce que vous voulez mettre au calendrier.</p>
        ${list.slice(0, 14).map((m, i) => `<label class="flcp-check"><input type="checkbox" name="m${i}"> <span><b>${esc(m.type)}</b> — ${esc(m.lieu)} : ${esc(m.titre)}${m.texte ? `<br><span class="flcp-hint">${esc(m.texte)}</span>` : ""}</span></label>`).join("")}</div>`,
      buttons: [{ action: "date", label: "Mettre les cochés au calendrier", icon: "fa-solid fa-calendar-plus", callback: (_e, b) => list.filter((_, i) => b.form.elements[`m${i}`]?.checked) }, { action: "close", label: "Fermer", default: true }],
      rejectClose: false, position: { width: 560 }
    });
    if (!Array.isArray(res) || !res.length) return;
    const jour = await askDay(`${res.length} élément(s) liés à ${who.nom}`);
    if (jour == null) return;
    const e = current();
    for (const m of res) e.evenements.push({ id: uid(), titre: m.titre, notes: `${m.type} — ${m.lieu}${m.texte ? ` : ${m.texte}` : ""}`, jour, fait: false });
    saveEtat(e); this.render();
  }

  /* ---------- Tirer une rumeur ---------- */
  async #rumeur(siteId) {
    const I = index();
    const s0 = I.siteById[siteId];
    if (!s0) return;
    const voisins = arr(s0.liens).map((l) => I.siteById[l.vers]).filter(Boolean);
    for (;;) {
      const e = current();
      const pool = [s0, ...voisins.filter((v, i, a) => a.indexOf(v) === i)].flatMap((s) => s._rum.map((r, i) => ({ s, r, i })).filter(({ i }) => !(e.sites[s.id]?.rumeursDites ?? {})[i]));
      if (!pool.length) return ui.notifications.info("Toutes les rumeurs de ce site et des sites liés ont déjà été dites.");
      const { s, r, i } = pool[Math.floor(Math.random() * pool.length)];
      const vrai = r.vraie === true ? "vraie" : r.vraie === false ? "fausse" : "ni confirmée ni démentie par le livre";
      const choix = await foundry.applications.api.DialogV2.wait({
        window: { title: "Une rumeur circule…" },
        content: `<div class="flcp-dlg"><p class="flcp-rumeur-txt">« ${esc(r.texte)} »</p>
          <p class="flcp-hint">Rumeur ${s.id === s0.id ? "d'ici" : `venue de ${esc(s.nom)}`} · pour le MJ : ${vrai}${r.menant_a ? ` · mène vers ${esc(I.siteById[r.menant_a]?.nom ?? personName(I, r.menant_a))}` : ""}${r.note ? ` · ${esc(r.note)}` : ""}</p>
          <p class="flcp-hint">Encore ${pool.length - 1} rumeur(s) non dite(s) ici et aux alentours.</p></div>`,
        buttons: [{ action: "dite", label: "Dite aux joueurs", icon: "fa-solid fa-check", default: true }, { action: "autre", label: "Une autre", icon: "fa-solid fa-dice" }, { action: "close", label: "Fermer" }],
        rejectClose: false
      });
      if (choix === "dite") { foundry.utils.setProperty(e, `sites.${s.id}.rumeursDites.${i}`, true); saveEtat(e); this.render(); return; }
      if (choix !== "autre") return;
    }
  }

  /* ---------- Chronique pour les joueurs ---------- */
  async #chronique() {
    const I = index(), e = current();
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Publier la chronique" },
      content: `<p>Créer ou mettre à jour le journal <b>« Chronique de campagne »</b>, visible par tous les joueurs ?</p><p class="flcp-hint">Il contiendra : vos textes « pour les joueurs », les noms des personnes déjà rencontrées, les lieux visités et les titres des légendes entendues. Aucun secret, aucune note privée.</p>` });
    if (!ok) return;
    const li = (x) => `<li>${esc(x)}</li>`;
    const sessions = e.sessions.filter((x) => x.resumeJoueurs?.trim()).map((x) => `<h2>Session ${x.numero}${x.titre ? ` — ${esc(x.titre)}` : ""}</h2>${x.dateLabel ? `<p><em>${esc(x.dateLabel)}</em></p>` : ""}${esc(x.resumeJoueurs).split(/\n+/).map((p) => `<p>${p}</p>`).join("")}`).join("");
    const gens = [...I.majeurs.filter((a) => whereMajeur(a, e).rencontre).map((a) => a.nom), ...I.pnj.filter((p) => wherePnj(p, e).rencontre).map((p) => `${p.nom} (${siteName(I, p._site)})`)];
    const lieux = I.sites.filter((s) => ["visite", "explore", "conquis"].includes(e.sites[s.id]?.statut)).map((s) => s.nom);
    const leg = I.legendes.filter((l) => e.legendes[legKey(l)]?.lue).map((l) => l.titre);
    const pages = [
      { name: "Le récit", type: "text", text: { content: sessions || "<p><em>Pas encore de récit.</em></p>" } },
      { name: "Personnes rencontrées", type: "text", text: { content: gens.length ? `<ul>${gens.map(li).join("")}</ul>` : "<p><em>Personne pour l'instant.</em></p>" } },
      { name: "Lieux visités", type: "text", text: { content: lieux.length ? `<ul>${lieux.map(li).join("")}</ul>` : "<p><em>Aucun.</em></p>" } },
      { name: "Légendes entendues", type: "text", text: { content: leg.length ? `<ul>${leg.map(li).join("")}</ul>` : "<p><em>Aucune.</em></p>" } }
    ];
    const OBS = CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
    let j = game.journal.find((x) => x.getFlag(MOD, "chronique"));
    if (j) {
      // seulement nos quatre pages : celles que vous avez ajoutées au journal restent
      const trouver = (n) => j.pages.find((p) => p.name === n);
      await j.updateEmbeddedDocuments("JournalEntryPage", pages.filter((p) => trouver(p.name)).map((p) => ({ _id: trouver(p.name).id, "text.content": p.text.content })));
      const neuves = pages.filter((p) => !trouver(p.name)); if (neuves.length) await j.createEmbeddedDocuments("JournalEntryPage", neuves);
    } else j = await JournalEntry.create({ name: "Chronique de campagne", ownership: { default: OBS }, flags: { [MOD]: { chronique: true } }, pages });
    ui.notifications.info("Chronique publiée : les joueurs la trouvent dans leurs journaux.");
    j.sheet.render(true);
  }

  #official(ref) {
    const I = index();
    const [type, ...rest] = ref.split(":");
    const id = rest.join(":");
    if (type === "majeur") {
      const a = I.majeurs.find((x) => x.id === id);
      if (!a) return;
      const sites = arr(a.sites_lies).map((s) => I.siteById[s]).filter(Boolean);
      return openOfficial({ nom: a.nom, nom_en: a.nom_en, acteur: a.acteur_foundry, acteurFr: a.acteur_foundry_fr,
        journals: [a.journal_en, a.journal_fr, "4. Key Players", "4. Acteurs Majeurs", ...sites.flatMap((s) => [s.journal_en, s.journal_fr, s.journal_lieux_en, s.journal_lieux_fr])] });
    }
    const p = I.pnj.find((x) => x._key === id);
    if (!p) return;
    const s = I.siteById[p._site] ?? {};
    const parts = arr(s.parties).flatMap((x) => [x.journal_en, x.journal_fr, x.journal_lieux_en, x.journal_lieux_fr]);
    return openOfficial({ nom: p.nom, nom_en: p.nom_en ?? p.acteur_foundry?.replace(/^\[base\]\s*/, ""), acteur: p.acteur_foundry, acteurFr: p.acteur_foundry_fr,
      journals: [s.journal_en, s.journal_fr, s.journal_lieux_en, s.journal_lieux_fr, ...parts, ...(p.majeur ? ["4. Key Players", "4. Acteurs Majeurs"] : [])] });
  }

  async #click(ev) {
    const t = ev.target.closest("[data-guide-done],[data-mklegend],[data-conseil],[data-print],[data-pin],[data-rumeur],[data-node],[data-official],[data-tab],[data-tab-go],[data-sel],[data-act],[data-book],[data-show],[data-actor],[data-clock] span,[data-del-clock],[data-del-ev],[data-chrono]");
    if (!t) return;
    if (t.matches("input, select, textarea, label")) return;
    const d = t.dataset;
    if (d.tab || d.tabGo) { this.tab = d.tab ?? d.tabGo; this.sel = null; if (this.tab !== "recherche") this.q = ""; return this.render(); }
    if (d.official) return this.#official(d.official);
    if (d.rumeur) return this.#rumeur(d.rumeur);
    if (d.print) return printSite(d.print);
    if (d.guideDone) { const e2 = current(); foundry.utils.setProperty(e2, `guide.${d.guideDone}`, true); saveEtat(e2); return this.render(); }
    if (d.mklegend !== undefined) { await makeLegende(index().legendes[Number(d.mklegend)]); return this.render(); }
    if (d.conseil) { this._conseil = (this._conseil ?? 0) + 1; return this.render(); }
    if (d.pin) return placePin(d.pin, this);
    if (d.node) { this.sel = d.node; this.tab = "qui"; return this.render(); }
    if (d.sel !== undefined && d.sel) {
      this.sel = d.sel;
      if (d.sel.startsWith("site:") && !["sites", "tableau"].includes(this.tab)) this.tab = "sites";
      else if (d.sel.startsWith("site:") && this.tab === "tableau") this.tab = "sites";
      else if (d.sel.startsWith("majeur:") && !["qui", "acteurs"].includes(this.tab)) this.tab = "qui";
      else if (d.sel.startsWith("pnj:") && this.tab !== "qui") this.tab = "qui";
      return this.render();
    }
    if (d.book) return openBook(d.book.split("|"), (d.page ?? "").split("|"));
    if (d.show) return showToPlayers(d.show.split("|"), (d.page ?? "").split("|"));
    if (d.actor) return openActor(d.actor, d.actorFr);
    const e = current();
    if (t.parentElement?.dataset?.clock !== undefined && t.tagName === "SPAN") {
      const h = e.horloges.find((x) => x.id === t.parentElement.dataset.clock);
      const i = [...t.parentElement.children].indexOf(t);
      if (h) { h.rempli = h.rempli === i + 1 ? i : i + 1; saveEtat(e); this.render(); }
      return;
    }
    if (d.delClock) { e.horloges = e.horloges.filter((h) => h.id !== d.delClock); saveEtat(e); return this.render(); }
    if (d.delEv) { e.evenements = e.evenements.filter((v) => v.id !== d.delEv); saveEtat(e); return this.render(); }
    if (d.chrono !== undefined) {
      const c = arr(index().campagne.chronologie)[Number(d.chrono)];
      const jour = await askDay(c?.evenement ?? "", c?.quand);
      if (jour == null) return;
      const e = current(); // relu : la partie a pu changer pendant que la fenêtre était ouverte
      e.evenements.push({ id: uid(), titre: c?.evenement ?? "Événement", notes: c?.quand ?? "", jour, fait: false });
      saveEtat(e); return this.render();
    }
    switch (d.act) {
      case "import": return importCampagne(this);
      case "chronique": return this.#chronique();
      case "export": {
        const blob = JSON.stringify(current(), null, 1);
        const name = `fl-campagne-partie-${new Date().toISOString().slice(0, 10)}.json`;
        return (foundry.utils.saveDataToFile ?? globalThis.saveDataToFile)(blob, "application/json", name);
      }
      case "restore": {
        const input = document.createElement("input");
        input.type = "file"; input.accept = ".json";
        input.addEventListener("change", async () => {
          try {
            const data = JSON.parse(await input.files[0].text());
            if (!data.sites || !data.pnj) throw new Error("ce n'est pas une sauvegarde de partie");
            const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Restaurer la partie" }, content: "<p>Remplacer l'état actuel de la partie par cette sauvegarde ?</p>" });
            if (!ok) return;
            STATE = migrate(foundry.utils.mergeObject(defaultEtat(), data, { inplace: false }));
            await flushEtat(); this.render();
            ui.notifications.info("Partie restaurée.");
          } catch (err) { ui.notifications.error(`Restauration impossible : ${err.message}`); }
        });
        return input.click();
      }
      case "add-clock": {
        const nom = this.element.querySelector("[data-new='clock-nom']").value.trim();
        if (!nom) return;
        e.horloges.push({ id: uid(), nom, segments: Number(this.element.querySelector("[data-new='clock-seg']").value), rempli: 0 });
        saveEtat(e); return this.render();
      }
      case "add-ev": {
        const titre = this.element.querySelector("[data-new='ev-titre']").value.trim();
        if (!titre) return;
        const jour = await askDay(titre);
        if (jour == null) return;
        const e = current();
        e.evenements.push({ id: uid(), titre, jour, fait: false });
        saveEtat(e); return this.render();
      }
      case "session-end": {
        const I = index();
        const t = today();
        const now = snapshot(I, e), before = e.snapshot ?? { rencontres: [], sites: [], legendes: [], secrets: 0, verites: 0 };
        const nouv = (a, b) => a.filter((x) => !b.includes(x));
        const gens = nouv(now.rencontres, before.rencontres).map((k) => { const [ty, ...r] = k.split(":"); const id = r.join(":");
          return ty === "majeur" ? I.majeurs.find((a) => a.id === id)?.nom : I.pnj.find((p) => p._key === id)?.nom; }).filter(Boolean);
        const lieux = nouv(now.sites, before.sites).map((id) => siteName(I, id));
        const leg = nouv(now.legendes, before.legendes).map((k) => I.legendes.find((l) => legKey(l) === k)?.titre).filter(Boolean);
        const secrets = Math.max(0, now.secrets - before.secrets), verites = Math.max(0, now.verites - before.verites);
        const auto = [gens.length ? `Rencontrés : ${gens.join(", ")}` : "", lieux.length ? `Lieux visités : ${lieux.join(", ")}` : "", leg.length ? `Légendes racontées : ${leg.join(", ")}` : "",
          secrets ? `${secrets} secret(s) découvert(s)` : "", verites ? `${verites} mensonge(s) percé(s) à jour` : ""].filter(Boolean);
        const res = await foundry.applications.api.DialogV2.prompt({ window: { title: `Clore la session ${e.sessions.length + 1}` }, position: { width: 560 },
          content: `<div class="flcp-dlg">
            ${auto.length ? `<p class="flcp-hint">Le module a noté pendant cette séance :</p><ul>${auto.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="flcp-hint">Rien de coché pendant la séance (rencontres, lieux, légendes, secrets).</p>`}
            <label>Titre <input type="text" name="t" placeholder="ex. L'arrivée aux Fossés" style="width:100%"></label>
            <label>Ce qui s'est passé — pour vous <textarea name="r" rows="3" style="width:100%"></textarea></label>
            <label>Le récit — pour les joueurs (chronique) <textarea name="j" rows="3" style="width:100%"></textarea></label>
            ${globalThis.FLExperience?.finDeSession ? `<label class="flcp-check"><input type="checkbox" name="x" checked> Faire ensuite le bilan des EXP (L'Expérience)</label>` : ""}</div>`,
          ok: { label: "Clore et inscrire au journal", callback: (_e, b) => ({ t: b.form.elements.t.value, r: b.form.elements.r.value, j: b.form.elements.j.value, x: !!b.form.elements.x?.checked }) }, rejectClose: false });
        if (!res) return;
        const prep = Object.entries(e.preparation).filter(([k, v]) => typeof v === "string" && v.trim()).map(([k, v]) => `${k} : ${v}`).join("\n");
        e.sessions.push({ id: uid(), numero: e.sessions.length + 1, titre: res.t, jour: t.day, dateLabel: t.label, lieu: siteName(I, e.groupe.site),
          resume: [res.r, auto.join(" · ")].filter(Boolean).join("\n"), resumeJoueurs: res.j, preparation: prep });
        e.snapshot = now;
        const conditions = e.preparation.conditions;
        e.preparation = conditions ? { conditions } : {};
        saveEtat(e); this.render();
        ui.notifications.info("Session inscrite au journal. Pensez à « Publier la chronique » pour les joueurs.");
        if (res.x) globalThis.FLExperience?.finDeSession?.();
        return;
      }
    }
  }

  #change(ev) {
    const t = ev.target;
    if (t.dataset.filter) { this.filtre[t.dataset.filter] = t.value; return this.render(); }
    const e = current();
    if (t.dataset.evDone) { const v = e.evenements.find((x) => x.id === t.dataset.evDone); if (v) v.fait = t.checked; saveEtat(e); return this.render(); }
    if (t.dataset.session) { const s = e.sessions.find((x) => x.id === t.dataset.session); if (s) s.resume = t.value; saveEtat(e); return; }
    if (t.dataset.sessionJ) { const s = e.sessions.find((x) => x.id === t.dataset.sessionJ); if (s) s.resumeJoueurs = t.value; saveEtat(e); return; }
    if (t.dataset.relSite !== undefined) { this.relSite = t.value; return this.render(); }
    if (t.dataset.verSite !== undefined) { this.verSite = t.value; return this.render(); }
    if (t.dataset.trFiltre !== undefined) { this.trFiltre = t.value; return this.render(); }
    const path = t.dataset.path;
    if (!path) return;
    const value = t.type === "checkbox" ? t.checked : t.value;
    if (path === "groupe.site" && value !== e.groupe.site) e.groupe.lieu = ""; // le « lieu précis » était celui du site quitté
    foundry.utils.setProperty(e, path, value);
    if (/^sites\.[^.]+\.statut$/.test(path)) updatePins(path.split(".")[1], value);
    // les PJ arrivent sur un site encore inconnu : il passe à « visité »
    if (path === "groupe.site" && value && ["inconnu", "rumeur"].includes(e.sites[value]?.statut ?? "inconnu")) {
      foundry.utils.setProperty(e, `sites.${value}.statut`, "visite");
      updatePins(value, "visite");
      ui.notifications.info(`${siteName(index(), value)} est maintenant marqué « Les PJ y sont allés ».`);
    }
    saveEtat(e);
    // Ces changements modifient d'autres parties de l'affichage : on redessine (une seule fois)
    if (/\.(site|attitude|vie|relation|statut|rencontre|lue)$|^groupe\.site$|^legendes\./.test(path) || ["checkbox", "radio"].includes(t.type) || t.tagName === "SELECT") this.render();
    // Ce que le livre prévoit ensuite
    let m;
    if ((m = path.match(/^sites\.([^.]+)\.evenementsFaits\.(.+)$/)) && value) this.#suitesEvenement(m[1], m[2]);
    else if ((m = path.match(/^(pnj|acteurs)\.([^.]+)\.(vie|attitude|relation)$/)) && ["mort", "captif", "disparu", "allie", "ennemi"].includes(value))
      this.#suitesPersonne(m[1] === "pnj" ? `pnj:${m[2]}` : `majeur:${m[2]}`, value);
  }
}

/* -------------------------------------------- */
/*  Import du fichier de campagne (privé)         */
/* -------------------------------------------- */

async function importCampagne(app) {
  const input = document.createElement("input");
  input.type = "file"; input.accept = ".json,application/json";
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.sites) && !Array.isArray(data.acteurs_majeurs)) throw new Error("Ce fichier n'est pas un fichier de campagne.");
      await game.settings.set(MOD, "contenu", data);
      CONTENT = null; index.full = null;
      ui.notifications.info(`Campagne importée : ${arr(data.sites).length} sites, ${arr(data.acteurs_majeurs).length} acteurs majeurs, ${arr(data.sites).reduce((n, s) => n + arr(s.pnj).length, 0)} PNJ.`);
      app?.render();
    } catch (e) { ui.notifications.error(`Import impossible : ${e.message}`); }
  });
  input.click();
}

/* -------------------------------------------- */
/*  Réglages, raccourci, bouton                  */
/* -------------------------------------------- */

let app = null;
function open() {
  if (!game.user.isGM) return ui.notifications.warn("Le suivi de campagne est réservé au MJ.");
  app ??= new CampagneApp();
  app.render({ force: true });
}

Hooks.once("init", () => {
  game.settings.register(MOD, "contenu", { scope: "world", config: false, type: Object, default: {}, onChange: () => { CONTENT = null; index.full = null; app?.rendered && app.render(); } });
  game.settings.register(MOD, "etat", { scope: "world", config: false, type: Object, default: {}, onChange: () => {
    // nos propres écritures reviennent ici : on les ignore ; une modification venue d'ailleurs (autre MJ, restauration) est relue
    if (saveTimer || writing) return;
    STATE = null;
    if (app?.rendered) app.render();
  } });
  game.keybindings.register(MOD, "open", { name: "Ouvrir le suivi de campagne", editable: [{ key: "KeyC", modifiers: ["Alt"] }], restricted: true, onDown: () => { open(); return true; } });
});

Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const notes = controls.notes ?? controls.journal;
  if (!notes?.tools) return;
  notes.tools["fl-campagne"] = { name: "fl-campagne", title: "Suivi de campagne (Alt/⌥+C)", icon: "fa-solid fa-feather", button: true, onChange: () => open(), order: 99 };
});

Hooks.on("activateNote", (note) => {
  const id = note?.document?.getFlag(MOD, "site");
  if (!id || !game.user.isGM) return;
  open();
  app.tab = "sites"; app.sel = `site:${id}`; app.render({ force: true });
  return false;
});

Hooks.once("ready", () => {
  globalThis.flCampagne = { open, importer: () => importCampagne(app) };
  checkRappels();
});
// la date avance (fl-temps) : le tableau se met à jour
let lastDay = null;
Hooks.on("updateWorldTime", () => {
  const d = today().day;
  if (d === lastDay) return;
  lastDay = d;
  checkRappels();
  if (app?.rendered && ["tableau", "temps", "frise"].includes(app.tab)) app.render();
});
