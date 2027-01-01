// Forbidden Lands – Exploration et rencontres : la journée de voyage.
// Qui fait quoi pendant le Quart, les jets à demander, les hexagones parcourus, puis le Quart suivant.
// Marche sans le contenu privé (les tirages en moins) et sans « Le Temps des Contrées » (la météo et la lumière en moins).
const MOD = "fl-rencontres";
const JOUR = 86400, QUART = 21600;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const s_ = (n) => (n > 1 ? "s" : "");
const signe = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
const et = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0] ?? "");

/** pas : hexagones par Quart à pied ; prov, chasse : modificateurs des jets (Manuel, p. 145). */
export const TERRAINS = [
  { id: "plaine", nom: "Plaine", pas: 2, prov: -1, chasse: 1 }, { id: "foret", nom: "Forêt", pas: 2, prov: 1, chasse: 1 }, { id: "foret-dense", nom: "Forêt dense", pas: 1, prov: -1, chasse: 0 },
  { id: "collines", nom: "Collines", pas: 2, prov: 0, chasse: 0 }, { id: "montagne", nom: "Montagne", pas: 1, prov: -2, chasse: -1 }, { id: "lac", nom: "Lac ou rivière", pas: 2, bateau: "un bateau ou un radeau", prov: null, chasse: 0 },
  { id: "marecages", nom: "Marécages", pas: 1, bateau: "un radeau", prov: 1, chasse: -1 }, { id: "tourbiere", nom: "Tourbière", pas: 1, prov: -1, chasse: 0 }, { id: "ruines", nom: "Ruines", pas: 1, prov: -2, chasse: -1 }
];
const terrain = (id) => TERRAINS.find((t) => t.id === id) ?? TERRAINS[0];
const QUARTS = [["Matin", "fa-cloud-sun"], ["Journée", "fa-sun"], ["Soirée", "fa-cloud-moon"], ["Nuit", "fa-moon"]];
/** Les clés sont celles de la fiche de Groupe du système : les joueurs voient les mêmes choix. */
const ROLES = [["hike", "Marcher"], ["lead", "Ouvrir la marche"], ["watch", "Monter la garde"], ["camp", "Préparer le camp"], ["forage", "Chercher des provisions"], ["hunt", "Chasser"], ["fish", "Pêcher"], ["rest", "Se reposer"], ["sleep", "Dormir"], ["other", "Explorer ou autre"]];
const ROLE = Object.fromEntries(ROLES);
const EN_MARCHE = ["hike", "lead", "watch"];
const JETS = {
  "travel-navigate": ["Guider", "Survie", "survival", "wits"], "travel-keep-watch": ["Repérer le danger", "Perception", "scouting", "wits"], "travel-make-camp": ["Préparer le camp", "Survie", "survival", "wits"],
  "travel-find-food": ["Chercher des provisions", "Survie", "survival", "wits"], "travel-find-prey": ["Trouver une proie", "Survie", "survival", "wits"], "travel-kill-prey": ["Tuer la proie", "Tir", "marksmanship", "agility"],
  "travel-catch-fish": ["Pêcher", "Survie", "survival", "wits"], "travel-find-good-place": ["Dormir à même le sol", "Survie", "survival", "wits"], "travel-forced-march": ["Marche forcée", "Endurance", "endurance", "strength"],
  "travel-hike-in-darkness": ["Marcher dans le noir", "Perception", "scouting", "wits"], froid: ["Résister au froid", "Endurance", "endurance", "strength"]
};
const ETATS = { sleepy: "Épuisé", hungry: "Affamé", thirsty: "Assoiffé", cold: "Glacé" };
const DES = { 1: "D6", 2: "D8", 3: "D10", 4: "D12" };
/** Ce qu'un échec coûte (Manuel, p. 111, 147 et 148) : [attributs perdus, état gagné, texte du bouton]. */
const PERTES = { "travel-forced-march": [["agility"], null, "−1 Agilité"], "travel-hike-in-darkness": [["strength"], null, "−1 Force"], froid: [["strength", "wits"], "cold", "Glacé, −1 Force et Esprit"], "travel-find-good-place": [[], "sleepy", "Marquer épuisé"] };
/** Ce qu'une réussite rapporte (Manuel, p. 151 et 154) : des lots à manger crus le jour même, ou de l'eau pour tout le groupe. */
const TROUVE = { "travel-find-food": "de légumes", "travel-catch-fish": "de poisson" };

/* ------------------------------------------------------------------ le temps */
const temps = () => { try { return game.modules.get("fl-temps")?.active ? globalThis.FLTemps?.getState?.() ?? null : null; } catch { return null; } };
const jourActuel = () => Math.floor(game.time.worldTime / JOUR);
const quartActuel = () => Math.floor((((game.time.worldTime % JOUR) + JOUR) % JOUR) / QUART);
const meteo = () => { try { return globalThis.FLTemps?.meteo?.() ?? null; } catch { return null; } };
const faitJour = () => temps()?.isLight ?? quartActuel() < 2;
async function quartSuivant() { return temps() && globalThis.FLTemps.nextQuarter ? globalThis.FLTemps.nextQuarter() : game.time.advance(QUART - (((game.time.worldTime % QUART) + QUART) % QUART)); }

/* ------------------------------------------------------------------ l'état du voyage (réglage du monde) */
/* camp : un camp réussi tient debout tant que le groupe ne change pas d'hexagone. */
const VIDE = { groupe: null, cheval: false, demander: true, connu: false, camp: false, lots: 0, roles: {}, habitudes: {}, bilan: null };
const quartVide = () => ({ hex: [], jets: {}, rencontre: false, roles: null, fini: false });
/** L'état du jour : ce qui concernait un autre jour est oublié. */
function etat() {
  const s = { ...VIDE, ...foundry.utils.deepClone(game.settings.get(MOD, "voyage") ?? {}) }, j = jourActuel();
  if (s.jour !== j) Object.assign(s, { jour: j, quarts: {}, repas: {}, lots: 0, bilan: s.bilan?.jour === j - 1 ? s.bilan : null });
  s.quarts ??= {}; s.repas ??= {}; s.quarts[quartActuel()] ??= quartVide();
  return s;
}
/* Les changements se suivent dans l'ordre : un jet qui arrive pendant un clic n'efface rien. */
let file = Promise.resolve();
function changer(fn) {
  file = file.then(async () => { const s = etat(); fn(s, s.quarts[quartActuel()]); await game.settings.set(MOD, "voyage", s); })
    .catch((e) => { console.error(`${MOD} | voyage non enregistré`, e); ui.notifications.error("Voyage : enregistrement impossible (voir la console F12)."); });
  return file;
}

