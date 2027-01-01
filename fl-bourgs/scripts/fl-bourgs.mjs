// Forbidden Lands – Bourgs et habitants
// Des bourgs gardés d'une séance à l'autre, qui changent chaque mois, avec leurs habitants et leurs affaires.
// Les tables fournies sont des tables maison ; le module privé « fl-bourgs-prive », s'il est activé, les remplace.
import * as M from "./moteur.mjs";

const MOD = "fl-bourgs", PRIVE = "fl-bourgs-prive";
const ART = "systems/forbidden-lands/assets/journal-art";
const DOSSIER = "Bourgs et habitants";
const COMP = { "Mêlée": "melee", "Tir": "marksmanship", "Endurance": "endurance", "Survie": "survival", "Perception": "scouting", "Intuition": "insight", "Vigueur": "might", "Souplesse": "move", "Furtivité": "stealth", "Soins": "healing", "Manipulation": "manipulation", "Érudition": "lore", "Dressage": "animal-handling", "Artisanat": "crafting", "Dextérité": "sleight-of-hand", "Représentation": "performance" };
const ATTR = { Force: "strength", "Agilité": "agility", Esprit: "wits", Empathie: "empathy" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const s_ = (n) => (n > 1 ? "s" : "");

/* ------------------------------------------------------------------ données */
let MAISON = null, LIVRE = null, ETAT = { bourgs: [], habitants: [] };
const D = () => (LIVRE && game.settings.get(MOD, "source") !== "maison" ? LIVRE : MAISON);
async function charger() {
  const lire = async (m) => { const r = await fetch(foundry.utils.getRoute(`modules/${m}/donnees/tables.json`), { cache: "no-cache" }); if (!r.ok) throw new Error(`${m} : ${r.status}`); return M.valider(await r.json()); };
  try { MAISON = await lire(MOD); } catch (e) { console.error("fl-bourgs | tables illisibles", e); ui.notifications.error("Bourgs et habitants : les tables du module sont illisibles (réinstallez le module)."); }
  if (game.modules.get(PRIVE)?.active) try { LIVRE = await lire(PRIVE); } catch (e) { console.error("fl-bourgs | module privé illisible", e); ui.notifications.warn("Bourgs et habitants : le module privé est illisible, les tables maison sont utilisées."); }
}
const lireEtat = () => { const e = game.settings.get(MOD, "etat") ?? {}; ETAT = { bourgs: foundry.utils.deepClone(e.bourgs ?? []), habitants: foundry.utils.deepClone(e.habitants ?? []) }; };
/* Les enregistrements se suivent dans l'ordre des clics, même s'ils sont rapprochés. */
let file = Promise.resolve();
const garder = () => { const copie = foundry.utils.deepClone(ETAT); file = file.then(() => game.settings.set(MOD, "etat", copie)).catch((e) => { console.error(e); ui.notifications.error("Bourgs et habitants : enregistrement impossible (voir la console F12)."); }); return file; };
const bourgDe = (id) => ETAT.bourgs.find((b) => b.id === id);
const habitantsDe = (id) => ETAT.habitants.filter((h) => h.bourg === id);

/* ------------------------------------------------------------------ calendrier (module « Le Temps des Contrées ») */
function moisActuel() { try { const d = globalThis.FLTemps?.getState?.()?.date; return Number.isFinite(d?.year) && Number.isFinite(d?.monthIndex) ? d.year * 8 + d.monthIndex : null; } catch { return null; } }
const retard = (b) => { const m = moisActuel(); return m == null || b.jour == null ? 0 : Math.max(0, m - b.jour); };
const moisHTML_ = (e) => `<p class="flbg-txt">3D6 : ${e.brut}${e.mod ? ` ${M.signe(e.mod)} → ${e.total}` : ""}</p>${e.rapport.length ? `<ul>${e.rapport.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : "<p>Rien ne change.</p>"}`;
/** Joue tous les mois en retard d'un bourg (ou de tous) et les raconte au MJ. */
async function jouerRetard(id = null) {
  if (!game.user.isGM || !D()) return;
  for (const b of ETAT.bourgs.filter((x) => (!id || x.id === id) && retard(x))) {
    const n = retard(b); if (n > 40) { ui.notifications.warn(`${b.nom} : ${n} mois d'écart avec le calendrier. Si la date a été changée exprès, choisissez « Sans rien jouer ».`); continue; }
    const l = []; for (let i = 0; i < n; i++) { l.push(M.passerMois(D(), b)); b.jour++; }
    suivreMarchand(b);
    await chat(n > 1 ? `${b.nom} : ${n} mois` : `${b.nom} : ${l[0].nom}`, l.map((e) => `${n > 1 ? `<p><b>Mois ${e.mois} : ${esc(e.nom)}</b></p>` : ""}${moisHTML_(e)}`).join(""));
  }
  garder(); if (app?.rendered) app.render();
}
/** Le bourg reprend au mois d'aujourd'hui, sans rien jouer. */
function recaler(id = null) { const m = moisActuel(); if (m == null || !game.user.isGM) return; for (const b of ETAT.bourgs) if (!id || b.id === id) b.jour = m; garder(); if (app?.rendered) app.render(); }

/* ------------------------------------------------------------------ Le Marchand (module « fl-marchand ») */
const marchand = () => (game.modules.get("fl-marchand")?.active && globalThis.FLMarchand?.ajouterLieu ? globalThis.FLMarchand : null);
/** Un bourg venu de « Villages et comptoirs » garde la même boutique que son village. */
const sourceMarchand = (b) => b.origine ?? `fl-bourgs:${b.id}`;
const ETAB_PAR_MOT = [[/auberge|refuge/i, "auberge"], [/taverne/i, "taverne"], [/forg|armurier/i, "forgeron"], [/écurie|relais/i, "ecurie"], [/moulin/i, "moulin"], [/scierie|bûcheron/i, "scierie"],
  [/temple|sanctuaire|chapelle|oratoire|apothicaire|herboriste|guérisseur/i, "temple"], [/garde|caserne|milice|guet/i, "milice"], [/comptoir|magasin|marché|échoppe|halle/i, "marche"], [/quai|ponton|port\b|embarcadère/i, "port"]];
