// Forbidden Lands – Batailles et sièges : le moteur.
// Aucune dépendance à Foundry : l'état de la bataille est un objet simple, et chaque fonction le modifie et raconte ce qui s'est passé.

export const TYPES = {
  infanterie: { nom: "Infanterie", seuil: 20, cout: 5, vivres: 1, taille: 2 },
  tirailleurs: { nom: "Tirailleurs", seuil: 20, cout: 5, vivres: 1, taille: 2 },
  cavalerie: { nom: "Cavalerie", seuil: 5, cout: 25, vivres: 2, taille: 3 },
  monstre: { nom: "Monstres", seuil: 1, cout: 0, vivres: 20, taille: 4 }
};
export const TAILLES = { 1: "Petits (gobelins, halfelins)", 2: "Taille humaine", 3: "Montés", 4: "Monstrueux" };
export const PEUPLES = { humain: "Humains", rouille: "Frères du Rouillé", nain: "Nains", elfe: "Elfes", orque: "Orques", gobelin: "Gobelins", halfelin: "Halfelins", demon: "Démons ou Difformes", bete: "Bêtes", autre: "Autres" };
/** ordre : 0 frappe en premier, 1 normal, 2 frappe en second. */
export const MELEE = {
  mains: { nom: "Mains nues", ordre: 2, cout: 0 },
  courte: { nom: "Arme naturelle ou courte", ordre: 2, cout: 0 },
  une: { nom: "Arme à une main", ordre: 1, cout: 0 },
  deux: { nom: "Arme à deux mains", ordre: 1, deuxMains: true, cout: 10 },
  hast: { nom: "Arme d'hast", ordre: 0, deuxMains: true, cout: 5 }
};
export const TIR = {
  leger: { nom: "Arc court ou fronde", portee: 1, bonus: 0, cout: 5 },
  long: { nom: "Arc long", portee: 2, bonus: 0, cout: 10 },
  arbalete: { nom: "Arbalète", portee: 1, bonus: 1, cout: 10 }
};
export const COUT_JET = 5;
export const BOUCLIERS = {
  petit: { nom: "Petit bouclier", base: 1, contre: { projectile: 2 }, moral: 0, cout: 0 },
  grand: { nom: "Grand bouclier", base: 2, contre: { jet: 3, projectile: 4 }, moral: 1, cout: 5 }
};
export const ARMURES = {
  cuir: { nom: "Armure de cuir", base: 2, contre: {}, moral: 1, cout: 5 },
  mailles: { nom: "Cotte de mailles", base: 4, contre: { projectile: 2, hast: 2, contondant: 1, jet: 1 }, moral: 2, cout: 10 },
  plates: { nom: "Armure de plates", base: 6, contre: {}, moral: 4, cout: 25, lent: 1 }
};
export const ENGINS = {
  belier: { nom: "Bélier", siege: 3, jours: 7 },
  tour: { nom: "Tour de siège", siege: 6, jours: 30 },
  catapulte: { nom: "Catapulte", attaque: 4, jours: 14 },
  trebuchet: { nom: "Trébuchet", attaque: 8, jours: 60 },
  tunnel: { nom: "Tunnel", jours: 0 }
};

let hasard = (n) => 1 + Math.floor(Math.random() * n);
/** Pour les essais : remplace le tirage des dés. */
export const fixerHasard = (f) => { hasard = f ?? ((n) => 1 + Math.floor(Math.random() * n)); };
export const de = (n) => hasard(n);
export const lancer = (n, faces = 6) => Array.from({ length: Math.max(0, n) }, () => hasard(faces));
/** Réussites d'un dé, D6 ou dé d'artefact. */
export const reussites = (v) => v < 6 ? 0 : v < 8 ? 1 : v < 10 ? 2 : v < 12 ? 3 : 4;
const somme = (l) => l.reduce((s, x) => s + x, 0);
const compte = (l) => somme(l.map(reussites));
const id = () => Math.random().toString(36).slice(2, 10);
const s = (n, mot, pl = `${mot}s`) => `${n} ${Math.abs(n) > 1 ? pl : mot}`;

/* ------------------------------------------------------------------ état */
export function nouvelEtat() {
  return { version: 1, mode: "champ", tour: 0, camps: [{ nom: "Notre armée", vivres: 0, malades: 0 }, { nom: "L'ennemi", vivres: 0, malades: 0 }],
    sections: ["Aile gauche", "Centre", "Aile droite"].map((nom) => nouvelleSection(nom)), troupes: [],
    siege: { tour: false, donjon: false, premier: true, murs: 1, douves: false, herse: false, egout: false, puits: false }, engins: [], epuisement: 0, jour: 0, journal: [] };
}
export const nouvelleSection = (nom, des = 1) => ({ id: id(), nom, approche: 0, cle: "", contact: false, mur: { des, max: des, ouvert: false, pris: false } });
export function nouvelleTroupe(camp, base = {}) {
  const t = { id: id(), camp, nom: "Troupe", type: "infanterie", effectif: 0, peuple: "humain", contre: [], taille: null, melee: "une", tir: "", jet: 0, bouclier: "", armure: "", contondant: false,
    entrainee: false, demoniaque: false, ferveur: false, survie: false, manoeuvre: "", commandant: 0, general: 0, cavalier: 0, charge: false, pj: null,
    moral: 0, faim: 0, privee: false, marche: false, fatigue: false, tirContact: false, mobilite: true, soutien: false, coup: 0, cible: "", section: 0, ligne: 0, jetsFaits: 0, fuyards: [], detruite: false, cout: null, ...structuredClone(base) };
  t.id = id(); t.camp = camp;
  t.moral = base.moral ?? moralDepart(t);
  return t;
}
export const moralDepart = (t) => (BOUCLIERS[t.bouclier]?.moral ?? 0) + (ARMURES[t.armure]?.moral ?? 0) + (Number(t.commandant) || 0);
/** Combien de combattants pour un dé de base. Les défenseurs à pied d'une place forte comptent double. */
export const seuil = (e, t) => e.mode === "siege" && t.camp === 1 && ["infanterie", "tirailleurs"].includes(t.type) ? 10 : TYPES[t.type].seuil;
export const desBase = (e, t) => t.detruite ? 0 : Math.min(5, Math.floor(t.effectif / seuil(e, t)));
export const maximum = (e, t) => 5 * seuil(e, t);
export const taille = (t) => Number(t.taille) || TYPES[t.type].taille;
export const coutJour = (t) => t.cout ?? TYPES[t.type].cout + MELEE[t.melee].cout + (TIR[t.tir]?.cout ?? 0) + COUT_JET * t.jet + (BOUCLIERS[t.bouclier]?.cout ?? 0) + (ARMURES[t.armure]?.cout ?? 0);