/* ------------------------------------------------------------------ le groupe */
const groupes = () => game.actors.filter((a) => a.type === "party" && a.system?.members?.length);
const groupe = (s) => { const l = groupes(); return l.find((p) => p.id === s.groupe) ?? l[0] ?? null; };
const parNom = (a, b) => a.name.localeCompare(b.name, "fr");
function membres(s) {
  const p = groupe(s);
  if (p) return p.system.members.map((id) => game.actors.get(id)).filter((a) => a?.type === "character");
  return game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner && a.system?.subtype?.type !== "npc" && !a.flags?.["fl-marchand"]?.garde).sort(parNom);
}
const liste = (v) => (Array.isArray(v) ? v : v ? [v] : []);
function roleDe(s, id) {
  const p = groupe(s);
  if (!p) return ROLE[s.roles[id]] ? s.roles[id] : "other";
  return ROLES.map(([k]) => k).find((k) => liste(p.system.travel?.[k]).includes(id)) ?? "other";
}
async function donnerRoles(s, choix) {
  const p = groupe(s);
  if (!p) return changer((x) => { Object.assign(x.roles, choix); });
  const maj = {};
  for (const [k] of ROLES) {
    const avant = liste(p.system.travel?.[k]), apres = avant.filter((id) => !(id in choix));
    for (const [id, r] of Object.entries(choix)) if (r === k) apres.push(id);
    if (apres.join() !== avant.join()) maj[`system.travel.${k}`] = apres;
  }
  return Object.keys(maj).length ? p.update(maj) : null;
}
/** Attribut + compétence : le nombre de dés avant l'équipement et les modificateurs. */
const nbDes = (a, t) => { const [, , c, at] = JETS[t]; return (Number(a.system?.skill?.[c]?.value) || 0) + (Number(a.system?.attribute?.[at]?.value) || 0); };
const meilleur = (l, t) => [...l].sort((a, b) => nbDes(b, t) - nbDes(a, t))[0];

/** Trois répartitions toutes prêtes : celle de la dernière fois si le groupe n'a pas changé, sinon les plus doués. */
function repartir(s, type) {
  const l = membres(s), ids = l.map((a) => a.id), h = s.habitudes?.[type], r = {};
  if (h && ids.length === Object.keys(h).length && ids.every((id) => h[id])) return { ...h };
  for (const id of ids) r[id] = { marche: "hike", camp: "rest", nuit: "sleep" }[type];
  const prendre = (role, t, parmi = l) => { const a = meilleur(parmi.filter((z) => r[z.id] === { marche: "hike", camp: "rest", nuit: "sleep" }[type]), t); if (a) r[a.id] = role; return a; };
  if (type === "marche") { prendre("lead", "travel-navigate"); prendre("watch", "travel-keep-watch"); }
  // le soir, celui qui veillera la nuit dort déjà : tout le monde a dormi un Quart au matin
  if (type === "camp") { prendre("camp", "travel-make-camp"); prendre("sleep", "travel-keep-watch"); prendre("watch", "travel-keep-watch"); }
  if (type === "nuit" && l.length > 1) { const repos = l.filter((a) => Object.values(s.quarts).some((Q) => Q.fini && Q.roles?.[a.id] === "sleep")); prendre("watch", "travel-keep-watch", repos.length ? repos : l); }
  return r;
}
const typeQuart = (roles) => { const v = Object.values(roles); return v.some((r) => r === "lead" || r === "hike") ? "marche" : v.includes("camp") ? "camp" : v.includes("sleep") ? "nuit" : null; };

/* ------------------------------------------------------------------ où en est-on ? */
function situation(terrainId) {
  const s = etat(), q = quartActuel(), Q = s.quarts[q], l = membres(s), roles = Object.fromEntries(l.map((a) => [a.id, roleDe(s, a.id)]));
  const passes = Object.entries(s.quarts).filter(([i, x]) => Number(i) < q && x.fini);
  const marche = Q.hex.length > 0 || typeQuart(roles) === "marche";
  const rang = passes.filter(([, x]) => x.marche).length + 1; // ce Quart serait le n-ième Quart de marche du jour
  const pas = (id) => terrain(id).pas + (s.cheval && terrain(id).pas === 2 && !terrain(id).bateau ? 1 : 0);
  const avance = Q.hex.reduce((a, h) => a + 1 / pas(h.terrain), 0);
  const aDormi = (id) => passes.some(([, x]) => x.roles?.[id] === "sleep");
  return { s, q, Q, l, roles, marche, rang, pas, avance, aDormi, camp: !!s.camp, jour: faitJour(), t: terrain(terrainId) };
}
const cleJet = (id, t, Q) => (t === "travel-navigate" ? `${id}|${t}|${Q.hex.length}` : `${id}|${t}`);
/** Les jets que ce personnage peut avoir à faire pendant ce Quart : { t, du } (du = attendu maintenant). */
function jetsDe(x, a) {
  const r = x.roles[a.id], out = [], ajouter = (t, du = true) => out.push({ t, du, fait: x.Q.jets[cleJet(a.id, t, x.Q)] });
  if (x.marche && EN_MARCHE.includes(r)) {
    if (r === "lead") ajouter("travel-navigate", !!x.Q.hex.at(-1)?.nouveau);
    if (x.rang >= 3) ajouter("travel-forced-march");
    if (!x.jour) ajouter("travel-hike-in-darkness", false);
  }
  if (r === "watch") ajouter("travel-keep-watch", !!x.Q.danger);
  if (r === "camp") ajouter("travel-make-camp");
  if (r === "forage") ajouter("travel-find-food");
  if (r === "hunt") { ajouter("travel-find-prey"); if (out.at(-1).fait?.ok) ajouter("travel-kill-prey"); }
  if (r === "fish") ajouter("travel-catch-fish");
  if (r === "sleep" && !x.camp) ajouter("travel-find-good-place", false);
  if (x.Q.froid) ajouter("froid");
  return out;
}
/** Ce qui cloche avec les règles, et ce qu'il ne faut pas oublier. */
function rappels(x) {
  const { l, roles, Q } = x, qui = (r) => l.filter((a) => roles[a.id] === r), noms = (t) => esc(et(t.map((a) => a.name))), out = [], dire = (t, grave = false) => out.push({ t, grave });
  if (!l.length) return out;
  if (x.marche) {
    const assis = l.filter((a) => !EN_MARCHE.includes(roles[a.id])), guides = qui("lead");
    if (assis.length) dire(`<b>${noms(assis)}</b> ${assis.length > 1 ? "font" : "fait"} autre chose : pour avancer, tout le groupe doit marcher.`, true);
    if (!guides.length && !(l.length === 1)) dire("Personne n'ouvre la marche.", true);
    if (guides.length > 1) dire("Une seule personne ouvre la marche.", true);
    if (x.avance > 1.001) dire("Le groupe est allé plus loin que ce qu'un Quart permet.", true);
    if (x.rang === 3) dire("<b>Marche forcée</b> : c'est le troisième Quart de marche. Endurance pour chacun ; un échec coûte 1 point d'Agilité et oblige à s'arrêter.", true);
    if (x.rang >= 4) dire("<b>Quatrième Quart de marche</b> : Endurance à −2, et tout le monde finit Épuisé.", true);
    if (!x.jour) dire("Il fait noir : −2 pour le guide. Ceux qui ne voient pas dans le noir lancent Perception ; un échec coûte 1 point de Force.");
    if (x.t.bateau) dire(`Pour traverser ce terrain, il faut ${x.t.bateau}.`);
  }
  if (!qui("watch").length && l.length > 1) dire("Personne ne monte la garde : un danger arriverait sans prévenir.");
  if (qui("watch").length > 1) dire("Une seule personne monte la garde.");
  if (qui("camp").length > 1) dire("Un seul chef de camp fait le jet.");
  if (x.q === 2 && !x.marche && !x.camp && !qui("camp").length) dire("C'est le soir et il n'y a pas de camp : sans lui, chaque dormeur lance Survie, et un échec le laisse Épuisé.");
  if (x.q === 3) { const t = l.filter((a) => roles[a.id] !== "sleep" && !x.aDormi(a.id)); if (t.length) dire(`<b>${noms(t)}</b> n'${t.length > 1 ? "ont" : "a"} pas encore dormi aujourd'hui.`); }
  const guide = qui("lead")[0];
  if (Q.hex.at(-1)?.nouveau && guide && !Q.jets[cleJet(guide.id, "travel-navigate", Q)]) dire(`Le jet de <b>${esc(guide.name)}</b> reste à faire pour cet hexagone.`);
  return out;
}