const METIERS = [[/aubergiste/i, "auberge"], [/serveu|brasseu|tavern/i, "taverne"], [/forgeron/i, "forgeron"], [/palefrenier/i, "ecurie"], [/meunier/i, "moulin"], [/bûcheron|charpentier/i, "scierie"], [/prêtre|médecin|druide|herboriste/i, "temple"], [/^garde|capitaine|guetteur|mercenaire/i, "milice"], [/marchand|colporteur|tailleur|tanneur|potier|tisserand|boucher|boulanger/i, "marche"], [/batelier|passeur|pêcheur/i, "port"]];
/** Les étals du bourg : vrai si au moins un lieu de ce genre est ouvert. */
function etalsDe(b) { const e = {}; for (const l of b.lieux) for (const [re, k] of ETAB_PAR_MOT) if (re.test(l.nom)) e[k] = e[k] || !l.ferme; return e; }
async function versMarchand(b) {
  const F = marchand(); if (!F) return ui.notifications.warn("Activez le module Le Marchand (fl-marchand) pour y envoyer ce bourg.");
  const deja = F.lieuDepuis(sourceMarchand(b)); if (deja) { await suivreMarchand(b); return F.ouvrirLieu(deja); }
  const etals = { marche: true, ...etalsDe(b) }, etabs = Object.fromEntries(Object.entries(etals).filter(([, v]) => v));
  const marchands = habitantsDe(b.id).map((h) => ({ h, etab: METIERS.find(([re]) => re.test(h.metier))?.[1] })).filter((x) => x.etab && etabs[x.etab]).map(({ h, etab }) => ({ nom: h.nom, etab, attitude: "neutre" }));
  for (const g of b.gens ?? []) if (g.etab && etabs[g.etab] && !marchands.some((m) => m.nom === g.nom)) marchands.push({ nom: g.nom, etab: g.etab, attitude: "neutre" });
  const txt = [...b.problemes.filter((p) => !p.resolu).map((p) => p.texte), ...b.particularites].join(" "), pct = (id) => F.facteurs?.find?.(([k]) => k === id)?.[2] ?? 0;
  const facteurs = [[/famine|disette|récolte|siège|pénurie/i, "penurie"], [/étrangers? .{0,25}(mal vu|chass|refus|méfi|interdit)|(déteste|rejet|méfi).{0,20}étrangers?/i, "etrangers"]].filter(([re]) => re.test(txt)).map(([, id]) => ({ id, pct: pct(id) }));
  const taille = ["Avant-poste", "Hameau", "Village", "Ville"][Math.min(3, b.taille.i)];
  const id = await F.ajouterLieu({ nom: b.nom, taille, etabs, marchands, facteurs, source: sourceMarchand(b), notes: `Suivi dans Bourgs et habitants : ${b.taille.nom.toLowerCase()}, ${b.population} habitants. Un lieu qui ferme ou qui ouvre là-bas change aussi les étals ici.` });
  ui.notifications.info(`« ${b.nom} » ajouté au Marchand (${Object.keys(etabs).length} établissements). Vérifiez-le dans l'onglet Lieux.`);
  return F.ouvrirLieu(id);
}
/** Le bourg a changé : ses étals suivent dans Le Marchand, s'il y est. Les étals que vous avez ajoutés là-bas ne bougent pas. */
function suivreMarchand(b) { const F = marchand(), id = F?.lieuDepuis?.(sourceMarchand(b)); return id && F.majLieu ? F.majLieu(id, { etabs: etalsDe(b) }) : null; }

/* ------------------------------------------------------------------ rendu d'un bourg */
const nomNiveau = (t, i) => { const l = D().tables[t].lignes; return l[Math.max(0, Math.min(l.length - 1, i))]; };
const ligne = (cle, titre, corps, relance) => `<div class="flbg-ligne" data-k="l:${cle}"><div class="flbg-lib">${titre}${relance ? ` <a class="flbg-relancer" data-relancer="${relance}" title="Relancer"><i class="fa-solid fa-dice"></i></a>` : ""}</div><div class="flbg-val">${corps}</div></div>`;
const section = (titre, corps) => `<section class="flbg-section" data-k="s:${esc(titre)}"><h2>${esc(titre)}</h2>${corps}</section>`;
const niveau = (t, i) => { const l = nomNiveau(t, i); return `<td class="${i === 0 ? "flbg-bas" : ""}" title="${esc(l.texte ?? "")}">${esc(l.nom)}</td>`; };