export const enLigne = (e, camp, i) => e.troupes.filter((t) => t.camp === camp && t.section === i && !t.detruite && desBase(e, t) > 0).sort((a, b) => a.ligne - b.ligne);
export const front = (e, camp, i) => enLigne(e, camp, i)[0] ?? null;
export const estAuFront = (e, t) => t.section >= 0 && front(e, t.camp, t.section)?.id === t.id;
/** Le mur protège encore les défenseurs de cette section ? */
export const murTient = (e, i) => e.mode === "siege" && !!e.sections[i] && !e.sections[i].mur.ouvert && !e.sections[i].mur.pris;
/** Cavaliers et tirailleurs ne peuvent rien contre un mur. */
export const bloqueeParMur = (e, t, i) => t.camp === 0 && murTient(e, i) && ["cavalerie", "tirailleurs"].includes(t.type);

/* ------------------------------------------------------------------ armes et dés */
/** L'arme tenue une fois au contact. */
export function armeContact(t) {
  if (t.tir && (t.tirContact || t.melee === "mains")) return { genre: "tir", ...TIR[t.tir], ordre: 2, deuxMains: true };
  return { genre: "melee", cle: t.melee, ...MELEE[t.melee] };
}
const mobile = (t) => t.type === "cavalerie" && t.mobilite;
const demoralisee = (t) => armeContact(t).genre === "tir" && !mobile(t);
function bonusArme(t, ennemi, phase) {
  if (phase === "jet") return ennemi.type === "cavalerie" ? [{ nom: "armes de jet contre cavalerie", n: 1 }] : [];
  const a = phase === "tir" ? { genre: "tir", ...TIR[t.tir] } : armeContact(t);
  if (a.genre === "tir") return a.bonus ? [{ nom: "arbalète", n: a.bonus }] : [];
  if (a.cle === "courte" && ennemi.melee === "hast" && armeContact(ennemi).cle === "hast") return [{ nom: "arme courte contre arme d'hast", n: 2 }];
  if (a.cle === "deux" && ["infanterie", "tirailleurs"].includes(ennemi.type)) return [{ nom: "arme à deux mains contre des gens à pied", n: 1 }];
  if (a.cle === "hast" && ennemi.type === "cavalerie") return [{ nom: "arme d'hast contre cavalerie", n: 2 }];
  return [];
}
/** Tout ce qui donne des dés à une troupe contre cet ennemi. */
export function composer(e, t, ennemi, { phase = "contact", i = t.section, flanc = false } = {}) {
  const base = desBase(e, t), av = [], put = (nom, n = 1, pos = false) => { if (n) av.push({ nom, n, pos }); };
  const aPied = t.type === "infanterie" || (t.type === "tirailleurs" && phase === "contact" && armeContact(t).genre === "melee");
  if (t.entrainee) put("bien entraînée");
  if (aPied && ["nain", "orque"].includes(t.peuple)) put(t.peuple === "nain" ? "infanterie naine" : "infanterie orque");
  if (t.type === "infanterie" && t.demoniaque) put("démons ou Difformes", 2);
  if (t.type === "tirailleurs" && t.peuple === "elfe") put("tirailleurs elfes", 2);
  if (t.ferveur || (ennemi && t.contre?.includes(ennemi.peuple))) put("ferveur");
  if (t.survie) put("lutte pour sa survie");
  if (t.commandant >= 3) put("grand commandant");
  if (ennemi && taille(t) > taille(ennemi)) put("plus grands que l'ennemi", 1, true);
  if (t.manoeuvre === "revers") put("attaque à revers", 2, true); else if (t.manoeuvre === "flanc" || flanc) put("attaque de flanc", 1, true);
  if (e.mode === "siege" && t.camp === 1) {
    if (murTient(e, i) && e.sections[i].mur.des) put("murs", e.sections[i].mur.des);
    if (e.siege.tour) put("tour de garde");
    if (e.siege.donjon) put("maître-tour");
  }
  const speciaux = [];
  // Chef des cavaliers, rang 2 : taille et position deviennent un dé d'artefact, hors limite.
  const pos = somme(av.filter((x) => x.pos).map((x) => x.n));
  let liste = av;
  if (t.type === "cavalerie" && t.cavalier >= 2 && pos >= 2) { liste = av.filter((x) => !x.pos); speciaux.push({ nom: "Chef des cavaliers", faces: Math.min(12, 4 + 2 * pos) }); }
  if (t.general >= 2) speciaux.push({ nom: "Général", faces: 8 });
  if (phase === "contact" && t.type === "cavalerie" && t.charge && t.cavalier >= 1 && t.moral > 0) speciaux.push({ nom: "charge", faces: t.cavalier >= 3 ? 10 : 8 });
  const heros = t.pj && !t.pj.etat ? 1 : 0;
  if (heros) liste = [...liste, { nom: t.pj.nom || "personnage important", n: 1 }];
  const total = somme(liste.map((x) => x.n)), avantage = Math.min(total, base);
  const libres = [...(ennemi ? bonusArme(t, ennemi, phase) : [])];
  if (ennemi?.faim > 0) libres.push({ nom: "ennemi affamé", n: 2 });
  if (t.coup) libres.push({ nom: "élan du moment", n: t.coup });
  return { base, liste, total, avantage, heros: heros && avantage > 0 ? 1 : 0, libres, libre: somme(libres.map((x) => x.n)), speciaux };
}
/** Dés de protection contre un genre d'attaque ("projectile", "jet", "hast", "contondant" ou ""). */
export function protection(t, genre = "", { bouclier = true } = {}) {
  const v = (p) => p ? p.contre[genre] ?? p.base : 0;
  return v(ARMURES[t.armure]) + (bouclier && !armeContact(t).deuxMains ? v(BOUCLIERS[t.bouclier]) : 0);
}
const genreAttaque = (t, phase) => {
  if (phase === "tir") return "projectile"; if (phase === "jet") return "jet";
  const a = armeContact(t); return a.genre === "tir" ? "projectile" : a.cle === "hast" ? "hast" : t.contondant ? "contondant" : "";
};
/** À partir de quel résultat un dé de base fait vaciller la troupe (1, jusqu'à 4 si elle est à bout). */
export const seuilPeur = (t) => Math.min(4, 1 + (t.faim > 0 ? 1 : 0) + (t.marche ? 1 : 0) + (t.fatigue ? 1 : 0));