const aRecuperer = (x, a) => ["sleep", "rest"].includes(x.roles[a.id]) && !x.Q.repos?.[a.id];
/** Un Quart de repos ou de sommeil. Le bouton Repos du système retire aussi Épuisé : ce n'est vrai que si l'on dort. */
async function recuperer(x, a) {
  const c = a.system?.condition ?? {}, at = a.system?.attribute ?? {};
  if (x.roles[a.id] === "sleep" || !c.sleepy?.value) await a.rest?.();
  else if (!c.thirsty?.value) {
    const maj = {}; for (const k of ["agility", "empathy", ...(c.cold?.value || c.hungry?.value ? [] : ["strength"])]) maj[`system.attribute.${k}.value`] = at[k]?.max ?? 0;
    await a.update(maj); ui.notifications.info(`${a.name} se repose, mais reste Épuisé : il lui faut dormir.`);
  }
  return changer((s, Q) => { (Q.repos ??= {})[a.id] = true; });
}

/* ------------------------------------------------------------------ rendu */
const btn = (attr, ic, txt, cl = "") => `<button type="button" class="${cl}" ${attr}><i class="fa-solid ${ic}"></i> ${txt}</button>`;
function entete(x) {
  const t = temps(), w = meteo(), tags = w?.on && w.show ? w.tags.map((y) => `<span class="flrc-tag">${esc(y.label)}</span>`).join(" ") : "";
  const mods = w?.on ? (w.mods ?? []).map((m) => `${esc(m.action)} ${esc(m.value)}`) : [];
  const guide = [x.jour ? 0 : -2].filter(Boolean).map((n) => `Guide ${signe(n)} (obscurité)`);
  return `<div class="flrc-jour" data-k="jour"><p class="flrc-date">${esc(t?.date?.label ?? `Jour ${x.s.jour + 1}`)}</p>
    <div class="flrc-quarts">${QUARTS.map(([n, ic], i) => { const y = x.s.quarts[i]; return `<span class="${i === x.q ? "ici" : i < x.q ? "passe" : ""}" title="${esc(y?.fini ? (y.marche ? "Quart de marche" : "Quart sur place") : n)}"><i class="fa-solid ${ic}"></i>${n}${y?.fini && y.marche ? ` <i class="fa-solid fa-shoe-prints"></i>` : ""}</span>`; }).join("")}</div>
    <p class="flrc-center">${x.jour ? "Il fait jour" : "Il fait noir"}${t ? ` · ${esc(t.seasonLabel ?? "")}` : ""} ${tags}</p>
    ${[...guide, ...mods].length ? `<p class="flrc-hint flrc-center">${[...guide, ...mods].join(" · ")}. Déjà compté dans la fenêtre de jet.</p>` : ""}
    ${(w?.endurance ?? []).map((e) => `<p class="flrc-hint flrc-center">${esc(e)}</p>`).join("")}</div>`;
}
function ligneJet(a, j) {
  const [nom, comp] = JETS[j.t], f = j.fait, perte = f && !f.ok && PERTES[j.t], lots = f?.ok && TROUVE[j.t];
  const suite = perte ? (f.subi ? `<span class="flrc-hint">noté sur sa fiche</span>` : btn(`data-degat="${a.id}|${j.t}"`, "fa-droplet", perte[2], "flrc-small"))
    : lots ? (f.pris ? `<span class="flrc-hint">${f.pris === "eau" ? "gourdes remplies" : "ajouté aux repas"}</span>`
      : `${btn(`data-trouve="${a.id}|${j.t}|lots" title="À manger crus aujourd'hui, à la place du dé de Nourriture"`, "fa-carrot", `${f.n} lot${s_(f.n)} ${lots}`, "flrc-small")}${j.t === "travel-find-food" ? btn(`data-trouve="${a.id}|${j.t}|eau" title="S'il cherchait de l'eau : tout le groupe repasse à D12"`, "fa-bottle-water", "ou de l'eau", "flrc-small") : ""}`) : "";
  return `<span class="flrc-pj-jet">${btn(`data-jet="${a.id}|${j.t}" title="${esc(`${nom} : ${comp}, ${nbDes(a, j.t)} dés avant l'équipement`)}"`, "fa-dice", esc(nom), `flrc-small${j.du && !f ? " flrc-attendu" : ""}`)}
    ${f ? `<span class="flrc-res-jet ${f.ok ? "ok" : "non"}">${f.ok ? `${f.n} réussite${s_(f.n)}` : /navigate|make-camp|find-food|find-prey|catch-fish/.test(j.t) ? "raté, incident" : "raté"}</span>` : ""}${suite}</span>`;
}
function ligneGens(x, a) {
  const r = x.roles[a.id], etats = Object.entries(ETATS).filter(([k]) => a.system?.condition?.[k]?.value).map(([k, n]) => `<a class="flrc-tag flrc-etat" data-guerir="${a.id}|${k}" title="Ce n'est plus vrai ? Cliquez pour le retirer">${n} <i class="fa-solid fa-xmark"></i></a>`).join(" ");
  const conso = [["food", "fa-drumstick-bite", "Nourriture"], ["water", "fa-bottle-water", "Eau"]].map(([k, ic, n]) => { const v = Number(a.system?.consumable?.[k]?.value) || 0, pris = x.s.repas[a.id]?.[k];
    return `<a data-conso="${a.id}|${k}" class="${pris ? "pris" : v ? "" : "vide"}" title="${n} ${v ? DES[v] ?? v : ": plus rien"}${pris ? " (déjà pris aujourd'hui)" : ""}"><i class="fa-solid ${ic}"></i></a>`; }).join("");
  const repos = r !== "sleep" && r !== "rest" ? "" : x.Q.repos?.[a.id] ? `<span class="flrc-hint">a récupéré</span>` : btn(`data-repos="${a.id}" title="Rend les points d'attribut, comme le bouton Repos de sa fiche"`, "fa-bed", r === "sleep" ? "Récupérer" : "Se reposer", "flrc-small");
  return `<div class="flrc-pj" data-k="pj:${a.id}"><div class="flrc-pj-nom"><a data-acteur="${a.id}"><b>${esc(a.name)}</b></a> ${etats}</div>
    <select data-role-pj="${a.id}" aria-label="Activité de ${esc(a.name)}">${ROLES.map(([k, n]) => `<option value="${k}" ${k === r ? "selected" : ""}>${n}</option>`).join("")}</select>
    <div class="flrc-pj-conso">${conso}</div><div class="flrc-pj-jets">${jetsDe(x, a).map((j) => ligneJet(a, j)).join("")}${repos}</div></div>`;
}
/** Le repas du jour : un clic pour tout le groupe, avec les lots frais d'abord. */
function repasHTML(x) {
  const { s, l } = x, reste = l.filter((a) => !s.repas[a.id]?.food || !s.repas[a.id]?.water), lots = s.lots || reste.length ? `<span class="flrc-lots" title="Légumes, poisson ou viande à manger aujourd'hui, à la place du dé de Nourriture. Demain, ils seront gâtés. Un Cuisinier peut en faire de la Nourriture.">Lots frais <a data-vact="lot-moins" aria-label="Un lot de moins"><i class="fa-solid fa-minus"></i></a> <b>${s.lots}</b> <a data-vact="lot-plus" aria-label="Un lot de plus"><i class="fa-solid fa-plus"></i></a></span>` : "";
  return `<div class="flrc-repas" data-k="repas">${reste.length ? `${btn(`data-vact="repas"`, "fa-utensils", "Repas du groupe", "flrc-small")}${btn(`data-vact="hotes" title="Auberge ou hôtes : le repas couvre la nourriture et l'eau du jour, sans lancer les dés"`, "fa-house-chimney", "Nourris par leurs hôtes", "flrc-small")}` : `<span class="flrc-hint">Tout le monde a mangé et bu aujourd'hui.</span>`}${lots}</div>`;
}
function recit(x) {
  const lignes = Object.entries(x.s.quarts).filter(([i, Q]) => Number(i) <= x.q && (Q.fini || Q.hex.length || Object.keys(Q.jets).length || Q.notes?.length)).map(([i, Q]) => {
    const nom = (id) => game.actors.get(id)?.name ?? "?";
    const hex = Q.hex.map((h, n) => `<li>${n + 1}<sup>${n ? "e" : "er"}</sup> hexagone, ${esc(terrain(h.terrain).nom.toLowerCase())}${h.nouveau ? "" : " (chemin connu)"}${h.res ? ` : ${esc(h.res)}` : ""}</li>`).join("");
    const jets = Object.values(Q.jets).map((j) => `<li>${esc(nom(j.a))}, ${esc(JETS[j.t][0].toLowerCase())} : ${j.ok ? `${j.n} réussite${s_(j.n)}` : "raté"}</li>`).join("");
    return `<div class="flrc-quart" data-k="r:${i}"><b>${QUARTS[i][0]}</b>${Q.fini ? ` <span class="flrc-tag">${Q.marche ? "en marche" : "sur place"}</span>` : ""}${hex || jets || Q.notes?.length ? `<ul>${hex}${(Q.notes ?? []).map((n) => `<li>${esc(n)}</li>`).join("")}${jets}</ul>` : ""}</div>`;
  });
  return lignes.length ? `<h4>La journée</h4>${lignes.join("")}` : "";
}
function bilanHTML(s) {
  const b = s.bilan; if (!b) return "";
  const ligne = (k, liste_, phrase, etatNom) => { const l = (liste_ ?? []).map((id) => game.actors.get(id)).filter(Boolean); if (!l.length) return "";
    return `<li>${phrase} : <b>${esc(et(l.map((a) => a.name)))}</b> ${b.faits?.includes(k) ? `<span class="flrc-tag">noté</span>` : btn(`data-etat="${k}"`, "fa-check", `Marquer ${etatNom}${s_(l.length)}`, "flrc-small")}</li>`; };
  const corps = ligne("sleepy", b.sleepy, b.force ? "Quatre Quarts de marche, ou aucun sommeil" : "Pas dormi de la journée", "épuisé") + ligne("hungry", b.hungry, "Aucun jet de Nourriture", "affamé") + ligne("thirsty", b.thirsty, "Aucun jet d'Eau", "assoiffé");
  return `<div class="flrc-card flrc-bilan" data-k="bilan"><h3>La journée d'hier</h3><p class="flrc-center">${esc(b.texte)}</p>${corps ? `<ul class="flrc-pistes">${corps}</ul><p class="flrc-hint">D'après les Quarts suivis ici. Ne marquez rien s'ils ont mangé à l'auberge ou dormi autrement.</p>` : ""}
    <div class="flrc-buttons">${!journalGroupe() ? "" : b.journal ? `<span class="flrc-hint">Écrit dans le journal de groupe</span>` : btn(`data-vact="bilan-journal" title="Le chemin et qui a fait quoi, sans les rencontres ni les lieux : les joueurs peuvent le lire et le compléter"`, "fa-feather", "Écrire dans le journal de groupe", "flrc-small")}${btn(`data-vact="bilan-chat"`, "fa-comment", "Garder dans le chat (MJ)", "flrc-small")}${btn(`data-vact="bilan-fin"`, "fa-xmark", "Ranger", "flrc-small")}</div></div>`;
}
/** La rencontre du Quart reste sous les yeux, même après un deuxième hexagone. */
function rencontreHTML(x) {
  const { Q, l, roles } = x; if (!Q.rencontre || (!Q.danger && Q.quoi === "Pas de rencontre")) return "";
  const garde = l.find((a) => roles[a.id] === "watch"), j = garde && Q.jets[cleJet(garde.id, "travel-keep-watch", Q)];
  const suite = !Q.danger ? "" : j ? (j.ok ? `<b>${esc(garde.name)}</b> l'a vu venir : au groupe de choisir, se montrer, se cacher ou tendre un piège.` : `<b>${esc(garde.name)}</b> n'a rien vu : le danger est déjà sur le groupe.`)
    : garde ? `<b>${esc(garde.name)}</b> monte la garde : Perception pour le voir venir.` : "Personne ne monte la garde : le danger est déjà sur le groupe.";
  return `<div class="flrc-card" data-k="rencontre"><h3>La rencontre du Quart</h3>${Q.quoi ? `<p class="flrc-center"><b>${esc(Q.quoi)}</b></p>` : ""}${suite ? `<p class="flrc-center">${suite}</p>` : ""}
    <p class="flrc-center">${btn(`data-vact="danger"`, Q.danger ? "fa-handshake" : "fa-triangle-exclamation", Q.danger ? "Ce n'est pas un danger" : "C'est un danger", "flrc-small")}</p></div>`;
}
/** L'onglet entier. o : { terrainId, choix (les neuf terrains), resultats (les cartes du dernier hexagone), contenu (le module privé est là) } */
export function voyageHTML(o) {
  const x = situation(o.terrainId), { s, Q, l, t } = x, ps = groupes(), p = groupe(s);
  const allure = x.pas(t.id), reste = 1 - x.avance >= 1 / allure - 0.001;
  const gauche = `${entete(x)}<h3>Le terrain</h3>${o.choix}
    <p class="flrc-hint flrc-center">${allure > 1 ? `Jusqu'à ${allure} hexagones` : "Un hexagone"} par Quart. ${t.prov == null ? "Pas de provisions à chercher" : `Provisions ${signe(t.prov + (temps()?.forage ?? 0))}${temps() ? " avec la saison" : ""}`}, chasse ${signe(t.chasse)}.</p>
    <label class="flrc-check"><input type="checkbox" data-voption="cheval" ${s.cheval ? "checked" : ""}><span>Tout le monde est à cheval</span></label>
    <label class="flrc-check"><input type="checkbox" data-voption="connu" ${s.connu ? "checked" : ""}><span>Chemin déjà suivi <span class="flrc-hint">(ni jet du guide, ni lieu à découvrir)</span></span></label>
    <label class="flrc-check"><input type="checkbox" data-voption="demander" ${s.demander ? "checked" : ""}><span>Demander le jet du guide dans le chat</span></label>
    <div class="flrc-actions">${btn(`data-vact="entrer"${l.length ? "" : " disabled"}`, "fa-shoe-prints", `Entrer dans un hexagone${Q.hex.length ? ` (${Q.hex.length} ce Quart)` : ""}`, reste && x.marche ? "flrc-official" : "")}
      ${btn(`data-vact="rester"`, "fa-campground", Q.rencontre ? "Encore une rencontre" : "Rester ici : la rencontre du jour")}
      ${btn(`data-vact="finir"`, "fa-hourglass-half", x.q === 3 ? "Finir la nuit" : "Finir le Quart", reste && x.marche ? "" : "flrc-official")}</div>
    ${PASSE.length ? `<p class="flrc-center flrc-retour"><a data-vact="annuler"><i class="fa-solid fa-rotate-left"></i> Annuler : ${esc(PASSE.at(-1).titre)}</a></p>` : ""}${recit(x)}`;
  const choixGroupe = ps.length > 1 ? `<select data-vgroupe aria-label="Groupe">${ps.map((y) => `<option value="${y.id}" ${y.id === p?.id ? "selected" : ""}>${esc(y.name)}</option>`).join("")}</select>` : "";
  const attendus = l.some((a) => jetsDe(x, a).some((j) => j.du && !j.fait));
  const rap = rappels(x);
  const droite = `${bilanHTML(s)}<div class="flrc-card" data-k="equipe"><h3>Qui fait quoi</h3>${choixGroupe}
    ${l.length ? `<div class="flrc-buttons flrc-haut">${btn(`data-vprets="marche"`, "fa-person-hiking", "En marche", "flrc-small")}${btn(`data-vprets="camp"`, "fa-campground", "Au camp", "flrc-small")}${btn(`data-vprets="nuit"`, "fa-bed", "La nuit", "flrc-small")}</div>
      ${l.map((a) => ligneGens(x, a)).join("")}
      ${repasHTML(x)}
      ${rap.length ? `<ul class="flrc-rappels">${rap.map((r) => `<li class="${r.grave ? "grave" : ""}">${r.t}</li>`).join("")}</ul>` : ""}
      <div class="flrc-buttons">${btn(`data-vact="demander"${attendus ? "" : " disabled"}`, "fa-comment-dots", "Demander les jets dans le chat", "flrc-small")}${l.filter((a) => aRecuperer(x, a)).length > 1 ? btn(`data-vact="repos"`, "fa-bed", "Tous récupèrent", "flrc-small") : ""}${btn(`data-vact="froid" title="Endurance pour chacun. Un échec rend Glacé (Manuel, p. 111)."`, "fa-snowflake", Q.froid ? "Redemander le jet de froid" : "Jet de froid", "flrc-small")}</div>
      ${p ? "" : `<p class="flrc-hint">Aucun acteur « Groupe » : les choix sont gardés ici. Créez-en un pour que les joueurs les voient sur sa fiche.</p>`}`
    : `<p class="flrc-center">Aucun personnage de joueur dans ce monde. Créez un acteur « Groupe » et glissez-y vos PJ.</p>`}</div>
    ${rencontreHTML(x)}${o.resultats ? `<div data-k="resultats">${o.resultats}</div>` : o.contenu ? "" : `<p class="flrc-hint flrc-center" data-k="sans">Sans le module privé de rencontres, tirez le lieu et la rencontre avec le Guide du MJ.</p>`}`;
  return `<div class="flrc-split flrc-voyage"><div class="flrc-gauche">${gauche}</div><div class="flrc-detail">${droite}</div></div>`;
}

/* ------------------------------------------------------------------ les jets */
/** Ouvre la fenêtre de jet du système pour ce personnage. */
async function lancerJet(id, t) {
  const a = game.actors.get(id); if (!a || !JETS[t]) return;
  if (!a.isOwner) return ui.notifications.warn(`Ce jet revient à ${a.name}.`);
  try { await (t === "froid" ? a.sheet.rollSkill("endurance") : a.sheet.rollAction(t)); } catch (e) { if (!/cancel/i.test(e?.message ?? "")) { console.warn(`${MOD} | jet`, e); ui.notifications.warn(e?.message ?? "Ce jet est impossible."); } }
}
function demande(x, lesquels) {
  const b = lesquels.map(([a, t]) => `<button type="button" data-flrc-jet="${a.id}|${t}"><i class="fa-solid fa-dice"></i> ${esc(a.name)} : ${esc(JETS[t][0].toLowerCase())} (${JETS[t][1]})</button>`).join("");
  return ChatMessage.create({ content: `<div class="flrc-chat"><h3>${esc(QUARTS[x.q][0])} : ${lesquels.length > 1 ? "les jets du Quart" : "un jet à faire"}</h3><div class="flrc-demande">${b}</div></div>`, speaker: { alias: "En chemin" } });
}
/** Un jet de voyage arrive dans le chat : le MJ principal le range dans le Quart. Un jet forcé remplace le premier. */
function suivreJet(msg) {
  if (!game.users.activeGM?.isSelf) return;
  const r = msg.rolls?.[0], o = r?.options ?? {}, a = o.actorId ?? msg.speaker?.actor; if (!a) return;
  if (o.consumable === "food" || o.consumable === "water") { if (membres(etat()).some((m) => m.id === a)) changer((s) => { (s.repas[a] ??= {})[o.consumable] = true; }); return; }
  const t = o.mishapType === "endurance" && etat().quarts[quartActuel()].froid ? "froid" : o.mishapType; if (!JETS[t] || !membres(etat()).some((m) => m.id === a)) return;
  const n = Number(r.successCount) || 0;
  changer((s, Q) => { Q.jets[cleJet(a, t, Q)] = { a, t, n, ok: n > 0 }; if (t === "travel-make-camp") s.camp = n > 0; });
}

/* ------------------------------------------------------------------ actions de l'onglet */
const MJ = () => game.users.filter((u) => u.isGM).map((u) => u.id);
const mettreEtat = (a, k) => { if (a.system?.condition?.[k]?.value) return null; return a.toggleCondition && CONFIG.statusEffects?.some?.((e) => e.id === k) ? a.toggleCondition(k) : a.update({ [`system.condition.${k}.value`]: true }); };
const attendre = async (ok, ms = 1200) => { for (let t = 0; t < ms && !ok(); t += 40) await new Promise((r) => setTimeout(r, 40)); };
/** Le système pose ses états avec un effet sur la fiche, sans prévenir quand c'est fini : on attend que la fiche le montre. */
async function poserEtat(a, k) { await mettreEtat(a, k); await attendre(() => a.system?.condition?.[k]?.value); }
async function oterEtat(a, k) {
  if (!a.system?.condition?.[k]?.value) return;
  const effet = [...(a.effects ?? [])].some((e) => e.statuses?.has?.(k));
  if (effet && a.toggleCondition) a.toggleCondition(k); else await a.update({ [`system.condition.${k}.value`]: false });
  await attendre(() => !a.system?.condition?.[k]?.value);
}

/* ------------------------------------------------------------------ revenir en arrière */
/* Les huit dernières actions de cette séance. On ne remet que ce que l'action a changé, et seulement si personne n'y a touché depuis. */
const PASSE = [];
const SUIVIS = ["consumable.food", "consumable.water", "attribute.strength", "attribute.agility", "attribute.wits", "attribute.empathy", "condition.sleepy", "condition.hungry", "condition.thirsty", "condition.cold"];
const lire = (a, c) => foundry.utils.getProperty(a, `system.${c}.value`);
const photo = (l) => new Map(l.map((a) => [a.id, Object.fromEntries(SUIVIS.map((c) => [c, lire(a, c)]))]));
const regionMeteo = () => meteo()?.regions?.find((y) => y.current)?.key ?? null;
async function avecRetour(titre, fn) {
  await file; const l = membres(etat()), p = groupe(etat()), avant = photo(l);
  const m = { titre, s: foundry.utils.deepClone(game.settings.get(MOD, "voyage") ?? {}), t: game.time.worldTime, groupe: p?.id, travel: p ? foundry.utils.deepClone(p.system.travel ?? {}) : null, region: regionMeteo() };
  const r = await fn(); await file;
  const apres = photo(l); m.fiches = l.flatMap((a) => SUIVIS.filter((c) => avant.get(a.id)[c] !== apres.get(a.id)[c]).map((c) => ({ id: a.id, c, avant: avant.get(a.id)[c], apres: apres.get(a.id)[c] })));
  PASSE.push(m); if (PASSE.length > 8) PASSE.shift();
  return r;
}
async function annuler() {
  const m = PASSE.pop(); if (!m) return;
  await file;
  for (const f of m.fiches) {
    const a = game.actors.get(f.id); if (!a || lire(a, f.c) !== f.apres) continue;
    if (f.c.startsWith("condition.")) await (f.avant ? poserEtat : oterEtat)(a, f.c.slice(10)); else await a.update({ [`system.${f.c}.value`]: f.avant });
  }
  const p = game.actors.get(m.groupe); if (p && m.travel) await p.update(Object.fromEntries(ROLES.map(([k]) => [`system.travel.${k}`, liste(m.travel[k])])));
  if (m.region && m.region !== regionMeteo()) await globalThis.FLTemps?.setRegion?.(m.region);
  if (m.t !== game.time.worldTime) await game.time.advance(m.t - game.time.worldTime);
  await game.settings.set(MOD, "voyage", m.s);
  ui.notifications.info(`Annulé : ${m.titre}.`);
}

/* ------------------------------------------------------------------ manger, boire */
/** Une ration de chaque par jour : 1 ou 2 au dé de Ressource, et la réserve baisse d'un cran (Manuel, p. 38). Chez des hôtes, pas de dé. */
async function repas(x, hotes = false) {
  const faits = {}, lignes = []; let lots = x.s.lots ?? 0;
  const reserve = (a, k) => Number(a.system?.consumable?.[k]?.value) || 0, faim = [...x.l].sort((a, b) => reserve(a, "food") - reserve(b, "food"));
  for (const a of faim) {
    const pris = x.s.repas[a.id] ?? {}, maj = {}, dits = [];
    for (const [k, nom, etat_, rien] of [["food", "Nourriture", "hungry", "n'a rien à manger"], ["water", "Eau", "thirsty", "n'a rien à boire"]]) {
      if (pris[k]) continue;
      const v = reserve(a, k); let ok = true;
      if (hotes) { /* le repas couvre tout */ }
      else if (k === "food" && lots > 0) { lots--; dits.push("mange un lot frais"); }
      else if (!v) { ok = false; dits.push(`<b>${rien}</b>`); }
      else { const t = (await new Roll(`1${DES[v].toLowerCase()}`).evaluate()).total; if (t <= 2) maj[`system.consumable.${k}.value`] = v - 1; dits.push(`${nom} ${DES[v]} : ${t}${t <= 2 ? `, ${v > 1 ? `passe à ${DES[v - 1]}` : "<b>réserve vide</b>"}` : ""}`); }
      if (ok) { (faits[a.id] ??= {})[k] = true; await oterEtat(a, etat_); }
    }
    if (Object.keys(maj).length) await a.update(maj);
    if (dits.length) lignes.push(`<li><b>${esc(a.name)}</b> : ${dits.join(" ; ")}</li>`);
  }
  await changer((s) => { s.lots = lots; for (const [id, f] of Object.entries(faits)) Object.assign((s.repas[id] ??= {}), f); });
  if (hotes) return ui.notifications.info("Tout le groupe a mangé et bu, sans toucher à ses réserves.");
  if (lignes.length) await ChatMessage.create({ content: `<div class="flrc-chat"><h3>Le repas du groupe</h3><ul>${lignes.join("")}</ul></div>`, speaker: { alias: "En chemin" } });
}

/* ------------------------------------------------------------------ le journal de groupe (module « journal-de-groupe ») */
const journalGroupe = () => { try { return game.modules.get("journal-de-groupe")?.active ? globalThis.JournalDeGroupe?.get?.() ?? null : null; } catch { return null; } };
/** Le récit que les joueurs peuvent lire : le chemin et les rôles. Ni rencontres, ni lieux : ce qu'ils ont vu, c'est à eux de l'écrire. */
function recitJoueurs(quarts, l) {
  const nom = (id) => l.find((a) => a.id === id)?.name, FAIT = { lead: "ouvre la marche", watch: "monte la garde", camp: "prépare le camp", forage: "cherche des provisions", hunt: "chasse", fish: "pêche" };
  const JET = { camp: "travel-make-camp", forage: "travel-find-food", hunt: "travel-find-prey", fish: "travel-catch-fish" };
  return quarts.map(([i, Q]) => {
    const parT = {}; for (const h of Q.hex) parT[h.terrain] = (parT[h.terrain] ?? 0) + 1;
    const chemin = Q.hex.length ? `${Q.hex.length} hexagone${s_(Q.hex.length)} (${et(Object.entries(parT).map(([k, n]) => `${terrain(k).nom.toLowerCase()}${n > 1 ? ` × ${n}` : ""}`))})` : Q.marche ? "en marche, sans changer d'hexagone" : "sur place";
    const roles = Object.entries(Q.roles ?? {}).filter(([id, r]) => FAIT[r] && nom(id)).map(([id, r]) => { const j = JET[r] && Object.values(Q.jets).find((y) => y.a === id && y.t === JET[r]); return `${nom(id)} ${FAIT[r]}${j ? (j.ok ? " avec succès" : ", sans succès") : ""}`; });
    return { titre: QUARTS[i][0], texte: [chemin, ...roles].join(" ; ") };
  });
}
async function ecrireJournal(b) {
  const j = journalGroupe(); if (!j || !b) return;
  const [page] = await j.createEmbeddedDocuments("JournalEntryPage", [{ name: `${b.date ?? "En chemin"} — Voyage`, type: "text", sort: Math.max(0, ...j.pages.map((y) => y.sort ?? 0)) + 100000, text: { format: 1, content: `<p><i>${esc(b.texte)}</i></p>${(b.recit ?? []).map((y) => `<p><strong>${esc(y.titre)}.</strong> ${esc(y.texte)}.</p>`).join("")}` } }]);
  if (!page) return;
  await changer((s) => { if (s.bilan) s.bilan.journal = true; }); ui.notifications.info(`Journal de groupe : « ${page.name} » est écrit.`);
}

/** La météo suit le terrain traversé (Le Temps des Contrées). */
const suivreMeteo = (id) => { const r = id.replace("-", "_"), w = meteo(); if (w?.on && w.regions?.some((y) => y.key === r && !y.current)) return globalThis.FLTemps.setRegion?.(r); return null; };

async function finir(terrainId) {
  const x = situation(terrainId), { s, q, l, roles } = x, type = typeQuart(roles);
  const fin = { ...x.Q, roles, marche: x.marche, fini: true };
  let bilan = null;
  if (q === 3) {
    const tous = [...Object.entries(s.quarts).filter(([i, y]) => Number(i) < 3 && y.fini).map(([, y]) => y), fin], hex = tous.flatMap((y) => y.hex);
    const force = tous.filter((y) => y.marche).length >= 4;
    const parTerrain = {}; for (const h of hex) parTerrain[h.terrain] = (parTerrain[h.terrain] ?? 0) + 1;
    const nm = tous.filter((y) => y.marche).length;
    const date = temps()?.date, suivis = [...Object.entries(s.quarts).filter(([i, y]) => Number(i) < 3 && y.fini), ["3", fin]];
    bilan = { jour: s.jour, date: date?.shortLabel ?? date?.label ?? null, recit: recitJoueurs(suivis, l), force, faits: [], sleepy: l.filter((a) => force || !tous.some((y) => y.roles?.[a.id] === "sleep")).map((a) => a.id),
      hungry: l.filter((a) => !s.repas[a.id]?.food).map((a) => a.id), thirsty: l.filter((a) => !s.repas[a.id]?.water).map((a) => a.id),
      texte: hex.length ? `${hex.length} hexagone${s_(hex.length)} en ${nm} Quart${s_(nm)} de marche : ${et(Object.entries(parTerrain).map(([k, n]) => `${terrain(k).nom.toLowerCase()}${n > 1 ? ` (${n})` : ""}`))}.` : "Le groupe n'a pas changé d'hexagone." };
  }
  await changer((y, Q) => { Object.assign(Q, { roles, marche: x.marche, fini: true }); if (type) y.habitudes[type] = roles; if (bilan) y.bilan = bilan; });
  await quartSuivant();
  return bilan;
}

/** Un clic dans l'onglet. ctx : { terrainId, tirer(quoi) → texte des résultats, render() }. Renvoie true si le clic était pour lui. */
let occupe = false;
export async function clicVoyage(ev, ctx) {
  const a = ev.target.closest("[data-vact],[data-vprets],[data-jet],[data-degat],[data-repos],[data-conso],[data-acteur],[data-etat],[data-trouve],[data-guerir]"); if (!a) return false;
  const D = a.dataset, acteur = (id) => game.actors.get(id);
  if (D.jet) { const [id, t] = D.jet.split("|"); await lancerJet(id, t); return true; }
  if (D.acteur) { acteur(D.acteur)?.sheet?.render(true); return true; }
  if (D.conso) { const [id, k] = D.conso.split("|"); try { await acteur(id)?.sheet?.rollConsumable?.(k); } catch (e) { console.warn(`${MOD} | ressource`, e); } return true; }
  // une action à la fois : un double clic n'entre pas dans deux hexagones
  if (occupe) return true; occupe = true;
  try { await agir(D, acteur, ctx); } finally { occupe = false; }
  ctx.render(); return true;
}
async function agir(D, acteur, ctx) {
  if (D.vprets) { const s = etat(); await donnerRoles(s, repartir(s, D.vprets)); return; }
  if (D.repos) { const pj = acteur(D.repos); if (pj) await recuperer(situation(ctx.terrainId), pj); return; }
  if (D.degat) {
    const [id, t] = D.degat.split("|"), pj = acteur(id), [attributs, gagne, dit] = PERTES[t] ?? []; if (!pj || !attributs) return;
    await avecRetour(`${pj.name}, ${dit.toLowerCase()}`, async () => {
      if (attributs.length) await pj.update(Object.fromEntries(attributs.map((k) => [`system.attribute.${k}.value`, Math.max(0, (Number(pj.system?.attribute?.[k]?.value) || 0) - 1)])));
      if (gagne) await poserEtat(pj, gagne);
      await changer((s, Q) => { const j = Q.jets[cleJet(id, t, Q)]; if (j) j.subi = true; });
    }); return;
  }
  if (D.trouve) {
    const [id, t, quoi] = D.trouve.split("|"), pj = acteur(id);
    await avecRetour(quoi === "eau" ? "l'eau trouvée" : "les lots trouvés", async () => {
      if (quoi === "eau") for (const m of membres(etat())) { await m.update({ "system.consumable.water.value": 4 }); }
      await changer((s, Q) => { const j = Q.jets[cleJet(id, t, Q)]; if (!j || j.pris) return; j.pris = quoi; if (quoi === "lots") s.lots = (s.lots ?? 0) + j.n; (Q.notes ??= []).push(quoi === "eau" ? `${pj?.name ?? "Quelqu'un"} trouve de l'eau : gourdes pleines` : `${pj?.name ?? "Quelqu'un"} rapporte ${j.n} lot${s_(j.n)} ${TROUVE[t]}`); });
    }); return;
  }
  if (D.guerir) { const [id, k] = D.guerir.split("|"), pj = acteur(id); if (pj) await avecRetour(`${pj.name} n'est plus ${ETATS[k].toLowerCase()}`, () => oterEtat(pj, k)); return; }
  if (D.etat) {
    await avecRetour("les états du bilan", async () => {
      for (const id of etat().bilan?.[D.etat] ?? []) { const pj = acteur(id); if (pj) await poserEtat(pj, D.etat); }
      await changer((s) => { if (s.bilan) s.bilan.faits = [...new Set([...(s.bilan.faits ?? []), D.etat])]; });
    }); return;
  }
  const x = situation(ctx.terrainId);
  switch (D.vact) {
    case "entrer": {
      if (x.avance + 1 / x.pas(x.t.id) > 1.001 && !(await foundry.applications.api.DialogV2.confirm({ window: { title: "Voyage" }, content: `<p>Ce Quart est déjà bien rempli : le groupe a parcouru ${x.Q.hex.length} hexagone${s_(x.Q.hex.length)}. Entrer quand même dans un autre ?</p>` }).catch(() => false))) return;
      await avecRetour(`l'hexagone (${x.t.nom.toLowerCase()})`, async () => {
        if (typeQuart(x.roles) !== "marche") await donnerRoles(x.s, repartir(x.s, "marche"));
        const nouveau = !x.s.connu, res = ctx.tirer({ lieu: nouveau, rencontre: !x.Q.rencontre });
        await suivreMeteo(x.t.id);
        await changer((s, Q) => { Q.hex.push({ terrain: x.t.id, nouveau, res: res.texte }); s.camp = false; if (!Q.rencontre) Object.assign(Q, { rencontre: true, danger: res.danger, quoi: res.rencontre }); });
        if (nouveau) globalThis.FLExperience?.cocher?.("case", x.l.map((m) => m.id), "un hexagone nouveau");
        const y = situation(ctx.terrainId), guide = y.l.find((m) => y.roles[m.id] === "lead");
        if (y.s.demander && nouveau && guide) await demande(y, [[guide, "travel-navigate"]]);
      });
      break;
    }
    case "rester":
      await avecRetour("la rencontre du jour", async () => {
        const res = ctx.tirer({ lieu: false, rencontre: true });
        await changer((s, Q) => { Object.assign(Q, { rencontre: true, danger: res.danger, quoi: res.rencontre }); if (res.texte) (Q.notes ??= []).push(res.texte); });
      });
      break;
    case "annuler": await annuler(); ctx.vider(); break;
    case "repas": await avecRetour("le repas", () => repas(x)); break;
    case "hotes": await avecRetour("le repas chez leurs hôtes", () => repas(x, true)); break;
    case "lot-plus": await changer((s) => { s.lots = (s.lots ?? 0) + 1; }); break;
    case "lot-moins": await changer((s) => { s.lots = Math.max(0, (s.lots ?? 0) - 1); }); break;
    case "froid":
      await changer((s, Q) => { Q.froid = true; for (const [k, j] of Object.entries(Q.jets)) if (j.t === "froid") delete Q.jets[k]; });
      await demande(x, x.l.map((m) => [m, "froid"])); break;
    case "bilan-journal": await ecrireJournal(x.s.bilan); break;
    case "repos": for (const m of x.l.filter((y) => aRecuperer(x, y))) await recuperer(x, m); break;
    case "danger": await changer((s, Q) => { Q.danger = !Q.danger; }); break;
    case "demander": { const l = x.l.flatMap((m) => jetsDe(x, m).filter((j) => j.du && !j.fait).map((j) => [m, j.t])); if (l.length) await demande(x, l); break; }
    case "finir": await avecRetour(x.q === 3 ? "la fin de la nuit" : `la fin du Quart (${QUARTS[x.q][0].toLowerCase()})`, () => finir(ctx.terrainId)); ctx.vider(); break;
    case "bilan-fin": await changer((s) => { s.bilan = null; }); break;
    case "bilan-chat": await ChatMessage.create({ content: `<div class="flrc-chat"><h3>La journée d'hier</h3><p>${esc(x.s.bilan?.texte)}</p></div>`, speaker: { alias: "Voyage (MJ)" }, whisper: MJ() }); break;
  }
  return;
}
/** Un menu ou une case à cocher de l'onglet. */
export async function changeVoyage(ev, ctx) {
  const el = ev.target, D = el.dataset;
  if (D.rolePj) await donnerRoles(etat(), { [D.rolePj]: el.value });
  else if (D.voption) await changer((s) => { s[D.voption] = el.checked; });
  else if ("vgroupe" in D) await changer((s) => { s.groupe = el.value; });
  else return false;
  ctx.render(); return true;
}

/* ------------------------------------------------------------------ branchements */
export function inscrireVoyage(rafraichir) {
  game.settings.register(MOD, "voyage", { scope: "world", config: false, type: Object, default: {}, onChange: () => rafraichir() });
  Hooks.on("createChatMessage", suivreJet);
  Hooks.on("updateWorldTime", () => rafraichir());
  Hooks.on("updateActor", (a) => { if (a.type === "party" || a.type === "character") rafraichir(); });
  // les boutons « un jet à faire » du chat : chacun ne lance que pour son personnage
  Hooks.on("renderChatMessageHTML", (msg, html) => { const el = html instanceof HTMLElement ? html : html?.[0]; el?.querySelectorAll?.("[data-flrc-jet]").forEach((b) => b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); const [id, t] = b.dataset.flrcJet.split("|"); return lancerJet(id, t); })); });
}