function affaires(b, quoi, outils) {
  const l = b[quoi === "probleme" ? "problemes" : "situations"];
  if (!l.length) return `<span class="flbg-txt">Rien en ce moment.</span>`;
  return l.map((p) => `<div class="flbg-res flbg-affaire" data-k="${quoi}:${p.id}"><span class="${p.resolu ? "flbg-fait" : ""}">${esc(p.texte)}</span>${outils ? `<span class="flbg-outils">
    <a data-resoudre="${quoi}:${p.id}" title="${p.resolu ? "Remettre en cours" : "Marquer comme résolu"}"><i class="fa-solid ${p.resolu ? "fa-rotate-left" : "fa-check"}"></i></a>
    <a data-un="${quoi}:${p.id}" title="Relancer"><i class="fa-solid fa-dice"></i></a><a data-oter="${quoi}:${p.id}" title="Retirer"><i class="fa-solid fa-xmark"></i></a></span>` : p.resolu ? ` <span class="flbg-tag">résolu</span>` : ""}</div>`).join("");
}
function chroniqueHTML(b, n = 99) {
  return b.chronique.slice(0, n).map((c) => `<div class="flbg-chrono" data-k="c:${c.mois}"><b>Mois ${c.mois} : ${esc(c.nom)}</b> <span class="flbg-jet" title="${esc(c.vars.map(([t, v]) => `${t} ${M.signe(v)}`).join(" · "))}">3D6 : ${c.brut} ${c.mod ? `${M.signe(c.mod)} → ${c.total}` : ""}</span>
    ${c.rapport.length ? `<ul>${c.rapport.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : `<p class="flbg-txt">Rien ne change.</p>`}</div>`).join("");
}
function bourgHTML(b, outils = false) {
  const d = D(), r = (q) => (outils ? q : null), gens = habitantsDe(b.id);
  const tete = outils ? `<input type="text" class="flbg-nom" data-nom-bourg value="${esc(b.nom)}" title="Cliquez pour renommer" aria-label="Nom du bourg">` : `<h1>${esc(b.nom)}</h1>`;
  const present = [
    ligne("taille", "Taille", `<b>${esc(b.taille.nom)}</b>`, r("taille")),
    ligne("densite", "Population", `<b>${b.population} habitant${s_(b.population)}</b> — ${esc(b.densite.nom.toLowerCase())}`, r("densite")),
    ligne("etat", "État général", `<b>${esc(b.etat.nom)}</b>`, r("etat")),
    ligne("gouv", "Gouvernement", `<b>${esc(b.gouvernement.nom)}</b> — ${esc(b.gouvernement.texte)}`, r("gouvernement")),
    ligne("agit", "Autorité", outils ? `<label class="flbg-row" style="display:inline-flex">Agitateurs ou groupes qui contestent le chef : <input type="number" min="0" max="20" data-agitateurs value="${b.agitateurs}"></label>` : b.agitateurs ? `${b.agitateurs} agitateur${s_(b.agitateurs)} ou groupe${s_(b.agitateurs)} conteste${b.agitateurs > 1 ? "nt" : ""} le chef.` : "Personne ne conteste le chef."),
    ligne("part", "Particularité", b.particularites.map((p) => `<div class="flbg-res">${esc(p)}</div>`).join(""), r("particularites")),
  ].join("");
  const res = b.ressources.filter((x) => x.de > 0 || !x.jamais);
  const affairesHTML = ligne("prob", "Problèmes", affaires(b, "probleme", outils)) + ligne("situ", "Situations", affaires(b, "situation", outils))
    + (outils ? `<div class="flbg-buttons"><button type="button" class="flbg-small" data-act="plus-situation"><i class="fa-solid fa-plus"></i> Une situation</button><button type="button" class="flbg-small" data-act="plus-probleme"><i class="fa-solid fa-plus"></i> Un problème</button></div>` : "");
  const lieux = `<table class="flbg-lieux"><thead><tr><th>Lieu</th><th>Taille</th><th>État</th><th>Service</th><th>Rapport</th>${outils ? "<th></th>" : ""}</tr></thead><tbody>
    ${b.lieux.map((l) => `<tr class="${l.ferme ? "flbg-ferme" : ""}" data-k="lieu:${l.id}"><td>${esc(l.nom)}</td>${niveau("lieu_taille", l.taille)}${niveau("lieu_etat", l.etat)}${niveau("service", l.service)}${niveau("rentabilite", l.rentabilite)}${outils ? `<td class="flbg-outils"><a data-un="lieu:${l.id}" title="Relancer ce lieu"><i class="fa-solid fa-dice"></i></a><a data-fermer="${l.id}" title="${l.ferme ? "Rouvrir" : "Fermer"} ce lieu"><i class="fa-solid ${l.ferme ? "fa-door-open" : "fa-door-closed"}"></i></a><a data-oter="lieu:${l.id}" title="Retirer"><i class="fa-solid fa-xmark"></i></a></td>` : ""}</tr>`).join("")}</tbody></table>
    ${b.autres ? `<p class="flbg-hint flbg-center">Et ${b.autres} autre${s_(b.autres)} lieu${b.autres > 1 ? "x" : ""} sans histoire particulière.</p>` : ""}
    ${outils ? `<div class="flbg-buttons"><button type="button" class="flbg-small" data-act="plus-lieu"><i class="fa-solid fa-plus"></i> Un lieu</button><button type="button" class="flbg-small" data-relancer="lieux"><i class="fa-solid fa-dice"></i> Relancer tous les lieux</button></div>` : ""}`;
  const ressources = ligne("ress", "Matières premières", res.length ? res.map((x) => `<div class="flbg-res"><b>${esc(M.titreRessource(d, x.cle))}</b> ${x.de ? `<span class="flbg-jet">D${x.de}</span>` : `<span class="flbg-malus">épuisée</span>`}${outils ? ` <label style="cursor:pointer"><input type="checkbox" data-exploiter="${x.cle}" ${x.exploitee ? "checked" : ""}> exploitée</label>` : x.exploitee ? "" : ` <span class="flbg-txt">non exploitée</span>`}</div>`).join("") : `<span class="flbg-txt">Aucune dans l'hexagone.</span>`, r("ressources"));
  const histoire = `${ligne("age", "Ancienneté", `<b>${b.age.ans} an${s_(b.age.ans)}</b> — ${esc(b.age.nom)}`, r("age"))}${ligne("hist", "Ce qui s'est passé", b.histoire.map((h, i) => `<div class="flbg-res flbg-affaire" data-k="h:${i}"><span>${esc(h)}</span>${outils ? `<span class="flbg-outils"><a data-un="histoire:${i}" title="Relancer"><i class="fa-solid fa-dice"></i></a></span>` : ""}</div>`).join(""), r("histoire"))}`;
  // venus de Villages et comptoirs : un clic ouvre leur fiche là-bas
  const venus = (b.gens ?? []).map((g) => ligne(`v:${g.id}`, esc(g.role || g.metier), `${outils && globalThis.FLVillages?.fichePNJ ? `<a data-pnj-village="${esc(g.id)}" title="Ouvrir sa fiche"><b>${esc(g.nom)}</b></a>` : `<b>${esc(g.nom)}</b>`}${g.metier && g.metier !== g.role ? ` — ${esc(g.metier)}` : ""}`)).join("");
  const gensHTML = gens.length || venus || outils ? section("Habitants connus", venus + (gens.length ? gens.map((h) => ligne(`g:${h.id}`, esc(h.metier), `${outils ? `<a data-voir-habitant="${h.id}"><b>${esc(h.nom)}</b></a>` : `<b>${esc(h.nom)}</b>`} — ${esc(h.peuple.toLowerCase())}, ${esc(h.age.toLowerCase())}. <span class="flbg-txt">${esc(h.objectif)}</span>`)).join("") : venus ? "" : `<p class="flbg-hint flbg-center">Personne pour l'instant.</p>`)
    + (outils ? `<div class="flbg-buttons"><button type="button" class="flbg-small" data-act="plus-habitant"><i class="fa-solid fa-user-plus"></i> Un habitant</button></div>` : "")) : "";
  const chrono = b.chronique.length ? section("Chronique", chroniqueHTML(b)) : "";
  return `<div class="flbg-fiche"><header class="flbg-tete">${tete}<p class="flbg-soustitre">${esc(b.taille.nom)} · ${b.population} habitant${s_(b.population)}</p></header>
    ${outils ? moisHTML(b) : ""}${section("Le présent", present)}${section("Ce qui se trame", affairesHTML)}${section("L'histoire", histoire)}${section("Les lieux", ressources + lieux)}${gensHTML}${chrono}</div>`;
}
function moisHTML(b) {
  const n = retard(b), v = M.variables(b), t = v.reduce((s, [, x]) => s + x, 0);
  return `<div class="flbg-note" data-k="mois">${n ? `<p class="flbg-alerte">D'après le calendrier, ${n} mois ${n > 1 ? "ont" : "a"} passé depuis le dernier jet. <a data-act="rattraper">${n > 1 ? "Tout jouer" : "Le jouer"}</a> · <a data-act="recaler">Sans rien jouer</a></p>` : ""}
    <div class="flbg-mois"><button type="button" class="flbg-official" data-act="mois"><i class="fa-solid fa-hourglass-half"></i> Un mois passe</button>
    <span title="${esc(v.map(([a, x]) => `${a} ${M.signe(x)}`).join("\n"))}">3D6 ${t ? M.signe(t) : ""}</span>
    <label>Votre modificateur <input type="number" data-bonus min="-10" max="10" value="${app?.bonus ?? 0}"></label></div>
    <p class="flbg-hint flbg-center">${esc(v.map(([a, x]) => `${a} ${M.signe(x)}`).join(" · ") || "Aucun modificateur.")}</p></div>`;
}

/* ------------------------------------------------------------------ rendu d'un habitant */
function habitantHTML(h, outils = false) {
  const a = M.attributsDe(h), c = Object.entries(M.competencesDe(h)), b = bourgDe(h.bourg), r = (q) => (outils ? q : null);
  const lg = (k, t, v, q) => ligne(k, t, v, q).replace("data-relancer", "data-relancer-h");
  return `<div class="flbg-fiche"><header class="flbg-tete">${outils ? `<input type="text" class="flbg-nom" data-nom-habitant value="${esc(h.nom)}" title="Cliquez pour renommer" aria-label="Nom de l'habitant">` : `<h1>${esc(h.nom)}</h1>`}
    <p class="flbg-soustitre">${esc([h.metier, h.peuple, b?.nom].filter(Boolean).join(" · "))}</p></header>
    <div class="flbg-attrs">${M.ATTRIBUTS.map((k) => `<div class="flbg-attr ${a[k] > 6 ? "flbg-exception" : ""}"><b>${a[k]}</b><span>${k}</span></div>`).join("")}</div>
    ${outils ? `<p class="flbg-center"><a class="flbg-relancer" data-relancer-h="attributs"><i class="fa-solid fa-dice"></i> Relancer les attributs</a> · <a class="flbg-relancer" data-relancer-h="nom"><i class="fa-solid fa-dice"></i> Un autre nom</a></p>` : ""}
    ${lg("p", "Peuple", `<b>${esc(h.peuple)}</b>${h.bonusPeuple ? ` <span class="flbg-txt">${esc(h.bonusPeuple)} +1</span>` : ""}`, r("peuple"))}
    ${lg("a", "Âge", esc(h.age), r("age"))}
    ${lg("m", "Métier", `<b>${esc(h.metier)}</b> <span class="flbg-txt">${esc(h.bonusMetier)} +1</span>`, r("metier"))}
    ${lg("e", "Expérience", esc(h.experience.nom), r("experience"))}
    ${lg("c", "Compétences", c.length ? esc(c.map(([k, v]) => `${k} ${v}`).join(", ")) : "—")}
    ${outils ? lg("ac", "Une autre compétence", `<div class="flbg-row"><select data-comp aria-label="Compétence">${Object.keys(COMP).filter((k) => !h.comps.includes(k)).map((k) => `<option ${app?.comp === k ? "selected" : ""}>${k}</option>`).join("")}</select><button type="button" class="flbg-small" data-act="autre-comp"><i class="fa-solid fa-dice"></i> Lancer</button></div>`) : ""}
    ${lg("r", "Réputation", `${esc(h.reputation.nom)} <span class="flbg-jet">${h.reputation.valeur}</span>`, r("reputation"))}
    ${lg("o", "Objectif", `<span class="flbg-citation">${esc(h.objectif)}</span>`, r("objectif"))}
    ${lg("w", "Richesse", esc(h.richesse.nom), r("richesse"))}
    ${lg("q", "Équipement", `${esc(h.arme.nom)}${h.arme.bonus ? ` (bonus +${h.arme.bonus})` : ""} ; ${esc(h.armure.nom.toLowerCase())}${h.armure.des ? ` (protection ${h.armure.des})` : ""}`, r("equipement"))}</div>`;
}

/* ------------------------------------------------------------------ journal, chat, fiche de PNJ */
async function dossier(type) { return game.folders.find((f) => f.type === type && f.name === DOSSIER && !f.folder) ?? Folder.create({ name: DOSSIER, type }); }
async function journal(b) {
  const page = { name: b.nom, type: "text", title: { show: false, level: 1 }, text: { format: 1, content: bourgHTML(b) } };
  const deja = game.journal.find((j) => j.getFlag?.(MOD, "bourg") === b.id);
  if (deja) {
    const p = deja.pages.find((x) => x.getFlag?.(MOD, "fiche")); // jamais une page que vous auriez ajoutée
    await deja.update({ name: b.nom });
    if (p) await p.update({ name: b.nom, "text.content": page.text.content }); else await deja.createEmbeddedDocuments("JournalEntryPage", [{ ...page, flags: { [MOD]: { fiche: true } } }]);
    ui.notifications.info(`Journal « ${b.nom} » mis à jour. Vos autres pages n'ont pas bougé.`); deja.sheet?.render(true); return deja;
  }
  const j = await JournalEntry.create({ name: b.nom, folder: (await dossier("JournalEntry"))?.id, pages: [{ ...page, flags: { [MOD]: { fiche: true } } }], flags: { [MOD]: { bourg: b.id } } });
  ui.notifications.info(`Journal « ${b.nom} » créé dans le dossier « ${DOSSIER} ».`); j?.sheet?.render(true); return j;
}
const chat = (titre, html) => ChatMessage.create({ content: `<div class="flbg-chat"><h3>${esc(titre)}</h3>${html}</div>`, whisper: game.users.filter((u) => u.isGM).map((u) => u.id), speaker: { alias: "Bourgs et habitants" } });
const evenementHTML = (e) => `<ul>${e.morceaux.map((m) => `<li><i>${esc(m.titre)} :</i> <b>${esc(m.nom)}</b></li>`).join("")}</ul>`;