/* ------------------------------------------------------------------ jets */
function jetAvantage(e, t, ennemi, opt) {
  const c = composer(e, t, ennemi, opt);
  const heros = c.heros ? hasard(Number(t.pj.de) || 6) : null;
  const n = Math.max(0, c.avantage - c.heros + c.libre);
  const av = lancer(n), sp = c.speciaux.map((x) => ({ ...x, v: hasard(x.faces) }));
  return { c, heros, av, sp, total: compte(av) + (heros ? reussites(heros) : 0) + compte(sp.map((x) => x.v)) };
}
const fiche = (t, a, base, extra = {}) => ({ nom: t.nom, camp: t.camp, base: base ?? [], av: a?.av ?? [], heros: a?.heros ?? null, sp: a?.sp ?? [], ...extra });

/** La troupe encaisse : protection, pertes, moral. */
function encaisser(e, t, degats, genre, r, { absorbe = 0 } = {}) {
  let d = Math.max(0, degats - absorbe);
  if (!degats) return 0;
  const prot = lancer(protection(t, genre)), bloque = Math.min(d, compte(prot));
  if (prot.length) r.jets.push({ nom: t.nom, camp: t.camp, prot });
  d = Math.min(d - bloque, desBase(e, t));
  if (bloque) r.lignes.push(`${t.nom} : l'armure arrête ${s(bloque, "dégât")}.`);
  if (!d) return 0;
  const n = seuil(e, t) * d;
  t.effectif = Math.max(0, t.effectif - n); t.moral = Math.max(0, t.moral - d);
  r.lignes.push(`${t.nom} : ${s(n, "combattant")} hors de combat.`);
  if (!desBase(e, t)) detruire(t, r, "pertes");
  return d;
}
function detruire(t, r, cause) {
  if (t.detruite) return; t.detruite = true;
  r.lignes.push(cause === "fuite" ? `${t.nom} : la troupe est en déroute et quitte le front.` : `${t.nom} : la troupe est anéantie.`);
  if (t.pj && t.pj.etat !== "mort") {
    if (cause === "fuite") { if (!t.pj.etat) { t.pj.arriere = true; r.lignes.push(`${t.pj.nom || "Le personnage"} recule avec les derniers fuyards et pourra tenter de les rallier.`); } }
    else { t.pj.etat = "brise"; r.lignes.push(`${t.pj.nom || "Le personnage"} est Brisé et subit une blessure critique : capturé ou achevé, selon l'ennemi.`); }
  }
}
/** Les dés de base qui flanchent : un point de moral chacun, sinon un dé s'enfuit. */
function flancher(e, t, base, r, { sansMoral = false, sansRetraite = false } = {}) {
  if (t.detruite) return;
  const max = seuilPeur(t); let n = base.filter((v) => v <= max).length; if (!n) return;
  if (!sansMoral) { const k = Math.min(n, t.moral); t.moral -= k; n -= k; if (k) r.lignes.push(`${t.nom} : la troupe vacille mais tient (moral ${t.moral}).`); }
  n = Math.min(n, desBase(e, t)); if (!n) return;
  const h = n * seuil(e, t); t.effectif = Math.max(0, t.effectif - h);
  if (sansRetraite) r.lignes.push(`${t.nom} : ${h} paniquent sur le mur, sans retraite possible, et y restent.`);
  else { t.fuyards.push({ tour: e.tour, des: n, hommes: h }); r.lignes.push(`${t.nom} : ${s(h, "fuyard")}.`); }
  if (!desBase(e, t)) detruire(t, r, sansRetraite ? "pertes" : "fuite");
}
/** Le dé du personnage important : 1, il est blessé ; déjà Brisé, 1 et il est achevé. */
function sortHeros(t, a, r) {
  if (!t.pj || t.pj.etat === "mort") return;
  const nom = t.pj.nom || "Le personnage important";
  if (t.pj.etat === "brise") {
    const v = hasard(6); if (v === 1) { t.pj.etat = "mort"; r.lignes.push(`${nom}, à terre, est achevé par l'ennemi.`); }
    else r.lignes.push(`${nom} est à terre et tente de s'en sortir (${v}).`);
    return;
  }
  if (a?.heros !== 1) return;
  const l = lancer(t.pj.force), d = l.filter((v) => v <= 2).length;
  t.pj.force = Math.max(0, t.pj.force - d);
  r.lignes.push(d ? `${nom} est blessé : ${s(d, "point")} de Force (dés : ${l.join(", ")}).` : `${nom} est pris à partie mais s'en tire indemne.`);
  if (d && !t.pj.force) { t.pj.etat = "brise"; r.lignes.push(`${nom} est Brisé !`); }
}