export function donneesActeur(h) {
  const a = M.attributsDe(h), b = bourgDe(h.bourg);
  const system = { subtype: { type: "npc" }, attribute: {}, skill: {}, bio: {
    kin: { value: h.peuple }, profession: { value: h.metier }, age: { value: 0 }, reputation: { value: h.reputation.valeur }, pride: { value: "" }, darkSecret: { value: "" }, face: { value: "" }, body: { value: "" }, clothing: { value: "" },
    note: { value: `<p><i>${esc(h.objectif)}</i></p><p><b>Âge :</b> ${esc(h.age)}. <b>Expérience :</b> ${esc(h.experience.nom)}. <b>Richesse :</b> ${esc(h.richesse.nom)}. <b>Réputation :</b> ${esc(h.reputation.nom)}.</p>${b ? `<p><b>Vit à :</b> ${esc(b.nom)}</p>` : ""}` } } };
  for (const [k, v] of Object.entries(a)) system.attribute[ATTR[k]] = { value: v, max: v };
  for (const [k, v] of Object.entries(M.competencesDe(h))) system.skill[COMP[k]] = { value: v };
  const items = [];
  if (h.arme.bonus) items.push({ name: h.arme.nom, type: "weapon", system: { category: "melee", bonus: { value: h.arme.bonus, max: h.arme.bonus }, damage: 1, grip: "1h", range: "arm" } });
  if (h.armure.des) items.push({ name: h.armure.nom, type: "armor", system: { bonus: { value: h.armure.des, max: h.armure.des }, part: "body" } });
  return { name: h.nom, type: "character", system, items, flags: { [MOD]: { habitant: h.id } }, prototypeToken: { name: h.nom, disposition: 0, actorLink: true } };
}
async function ficheActeur(h) {
  const deja = game.actors.find((x) => x.getFlag?.(MOD, "habitant") === h.id);
  if (deja) { deja.sheet?.render(true); return deja; }
  const acteur = await Actor.create({ ...donneesActeur(h), folder: (await dossier("Actor"))?.id }); acteur?.sheet?.render(true); return acteur;
}