/* ------------------------------------------------------------------ un échange */
/** Une attaque sans riposte : armes de jet, tir, flanc. */
function frapper(e, a, b, r, { phase, i, flanc = false, moralRisque = false, annule = true, peril = null }) {
  const ja = jetAvantage(e, a, b, { phase, i, flanc }), jb = annule ? jetAvantage(e, b, a, { phase: "contact", i }) : null;
  const base = lancer(desBase(e, a));
  r.jets.push(fiche(a, ja, base)); if (jb) r.jets.push(fiche(b, jb, [], { annule: true }));
  const d = compte(base) + Math.max(0, ja.total - (jb?.total ?? 0));
  if (peril) {
    const uns = [...base, ...ja.av, ...(ja.heros ? [ja.heros] : [])].filter((v) => v === 1).length;
    if (uns) { r.lignes.push(`${a.nom} : des traits retombent sur les alliés, ${peril.nom} (${s(uns, "dégât")}).`); encaisser(e, peril, uns, "projectile", r); }
  }
  r.lignes.push(`${a.nom} → ${b.nom} : ${d ? s(d, "dégât") : "aucun dégât"}.`);
  encaisser(e, b, d, genreAttaque(a, phase), r);
  if (moralRisque) flancher(e, a, base, r, { sansMoral: phase === "contact" && demoralisee(a) });
  if (phase === "contact") sortHeros(a, ja, r);
}
/** Deux troupes de tireurs qui se répondent. */
function duelDeTir(e, a, b, r, i) {
  const ja = jetAvantage(e, a, b, { phase: "tir", i }), jb = jetAvantage(e, b, a, { phase: "tir", i });
  const da = lancer(desBase(e, a)), db = lancer(desBase(e, b)), net = ja.total - jb.total;
  r.jets.push(fiche(a, ja, da), fiche(b, jb, db));
  const surB = compte(da) + Math.max(0, net), surA = compte(db) + Math.max(0, -net);
  r.lignes.push(`Échange de traits. ${a.nom} : ${s(surB, "dégât")}. ${b.nom} : ${s(surA, "dégât")}.`);
  encaisser(e, b, surB, "projectile", r); encaisser(e, a, surA, "projectile", r);
  flancher(e, a, da, r); flancher(e, b, db, r);
}
/** L'ordre des coups d'une troupe au contact : 0, 1 ou 2. */
export function ordre(e, t, i) {
  if (t.second) return 2;
  if (t.camp === 1 && murTient(e, i) && !t.sansPremier && (e.siege.premier || e.sections[i].mur.des > 0)) return 0;
  const a = armeContact(t); return a.genre === "tir" && mobile(t) ? 1 : a.ordre;
}
/** Le choc : les deux troupes se battent. */
function choc(e, a, b, r, i) {
  const mur = e.sections[i].mur, tenait = murTient(e, i), oa = ordre(e, a, i), ob = ordre(e, b, i);
  const ja = jetAvantage(e, a, b, { i }), jb = jetAvantage(e, b, a, { i }), net = ja.total - jb.total;
  for (const t of [a, b]) if (t.charge && t.cavalier >= 1 && t.type === "cavalerie" && t.moral > 0) { t.moral -= 1; t.charge = false; r.lignes.push(`${t.nom} : la charge !`); }
  // Bélier et tour d'assaut : leurs dés n'abîment que le mur, mais leurs 1 prennent les coups à la place des assaillants.
  let absorbe = 0; const engins = tenait ? e.engins.filter((g) => ["belier", "tour"].includes(g.type) && g.section === i && !g.jours && !g.detruit) : [];
  for (const g of engins) {
    const n = Math.max(0, g.des - (e.siege.douves ? 2 : 0) - (g.type === "belier" && e.siege.herse ? 1 : 0)), l = lancer(n);
    r.jets.push({ nom: ENGINS[g.type].nom, camp: 0, siege: l }); g._uns = l.filter((v) => v === 1).length; g._ok = compte(l); absorbe += g._uns;
  }
  const da0 = [], db0 = [];
  const coups = (t, j, contre, avant, arr) => { const l = lancer(desBase(e, t)); arr.push(...l); r.jets.push(fiche(t, j, l)); return compte(l) + Math.max(0, avant); };
  const surA = (d) => {
    let k = Math.min(absorbe, d); absorbe -= k; const pris = k;
    for (const g of engins) { const x = Math.min(k, g._uns); g.des -= x; g._uns -= x; k -= x; if (x) r.lignes.push(`${ENGINS[g.type].nom} : encaisse ${s(x, "dégât")}${g.des <= 0 ? ", l'engin est détruit" : ""}.`); if (g.des <= 0) g.detruit = true; }
    encaisser(e, a, d, genreAttaque(b, "contact"), r, { absorbe: pris });
  };
  const dire = (t, u, d) => r.lignes.push(`${t.nom} → ${u.nom} : ${d ? s(d, "dégât") : "aucun dégât"}.`);
  if (oa === ob) {
    const x = coups(a, ja, b, net, da0), y = coups(b, jb, a, -net, db0); dire(a, b, x); dire(b, a, y);
    encaisser(e, b, x, genreAttaque(a, "contact"), r); surA(y);
  } else if (oa < ob) {
    r.lignes.push(`En premier : ${a.nom}.`);
    const x = coups(a, ja, b, net, da0); dire(a, b, x); encaisser(e, b, x, genreAttaque(a, "contact"), r);
    if (!b.detruite) { const y = coups(b, jb, a, -net, db0); dire(b, a, y); surA(y); }
  } else {
    r.lignes.push(`En premier${tenait ? ", à l'abri du mur" : ""} : ${b.nom}.`);
    const y = coups(b, jb, a, -net, db0); dire(b, a, y); surA(y);
    if (!a.detruite) { const x = coups(a, ja, b, net, da0); dire(a, b, x); encaisser(e, b, x, genreAttaque(a, "contact"), r); }
  }
  const surMur = e.mode === "siege" && mur.pris && !mur.ouvert;
  flancher(e, a, da0, r, { sansMoral: demoralisee(a), sansRetraite: surMur }); flancher(e, b, db0, r, { sansMoral: demoralisee(b), sansRetraite: surMur });
  sortHeros(a, ja, r); sortHeros(b, jb, r);
  const ra = compte(da0) + ja.total, rb = compte(db0) + jb.total;
  for (const [t, x, y] of [[a, ra, rb], [b, rb, ra]]) if (t.type === "cavalerie" && armeContact(t).genre === "tir" && !t.detruite) {
    if (y > x && t.mobilite) { t.mobilite = false; r.lignes.push(`${t.nom} : rattrapés, les cavaliers perdent leur avantage de mobilité.`); }
    else if (x > y && !t.mobilite) { t.mobilite = true; r.lignes.push(`${t.nom} : les cavaliers reprennent leurs distances.`); }
  }
  for (const g of engins) { if (!g.detruit && g._ok && !mur.ouvert) entamer(mur, g._ok, r, e.sections[i].nom); delete g._ok; delete g._uns; }
  if (tenait && !mur.ouvert && a.type === "infanterie" && !a.detruite && ra > rb) { mur.pris = true; r.lignes.push(`${a.nom} : la troupe prend pied sur le mur, il ne protège plus les défenseurs ici.`); }
}
function entamer(mur, n, r, nom) {
  mur.des = Math.max(0, mur.des - n);
  if (!mur.des) { mur.ouvert = true; r.lignes.push(`Brèche ! ${nom} : le passage est ouvert, cavaliers et tireurs peuvent entrer.`); }
  else r.lignes.push(`${nom} : le mur est entamé (il lui reste ${s(mur.des, "dé")}).`);
}

/* ------------------------------------------------------------------ le tour de bataille */
/** Tours de tir avant le contact, quand ces deux troupes marchent l'une vers l'autre. */
const portee = (t, ennemi) => t?.tir ? TIR[t.tir].portee + (ARMURES[ennemi.armure]?.lent ?? 0) : 0;
export function problemes(e) {
  const l = [];
  for (const t of e.troupes) if (t.section >= 0 && !t.detruite && t.effectif > maximum(e, t)) l.push(`${t.nom} : ${t.effectif} combattants pour un maximum de ${maximum(e, t)}. Scindez la troupe.`);
  for (const c of [0, 1]) if (!e.sections.some((_, i) => front(e, c, i))) l.push(`Aucune troupe en ligne pour « ${e.camps[c].nom} ».`);
  return l;
}
export function jouerTour(e) {
  const pb = problemes(e); if (pb.length) return { erreur: pb };
  e.tour += 1; const rapport = { tour: e.tour, blocs: [] };
  const bloc = (titre) => { const r = { titre, lignes: [], jets: [] }; rapport.blocs.push(r); return r; };
  const duels = e.sections.map((_, i) => [front(e, 0, i), front(e, 1, i)]);
  e.sections.forEach((sec, i) => {
    const [a, b] = duels[i]; if (!a || !b) { sec.cle = ""; sec.contact = false; sec.approche = 0; return; }
    const r = bloc(sec.nom), cle = `${a.id}|${b.id}`;
    if (sec.cle !== cle) { sec.cle = cle; sec.contact = false; sec.approche = Math.max(bloqueeParMur(e, a, i) ? 0 : portee(a, b), portee(b, a)); }
    if (bloqueeParMur(e, a, i)) {
      r.lignes.push(`${a.nom} : cavaliers et tirailleurs ne peuvent rien contre le mur.`);
      if (b.tir) frapper(e, b, a, r, { phase: "tir", i });
      return;
    }
    if (sec.approche > 0) {
      const ta = portee(a, b) >= sec.approche, tb = portee(b, a) >= sec.approche; sec.approche -= 1;
      if (ta && tb) duelDeTir(e, a, b, r, i); else if (ta) frapper(e, a, b, r, { phase: "tir", i }); else frapper(e, b, a, r, { phase: "tir", i });
      return;
    }
    if (!sec.contact) {
      sec.contact = true;
      for (const [x, y] of [[a, b], [b, a]]) if (x.jet > x.jetsFaits && !x.detruite && !y.detruite) { x.jetsFaits += 1; r.lignes.push(`${x.nom} : une volée d'armes de jet avant le choc.`); frapper(e, x, y, r, { phase: "jet", i }); }
    }
    if (!a.detruite && !b.detruite) choc(e, a, b, r, i);
  });
  // Les troupes sans adversaire en face se rabattent sur la section la plus proche.
  duels.forEach(([a, b], i) => {
    const t = a && !b ? a : b && !a ? b : null; if (!t || t.detruite) return;
    if (t.camp === 0 && murTient(e, i)) {
      const r = bloc(e.sections[i].nom);
      if (bloqueeParMur(e, t, i)) return void r.lignes.push(`${t.nom} : personne ne défend ce mur, mais cavaliers et tirailleurs ne l'escaladent pas.`);
      e.sections[i].mur.pris = true; return void r.lignes.push(`${t.nom} : personne ne défend ce mur, la troupe l'escalade sans combattre.`);
    }
    const k = viser(e, t, i, duels); if (k == null) return;
    const r = bloc(`${e.sections[i].nom}, sur le flanc`);
    if (bloqueeParMur(e, t, k)) return void r.lignes.push(`${t.nom} : impossible d'atteindre l'ennemi, le mur tient encore de ce côté.`);
    frapper(e, t, duels[k][1 - t.camp], r, { phase: "contact", i: k, flanc: true, moralRisque: true, annule: false });
  });
  // Les tireurs de seconde ligne à qui l'on a ordonné de tirer dans la mêlée.
  for (const t of e.troupes) if (t.soutien && t.tir && !t.detruite && t.section >= 0 && !estAuFront(e, t) && desBase(e, t)) {
    const [a, b] = duels[t.section], ami = t.camp ? b : a, ennemi = t.camp ? a : b;
    if (!ami || !ennemi || ennemi.detruite || !e.sections[t.section].contact || bloqueeParMur(e, t, t.section)) continue;
    frapper(e, t, ennemi, bloc(`${e.sections[t.section].nom}, tir dans la mêlée`), { phase: "tir", i: t.section, annule: false, peril: t.manoeuvre || ami.detruite ? null : ami });
  }
  // Fin du tour.
  const fin = { titre: "Fin du tour", lignes: [], jets: [] };
  for (const t of e.troupes) {
    t.coup = 0; t.second = false; t.sansPremier = false;
    const partis = t.fuyards.filter((f) => e.tour >= f.tour + 2); if (!partis.length) continue;
    t.fuyards = t.fuyards.filter((f) => !partis.includes(f)); fin.lignes.push(`${t.nom} : ${s(somme(partis.map((f) => f.hommes)), "fuyard")} perdus pour de bon.`);
  }
  for (const c of [0, 1]) if (!e.sections.some((_, i) => front(e, c, i))) fin.lignes.push(`Plus aucune troupe en ligne pour « ${e.camps[c].nom} ». Le terrain revient à « ${e.camps[1 - c].nom} ».`);
  if (fin.lignes.length) rapport.blocs.push(fin);
  e.journal.unshift(rapport); e.journal = e.journal.slice(0, 12);
  return rapport;
}
function viser(e, t, i, duels) {
  const l = e.sections.map((_, k) => k).filter((k) => duels[k][1 - t.camp] && !duels[k][1 - t.camp].detruite);
  if (t.cible !== "" && t.cible != null && l.includes(Number(t.cible))) return Number(t.cible);
  return l.sort((x, y) => Math.abs(x - i) - Math.abs(y - i) || duels[x][1 - t.camp].effectif - duels[y][1 - t.camp].effectif)[0] ?? null;
}