/* ------------------------------------------------------------------ rendu sans clignotement (repris de fl-villages) */
function morphKey(n) { if (n.nodeType !== 1) return null; for (const a of ["data-k", "data-tab", "data-table"]) { const v = n.getAttribute(a); if (v != null) return `${n.tagName}|${a}|${v}`; } return null; }
const sameKind = (a, b) => a.nodeType === b.nodeType && (a.nodeType !== 1 || a.tagName === b.tagName);
function morphNode(from, to) {
  if (from.nodeType === 3 || from.nodeType === 8) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return; }
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  const actif = from === document.activeElement;
  if (from.tagName === "INPUT") {
    if (from.type === "checkbox") from.checked = to.hasAttribute("checked");
    else if (!actif) { const v = to.getAttribute("value") ?? ""; if (from.value !== v) from.value = v; }
    return;
  }
  morphChildren(from, to);
  if (from.tagName === "SELECT" && !actif) { const i = [...to.options].findIndex((o) => o.hasAttribute("selected")); from.selectedIndex = Math.max(0, i); }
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

/* ------------------------------------------------------------------ fenêtre */
const TABS = [["bourgs", "Bourgs"], ["habitants", "Habitants"], ["evenements", "Événements"], ["tables", "Tables"], ["aide", "Règles"]];
class BourgsApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: MOD, classes: [MOD], tag: "div", window: { title: "Bourgs et habitants", icon: "fa-solid fa-city", resizable: true }, position: { width: 1000, height: 780 } };
  tab = "bourgs"; bourg = null; habitant = null; table = "hist_cause"; essai = null; situation = null; evenement = null; q = ""; bonus = 0; comp = null; flash = null;
  saisie = { nom: "", taille: "", melanger: true }; saisieH = { peuple: "", metier: "", bourg: "" };

  async _renderHTML() {
    const nav = TABS.map(([id, l]) => `<a class="flbg-tab${this.tab === id ? " active" : ""}" data-tab="${id}"><span>${l}</span></a>`).join("");
    const q = this.tab === "tables" ? `<input type="search" class="flbg-search" data-q placeholder="Chercher dans les tables…" value="${esc(this.q)}">` : "";
    const corps = D() ? { bourgs: () => this.#bourgs(), habitants: () => this.#habitants(), evenements: () => this.#evenements(), tables: () => this.#tables(), aide: () => this.#aide() }[this.tab]() : `<div class="flbg-empty"><h2>Chargement…</h2></div>`;
    return `<nav class="flbg-nav">${nav}${q}</nav><section class="flbg-body">${corps}</section>`;
  }
  _replaceHTML(html, content) {
    const tpl = document.createElement("template"); tpl.innerHTML = html; const change = this._vu !== this.tab;
    if (change) content.replaceChildren(...tpl.content.childNodes); else morphChildren(content, tpl.content);
    if (change) content.querySelector(".flbg-body")?.classList.add("flbg-enter");
    if (this.haut) { content.querySelector(".flbg-detail")?.scrollTo?.(0, 0); this.haut = false; }
    if (this.flash) { const l = content.querySelector(`[data-k="${CSS.escape(this.flash)}"]`); if (l) { l.classList.remove("flbg-flash"); void l.offsetWidth; l.classList.add("flbg-flash"); } this.flash = null; }
    this._vu = this.tab;
  }
  _onRender() {
    const el = this.element; if (el.dataset.flbBound) return; el.dataset.flbBound = "1";
    el.addEventListener("click", (ev) => { this.#clic(ev).catch((e) => { console.error(e); ui.notifications.error("Bourgs et habitants : une erreur est survenue (voir la console F12)."); }); });
    el.addEventListener("change", (ev) => this.#change(ev));
    el.addEventListener("input", (ev) => { if (ev.target.matches("[data-q]")) { this.q = ev.target.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 200); } });
  }
  #split(gauche, detail, cle) { return `<div class="flbg-split"><div class="flbg-scroll flbg-gauche">${gauche}</div><div class="flbg-detail" data-k="d:${esc(cle)}">${detail}</div></div>`; }

  #bourgs() {
    const b = bourgDe(this.bourg), f = this.saisie;
    const gauche = `<div class="flbg-card flbg-form"><h3>Fonder un bourg</h3><div class="flbg-champs">
        <label>Nom<input type="text" data-form="nom" value="${esc(f.nom)}" placeholder="Au hasard"></label>
        <label>Taille<select data-form="taille"><option value="">Au hasard</option>${D().tables.taille.lignes.map((l, i) => `<option value="${i}" ${String(i) === f.taille ? "selected" : ""}>${esc(l.nom)}</option>`).join("")}</select></label></div>
      <label class="flbg-check" title="Coché : la cause et la conséquence sont tirées à part. Décoché : elles viennent de la même ligne de la table."><input type="checkbox" data-form="melanger" ${f.melanger ? "checked" : ""}> Mélanger causes et conséquences</label>
      <div class="flbg-buttons"><button type="button" class="flbg-official" data-act="fonder"><i class="fa-solid fa-dice"></i> Fonder</button></div></div>
      <ul class="flbg-liste">${ETAT.bourgs.map((x) => `<li class="${x.id === this.bourg ? "sel" : ""}" data-bourg="${x.id}" data-k="b:${x.id}"><b>${esc(x.nom)}</b><small>${esc(x.taille.nom)}, ${x.population} hab.${x.mois ? ` · mois ${x.mois}` : ""}${retard(x) ? ` · <span class="flbg-malus">à jour ?</span>` : ""}</small></li>`).join("")}</ul>`;
    const detail = b ? `<div class="flbg-buttons flbg-haut"><button type="button" class="flbg-small" data-act="journal"><i class="fa-solid fa-book"></i> ${game.journal?.find?.((j) => j.getFlag?.(MOD, "bourg") === b.id) ? "Mettre à jour le journal" : "En faire un journal"}</button>${marchand() ? `<button type="button" class="flbg-small" data-act="marchand"><i class="fa-solid fa-scale-balanced"></i> ${marchand().lieuDepuis(sourceMarchand(b)) ? "Ouvrir dans Le Marchand" : "Envoyer au Marchand"}</button>` : ""}<button type="button" class="flbg-small" data-act="supprimer-bourg"><i class="fa-solid fa-trash"></i> Supprimer</button></div>${bourgHTML(b, true)}`
      : `<div class="flbg-empty"><img class="flbg-raven" src="${ART}/ravens/raven4.webp" alt=""><h2>Aucun bourg ouvert</h2><p>Fondez un bourg, ou choisissez-en un dans la liste. Chaque bourg est gardé d'une séance à l'autre.</p></div>`;
    return this.#split(gauche, detail, `b:${this.bourg}`);
  }
  #habitants() {
    const h = ETAT.habitants.find((x) => x.id === this.habitant), f = this.saisieH, T = D().tables;
    const opt = (l, v) => `<option value="">Au hasard</option>${l.map((x, i) => `<option value="${i}" ${String(i) === v ? "selected" : ""}>${esc(x.nom)}</option>`).join("")}`;
    const bourgs = (v) => `<option value="">Aucun</option>${ETAT.bourgs.map((b) => `<option value="${b.id}" ${b.id === v ? "selected" : ""}>${esc(b.nom)}</option>`).join("")}`;
    const gauche = `<div class="flbg-card flbg-form"><h3>Un habitant</h3><div class="flbg-champs">
        <label>Métier<select data-formh="metier">${opt(T.metier.lignes, f.metier)}</select></label><label>Peuple<select data-formh="peuple">${opt(T.peuple.lignes, f.peuple)}</select></label><label>Bourg<select data-formh="bourg">${bourgs(f.bourg)}</select></label></div>
      <div class="flbg-buttons"><button type="button" class="flbg-official" data-act="habitant"><i class="fa-solid fa-dice"></i> Créer</button></div></div>
      <ul class="flbg-liste">${ETAT.habitants.map((x) => `<li class="${x.id === this.habitant ? "sel" : ""}" data-habitant="${x.id}" data-k="h:${x.id}"><b>${esc(x.nom)}</b><small>${esc(x.metier)}${bourgDe(x.bourg) ? `, ${esc(bourgDe(x.bourg).nom)}` : ""}</small></li>`).join("")}</ul>`;
    const detail = h ? `<div class="flbg-buttons flbg-haut"><button type="button" class="flbg-small" data-act="acteur"><i class="fa-solid fa-user"></i> Créer la fiche de PNJ</button><button type="button" class="flbg-small" data-act="supprimer-habitant"><i class="fa-solid fa-trash"></i> Supprimer</button></div>${habitantHTML(h, true)}
      <div class="flbg-ligne"><div class="flbg-lib">Vit à</div><div class="flbg-val"><select data-rattacher aria-label="Bourg">${bourgs(h.bourg)}</select></div></div>`
      : `<div class="flbg-empty"><img class="flbg-raven" src="${ART}/ravens/raven2.webp" alt=""><h2>Personne en vue</h2><p>Créez un habitant : peuple, métier, attributs, compétences, objectif et équipement.</p></div>`;
    return this.#split(gauche, detail, `h:${this.habitant}`);
  }
  #evenements() {
    const e = this.evenement, s = this.situation, b = bourgDe(this.bourg);
    return `<div class="flbg-scroll"><div class="flbg-aide"><div class="flbg-card"><h3>Une situation</h3><p class="flbg-hint flbg-center">Une graine d'aventure, connue de tous ou encore cachée.</p>
        ${s ? `<p class="flbg-grande">${esc(s.texte)}</p>` : ""}<div class="flbg-buttons"><button type="button" class="flbg-official" data-act="situation"><i class="fa-solid fa-dice"></i> Tirer une situation</button>
        ${s ? `<button type="button" data-act="chat-situation"><i class="fa-solid fa-comment"></i> Dans le chat (MJ)</button>${b ? `<button type="button" data-act="donner-situation"><i class="fa-solid fa-plus"></i> Ajouter à ${esc(b.nom)}</button>` : ""}` : ""}</div></div>
      <div class="flbg-card"><h3>Un événement</h3><p class="flbg-hint flbg-center">Quatre morceaux à relier, dans l'ordre que vous voulez. Il tombe sur les personnages sans qu'ils le cherchent.</p>
        ${e ? `<div class="flbg-morceaux">${e.morceaux.map((m) => `<div class="flbg-morceau"><i>${esc(m.titre)}</i><b>${esc(m.nom)}</b></div>`).join("")}</div>` : ""}
        <div class="flbg-buttons"><button type="button" class="flbg-official" data-act="evenement"><i class="fa-solid fa-dice"></i> Tirer un événement</button>${e ? `<button type="button" data-act="chat-evenement"><i class="fa-solid fa-comment"></i> Dans le chat (MJ)</button>` : ""}</div></div></div></div>`;
  }
  #tables() {
    const T = D().tables, q = norm(this.q.trim());
    const ids = Object.keys(T).filter((id) => !q || norm(T[id].titre).includes(q) || T[id].lignes.some((l) => norm(`${l.nom ?? ""} ${l.texte ?? ""}`).includes(q)));
    const groupes = [...new Set(ids.map((id) => T[id].groupe))];
    const gauche = (groupes.map((g) => `<h4>${esc(g)}</h4><ul class="flbg-liste">${ids.filter((id) => T[id].groupe === g).map((id) => `<li class="${id === this.table ? "sel" : ""}" data-table="${id}"><span>${esc(T[id].titre)}</span></li>`).join("")}</ul>`).join("")) || `<p class="flbg-hint">Aucune table ne contient ce mot.</p>`;
    const t = T[this.table], effet = (l) => [l.pop && `population ${(l.pop.startsWith("-") ? l.pop.replace("-", "−") : `+${l.pop}`).toUpperCase()}`, l.probleme && "un nouveau problème", l.situation && "une situation devient un problème", l.lieux && (l.lieux === "1" ? "1 nouveau lieu" : `${l.lieux.toUpperCase()} nouveaux lieux`), l.mieux && (l.mieux === "1" ? "1 lieu s'améliore" : `${l.mieux.toUpperCase()} lieux s'améliorent`), l.pire && (l.pire === "1" ? "1 lieu se dégrade" : `${l.pire.toUpperCase()} lieux se dégradent`), l.etat && `état général ${M.signe(l.etat)}`, l.suivant && `${M.signe(l.suivant)} au prochain jet`].filter(Boolean).join(" ; ");
    const COLS = { texte: "", mod: "modificateur", ans: "années", evts: "événements", lieux: "lieux", valeur: "valeur", reputation: "réputation", attribut: "+1 en", bonus: "+1 en", arme: "arme +", armure: "", protection: "protection" };
    const det = (l) => this.table === "vicissitude" ? effet(l) || "rien ne change" : this.table === "densite" ? T.taille.lignes.map((x, i) => `${x.nom} : ${M.bornes(l[`p${i}`]).join(" à ")}`).join(" ; ") : l.double ? "deux problèmes au lieu d'un"
      : [...Object.entries(COLS).filter(([k]) => l[k] != null && l[k] !== "").map(([k, n]) => `${n ? `${n} ` : ""}${typeof l[k] === "string" && /\dd|d\d/.test(l[k]) ? l[k].toUpperCase().replace("*", " × ") : k === "mod" ? M.signe(l[k]) : l[k]}`), l.c1 && `${l.c1}, ${l.c2}, ${l.c3}`].filter(Boolean).join(" · ");
    const plage = (l) => (l.de == null ? "" : l.de < -50 ? `${l.a} ou −` : l.a > 90 && this.table === "vicissitude" ? `${l.de} ou +` : l.de === l.a ? l.de : `${l.de}-${l.a}`);
    const lisible = (x) => esc(x ?? "").replace(/\{(\w+)\}/g, (_, k) => `<i>${/d\d/.test(k) ? k.toUpperCase() : esc((T[k]?.titre ?? k).toLowerCase())}</i>`);
    const detail = `<h2>${esc(t.titre)}</h2><p class="flbg-sub">${t.des === "hasard" ? "tirage à parts égales" : t.des.toUpperCase().replace("+", " + modificateur")}${t.source ? ` · ${esc(t.source)}` : ""}</p>${t.note ? `<p class="flbg-hint">${esc(t.note)}</p>` : ""}
      <div class="flbg-buttons"><button type="button" class="flbg-official" data-act="lancer"><i class="fa-solid fa-dice"></i> Lancer cette table</button></div>
      ${this.essai?.table === this.table ? `<div class="flbg-essai" data-k="e:${this.essai.id}"><b>${esc(this.essai.nom)}</b>${this.essai.jet != null ? `<span class="flbg-jet">${this.essai.jet}</span>` : ""}<div class="flbg-txt">${esc(this.essai.detail)}</div></div>` : ""}
      <table class="flbg-table"><tbody>${t.lignes.map((l) => `<tr><td class="flbg-plage">${plage(l)}</td><td>${l.nom === "*" ? "Une de plus : relancez deux fois." : lisible(l.nom ?? (l.table ? T[l.table].titre : ""))}${det(l) ? `<div class="flbg-txt">${esc(det(l))}</div>` : ""}</td></tr>`).join("")}</tbody></table>`;
    this._det = det;
    return this.#split(gauche, detail, `t:${this.table}`);
  }
  #aide() {
    const d = D();
    return `<div class="flbg-scroll"><div class="flbg-card flbg-aide flbg-regles">${d.regles.map((r) => `<h3>${esc(r.titre)}</h3>${r.html}`).join("")}
      <h4>Le module</h4><p>Un bourg s'enregistre tout seul à chaque changement. <b>En faire un journal</b> le range à la mise en page du jeu ; recommencez plus tard pour mettre la page à jour. Avec Le Temps des Contrées, les mois passés sont signalés et se jouent d'un clic, ici ou dans la Maison. <b>Envoyer au Marchand</b> y ouvre ses boutiques ; quand un lieu ferme ou ouvre ici, les étals suivent. Dans Villages et comptoirs, « Le faire vivre » envoie un village ici.</p>
      <p>Tables utilisées : <b>${esc(d.nom)}</b>. ${LIVRE ? "Le réglage du module permet de passer des tables du livre aux tables maison." : ""} Les noms de bourgs et d'habitants sont inventés.</p><p class="flbg-hint">Raccourci : Alt+G (⌥G). Idée de départ : Towns &amp; Villagers, de Xiphos Games Studio, un supplément en anglais pour Forbidden Lands.</p></div></div>`;
  }

  async #clic(ev) {
    const a = ev.target.closest("[data-tab],[data-act],[data-relancer],[data-relancer-h],[data-un],[data-oter],[data-resoudre],[data-fermer],[data-voir-habitant],[data-pnj-village],[data-bourg],[data-habitant],[data-table]"); if (!a || !D()) return;
    const x = a.dataset, d = D(), b = bourgDe(this.bourg), h = ETAT.habitants.find((y) => y.id === this.habitant);
    const fini = (flash = null) => { this.flash = flash; garder(); return this.render(); };
    if (x.tab) { this.tab = x.tab; return this.render(); }
    if (x.bourg) { this.bourg = x.bourg; this.haut = true; return this.render(); }
    if (x.habitant || x.voirHabitant) { this.habitant = x.habitant ?? x.voirHabitant; this.tab = "habitants"; return this.render(); }
    if (x.pnjVillage) return globalThis.FLVillages?.fichePNJ?.(x.pnjVillage);
    if (x.table) { this.table = x.table; this.essai = null; return this.render(); }
    if (x.relancer && b) { M.relancer(d, b, x.relancer); return fini(`l:${{ gouvernement: "gouv", particularites: "part", ressources: "ress", histoire: "hist" }[x.relancer] ?? x.relancer}`); }
    if (x.relancerH && h) { M.relancerHabitant(d, h, x.relancerH); return fini(); }
    if (x.un && b) { const [q, id] = x.un.split(":"); M.relancerUn(d, b, q, q === "histoire" ? Number(id) : id); return fini(); }
    if (x.oter && b) { const [q, id] = x.oter.split(":"), k = { probleme: "problemes", situation: "situations", lieu: "lieux" }[q]; b[k] = b[k].filter((y) => y.id !== id); return fini(); }
    if (x.resoudre && b) { const [q, id] = x.resoudre.split(":"), p = b[q === "probleme" ? "problemes" : "situations"].find((y) => y.id === id); if (p) p.resolu = !p.resolu; return fini(); }
    if (x.fermer && b) { const l = b.lieux.find((y) => y.id === x.fermer); if (l) l.ferme = !l.ferme; suivreMarchand(b); return fini(); }
    const nombre = (v) => (v === "" ? null : Number(v));
    switch (x.act) {
      case "fonder": { const n = M.creerBourg(d, { ...this.saisie, taille: nombre(this.saisie.taille) }); n.jour = moisActuel(); ETAT.bourgs.unshift(n); this.bourg = n.id; this.saisie.nom = ""; this.haut = true; return fini(); }
      case "habitant": case "plus-habitant": {
        const o = x.act === "habitant" ? { peuple: nombre(this.saisieH.peuple), metier: nombre(this.saisieH.metier), bourg: this.saisieH.bourg || null } : { bourg: b?.id };
        const n = M.creerHabitant(d, o); ETAT.habitants.unshift(n); this.habitant = n.id; if (x.act === "habitant") this.haut = true; return fini(`l:g:${n.id}`);
      }
      case "plus-situation": if (b) b.situations.push(M.creerSituation(d, b.melanger)); return fini();
      case "plus-probleme": if (b) b.problemes.push(...M.creerProblemes(d, b.melanger)); return fini();
      case "plus-lieu": if (b) b.lieux.push(M.creerLieu(d, b)); return fini();
      case "mois": {
        if (!b) return; const e = M.passerMois(d, b, this.bonus); this.bonus = 0;
        if (b.jour != null) b.jour++; else b.jour = moisActuel();
        suivreMarchand(b); fini(); return chat(`${b.nom} : ${e.nom}`, moisHTML_(e));
      }
      case "rattraper": return b && jouerRetard(b.id);
      case "recaler": return b && recaler(b.id);
      case "marchand": return b && versMarchand(b);
      case "journal": if (b) { await journal(b); this.render(); } return;
      case "acteur": return h && ficheActeur(h);
      case "autre-comp": { if (!h) return; const c = this.element.querySelector("[data-comp]")?.value; if (!c) return; this.comp = c; const l = M.autreCompetence(d, h, c); ui.notifications.info(`${c} : ${l.nom.toLowerCase()} (${l.valeur}).`); return fini("l:c"); }
      case "supprimer-bourg": {
        if (!b || !(await foundry.applications.api.DialogV2.confirm({ window: { title: "Supprimer le bourg" }, content: `<p>Supprimer <b>${esc(b.nom)}</b> et toute sa chronique ? Le journal, s'il existe, reste en place ; ses habitants aussi.</p>` }))) return;
        ETAT.bourgs = ETAT.bourgs.filter((y) => y !== b); for (const y of habitantsDe(b.id)) y.bourg = null; this.bourg = null; return fini();
      }
      case "supprimer-habitant": {
        if (!h || !(await foundry.applications.api.DialogV2.confirm({ window: { title: "Supprimer l'habitant" }, content: `<p>Supprimer <b>${esc(h.nom)}</b> ? Sa fiche de PNJ, si elle existe, reste en place.</p>` }))) return;
        ETAT.habitants = ETAT.habitants.filter((y) => y !== h); this.habitant = null; return fini();
      }
      case "situation": this.situation = M.creerSituation(d, this.saisie.melanger); return this.render();
      case "evenement": this.evenement = M.creerEvenement(d); return this.render();
      case "chat-situation": return chat("Une situation", `<p>${esc(this.situation.texte)}</p>`);
      case "chat-evenement": return chat("Un événement", evenementHTML(this.evenement));
      case "donner-situation": if (b && this.situation && !b.situations.some((y) => y.id === this.situation.id)) { b.situations.push({ ...this.situation }); garder(); } return ui.notifications.info(`Situation ajoutée à ${b.nom}.`);
      case "lancer": { const r = M.tirer(d, this.table), l = r.l; this.essai = { id: M.nouvelId(), table: this.table, jet: r.jet, nom: l.nom === "*" ? "Une de plus : relancez deux fois." : M.remplir(d, l.nom ?? (l.table ? d.tables[l.table].titre : l.double ? "Problème supplémentaire" : "")), detail: this._det?.(l) ?? "" }; return this.render(); }
    }
  }
  #change(ev) {
    const el = ev.target, x = el.dataset, b = bourgDe(this.bourg), h = ETAT.habitants.find((y) => y.id === this.habitant);
    if (x.form) this.saisie[x.form] = el.type === "checkbox" ? el.checked : el.value;
    else if (x.formh) this.saisieH[x.formh] = el.value;
    else if ("bonus" in x) this.bonus = Number(el.value) || 0;
    else if ("comp" in x) this.comp = el.value;
    else if ("nomBourg" in x && b) { b.nom = el.value.trim() || b.nom; garder(); this.render(); }
    else if ("nomHabitant" in x && h) { h.nom = el.value.trim() || h.nom; garder(); this.render(); }
    else if ("agitateurs" in x && b) { b.agitateurs = Math.max(0, Math.floor(Number(el.value)) || 0); garder(); this.render(); }
    else if (x.exploiter && b) { const r = b.ressources.find((y) => y.cle === x.exploiter); if (r) r.exploitee = el.checked; garder(); }
    else if ("rattacher" in x && h) { h.bourg = el.value || null; garder(); this.render(); }
  }
}