/* ------------------------------------------------------------------ ordres */
/** Rallier : chaque réussite ramène un dé de fuyards à l'arrière, chaque 1 en perd un. */
export function rallier(e, t, ok, uns) {
  const r = { titre: "Ralliement", lignes: [], jets: [] };
  const prendre = () => { const f = t.fuyards[0]; if (!f) return 0; const h = Math.round(f.hommes / f.des); f.des -= 1; f.hommes -= h; if (f.des <= 0) t.fuyards.shift(); return h; };
  let h = 0, p = 0;
  for (let k = 0; k < ok; k++) h += prendre();
  for (let k = 0; k < uns; k++) p += prendre();
  if (h) {
    let u = e.troupes.find((x) => x.origine === t.id && !x.detruite && !estAuFront(e, x) && x.effectif + h <= maximum(e, x));
    if (u) u.effectif += h;
    else { u = nouvelleTroupe(t.camp, { ...t, nom: `${t.nom} (ralliés)`, effectif: h, section: -1, ligne: 0, moral: 0, fuyards: [], pj: null, commandant: 0, general: 0, cavalier: 0, detruite: false }); u.origine = t.id; e.troupes.push(u); }
    r.lignes.push(`${t.nom} : ${s(h, "combattant")} de retour à l'arrière, prêts à servir.`);
  }
  if (p) r.lignes.push(`${t.nom} : ${s(p, "combattant")} perdus pour de bon.`);
  if (!h && !p) r.lignes.push(`${t.nom} : personne n'écoute, les fuyards courent toujours.`);
  return r;
}
/** Mort aux lâches : un dé de fuyards exécuté, et le reste de l'armée serre les rangs. */
export function executer(e, t) {
  const f = t.fuyards[0]; if (!f) return null; const h = Math.round(f.hommes / f.des);
  f.des -= 1; f.hommes -= h; if (f.des <= 0) t.fuyards.shift();
  for (const u of e.troupes) if (u.camp === t.camp && u.id !== t.id && !u.detruite) u.moral += 1;
  return { titre: "Mort aux lâches", lignes: [`${t.nom} : ${s(h, "fuyard")} exécutés. Toutes les autres troupes gagnent 1 point de moral.`], jets: [] };
}
/** Jet de moral imposé par un événement : seuls les 1 comptent. */
export function jetMoral(e, t) {
  const r = { titre: "Jet de moral", lignes: [], jets: [] }, l = lancer(desBase(e, t)); r.jets.push(fiche(t, null, l)); flancher(e, t, l, r);
  if (!r.lignes.length) r.lignes.push(`${t.nom} : la troupe tient bon.`); return r;
}
export function placer(e, t, section, devant = false) {
  t.section = section; if (section < 0) return;
  const l = e.troupes.filter((x) => x.camp === t.camp && x.section === section && x.id !== t.id).sort((a, b) => a.ligne - b.ligne);
  devant ? l.unshift(t) : l.push(t); l.forEach((x, k) => { x.ligne = k; });
}
export function scinder(e, t) {
  const max = maximum(e, t), reste = t.effectif > max ? t.effectif - max : Math.floor(t.effectif / 2); if (reste < 1) return;
  t.effectif -= reste; const u = nouvelleTroupe(t.camp, { ...t, effectif: reste, moral: t.moral, pj: null, commandant: 0, general: 0, cavalier: 0, fuyards: [] });
  u.nom = `${t.nom.replace(/ \(\d+\)$/, "")} (${e.troupes.filter((x) => x.camp === t.camp && x.nom.startsWith(t.nom.replace(/ \(\d+\)$/, ""))).length + 1})`;
  e.troupes.push(u); placer(e, u, t.section);
}

/** En siège, les défenseurs à pied forment des troupes de 50 : on scinde celles qui dépassent. Rend le nombre de troupes touchées. */
export function ajuster(e) {
  let n = 0; for (const t of [...e.troupes]) { if (t.detruite || t.effectif <= maximum(e, t)) continue; n++; let u = t, k = 0; while (u && u.effectif > maximum(e, u) && k++ < 50) { scinder(e, u); u = e.troupes.at(-1); } }
  return n;
}

/* ------------------------------------------------------------------ siège, jour après jour */
export const nouvelEngin = (type, section = 0) => ({ id: id(), type, section, jours: ENGINS[type].jours, des: ENGINS[type].siege ?? ENGINS[type].attaque ?? 0, ingenieur: true, rang: 1, detruit: false, troupe: "", ...(type === "tunnel" ? tunnel() : {}) });
function tunnel() { const d = lancer(2); return { but: somme(d), stabilite: Math.max(...d), avance: 0 }; }
export const joursEngin = (type, rang) => rang >= 2 ? Math.ceil(ENGINS[type].jours * .8) : ENGINS[type].jours;
export const desEngin = (g) => { const n = g.des + (g.rang >= 3 ? 1 : 0); return g.ingenieur ? n : Math.floor(n / 4); };
/** Un jour de siège : on construit, on creuse, on bombarde. */
export function jourDeSiege(e) {
  const r = { titre: "Jour de siège", lignes: [], jets: [] };
  for (const g of e.engins) {
    if (g.detruit) continue; const nom = ENGINS[g.type].nom, sec = e.sections[g.section] ?? e.sections[0];
    if (g.type === "tunnel") {
      const t = e.troupes.find((x) => x.id === g.troupe && !x.detruite);
      if (!g.ingenieur || !t) { r.lignes.push(`Tunnel : il faut un ingénieur et une troupe pour creuser.`); continue; }
      const l = lancer(desBase(e, t)); r.jets.push(fiche(t, null, l)); g.avance += compte(l); g.stabilite -= l.filter((v) => v === 1).length;
      if (g.stabilite <= 0) { g.detruit = true; r.lignes.push(`Le tunnel s'effondre sur la troupe qui creusait : ${t.nom}.`); t.effectif = 0; detruire(t, r, "pertes"); }
      else if (g.avance >= g.but) { g.detruit = true; g.fini = true; sec.mur.ouvert = true; r.lignes.push(`Le tunnel est percé : ${sec.nom} est ouverte.`); }
      else r.lignes.push(`Tunnel : ${g.avance} sur ${g.but}, stabilité ${g.stabilite}.`);
      continue;
    }
    if (g.jours > 0) { if (!g.ingenieur) { r.lignes.push(`${nom} : pas d'ingénieur, le chantier est arrêté.`); continue; } g.jours -= 1; r.lignes.push(g.jours ? `${nom} : encore ${s(g.jours, "jour")} de travail.` : `${nom} : l'engin est prêt.`); continue; }
    if (ENGINS[g.type].attaque) {
      if (sec.mur.ouvert) continue;
      const l = lancer(desEngin(g)); r.jets.push({ nom, camp: 0, siege: l }); const n = compte(l);
      if (n) entamer(sec.mur, n, r, sec.nom); else r.lignes.push(`${nom} : les pierres manquent ${sec.nom}.`);
    }
  }
  if (!r.lignes.length) r.lignes.push("Rien ne bouge autour des murs."); return r;
}
/** Réparer de nuit : les dés de base des défenseurs, dix au plus, tant que le mur tient encore. */
export function reparer(e, i, des) {
  const m = e.sections[i].mur, r = { titre: `Réparations, ${e.sections[i].nom}`, lignes: [], jets: [] };
  if (m.ouvert || !m.des) { r.lignes.push("Trop tard : la brèche est ouverte."); return r; }
  if (m.des >= m.max) { r.lignes.push("Ce mur est intact."); return r; }
  const l = lancer(Math.min(10, des)); r.jets.push({ nom: "Défenseurs", camp: 1, base: l }); const n = Math.min(m.max - m.des, compte(l)); m.des += n;
  r.lignes.push(n ? `${s(n, "dé")} de mur réparé${n > 1 ? "s" : ""}, pour ${80 * n} pièces de cuivre (ou autant de pierre).` : "Les réparations n'avancent pas cette nuit."); return r;
}