/* ------------------------------------------------------------------ journaux créés avant la version 1.1 */
/** Chaque module a maintenant ses propres noms de styles (ils se mélangeaient avec ceux d'autres modules) : on les corrige une fois dans nos journaux. */
async function moderniser() {
  if (!game.users.activeGM?.isSelf) return;
  for (const j of game.journal) {
    if (!j.flags?.[MOD]) continue;
    const maj = j.pages.filter((p) => /\bflb-[a-z]/.test(p.text?.content ?? "")).map((p) => ({ _id: p.id, "text.content": p.text.content.replace(/\bflb-(?=[a-z])/g, "flbg-") }));
    if (maj.length) await j.updateEmbeddedDocuments("JournalEntryPage", maj).catch((e) => console.warn(`${MOD} | journal non mis à jour`, j.name, e));
  }
}

/* ------------------------------------------------------------------ ouverture, réglages, boutons */
let app = null;
function open() {
  if (!game.user.isGM) return ui.notifications.warn("Les bourgs sont réservés au MJ.");
  app ??= new BourgsApp(); return app.render({ force: true });
}
Hooks.once("init", () => {
  game.settings.register(MOD, "etat", { scope: "world", config: false, type: Object, default: {},
    onChange: (v, o, qui) => { if (game.user.isGM && qui && qui !== game.user.id) { lireEtat(); if (app?.rendered) app.render(); } } }); // un second MJ a changé quelque chose
  game.settings.register(MOD, "source", { name: "Tables utilisées", hint: "Les tables du module privé, quand il est activé, ou toujours les tables maison.", scope: "world", config: true, type: String, choices: { auto: "Module privé s'il est activé", maison: "Toujours les tables maison" }, default: "auto", onChange: () => app?.rendered && app.render() });
  game.keybindings.register(MOD, "open", { name: "Ouvrir Bourgs et habitants", editable: [{ key: "KeyG", modifiers: ["Alt"] }], restricted: true, onDown: () => { open(); return true; } });
});
Hooks.once("ready", async () => {
  globalThis.FLBourgs = { open, bourgs: () => foundry.utils.deepClone(ETAT.bourgs), habitants: () => foundry.utils.deepClone(ETAT.habitants),
    /** Pour la Maison : ce que le calendrier demande de jouer. */
    aJouer: () => (D() ? ETAT.bourgs.filter(retard).map((b) => ({ id: b.id, nom: b.nom, quoi: `${retard(b)} mois` })) : []), jouer: jouerRetard, recaler,
    /** Pour Villages et comptoirs : le bourg né d'un village, et de quoi en créer un. */
    depuis: (origine) => ETAT.bourgs.find((b) => b.origine === origine)?.id ?? null,
    accueillir: (v) => { if (!game.user.isGM || !D()) return null; const b = M.depuisVillage(D(), v); b.jour = moisActuel(); ETAT.bourgs.unshift(b); garder(); return b.id; },
    ouvrirBourg: (id) => { open(); app.tab = "bourgs"; app.bourg = id; app.haut = true; return app.render(); } };
  if (!game.user.isGM) return;
  lireEtat(); await charger(); if (app?.rendered) app.render();
  await moderniser();
  // un bourg créé avant l'arrivée du calendrier commence son suivi aujourd'hui
  const m = moisActuel(); if (m != null && game.users.activeGM?.isSelf && ETAT.bourgs.some((b) => b.jour == null)) { for (const b of ETAT.bourgs) b.jour ??= m; garder(); }
});
Hooks.on("updateWorldTime", () => { if (app?.rendered) app.render(); });
Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const notes = controls.notes ?? controls.journal; if (!notes?.tools) return;
  notes.tools[MOD] = { name: MOD, title: "Bourgs et habitants (Alt/⌥+G)", icon: "fa-solid fa-city", button: true, onChange: () => open(), order: 102 };
});