/* ------------------------------------------------------------------ campagne */
export const vivresJour = (t) => t.detruite ? 0 : t.effectif * TYPES[t.type].vivres;
export const bilan = (e, camp) => { const l = e.troupes.filter((t) => t.camp === camp && !t.detruite); return { hommes: somme(l.map((t) => t.effectif)), vivres: somme(l.filter((t) => !t.privee).map(vivresJour)), solde: somme(l.map((t) => t.effectif * coutJour(t))) }; };
/** Un jour passe : on nourrit l'armée, et les troupes privées de vivres désertent ou meurent. */
export function jourDeVivres(e, camp) {
  const r = { titre: `Un jour de vivres, ${e.camps[camp].nom}`, lignes: [], jets: [] }, b = bilan(e, camp);
  if (b.vivres > e.camps[camp].vivres) return { erreur: [`Il manque ${b.vivres - e.camps[camp].vivres} vivres : choisissez les troupes à priver.`] };
  e.camps[camp].vivres -= b.vivres; r.lignes.push(`${b.vivres} vivres consommés, il en reste ${e.camps[camp].vivres}.`);
  for (const t of e.troupes) {
    if (t.camp !== camp || t.detruite) continue;
    if (!t.privee) { t.faim = 0; continue; }
    t.faim += 1; const l = lancer(desBase(e, t)); r.jets.push(fiche(t, null, l));
    const partis = l.filter((v) => v === 1).length, morts = l.filter((v) => v !== 1 && v + t.faim >= 10).length, k = seuil(e, t);
    t.effectif = Math.max(0, t.effectif - (partis + morts) * k);
    r.lignes.push(`${t.nom}, sans manger depuis ${s(t.faim, "jour")} : ${partis || morts ? `${partis * k} déserteurs, ${morts * k} morts` : "elle tient"}.`);
    if (!desBase(e, t)) detruire(t, r, "pertes");
  }
  return r;
}
export function fourrager(e, camp, ids) {
  const r = { titre: `Fourrage, ${e.camps[camp].nom}`, lignes: [], jets: [] }; let total = 0;
  for (const t of e.troupes.filter((x) => ids.includes(x.id) && x.camp === camp && !x.detruite)) {
    const l = lancer(desBase(e, t) * (t.type === "tirailleurs" ? 2 : 1)); r.jets.push(fiche(t, null, l)); total += 10 * somme(l.map((v) => Math.max(0, v - e.epuisement)));
  }
  e.camps[camp].vivres += total; e.epuisement += 1;
  r.lignes.push(`${total} vivres ramassés en un Quart de jour. L'hexagone s'épuise : −${e.epuisement} par dé au prochain fourrage.`); return r;
}
/** Fin de semaine : la maladie rôde. */
export function semaine(e, camp) {
  const c = e.camps[camp], r = { titre: `Maladie, ${c.nom}`, lignes: [], jets: [] }, assiege = e.mode === "siege" && camp === 1 && !e.siege.egout;
  if (!c.malades) {
    const l = lancer(Math.ceil(bilan(e, camp).hommes / 100)); r.jets.push({ nom: "Contagion", camp, base: l }); c.malades = l.filter((v) => v === 1).length;
    if (!c.malades) { r.lignes.push("Aucune maladie ne se déclare."); return r; }
    if (assiege) c.malades *= 2; r.lignes.push(`Une maladie se déclare (${s(c.malades, "dé")} de maladie).`);
  }
  const l = lancer(c.malades); r.jets.push({ nom: "Dés de maladie", camp, base: l });
  let morts = 10 * l.filter((v) => v === 1).length; const six = l.filter((v) => v === 6).length;
  c.malades = l.filter((v) => v === 1).length + 2 * six; if (six && assiege) c.malades *= 2;
  if (morts) r.lignes.push(`La maladie emporte ${morts} combattants.`);
  while (morts > 0) { const t = e.troupes.filter((x) => x.camp === camp && !x.detruite && x.type !== "monstre" && x.effectif).sort((a, b) => b.effectif - a.effectif)[0]; if (!t) break; const n = Math.min(10, morts, t.effectif); t.effectif -= n; morts -= n; if (!desBase(e, t)) detruire(t, r, "pertes"); }
  r.lignes.push(c.malades ? `Elle continue : ${s(c.malades, "dé")} de maladie la semaine prochaine.` : "La maladie recule et disparaît."); return r;
}
