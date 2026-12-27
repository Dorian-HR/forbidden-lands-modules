/**
 * Recettes d'animations pour Forbidden Lands.
 *
 * FX : catalogue des effets, avec un nom français (c'est ce nom qui s'affiche dans Foundry).
 *      « fl.… » = effets créés pour ce module (dossier assets/), le reste vient du pack d'animations installé.
 * Une recette = une liste d'étapes jouées dans l'ordre ; la première est l'effet principal.
 *
 * Étape : { kind, fx, scale, below, delay, wait }
 *  kind : "self" (lanceur) · "area" (grande zone autour du lanceur) · "target" (sur chaque cible)
 *         "beam" (rayon du lanceur vers la cible) · "beamback" (de la cible vers le lanceur)
 *         "orb" (projectile qui vole jusqu'à la cible) · "melee" · "projectile"
 *  wait : l'étape suivante attend la fin de celle-ci (en ms, négatif = un peu avant la fin)
 *  delay : retard de l'étape (ms) ; below : sous les jetons
 */

/* -------------------------------------------- */
/*  Catalogue des effets                        */
/* -------------------------------------------- */

export const FX = {};
const fx = (group, entries) => {
  for (const [id, label, file] of entries) FX[`${group}.${id}`] = { group, label, file };
};

fx("Feu", [
  ["incantation", "Feu – mains en flammes", "jb2a.cast_generic.fire.01.orange"],
  ["trait", "Feu – trait de feu", "jb2a.fire_bolt.orange"],
  ["rayon", "Feu – rayons brûlants", "jb2a.scorching_ray.01.orange"],
  ["boule", "Feu – boule de feu (trajet)", "jb2a.fireball.beam.orange"],
  ["explosion", "Feu – explosion", "jb2a.fireball.explosion.orange"],
  ["impact", "Feu – impact", "jb2a.impact.fire.01.orange"],
  ["flammes", "Feu – la cible brûle", "jb2a.flames.04.complete.orange"],
  ["anneau", "Feu – anneau de feu", "jb2a.fire_ring.900px.red"],
  ["eruption", "Feu – colonne de feu", "jb2a.eruption.orange.01"],
  ["sol", "Feu – sol calciné", "jb2a.scorched_earth.black"],
  ["sol2", "Feu – sol calciné (petit)", "jb2a.scorched_earth.02.black"],
  ["bouclier", "Feu – bouclier de flammes (dessus)", "jb2a.shield_themed.above.fire.01.orange"],
  ["bouclier_dessous", "Feu – bouclier de flammes (dessous)", "jb2a.shield_themed.below.fire.01.orange"],
  ["souffle", "Feu – souffle en ligne", "jb2a.breath_weapons.fire.line.orange"],
  ["souffle_cone", "Feu – souffle en cône", "jb2a.breath_weapons.fire.cone.orange.01"],
  ["epee", "Feu – lame enflammée", "jb2a.melee_attack.03.magical_greatsword.01.orange"]
]);
fx("Glace", [
  ["incantation", "Glace – aura de froid (aspire)", "jb2a.aura_themed.01.inward.complete.cold.01.blue"],
  ["aura", "Glace – aura de froid (rayonne)", "jb2a.aura_themed.01.outward.complete.cold.01.blue"],
  ["trait", "Glace – rayon de givre", "jb2a.ray_of_frost.blue"],
  ["eclat", "Glace – éclat de glace", "jb2a.spell_projectile.ice_shard.blue"],
  ["boule", "Glace – boule de neige", "jb2a.snowball_toss.white.01"],
  ["impact", "Glace – impact gelé", "jb2a.impact.frost.white.01"],
  ["pics", "Glace – pics de glace", "jb2a.ice_spikes.radial.burst.white"],
  ["sol", "Glace – sol gelé", "jb2a.impact.ground_crack.frost.01.white"],
  ["bouclier", "Glace – bouclier de glace", "jb2a.shield_themed.above.ice.01.blue"],
  ["tempete", "Glace – tempête de grésil", "jb2a.sleet_storm.blue"],
  ["souffle", "Glace – souffle glacé", "jb2a.breath_weapons.cold.cone.blue"],
  ["cone", "Glace – cône de froid", "jb2a.cone_of_cold.blue"]
]);
fx("Foudre", [
  ["trait", "Foudre – arc électrique", "jb2a.witch_bolt.blue"],
  ["eclair", "Foudre – éclair", "jb2a.lightning_bolt.narrow.blue"],
  ["chaine", "Foudre – éclair en chaîne", "jb2a.chain_lightning.primary.blue"],
  ["frappe", "Foudre – la foudre tombe", "jb2a.lightning_strike.blue"],
  ["impact", "Foudre – électricité statique", "jb2a.static_electricity.01.blue"],
  ["orage", "Foudre – orage", "jb2a.call_lightning.low_res.blue"],
  ["souffle", "Foudre – souffle d'éclairs", "jb2a.breath_weapons.lightning.line.blue"]
]);
fx("Poison", [
  ["orbe", "Poison – orbe venimeux", "fl.orbe.poison"],
  ["impact", "Poison – éclaboussure", "fl.eclat.poison"],
  ["nuage", "Poison – nuage toxique", "fl.nuage.poison"],
  ["marque", "Poison – empoisonné", "jb2a.markers.poison.dark_green.01"],
  ["fleche", "Poison – flèche empoisonnée", "jb2a.arrow.poison.green.01"],
  ["souffle", "Poison – souffle toxique", "jb2a.breath_weapons.poison.cone.green"]
]);
fx("Acide", [
  ["orbe", "Acide – crachat acide", "fl.orbe.acide"],
  ["impact", "Acide – éclaboussure", "fl.eclat.acide"],
  ["souffle", "Acide – jet d'acide", "jb2a.breath_weapons.acid.line.green"]
]);
fx("Sang", [
  ["orbe", "Sang – orbe de sang", "fl.orbe.sang"],
  ["impact", "Sang – éclaboussure", "fl.eclat.sang"],
  ["brume", "Sang – brume de sang", "fl.brume.sang"],
  ["gerbe", "Sang – giclée", "jb2a.liquid.splash02.red"],
  ["gerbe_cote", "Sang – giclée de côté", "jb2a.liquid.splash_side02.red"],
  ["goutte", "Sang – gouttes", "jb2a.markers.drop.red.01"],
  ["malediction", "Sang – malédiction", "jb2a.condition.curse.01.001.red"]
]);
fx("Ombre", [
  ["orbe", "Ombre – orbe d'ombre", "fl.orbe.ombre"],
  ["impact", "Ombre – éclat d'ombre", "fl.eclat.ombre"],
  ["vrilles", "Ombre – vrilles d'ombre", "fl.vrilles.ombre"],
  ["tenebres", "Ombre – ténèbres", "jb2a.darkness.black"],
  ["filaments", "Ombre – filaments", "jb2a.energy_strands.range.multiple.purple.01"],
  ["aspiration", "Ombre – vie aspirée", "jb2a.energy_strands.in.green.01"],
  ["crane", "Ombre – crâne fumant", "jb2a.toll_the_dead.green.skull_smoke"],
  ["onde", "Ombre – onde mortelle", "jb2a.toll_the_dead.green.shockwave"],
  ["glas", "Ombre – glas", "jb2a.toll_the_dead.green.bell"],
  ["peur", "Ombre – peur", "jb2a.markers.fear.dark_purple.01"],
  ["horreur", "Ombre – horreur", "jb2a.markers.horror.purple.01"],
  ["malediction", "Ombre – malédiction", "jb2a.condition.curse.01.010.red"],
  ["desintegration", "Ombre – rayon de désintégration", "jb2a.disintegrate.green"],
  ["gouffre", "Ombre – gouffre", "jb2a.celestial_bodies.black_hole.001.8x8.outward.complete.blue"]
]);
fx("Lumière", [
  ["trait", "Lumière – trait sacré", "jb2a.guiding_bolt.01.blueyellow"],
  ["flamme", "Lumière – flamme sacrée", "jb2a.sacred_flame.target.yellow"],
  ["benediction", "Lumière – bénédiction", "jb2a.bless.400px.intro.yellow"],
  ["lueur", "Lumière – lueur", "jb2a.markers.light.complete.blue"],
  ["etoiles", "Lumière – cercle d'étoiles", "jb2a.markers.circle_of_stars.blue"],
  ["scintillement", "Lumière – scintillement", "jb2a.swirling_sparkles.01.blue"],
  ["soin_or", "Soin – lumière dorée", "jb2a.healing_generic.200px.yellow"],
  ["soin_vert", "Soin – lumière verte", "jb2a.healing_generic.200px.green"],
  ["soin_bleu", "Soin – mains guérisseuses", "jb2a.cure_wounds.400px.blue"],
  ["soin_grand", "Soin – grande guérison", "jb2a.healing_generic.03.burst.bluegreen"],
  ["remede", "Soin – remède", "jb2a.healing_generic.burst.greenorange"]
]);
fx("Nature", [
  ["feuilles", "Nature – tourbillon de feuilles", "jb2a.swirling_leaves.complete.01.green"],
  ["trait", "Nature – feuilles lancées", "jb2a.swirling_leaves.ranged.greenorange"],
  ["envol", "Nature – envol de pétales", "jb2a.swirling_leaves.outburst.01.pink"],
  ["ronces", "Nature – ronces", "jb2a.entangle.green"],
  ["liane", "Nature – liane", "jb2a.vine.complete.nature.single.01.green"],
  ["pousse", "Nature – végétation qui pousse", "jb2a.plant_growth.03.round.2x2.complete.greenyellow"],
  ["aura", "Nature – aura sauvage (aspire)", "jb2a.aura_themed.01.inward.complete.nature.01.green"],
  ["aura_out", "Nature – aura sauvage (rayonne)", "jb2a.aura_themed.01.outward.complete.nature.01.green"],
  ["aura_bois", "Nature – aura du bois", "jb2a.aura_themed.01.orbit.complete.wood.01.green"],
  ["aura_bois_in", "Nature – aura du bois (aspire)", "jb2a.aura_themed.01.inward.complete.wood.01.green"],
  ["griffes", "Nature – griffes", "jb2a.claws.400px.red"],
  ["morsure", "Nature – morsure", "jb2a.bite.400px.red"]
]);
fx("Terre", [
  ["incantation", "Terre – poussière et pierre", "jb2a.cast_generic.earth.01.browngreen"],
  ["rocher", "Terre – rocher lancé", "jb2a.boulder.toss.02.01.stone.brown"],
  ["eboulis", "Terre – éboulis", "jb2a.falling_rocks.top.1x1.grey"],
  ["fissure", "Terre – sol qui se fend", "jb2a.impact.ground_crack.02.orange"],
  ["seisme", "Terre – séisme", "jb2a.impact.ground_crack.01.orange"],
  ["poussiere", "Terre – nuage de poussière", "jb2a.smoke.puff.centered.grey"],
  ["aura", "Terre – aura de métal (rayonne)", "jb2a.aura_themed.01.outward.complete.metal.01.grey"],
  ["aura_in", "Terre – aura de métal (aspire)", "jb2a.aura_themed.01.inward.complete.metal.01.grey"]
]);
fx("Vent", [
  ["rafale", "Vent – rafale", "jb2a.gust_of_wind.default"],
  ["tourbillon", "Vent – tourbillon", "jb2a.whirlwind.bluegrey"],
  ["lignes", "Vent – souffle du vent", "jb2a.wind_lines.01.01.white"],
  ["mur", "Vent – mur de vent", "jb2a.wind_wall.200x100"]
]);
fx("Eau", [
  ["incantation", "Eau – mains ruisselantes", "jb2a.cast_generic.water.02.blue"],
  ["impact", "Eau – impact d'eau", "jb2a.impact.water.02.blue"],
  ["gerbe", "Eau – gerbe d'eau", "jb2a.liquid.splash.blue"]
]);
fx("Esprit", [
  ["filaments", "Esprit – filaments psychiques", "jb2a.energy_strands.range.standard.purple.01"],
  ["rayon", "Esprit – rayon d'énergie", "jb2a.energy_beam.normal.bluepink.02"],
  ["symbole", "Esprit – symbole hypnotique", "jb2a.sleep.symbol.pink"],
  ["transe", "Esprit – transe", "jb2a.sleep.target.pink"],
  ["chaines", "Esprit – chaînes spectrales", "jb2a.markers.chain.spectral_standard.complete"],
  ["chaines_fer", "Esprit – chaînes de fer", "jb2a.markers.chain.standard.complete"],
  ["runes", "Esprit – runes", "jb2a.markers.runes.orange.01"],
  ["bulle", "Esprit – bulle protectrice", "jb2a.markers.bubble.complete.blue"],
  ["sceau", "Esprit – sceau", "jb2a.ward.star.yellow.01"],
  ["rune_garde", "Esprit – rune de garde", "jb2a.ward.rune.yellow.01"],
  ["detection", "Esprit – détection", "jb2a.detect_magic.circle.blue"],
  ["regard", "Esprit – regard lointain", "jb2a.detect_magic.cone.blue"],
  ["dissipation", "Esprit – dissipation", "jb2a.explosion.04.blue"],
  ["portail", "Esprit – portail", "jb2a.portals.vertical.ring.bright_yellow"],
  ["coeur", "Esprit – charme", "jb2a.markers.heart.pink.01"],
  ["musique", "Esprit – notes de musique", "jb2a.markers.music_note.blue.01"],
  ["son", "Esprit – onde sonore", "jb2a.soundwave.01.blue"],
  ["onde_choc", "Esprit – onde de choc", "jb2a.thunderwave.center.blue"],
  ["etourdi", "Esprit – étourdi", "jb2a.dizzy_stars.400px.blueorange"]
]);
fx("Cercle", [
  ["divination", "Cercle – Divination", "fl.cercle.divination"],
  ["sang", "Cercle – Magie du sang", "fl.cercle.sang"],
  ["mort", "Cercle – Magie de la mort", "fl.cercle.mort"],
  ["generale", "Cercle – Magie générale", "fl.cercle.generale"],
  ["guerison", "Cercle – Guérison", "fl.cercle.guerison"],
  ["metamorphose", "Cercle – Métamorphose", "fl.cercle.metamorphose"],
  ["pierre", "Cercle – Chant de pierre", "fl.cercle.pierre"],
  ["symbolisme", "Cercle – Symbolisme", "fl.cercle.symbolisme"],
  ["demon", "Cercle – Démoniaque", "fl.cercle.demon"]
]);
fx("Arme", [
  ["epee", "Arme – épée", "jb2a.sword.melee.01.white"],
  ["epee_courte", "Arme – épée courte", "jb2a.shortsword.melee.01.white"],
  ["epee_2m", "Arme – épée à deux mains", "jb2a.greatsword.melee.standard.white"],
  ["fauchon", "Arme – fauchon", "jb2a.falchion.melee.01.white"],
  ["cimeterre", "Arme – cimeterre", "jb2a.scimitar.melee.01.white"],
  ["dague", "Arme – dague", "jb2a.dagger.melee.02.white"],
  ["dague_lancee", "Arme – dague lancée", "jb2a.dagger.throw.01.white"],
  ["hachette", "Arme – hachette", "jb2a.handaxe.melee.standard.white"],
  ["hache_guerre", "Arme – hache de guerre", "jb2a.melee_attack.02.battleaxe.01"],
  ["hache_2m", "Arme – hache à deux mains", "jb2a.greataxe.melee.standard.white"],
  ["masse", "Arme – masse", "jb2a.mace.melee.01.white"],
  ["marteau", "Arme – marteau", "jb2a.hammer.melee.01.white"],
  ["marteau_guerre", "Arme – marteau de guerre", "jb2a.warhammer.melee.01.white"],
  ["grand_marteau", "Arme – grand marteau", "jb2a.maul.melee.standard.white"],
  ["fleau", "Arme – fléau", "jb2a.melee_attack.01.flail.01"],
  ["gourdin", "Arme – gourdin", "jb2a.club.melee.01.white"],
  ["massue", "Arme – massue", "jb2a.greatclub.standard.white"],
  ["baton", "Arme – bâton", "jb2a.quarterstaff.melee.01.white"],
  ["lance", "Arme – lance", "jb2a.spear.melee.01.white"],
  ["hallebarde", "Arme – hallebarde", "jb2a.halberd.melee.01.white"],
  ["bouclier", "Arme – coup de bouclier", "jb2a.melee_attack.06.shield.01"],
  ["entaille", "Arme – entaille", "jb2a.melee_generic.slash.01.orange"],
  ["poing", "Arme – coup de poing", "jb2a.unarmed_strike.physical.01.blue"],
  ["fleche", "Arme – flèche", "jb2a.arrow.physical.white.01"],
  ["carreau", "Arme – carreau d'arbalète", "jb2a.bolt.physical.orange"],
  ["bille", "Arme – pierre de fronde", "fl.pierre.fronde"],
  ["pierre", "Arme – pierre lancée", "fl.pierre.fronde"],
  ["francisque", "Arme – hache lancée", "jb2a.throwable.throw.bomb.01.black"],
  ["impact", "Arme – impact", "jb2a.impact.005.orange"],
  ["griffe_monstre", "Monstre – griffe", "jb2a.melee_generic.creature_attack.claw.001.red"],
  ["coup_monstre", "Monstre – coup", "jb2a.melee_generic.creature_attack.fist.001.red"],
  ["pince", "Monstre – pince", "jb2a.melee_generic.creature_attack.pincer.001.red"]
]);
fx("Arme", [
  ["rapiere", "Arme – rapière", "jb2a.rapier.melee.01.white"],
  ["glaive", "Arme – glaive", "jb2a.glaive.melee.01.white"],
  ["faux", "Arme – faux", "jb2a.melee_attack.05.scythe.01"],
  ["faucille", "Arme – faucille", "jb2a.melee_attack.01.sickle.01"],
  ["os", "Arme – os", "jb2a.melee_attack.02.bone.01"],
  ["trident", "Arme – trident", "jb2a.spear.melee.01.white"],
  ["charge_monstre", "Monstre – charge", "jb2a.melee_generic.creature_attack.fist.001.red"]
]);
// Effets réalistes créés pour ce module (assets/combat). L'attaquant est toujours du côté droit de l'image.
fx("Combat", [
  ["taille", "Combat – coup de taille", "fl.combat.taille"],
  ["estoc", "Combat – coup d'estoc", "fl.combat.estoc"],
  ["choc", "Combat – choc", "fl.combat.choc"],
  ["griffes", "Combat – griffes", "fl.combat.griffes"],
  ["morsure", "Combat – mâchoires", "fl.combat.morsure"],
  ["tentacule", "Combat – tentacule", "fl.combat.tentacule"],
  ["peur", "Combat – vague d'effroi", "fl.combat.peur"],
  ["parade", "Combat – parade à l'arme", "fl.combat.parade"],
  ["bois", "Combat – parade au bouclier", "fl.combat.bois"],
  ["esquive", "Combat – esquive, course", "fl.combat.esquive"],
  ["armure", "Combat – l'armure tient", "fl.combat.armure"],
  ["lignes", "Combat – coup puissant", "fl.combat.lignes"],
  ["sang", "Combat – gerbe de sang", "fl.combat.sang"],
  ["flaque", "Combat – flaque de sang", "fl.combat.flaque"],
  ["crane", "Combat – Brisé (crâne)", "fl.combat.crane"],
  ["mort", "Combat – mort d'un ennemi", "fl.combat.mort"],
  ["hache_lancee", "Combat – hache lancée", "fl.combat.hache_lancee"],
  ["javelot", "Combat – javelot, lance lancée", "fl.combat.javelot"],
  ["fleche_plantee", "Combat – flèche plantée", "fl.combat.fleche_plantee"],
  ["bousculade", "Combat – bousculade", "fl.combat.bousculade"],
  ["desarme", "Combat – désarmement", "fl.combat.desarme"],
  ["lutte", "Combat – empoignade", "fl.combat.lutte"],
  ["toile", "Combat – toile", "jb2a.web.02"]
]);

// Magie et talents : effets réalistes créés pour ce module (assets/magie).
fx("Magie", [
  ["flammes", "Magie – brasier", "fl.magie.flammes"],
  ["explosion", "Magie – explosion", "fl.magie.explosion"],
  ["givre", "Magie – cristaux de glace", "fl.magie.givre"],
  ["pics", "Magie – pics de pierre", "fl.magie.pics"],
  ["foudre", "Magie – la foudre tombe", "fl.magie.foudre"],
  ["arcs", "Magie – arcs électriques", "fl.magie.arcs"],
  ["fissure", "Magie – sol qui se fend", "fl.magie.fissure"],
  ["poussiere", "Magie – nuage de poussière", "fl.magie.poussiere"],
  ["feuilles", "Magie – tourbillon de feuilles", "fl.magie.feuilles"],
  ["ronces", "Magie – ronces", "fl.magie.ronces"],
  ["essaim", "Magie – essaim d'insectes", "fl.magie.essaim"],
  ["venin", "Magie – nuage toxique", "fl.magie.venin"],
  ["oeil", "Magie – œil qui voit tout", "fl.magie.oeil"],
  ["runes", "Magie – cercle de runes", "fl.magie.runes"],
  ["portail", "Magie – portail", "fl.magie.portail"],
  ["songe", "Magie – brume des songes", "fl.magie.songe"],
  ["mains", "Magie – mains de squelette", "fl.magie.mains"],
  ["ame", "Magie – âme qui s'élève", "fl.magie.ame"],
  ["tenebres", "Magie – ténèbres", "fl.magie.tenebres"],
  ["lucioles", "Magie – lucioles", "fl.magie.lucioles"],
  ["etoiles", "Magie – constellation", "fl.magie.etoiles"],
  ["rayons", "Magie – rayons célestes", "fl.magie.rayons"],
  ["soin", "Magie – guérison dorée", "fl.magie.soin"],
  ["sang_rituel", "Magie – rituel du sang", "fl.magie.sang_rituel"],
  ["eau", "Magie – gerbe d'eau", "fl.magie.eau"],
  ["tornade", "Magie – tornade", "fl.magie.tornade"],
  ["lave", "Magie – lave", "fl.magie.lave"],
  ["chaines", "Magie – chaînes de fer", "fl.magie.chaines"],
  ["bulle", "Magie – bulle protectrice", "fl.magie.bulle"],
  ["onde", "Magie – onde de choc", "fl.magie.onde"],
  ["limaille", "Magie – limaille aimantée", "fl.magie.limaille"]
]);
fx("Magie", [
  ["lueur", "Magie – lueur rayonnante", "fl.magie.lueur"],
  ["sonde", "Magie – onde de perception", "fl.magie.sonde"],
  ["aura_sauvage", "Magie – aura sauvage", "fl.magie.aura_sauvage"],
  ["aura_pierre", "Magie – pierres en orbite", "fl.magie.aura_pierre"],
  ["tempete_neige", "Magie – tempête de neige", "fl.magie.tempete_neige"],
  ["armure_glace", "Magie – couronne de glace", "fl.magie.armure_glace"],
  ["gel_sol", "Magie – sol gelé", "fl.magie.gel_sol"],
  ["cercle_feu", "Magie – cercle de feu", "fl.magie.cercle_feu"],
  ["cendres", "Magie – sol calciné", "fl.magie.cendres"],
  ["petales", "Magie – pétales", "fl.magie.petales"],
  ["vertige", "Magie – vertige", "fl.magie.vertige"],
  ["glas", "Magie – cloche de bronze", "fl.magie.glas"],
  ["marque", "Magie – marque maudite", "fl.magie.marque"],
  ["toile", "Magie – toile d'araignée", "fl.magie.toile"],
  ["aspiration", "Magie – vie aspirée", "fl.magie.aspiration"],
  ["pousses", "Magie – végétation qui pousse", "fl.magie.pousses"],
  ["vent", "Magie – souffle du vent", "fl.magie.vent"],
  ["dissipe", "Magie – magie dissipée", "fl.magie.dissipe"],
  ["brume", "Magie – brouillard", "fl.magie.brume"],
  ["lames", "Magie – ronde de lames", "fl.magie.lames"]
]);
fx("Frappe", [
  ["epee", "Arme en relief – épée", "fl.frappe.epee"],
  ["epee2m", "Arme en relief – épée à deux mains", "fl.frappe.epee2m"],
  ["sabre", "Arme en relief – lame courbe", "fl.frappe.sabre"],
  ["rapiere", "Arme en relief – rapière", "fl.frappe.rapiere"],
  ["dague", "Arme en relief – dague", "fl.frappe.dague"],
  ["hache", "Arme en relief – hache", "fl.frappe.hache"],
  ["hache2m", "Arme en relief – hache à deux mains", "fl.frappe.hache2m"],
  ["masse", "Arme en relief – masse", "fl.frappe.masse"],
  ["marteau", "Arme en relief – marteau", "fl.frappe.marteau"],
  ["fleau", "Arme en relief – fléau", "fl.frappe.fleau"],
  ["gourdin", "Arme en relief – gourdin", "fl.frappe.gourdin"],
  ["baton", "Arme en relief – bâton", "fl.frappe.baton"],
  ["lance", "Arme en relief – lance", "fl.frappe.lance"],
  ["hallebarde", "Arme en relief – hallebarde", "fl.frappe.hallebarde"],
  ["faux", "Arme en relief – faux", "fl.frappe.faux"],
  ["trident", "Arme en relief – trident", "fl.frappe.trident"],
  ["bouclier", "Arme en relief – coup de bouclier", "fl.frappe.bouclier"],
  ["poing", "Arme en relief – coup de poing", "fl.frappe.poing"],
  ["patte", "Arme en relief – poing de monstre", "fl.frappe.patte"],
  ["epee_feu", "Arme en relief – lame en flammes", "fl.frappe.epee_feu"]
]);
fx("Rayon", [
  ["magie", "Rayon – filaments de magie", "fl.rayon.magie"],
  ["ombre", "Rayon – filaments d'ombre", "fl.rayon.ombre"],
  ["eclair", "Rayon – éclair", "fl.rayon.eclair"],
  ["givre", "Rayon – givre", "fl.rayon.givre"],
  ["feu", "Rayon – trait de feu", "fl.rayon.feu"],
  ["lumiere", "Rayon – lumière", "fl.rayon.lumiere"],
  ["vert", "Rayon – énergie verte", "fl.rayon.vert"],
  ["sang", "Rayon – sang", "fl.rayon.sang"]
]);
fx("Souffle", [
  ["feu", "Souffle – feu", "fl.souffle.feu"],
  ["glace", "Souffle – glace", "fl.souffle.glace"],
  ["poison", "Souffle – poison", "fl.souffle.poison"]
]);
fx("Combat", [
  ["fleche", "Projectile – flèche", "fl.combat.fleche"],
  ["carreau", "Projectile – carreau", "fl.combat.carreau"],
  ["dague_lancee", "Projectile – dague lancée", "fl.combat.dague_lancee"],
  ["rocher", "Projectile – rocher", "fl.combat.rocher"]
]);
fx("Talent", [
  ["rage", "Talent – fureur", "fl.talent.rage"],
  ["atout", "Talent – Atout (réussi)", "fl.talent.atout"],
  ["predateur", "Talent – yeux du prédateur", "fl.talent.predateur"],
  ["masque", "Talent – masque", "fl.talent.masque"],
  ["bouclier", "Talent – grand bouclier", "fl.talent.bouclier"],
  ["chant", "Talent – chant", "fl.talent.chant"],
  ["galop", "Talent – galop", "fl.talent.galop"],
  ["vise", "Talent – flèche sûre", "fl.talent.vise"],
  ["assassin", "Talent – lame dans l'ombre", "fl.talent.assassin"],
  ["or", "Talent – pluie d'or", "fl.talent.or"]
]);

/** Fichier réel d'un effet : identifiant du catalogue, ou chemin direct. */
export function fileOf(ref) {
  if (!ref) return null;
  return FX[ref]?.file ?? ref;
}

/* -------------------------------------------- */
/*  Écoles de magie                             */
/* -------------------------------------------- */

export const SCHOOLS = {
  divination: { label: "Divination", icon: "sheikah-eye", cast: "Cercle.divination", fallback: [{ kind: "self", fx: "Esprit.detection" }] },
  blood: { label: "Magie du sang", icon: "triple-corn", cast: "Cercle.sang", fallback: [{ kind: "orb", fx: "Sang.orbe", wait: -50 }, { kind: "target", fx: "Sang.impact" }] },
  death: { label: "Magie de la mort", icon: "barbed-sun", cast: "Cercle.mort", fallback: [{ kind: "orb", fx: "Ombre.orbe", wait: -50 }, { kind: "target", fx: "Ombre.impact" }] },
  general: { label: "Magie générale", icon: "divided-square", cast: "Cercle.generale", fallback: [{ kind: "self", fx: "Esprit.bulle" }] },
  healing: { label: "Guérison", icon: "triorb", cast: "Cercle.guerison", fallback: [{ kind: "target", fx: "Lumière.soin_or" }] },
  shapeshift: { label: "Métamorphose", icon: "moebius-triangle", cast: "Cercle.metamorphose", fallback: [{ kind: "self", fx: "Nature.aura" }] },
  stone: { label: "Chant de pierre", icon: "stone-sphere", cast: "Cercle.pierre", fallback: [{ kind: "self", fx: "Terre.aura" }] },
  symbol: { label: "Symbolisme", icon: "boomerang-sun", cast: "Cercle.symbolisme", fallback: [{ kind: "target", fx: "Esprit.runes" }] },
  demon: { label: "Pouvoirs démoniaques", icon: "triple-beak", cast: "Cercle.demon", fallback: [{ kind: "target", fx: "Feu.flammes" }] },
  ice: { label: "Glace (Reforged Power)", icon: "", cast: "Cercle.divination", fallback: [{ kind: "target", fx: "Glace.impact" }] },
  nature: { label: "Nature (Reforged Power)", icon: "", cast: "Cercle.metamorphose", fallback: [{ kind: "target", fx: "Nature.feuilles" }] },
  swarm: { label: "Essaim (Reforged Power)", icon: "", cast: "Cercle.metamorphose", fallback: [{ kind: "target", fx: "Poison.nuage" }] },
  elements: { label: "Éléments (Reforged Power)", icon: "", cast: "Cercle.generale", fallback: [{ kind: "target", fx: "Feu.impact" }] },
  magma: { label: "Chant de magma (Bloodmarch)", icon: "", cast: "Cercle.demon", fallback: [{ kind: "target", fx: "Feu.flammes" }] },
  mentalism: { label: "Mentalisme (Bloodmarch)", icon: "", cast: "Cercle.symbolisme", fallback: [{ kind: "target", fx: "Esprit.filaments" }] },
  dream: { label: "Oniromancie (Bloodmarch)", icon: "", cast: "Cercle.divination", fallback: [{ kind: "target", fx: "Esprit.transe" }] },
  magnetism: { label: "Magnétisme (Bloodmarch)", icon: "", cast: "Cercle.pierre", fallback: [{ kind: "target", fx: "Terre.aura" }] },
  generic: { label: "Magie", icon: "", cast: "Cercle.generale", fallback: [{ kind: "target", fx: "Lumière.lueur" }] }
};

/* -------------------------------------------- */
/*  Motifs réutilisables                        */
/* -------------------------------------------- */

const self = (f, o = {}) => ({ kind: "self", fx: f, ...o });
const area = (f, o = {}) => ({ kind: "area", fx: f, ...o });
const tgt = (f, o = {}) => ({ kind: "target", fx: f, ...o });
const beam = (f, o = {}) => ({ kind: "beam", fx: f, wait: -500, ...o });
const back = (f, o = {}) => ({ kind: "beamback", fx: f, wait: -500, ...o });
const orb = (f, o = {}) => ({ kind: "orb", fx: f, wait: -50, ...o });

/* -------------------------------------------- */
/*  Sorts (noms français et anglais)            */
/* -------------------------------------------- */

const S = (names, school, steps, extra = {}) => ({ names, school, steps, ...extra });

export const SPELLS = [
  // Divination
  S(["Divination"], "divination", [self("Esprit.detection", { scale: 1.3 }), self("Lumière.etoiles", { delay: 400 })]),
  S(["Vision lointaine", "Farsight"], "divination", [self("Esprit.regard", { scale: 1.4 }), self("Lumière.scintillement", { delay: 300 })]),
  S(["Pressentiment", "Intuition"], "divination", [self("Lumière.etoiles"), self("Lumière.scintillement", { delay: 300 })]),
  S(["Porteur de lumière", "Lightbringer"], "divination", [self("Lumière.scintillement"), area("Lumière.lueur", { scale: 1.3, delay: 300 })]),
  S(["Télépathie", "Telepathy"], "divination", [beam("Esprit.filaments"), tgt("Esprit.symbole", { scale: .9 })]),
  S(["Voie révélée", "True Path"], "divination", [self("Lumière.etoiles"), self("Esprit.regard", { delay: 400 })]),
  S(["Regard perçant", "True Sight"], "divination", [self("Esprit.regard", { scale: 1.4 }), self("Lumière.scintillement", { delay: 200 })]),
  S(["Visions du passé", "Visions of the Past"], "divination", [area("Esprit.detection"), self("Lumière.etoiles", { delay: 500 })]),
  S(["Murmures du vent", "Words on the Wind"], "divination", [self("Vent.lignes", { scale: 1.4 }), self("Esprit.son", { delay: 300 })]),

  // Magie du sang
  S(["Asservissement démoniaque", "Bind Demon"], "blood", [orb("Sang.orbe"), tgt("Sang.impact"), tgt("Esprit.chaines_fer", { delay: 300 })]),
  S(["Arrachement de l'âme", "Bind Soul"], "blood", [tgt("Sang.impact"), back("Rayon.ombre", { delay: 300 }), self("Sang.brume", { scale: .8 })]),
  S(["Lien de sang", "Blood Bond"], "blood", [self("Sang.goutte"), orb("Sang.orbe", { delay: 300 }), tgt("Sang.brume", { scale: .7 })]),
  S(["Concentration sanguine", "Blood Channeling"], "blood", [self("Sang.brume", { scale: .9 }), self("Sang.goutte", { delay: 600 })]),
  S(["Malédiction de sang", "Blood Curse"], "blood", [orb("Sang.orbe"), tgt("Sang.impact"), tgt("Sang.malediction", { delay: 300 })]),
  S(["Enfant du feu", "Firewalker"], "blood", [self("Feu.incantation"), self("Feu.bouclier", { delay: 400 }), self("Feu.bouclier_dessous", { below: true, delay: 400 })]),
  S(["Immolation", "Immolate"], "blood", [self("Feu.incantation"), beam("Feu.trait", { delay: 300 }), tgt("Feu.impact"), tgt("Feu.flammes", { scale: 1.2, delay: 200 })]),
  S(["Bouillonnement sanguin", "Stir the Blood"], "blood", [orb("Sang.orbe"), tgt("Sang.brume", { scale: .7 }), tgt("Esprit.coeur", { delay: 300 })]),

  // Feu de Zytéra (Le Châtiment du Corbeau)
  S(["Embrasement", "Conflagration"], "demon", [self("Feu.incantation"), area("Feu.anneau", { scale: 1.2, delay: 300 }), area("Feu.sol", { below: true, delay: 600 }), tgt("Feu.flammes", { scale: 1.1, delay: 1200 })]),
  S(["Colonne de feu", "Pillar of Fire"], "demon", [self("Feu.incantation"), tgt("Feu.eruption", { scale: 1.6, delay: 300 }), tgt("Feu.sol2", { below: true, delay: 800 }), tgt("Feu.flammes", { delay: 1500 })]),

  // Magie de la mort
  S(["Pourriture", "Befoul"], "death", [orb("Poison.orbe"), tgt("Poison.nuage", { scale: 1.1 })]),
  S(["Frisson de la tombe", "Chill of the Grave"], "death", [tgt("Ombre.vrilles", { scale: .9 }), tgt("Glace.impact", { delay: 300 }), tgt("Glace.sol", { below: true, delay: 300 })]),
  S(["Contamination", "Contaminate"], "death", [orb("Poison.orbe"), tgt("Poison.impact"), tgt("Poison.marque", { delay: 400 })]),
  S(["Aura de malaise", "Ghoulish Glare"], "death", [self("Ombre.tenebres", { scale: .8 }), tgt("Ombre.peur", { delay: 500 })]),
  S(["Main du destin", "Hand of Doom"], "death", [orb("Ombre.orbe"), tgt("Ombre.impact"), tgt("Ombre.crane", { delay: 200 })]),
  S(["Nécromancie", "Raise the Dead"], "death", [area("Ombre.vrilles"), area("Ombre.onde", { delay: 500 })]),
  S(["Langage des morts", "Speak to the Dead"], "death", [tgt("Ombre.glas"), self("Ombre.vrilles", { scale: .7, delay: 400 })]),
  S(["Vol de vie", "Steal Life"], "death", [tgt("Ombre.impact"), back("Rayon.ombre", { delay: 200 }), self("Ombre.aspiration")]),
  S(["Terreur", "Terror"], "death", [tgt("Ombre.vrilles", { scale: .9 }), tgt("Ombre.horreur", { delay: 400 })]),
  S(["Poids des années", "Weight of Ages"], "death", [orb("Ombre.orbe"), tgt("Ombre.impact"), tgt("Ombre.malediction", { delay: 200 })]),

  // Magie générale
  S(["Liaison magique", "Bind Magic"], "general", [self("Esprit.rune_garde"), self("Esprit.runes", { delay: 400 })]),
  S(["Dissipation", "Dispel Magic"], "general", [beam("Esprit.rayon"), tgt("Esprit.dissipation"), tgt("Lumière.scintillement", { delay: 300 })]),
  S(["Sceau magique", "Magical Seal"], "general", [tgt("Esprit.sceau"), tgt("Lumière.scintillement", { delay: 400 })]),
  S(["Voile magique", "Obscure Magic"], "general", [self("Esprit.bulle"), self("Ombre.tenebres", { scale: .7, delay: 300 })]),
  S(["Perception de la magie", "Sense Magic"], "general", [area("Esprit.detection"), self("Lumière.scintillement", { delay: 300 })]),
  S(["Transfert", "Transfer"], "general", [beam("Esprit.rayon"), tgt("Lumière.scintillement")]),

  // Guérison
  S(["Bannissement des démons", "Banish Demon"], "healing", [beam("Lumière.trait"), tgt("Lumière.flamme", { scale: 1.2 })]),
  S(["Purification spirituelle", "Cleanse Spirit"], "healing", [tgt("Lumière.soin_or"), tgt("Lumière.scintillement", { delay: 400 })]),
  S(["Imposition des mains", "Healing Hands"], "healing", [tgt("Lumière.soin_bleu"), tgt("Lumière.scintillement", { delay: 600 })]),
  S(["Cicatrisation", "Mend Wounds"], "healing", [tgt("Lumière.soin_vert"), tgt("Lumière.scintillement", { delay: 500 })]),
  S(["Remède de la nature", "Nature's Cure"], "healing", [tgt("Nature.feuilles", { scale: .9 }), tgt("Lumière.remede", { delay: 400 })]),
  S(["Purge des morts-vivants", "Purge Undead"], "healing", [area("Lumière.benediction"), tgt("Lumière.flamme", { scale: 1.2, delay: 500 })]),
  S(["Résurrection", "Resurrection"], "healing", [tgt("Lumière.benediction", { below: true }), tgt("Lumière.soin_grand", { delay: 500 }), tgt("Lumière.lueur", { delay: 900 })]),
  S(["Sérénité", "Serenity"], "healing", [area("Lumière.benediction"), area("Lumière.scintillement", { delay: 400 })]),
  S(["Maître des cieux", "Weathermaster"], "healing", [area("Vent.tourbillon"), area("Foudre.orage", { delay: 600 })]),

  // Métamorphose
  S(["Forme animale", "Animal Form"], "shapeshift", [self("Nature.aura"), self("Nature.feuilles", { delay: 500 })]),
  S(["Langage animal", "Animal Speech"], "shapeshift", [self("Nature.feuilles", { scale: .7 }), tgt("Esprit.musique", { delay: 300 })]),
  S(["Griffe de l'ours", "Bear's Claw"], "shapeshift", [self("Nature.aura_bois", { scale: .8 }), tgt("Nature.griffes", { delay: 300 }), tgt("Sang.gerbe", { delay: 600 })]),
  S(["Maître des bêtes", "Beastmaster"], "shapeshift", [area("Nature.aura_out"), tgt("Esprit.chaines", { delay: 500 })]),
  S(["Allure féline", "Cat's Paw"], "shapeshift", [self("Nature.aura_bois"), self("Ombre.tenebres", { scale: .6, delay: 400 })]),
  S(["Bond du cerf", "Deer's Dash"], "shapeshift", [self("Nature.envol"), self("Vent.lignes", { delay: 200 })]),
  S(["Œil de faucon", "Hawk's Eye"], "shapeshift", [self("Nature.aura_bois_in"), self("Esprit.regard", { delay: 400 })]),
  S(["Âme primitive", "Primal Soul"], "shapeshift", [tgt("Nature.griffes", { scale: .8 }), tgt("Sang.malediction", { delay: 300 })]),

  // Chant de pierre
  S(["Poussière des profondeurs", "Dust from the Deep"], "stone", [self("Terre.incantation"), area("Terre.poussiere", { scale: 1.6, delay: 300 })]),
  S(["Tremblement de terre", "Earthquake"], "stone", [area("Terre.seisme", { below: true }), area("Terre.poussiere", { delay: 300 }), tgt("Terre.eboulis", { delay: 500 })]),
  S(["Chant de fer", "Iron Song"], "stone", [self("Esprit.son"), self("Terre.aura", { delay: 300 })]),
  S(["Tempête de rocs", "Stone Storm"], "stone", [beam("Terre.rocher"), tgt("Terre.eboulis"), tgt("Terre.poussiere", { delay: 200 })]),
  S(["Maître des pierres", "Stonesmith"], "stone", [self("Terre.incantation"), tgt("Terre.eboulis", { delay: 300 })]),
  S(["Étourdissement", "Stun"], "stone", [area("Esprit.onde_choc"), tgt("Esprit.etourdi", { delay: 500 })]),
  S(["Invocation de golem", "Summon Golem"], "stone", [area("Terre.seisme", { below: true }), area("Terre.aura", { delay: 400 }), self("Terre.poussiere", { delay: 600 })]),
  S(["Voix de la montagne", "Voice of the Mountain"], "stone", [self("Terre.aura_in"), self("Esprit.son", { delay: 400 })]),
  S(["Fissures", "Wither"], "stone", [tgt("Terre.fissure", { below: true }), tgt("Terre.poussiere", { delay: 300 })]),

  // Symbolisme
  S(["Aveuglement", "Blind"], "symbol", [tgt("Esprit.runes"), tgt("Ombre.tenebres", { scale: 1.1, delay: 400 })]),
  S(["Appât", "Entice"], "symbol", [tgt("Esprit.runes"), tgt("Esprit.coeur", { delay: 400 })]),
  S(["Terreur", "Horrify"], "symbol", [tgt("Esprit.runes"), tgt("Ombre.horreur", { delay: 400 })]),
  S(["Illusion"], "symbol", [tgt("Esprit.symbole"), tgt("Lumière.scintillement", { delay: 300 })]),
  S(["Oubli", "Mind Trick"], "symbol", [tgt("Esprit.runes"), tgt("Esprit.transe", { delay: 400 })]),
  S(["Paralysie", "Paralyze"], "symbol", [tgt("Esprit.symbole"), tgt("Esprit.chaines", { delay: 400 })]),
  S(["Portail", "Portal"], "symbol", [area("Esprit.runes"), area("Esprit.portail", { delay: 500 })]),
  S(["Rune de pouvoir", "Power Rune"], "symbol", [tgt("Esprit.runes"), tgt("Esprit.rune_garde", { delay: 300 })]),
  S(["Pantin", "Puppeteer"], "symbol", [beam("Ombre.filaments"), tgt("Esprit.chaines")]),
  // ---- Reforged Power 3.3 : nouveaux sorts ----
  // Sorts généraux
  S(["Percer la résilience magique", "Passer la résilience magique", "Pass Magical Resilience"], "general", [beam("Esprit.rayon"), tgt("Esprit.dissipation")]),
  S(["Prestidigitation"], "general", [self("Lumière.scintillement"), self("Lumière.etoiles", { scale: .7, delay: 300 })]),
  S(["Balise magique", "Magic Beacon"], "general", [tgt("Esprit.rune_garde"), tgt("Lumière.lueur", { delay: 400 })]),
  S(["Prolonger la magie", "Extend Magic"], "general", [self("Esprit.runes"), self("Lumière.etoiles", { delay: 400 })]),
  S(["Maintenir la magie", "Hold Magic"], "general", [self("Esprit.bulle"), self("Esprit.runes", { scale: .8, delay: 300 })]),
  S(["Copier la magie", "Copy Magic"], "general", [back("Esprit.filaments"), self("Esprit.runes", { delay: 200 })]),
  S(["Stabiliser le sort", "Stabilize Spell"], "general", [area("Esprit.sceau"), area("Lumière.scintillement", { delay: 400 })]),
  S(["Stabiliser une zone magique", "Stabilize Magic Zone"], "general", [area("Esprit.rune_garde", { scale: 1.4 }), area("Esprit.sceau", { delay: 500 })]),
  S(["Préparer la magie", "Prepare Magic"], "general", [self("Esprit.runes"), self("Esprit.transe", { delay: 400 })]),
  S(["Sort de masse", "Mass Spell"], "general", [area("Esprit.onde_choc"), area("Lumière.etoiles", { delay: 300 })]),
  S(["Accélérer le rituel", "Quicken Ritual"], "general", [area("Esprit.runes", { scale: 1.3 }), self("Vent.tourbillon", { scale: .7, delay: 300 })]),
  S(["Sort vivant", "Living Spell"], "general", [self("Esprit.runes"), self("Lumière.lueur", { delay: 400 })]),
  S(["Exhumer la magie", "Unearth Magic"], "general", [tgt("Esprit.detection"), tgt("Ombre.vrilles", { scale: .7, delay: 400 })]),
  S(["Appeler un familier", "Call Familiar"], "general", [area("Esprit.portail", { scale: .8 }), area("Nature.feuilles", { delay: 600 })]),
  S(["Créer un artefact", "Create Artifact"], "general", [area("Esprit.runes", { scale: 1.4 }), tgt("Lumière.benediction", { delay: 500 }), tgt("Lumière.lueur", { delay: 1000 })]),
  S(["Absorber les résidus magiques", "Absorb Magical Residue"], "general", [area("Esprit.detection"), self("Ombre.aspiration", { delay: 400 })]),
  S(["Transcendance", "Transcendence"], "general", [self("Lumière.benediction", { scale: 1.4 }), self("Lumière.etoiles", { delay: 500 }), area("Lumière.lueur", { delay: 900 })]),
  S(["Sort divin", "God Spell"], "general", [area("Lumière.benediction", { scale: 1.6 }), area("Foudre.orage", { delay: 600 })]),
  // Druide : Guérison
  S(["Conserver", "Preserve"], "healing", [tgt("Esprit.sceau"), tgt("Lumière.soin_or", { delay: 300 })]),
  S(["Purifier", "Rincer", "Rinse"], "healing", [tgt("Eau.gerbe"), tgt("Lumière.scintillement", { delay: 400 })]),
  S(["Se réparer", "Mend Self"], "healing", [self("Lumière.soin_vert"), self("Lumière.scintillement", { delay: 500 })]),
  S(["Immunité", "Immunity"], "healing", [tgt("Lumière.remede"), tgt("Esprit.bulle", { scale: .8, delay: 400 })]),
  S(["Apaiser les émotions", "Calm Emotions"], "healing", [area("Lumière.benediction"), area("Esprit.musique", { delay: 400 })]),
  S(["Revigorer", "Invigorate"], "healing", [tgt("Lumière.soin_bleu"), tgt("Esprit.bulle", { scale: .8, delay: 400 })]),
  S(["Lever la malédiction", "Lift Curse"], "healing", [tgt("Esprit.dissipation"), tgt("Lumière.flamme", { delay: 300 })]),
  S(["Rite de passage", "Rite of Passage"], "healing", [tgt("Lumière.benediction", { below: true }), tgt("Ombre.glas", { delay: 500 })]),
  S(["Tranquillité", "Tranquility"], "healing", [self("Lumière.benediction"), self("Esprit.coeur", { delay: 400 })]),
  S(["Jouvence", "Rejuvenation"], "healing", [tgt("Nature.feuilles"), tgt("Lumière.soin_grand", { delay: 400 })]),
  S(["Régénération", "Regeneration"], "healing", [tgt("Lumière.soin_vert", { scale: 1.2 }), tgt("Nature.pousse", { below: true, delay: 300 })]),
  S(["Transe guérisseuse", "Healing Trance"], "healing", [tgt("Esprit.transe"), tgt("Lumière.soin_bleu", { delay: 400 })]),
  S(["Restauration", "Restoration"], "healing", [tgt("Lumière.soin_grand"), tgt("Lumière.lueur", { delay: 600 })]),
  S(["Purger la magie", "Purge Magic"], "healing", [area("Esprit.dissipation", { scale: 1.3 }), area("Lumière.flamme", { delay: 400 })]),
  S(["Protection sacrée", "Holy Ward"], "healing", [self("Lumière.lueur", { scale: 1.3 }), self("Esprit.bulle", { delay: 300 })]),
  S(["Rendre la vie", "Restore Life"], "healing", [tgt("Lumière.benediction", { below: true, scale: 1.4 }), tgt("Lumière.soin_grand", { delay: 500 }), tgt("Lumière.etoiles", { delay: 1000 })]),
  // Druide : Métamorphose
  S(["Apprivoiser l'animal", "Befriend Animal"], "shapeshift", [tgt("Nature.feuilles", { scale: .7 }), tgt("Esprit.coeur", { delay: 300 })]),
  S(["Veille de la nature", "Nature's Watch"], "shapeshift", [area("Nature.aura_out"), self("Esprit.regard", { delay: 400 })]),
  S(["Plongeon du dauphin", "Dolphin's Dive"], "shapeshift", [self("Eau.incantation"), self("Eau.gerbe", { delay: 300 })]),
  S(["Descente ailée", "Winged Descent"], "shapeshift", [tgt("Vent.tourbillon", { scale: .8 }), tgt("Nature.envol", { delay: 200 })]),
  S(["Appeler l'animal", "Call Animal"], "shapeshift", [area("Nature.aura_out", { scale: 1.3 }), self("Esprit.son", { delay: 300 })]),
  S(["Griffes de chauve-souris", "Bat's Claws"], "shapeshift", [self("Nature.aura_bois"), self("Nature.griffes", { scale: .7, delay: 300 })]),
  S(["Nez du loup", "Wolf's Nose"], "shapeshift", [self("Nature.aura_bois_in"), self("Esprit.detection", { scale: .8, delay: 400 })]),
  S(["Force primitive", "Primal Strength"], "shapeshift", [self("Nature.aura", { scale: 1.2 }), self("Terre.poussiere", { scale: .7, delay: 400 })]),
  S(["Agilité primitive", "Primal Agility"], "shapeshift", [self("Nature.aura"), self("Vent.lignes", { delay: 300 })]),
  S(["Hostilité animale", "Animal Animosity"], "shapeshift", [tgt("Nature.aura_out"), tgt("Sang.malediction", { delay: 400 })]),
  S(["Hibernation", "Hibernate"], "shapeshift", [self("Nature.aura_bois_in"), self("Esprit.transe", { delay: 400 })]),
  S(["Forme humanoïde", "Humanoid Form"], "shapeshift", [self("Nature.aura", { scale: 1.2 }), self("Lumière.scintillement", { delay: 500 })]),
  S(["Forme monstrueuse", "Monstrous Form"], "shapeshift", [self("Nature.aura", { scale: 1.4 }), self("Ombre.tenebres", { scale: .8, delay: 400 }), self("Nature.griffes", { delay: 800 })]),
  S(["Réflexes du rat", "Rat's Reflexes"], "shapeshift", [self("Nature.aura_bois"), self("Vent.lignes", { scale: .8, delay: 300 })]),
  S(["Invoquer des bêtes", "Summon Beasts"], "shapeshift", [area("Nature.aura_out", { scale: 1.5 }), area("Nature.feuilles", { delay: 500 }), area("Terre.poussiere", { delay: 900 })]),
  // Druide : Vision
  S(["Frappe juste", "True Strike"], "divination", [self("Esprit.regard"), tgt("Lumière.scintillement", { delay: 300 })]),
  S(["Rappel de souvenir", "Recall Memory"], "divination", [tgt("Esprit.transe"), tgt("Lumière.etoiles", { delay: 400 })]),
  S(["Contraindre à la vérité", "Compel Truth"], "divination", [tgt("Esprit.symbole"), tgt("Esprit.chaines", { delay: 400 })]),
  S(["Présage", "Portent"], "divination", [tgt("Esprit.runes"), tgt("Ombre.malediction", { delay: 400 })]),
  S(["Guider", "Guide"], "divination", [area("Lumière.etoiles"), area("Lumière.scintillement", { delay: 300 })]),
  S(["Langues", "Tongues"], "divination", [self("Esprit.son"), self("Lumière.scintillement", { delay: 300 })]),
  S(["Emprunter la puissance", "Borrow Power"], "divination", [self("Lumière.etoiles", { scale: 1.2 }), self("Esprit.transe", { delay: 400 })]),
  S(["Concentration mentale", "Mind Focus"], "divination", [self("Esprit.transe"), self("Lumière.scintillement", { delay: 400 })]),
  S(["Modeler la mémoire", "Mold Memory"], "divination", [beam("Esprit.filaments"), tgt("Esprit.transe")]),
  S(["Bloquer la lecture", "Block Reading"], "divination", [self("Esprit.bulle"), self("Ombre.tenebres", { scale: .6, delay: 300 })]),
  S(["Localiser", "Locate"], "divination", [self("Esprit.regard", { scale: 1.4 }), area("Esprit.detection", { delay: 400 })]),
  S(["Envoi temporel", "Time Sending"], "divination", [self("Esprit.portail", { scale: .6 }), self("Lumière.etoiles", { delay: 400 })]),
  S(["Tissage du destin", "Fate Weaving"], "divination", [tgt("Lumière.etoiles"), tgt("Esprit.filaments", { delay: 300 })]),
  S(["Retour en arrière", "Annulation", "Undo"], "divination", [area("Esprit.portail", { scale: 1.3 }), area("Lumière.etoiles", { delay: 500 }), area("Esprit.onde_choc", { delay: 900 })]),
  // Druide : Glace
  S(["Étreinte hivernale", "Winter Grip"], "ice", [tgt("Glace.incantation", { scale: .8 }), tgt("Glace.sol", { below: true, delay: 300 })]),
  S(["Flèches de glace", "Arrows of Ice"], "ice", [self("Glace.incantation"), self("Glace.eclat", { delay: 400 })]),
  S(["Zone de froid", "Zone of Cold"], "ice", [area("Glace.aura", { scale: 1.4 }), area("Glace.sol", { below: true, delay: 400 })]),
  S(["Condensation d'eau", "Condense Water"], "ice", [self("Glace.incantation"), self("Eau.gerbe", { delay: 400 })]),
  S(["Appel de l'hiver", "Winter's Call"], "ice", [area("Glace.aura", { scale: 1.6 }), area("Glace.tempete", { delay: 500 })]),
  S(["Armure de glace", "Armor of Ice"], "ice", [self("Glace.incantation"), self("Glace.bouclier", { delay: 400 })]),
  S(["Modeler la glace", "Mold Ice"], "ice", [tgt("Glace.incantation"), tgt("Glace.pics", { scale: .7, delay: 400 })]),
  S(["Mur de glace", "Wall of Ice"], "ice", [tgt("Glace.pics", { scale: 1.3 }), tgt("Glace.sol", { below: true, delay: 300 })]),
  S(["Cristalliser", "Crystalize"], "ice", [tgt("Glace.impact"), tgt("Lumière.scintillement", { delay: 300 })]),
  S(["Emprisonner", "Encase"], "ice", [beam("Glace.trait"), tgt("Glace.impact"), tgt("Glace.pics", { delay: 300 })]),
  S(["Citadelle de glace", "Citadel of Ice"], "ice", [area("Glace.pics", { scale: 1.8 }), area("Glace.sol", { below: true, scale: 1.5, delay: 300 }), area("Glace.aura", { delay: 800 })]),
  S(["Tempête de grêle", "Hailstorm"], "ice", [area("Glace.tempete", { scale: 1.6 }), tgt("Glace.impact", { delay: 600 })]),
  S(["Brisure glaciaire", "Glacial Snap"], "ice", [area("Glace.cone", { scale: 1.2 }), area("Glace.pics", { delay: 300 })]),
  S(["Esclave boréal", "Boreal Slave"], "ice", [beam("Glace.trait"), tgt("Glace.impact"), tgt("Esprit.chaines", { delay: 400 })]),
  // Druide : Nature
  S(["Croissance des plantes", "Plant Growth"], "nature", [tgt("Nature.pousse", { below: true }), tgt("Nature.feuilles", { delay: 400 })]),
  S(["Lianes", "Vines"], "nature", [area("Nature.ronces", { below: true, scale: 1.4 }), tgt("Nature.liane", { delay: 400 })]),
  S(["Sentir le temps", "Sense Weather"], "nature", [self("Vent.lignes"), self("Esprit.regard", { delay: 300 })]),
  S(["Guide de piste", "Pathfinder"], "nature", [self("Nature.aura_bois_in"), area("Nature.feuilles", { delay: 400 })]),
  S(["Absence de traces", "Tracelessness"], "nature", [self("Nature.feuilles", { scale: .7 }), self("Terre.poussiere", { scale: .6, delay: 300 })]),
  S(["Clairière", "Glade"], "nature", [area("Nature.aura_bois", { scale: 1.4 }), area("Lumière.lueur", { delay: 400 })]),
  S(["Branche bloquante", "Blocking Branch"], "nature", [self("Nature.liane"), self("Nature.aura_bois", { delay: 200 })]),
  S(["Appel de la foudre", "Call Lightning"], "nature", [tgt("Foudre.frappe"), tgt("Foudre.impact", { delay: 300 })]),
  S(["Brouillard", "Fog"], "nature", [area("Terre.poussiere", { scale: 2 }), area("Ombre.tenebres", { scale: 1.2, delay: 400 })]),
  S(["Arpenteur", "Strider"], "nature", [self("Nature.envol"), self("Vent.lignes", { delay: 200 })]),
  S(["Voix de la forêt", "Voice of the Forest"], "nature", [self("Nature.feuilles"), tgt("Esprit.son", { delay: 400 })]),
  S(["Briser le bois", "Break Wood"], "nature", [tgt("Nature.liane"), tgt("Terre.eboulis", { scale: .6, delay: 300 })]),
  S(["Réparer le bois", "Mend Wood"], "nature", [tgt("Nature.pousse"), tgt("Lumière.scintillement", { delay: 300 })]),
  S(["Peau d'écorce", "Bark Skin"], "nature", [self("Nature.aura_bois", { scale: 1.1 }), self("Terre.aura", { scale: .8, delay: 300 })]),
  S(["Puissance de la nature", "Nature's Power"], "nature", [area("Nature.aura_bois_in", { scale: 1.3 }), self("Lumière.lueur", { delay: 400 })]),
  S(["Arme de la nature", "Nature's Weapon"], "nature", [tgt("Nature.pousse"), tgt("Nature.aura_bois", { delay: 300 })]),
  S(["Chaîne de foudre", "Chain Lightning"], "nature", [self("Foudre.impact"), beam("Foudre.chaine", { delay: 200 }), tgt("Foudre.impact")]),
  S(["Porte de la forêt", "Forest Door"], "nature", [self("Nature.aura_bois"), self("Esprit.portail", { scale: .7, delay: 400 })]),
  S(["Bénédiction de la nature", "Nature's Blessing"], "nature", [area("Nature.aura_out", { scale: 1.3 }), area("Lumière.benediction", { delay: 500 })]),
  S(["Animer l'arbre", "Animate Tree"], "nature", [tgt("Nature.pousse", { below: true, scale: 1.3 }), tgt("Nature.liane", { delay: 400 }), tgt("Terre.poussiere", { delay: 700 })]),
  S(["Merveille", "Wonder"], "nature", [area("Nature.aura_out", { scale: 1.8 }), area("Nature.envol", { delay: 500 }), area("Lumière.benediction", { delay: 900 })]),
  S(["Rayon céleste", "Sky Beam"], "nature", [tgt("Lumière.trait", { scale: 1.3 }), tgt("Lumière.flamme", { scale: 1.4, delay: 300 }), tgt("Feu.sol2", { below: true, delay: 700 })]),
  // Druide : Essaim
  S(["Lucioles", "Fireflies"], "swarm", [area("Lumière.scintillement", { scale: 1.3 }), area("Lumière.lueur", { delay: 300 })]),
  S(["Harcèlement", "Harass"], "swarm", [orb("Poison.orbe", { scale: .6 }), tgt("Poison.nuage", { scale: .8 })]),
  S(["Infestation", "Infest"], "swarm", [orb("Poison.orbe", { scale: .6 }), tgt("Poison.marque"), tgt("Sang.goutte", { delay: 400 })]),
  S(["Nourriture de vers", "Worm Food"], "swarm", [tgt("Poison.nuage", { scale: .6 }), tgt("Nature.pousse", { delay: 300 })]),
  S(["Esprit de ruche", "Hivemind"], "swarm", [self("Poison.nuage", { scale: .7 }), self("Esprit.filaments", { delay: 300 })]),
  S(["Essaim de bouche", "Mouth Swarm"], "swarm", [self("Poison.nuage", { scale: .6 }), tgt("Poison.souffle", { delay: 200 })]),
  S(["Élytres", "Elytra"], "swarm", [self("Poison.nuage", { scale: .7 }), self("Vent.tourbillon", { scale: .7, delay: 300 })]),
  S(["Sérénade de punaise", "Stink Bug Serenade"], "swarm", [tgt("Poison.nuage", { scale: 1.3 }), tgt("Esprit.etourdi", { delay: 500 })]),
  S(["Phéromones", "Pheromones"], "swarm", [area("Poison.nuage", { scale: .8 }), area("Esprit.coeur", { delay: 400 })]),
  S(["Carapace"], "swarm", [self("Poison.nuage", { scale: .7 }), self("Terre.aura", { scale: .8, delay: 300 })]),
  S(["Essaim d'insectes", "Insect Swarm"], "swarm", [orb("Poison.orbe"), tgt("Poison.nuage", { scale: 1.1 })]),
  S(["Créer une ruche", "Create Hive"], "swarm", [tgt("Poison.nuage"), tgt("Nature.pousse", { delay: 400 })]),
  S(["Parasite cérébral", "Brain Parasite"], "swarm", [orb("Poison.orbe", { scale: .5 }), tgt("Esprit.etourdi"), tgt("Poison.marque", { delay: 400 })]),
  S(["Sonder la zone", "Probe Area"], "swarm", [area("Poison.nuage", { scale: 1.3 }), self("Esprit.regard", { delay: 500 })]),
  S(["Seigneur des mouches", "Lord of Flies"], "swarm", [area("Poison.nuage", { scale: 1.2 }), tgt("Sang.goutte", { delay: 400 })]),
  S(["Toile", "Web"], "swarm", [orb("Esprit.chaines", { scale: .6 }), tgt("Esprit.chaines")]),
  S(["Lanceur de guêpes", "Wasp Launcher"], "swarm", [orb("Poison.orbe", { scale: .5 }), tgt("Poison.impact"), tgt("Poison.marque", { delay: 300 })]),
  S(["Dévorer", "Consumer", "Consume"], "swarm", [tgt("Poison.nuage", { scale: 1.2 }), tgt("Sang.brume", { scale: .7, delay: 600 })]),
  S(["Forme d'essaim", "Swarm Form"], "swarm", [self("Poison.nuage", { scale: 1.2 }), self("Vent.tourbillon", { scale: .8, delay: 300 })]),
  S(["Fléau d'insectes", "Insect Plague"], "swarm", [area("Poison.nuage", { scale: 2 }), area("Ombre.tenebres", { delay: 600 })]),
  S(["Insecte géant", "Giant Insect"], "swarm", [area("Poison.nuage"), area("Terre.poussiere", { delay: 500 })]),
  S(["Évoluer", "Evolve"], "swarm", [self("Poison.nuage"), self("Nature.aura", { delay: 400 })]),
  S(["Essaim éternel", "Everswarm"], "swarm", [area("Poison.nuage", { scale: 1.6 }), self("Nature.aura", { delay: 500 })]),
  // Sorcier : Sang
  S(["Saignée magique", "Blood Tap"], "blood", [self("Sang.goutte"), self("Sang.brume", { scale: .8, delay: 300 })]),
  S(["Serment de sang", "Blood Oath"], "blood", [tgt("Sang.goutte"), tgt("Esprit.sceau", { delay: 400 })]),
  S(["Héroïsme", "Heroism"], "blood", [orb("Sang.orbe", { scale: .7 }), tgt("Lumière.benediction", { scale: .8 })]),
  S(["Main de sang", "Hand of Blood"], "blood", [self("Sang.goutte"), orb("Sang.orbe", { delay: 300 }), tgt("Sang.impact", { scale: .6 })]),
  S(["Vision nocturne", "Darkvision"], "blood", [self("Sang.goutte"), self("Esprit.regard", { delay: 300 })]),
  S(["Fusionner la chair", "Meld Flesh"], "blood", [tgt("Sang.brume"), tgt("Sang.gerbe", { delay: 300 }), tgt("Sang.malediction", { delay: 600 })]),
  S(["Guerrier de sang", "Blood Warrior"], "blood", [tgt("Sang.brume", { scale: .9 }), tgt("Feu.incantation", { scale: .6, delay: 300 })]),
  S(["Repousser", "Repel"], "blood", [tgt("Sang.malediction"), tgt("Esprit.onde_choc", { scale: .7, delay: 300 })]),
  S(["Appeler un démon", "Call Demon"], "blood", [area("Sang.brume", { scale: 1.3 }), area("Esprit.portail", { delay: 500 }), area("Feu.flammes", { delay: 1000 })]),
  S(["Vaisseau de sang", "Blood Vessel"], "blood", [beam("Sang.orbe"), tgt("Sang.impact"), self("Sang.brume", { delay: 300 })]),
  S(["Briser la chair", "Break Flesh"], "blood", [orb("Sang.orbe"), tgt("Sang.gerbe"), tgt("Sang.gerbe_cote", { delay: 200 })]),
  S(["Barrière déviatrice", "Redirecting Barrier"], "blood", [area("Sang.brume", { scale: 1.4 }), area("Esprit.rune_garde", { delay: 400 })]),
  S(["Clone"], "blood", [self("Sang.brume"), self("Esprit.sceau", { delay: 400 })]),
  S(["Pacte démoniaque", "Demonic Pact"], "blood", [area("Sang.brume", { scale: 1.5 }), area("Esprit.portail", { delay: 500 }), self("Sang.malediction", { delay: 1000 })]),
  S(["Lien de vie", "Life Bond"], "blood", [beam("Sang.orbe"), tgt("Sang.brume", { scale: .7 }), self("Sang.goutte", { delay: 300 })]),
  // Sorcier : Mort
  S(["Pitié de la mort", "Death's Mercy"], "death", [tgt("Ombre.crane"), tgt("Ombre.glas", { delay: 300 })]),
  S(["Lame du fléau", "Bane Blade"], "death", [tgt("Ombre.vrilles", { scale: .7 }), tgt("Poison.marque", { delay: 300 })]),
  S(["Ténèbres", "Darkness"], "death", [area("Ombre.tenebres", { scale: 2 }), area("Ombre.vrilles", { delay: 500 })]),
  S(["Malédiction de la mort-vivance", "Curse of Undeath"], "death", [orb("Ombre.orbe"), tgt("Ombre.malediction"), tgt("Ombre.crane", { delay: 400 })]),
  S(["Forme de spectre", "Wraithform"], "death", [self("Ombre.tenebres"), self("Ombre.vrilles", { delay: 300 })]),
  S(["Nuée mortelle", "Cloud of Death"], "death", [orb("Ombre.orbe"), tgt("Poison.nuage", { scale: 1.6 }), tgt("Ombre.tenebres", { delay: 400 })]),
  S(["Possession", "Possess"], "death", [beam("Ombre.filaments"), tgt("Esprit.chaines"), tgt("Ombre.vrilles", { delay: 300 })]),
  S(["Désintégrer", "Disintegrate"], "death", [beam("Ombre.desintegration"), tgt("Ombre.impact"), tgt("Terre.poussiere", { delay: 300 })]),
  S(["Étreinte de la mort", "Death's Embrace"], "death", [tgt("Ombre.vrilles"), tgt("Ombre.aspiration", { delay: 300 }), tgt("Ombre.crane", { delay: 700 })]),
  S(["Vie éternelle", "Eternal Life"], "death", [self("Ombre.tenebres"), self("Esprit.sceau", { delay: 400 }), self("Ombre.crane", { delay: 800 })]),
  S(["Fléau", "Bane"], "death", [orb("Ombre.orbe"), tgt("Ombre.malediction"), tgt("Esprit.dissipation", { delay: 300 })]),
  S(["Les Cloches de la mort", "The Bells of Death"], "death", [area("Ombre.glas", { scale: 1.6 }), area("Ombre.onde", { scale: 2, delay: 500 }), area("Ombre.gouffre", { below: true, delay: 900 })]),
  // Sorcier : Éléments
  S(["Lame flamboyante", "Flaming Blade"], "elements", [tgt("Feu.incantation"), tgt("Feu.epee", { delay: 300 })]),
  S(["Souffle du vent", "Wind Blast"], "elements", [beam("Vent.rafale"), tgt("Vent.tourbillon")]),
  S(["Bouclier élémentaire", "Elemental Shield"], "elements", [self("Feu.bouclier"), self("Feu.bouclier_dessous", { below: true }), self("Vent.tourbillon", { scale: .7, delay: 300 })]),
  S(["Mur élémentaire", "Elemental Wall"], "elements", [tgt("Feu.anneau", { scale: .8 }), tgt("Vent.mur", { delay: 300 })]),
  S(["Étreinte de terre", "Earthen Grasp"], "elements", [tgt("Terre.fissure", { below: true }), tgt("Terre.eboulis", { delay: 300 }), tgt("Esprit.chaines_fer", { delay: 500 })]),
  S(["Infusion élémentaire", "Elemental Infusion"], "elements", [self("Feu.incantation"), self("Glace.incantation", { delay: 200 }), self("Eau.incantation", { delay: 400 })]),
  S(["Forme liquide", "Liquid Form"], "elements", [self("Eau.incantation"), self("Eau.gerbe", { delay: 300 })]),
  S(["Traits élémentaires", "Elemental Bolts"], "elements", [beam("Feu.trait"), tgt("Feu.impact"), beam("Glace.eclat", { delay: 200 }), tgt("Glace.impact")]),
  S(["Protection élémentaire", "Elemental Ward"], "elements", [tgt("Feu.bouclier"), tgt("Glace.bouclier", { delay: 300 })]),
  S(["Contrôle élémentaire", "Control Element"], "elements", [area("Vent.tourbillon", { scale: 1.4 }), area("Feu.anneau", { delay: 400 }), area("Eau.gerbe", { delay: 800 })]),
  // Sorcier : Signes
  S(["Inscrire", "Inscribe"], "symbol", [tgt("Esprit.runes"), tgt("Lumière.scintillement", { delay: 300 })]),
  S(["Marque arcanique", "Arcane Mark"], "symbol", [tgt("Esprit.sceau"), self("Esprit.runes", { scale: .7, delay: 400 })]),
  S(["Sommeil", "Sleep"], "symbol", [tgt("Esprit.symbole"), tgt("Esprit.transe", { delay: 400 })]),
  S(["Falsifier la magie", "Falsify Magic"], "symbol", [self("Esprit.runes"), self("Ombre.tenebres", { scale: .6, delay: 300 })]),
  S(["Disparaître", "Vanish"], "symbol", [tgt("Esprit.runes"), tgt("Esprit.portail", { scale: .6, delay: 300 })]),
  S(["Transfert éclair", "Clignement", "Blink"], "symbol", [self("Esprit.portail", { scale: .6 }), self("Lumière.scintillement", { delay: 200 })]),
  S(["Retour au foyer", "Rappel", "Recall"], "symbol", [area("Esprit.runes"), self("Esprit.portail", { delay: 400 })]),
  S(["Silence"], "symbol", [area("Esprit.bulle", { scale: 1.4 }), area("Esprit.runes", { delay: 300 })]),
  S(["Immobiliser", "Hold"], "symbol", [tgt("Esprit.symbole"), tgt("Esprit.chaines", { delay: 300 })]),
  S(["Métamorphose animale", "Polymorph"], "symbol", [tgt("Esprit.runes"), tgt("Nature.aura", { delay: 300 }), tgt("Lumière.scintillement", { delay: 700 })]),
  S(["Plier la réalité", "Bend Reality"], "symbol", [area("Esprit.runes", { scale: 1.5 }), area("Esprit.portail", { scale: 1.3, delay: 500 })]),
  S(["Illusion améliorée", "Improved Illusion"], "symbol", [tgt("Esprit.symbole", { scale: 1.2 }), tgt("Lumière.scintillement", { delay: 300 }), tgt("Esprit.transe", { delay: 600 })]),
  S(["Don du tisserand de runes", "Runeweaver's Gift"], "symbol", [self("Esprit.runes", { scale: 1.3 }), self("Lumière.etoiles", { delay: 400 })]),
  // Sorcier : Chant de pierre
  S(["Renforcer", "Reinforce"], "stone", [tgt("Terre.aura"), tgt("Esprit.sceau", { delay: 300 })]),
  S(["Poing de pierre", "Stone Fist"], "stone", [self("Terre.incantation"), self("Terre.aura_in", { delay: 300 })]),
  S(["Ouvrir", "Open"], "stone", [tgt("Terre.incantation"), tgt("Esprit.onde_choc", { scale: .6, delay: 300 })]),
  S(["Se faufiler", "Passer les fissures", "Pass Crack"], "stone", [self("Terre.poussiere", { scale: .7 }), self("Terre.fissure", { below: true, scale: .7, delay: 200 })]),
  S(["Pétrifier", "Petrify"], "stone", [beam("Terre.rocher"), tgt("Terre.aura"), tgt("Terre.poussiere", { delay: 300 })]),
  S(["Bénédiction des montagnes", "Mountains' Blessing"], "stone", [self("Terre.aura_in", { scale: 1.3 }), self("Lumière.lueur", { delay: 400 })]),
  S(["Animer une arme", "Animate Weapon"], "stone", [tgt("Terre.aura"), tgt("Arme.epee", { delay: 300 })]),
  S(["Pilier de terre", "Earthen Pillar"], "stone", [tgt("Terre.seisme", { below: true, scale: .7 }), tgt("Terre.eboulis", { delay: 200 }), tgt("Terre.poussiere", { delay: 500 })]),
  S(["Âme de machine", "Machine Soul"], "stone", [tgt("Terre.aura"), tgt("Foudre.impact", { scale: .6, delay: 300 })]),
  S(["Appeler un météore", "Call Meteor"], "stone", [tgt("Feu.boule", { scale: 1.2 }), tgt("Feu.explosion", { scale: 1.6, delay: 600 }), tgt("Terre.seisme", { below: true, delay: 700 })]),
  S(["Élever la terre", "Raise Land"], "stone", [area("Terre.seisme", { below: true, scale: 2 }), area("Terre.poussiere", { scale: 1.6, delay: 400 }), area("Terre.eboulis", { delay: 800 })]),
  S(["Transférer la magie", "Réaffecter", "Repurpose"], "stone", [tgt("Esprit.runes"), beam("Esprit.rayon", { delay: 300 })]),
  S(["Voie de la montagne", "Way of the Mountain"], "stone", [self("Terre.aura_in"), self("Esprit.regard", { delay: 400 })]),
  S(["Gardien ancestral", "Ancestral Guardian"], "stone", [area("Terre.seisme", { below: true }), area("Ombre.vrilles", { delay: 400 }), area("Lumière.lueur", { delay: 800 })]),
  // Bloodmarch : Chant de magma
  S(["Foyer", "Hearth"], "magma", [tgt("Feu.sol2", { below: true }), tgt("Feu.flammes", { scale: .6, delay: 300 })]),
  S(["Cendre fertile", "Fertile Ash"], "magma", [area("Terre.poussiere"), area("Nature.pousse", { below: true, delay: 500 })]),
  S(["Réparer les fissures", "Mend the Cracks"], "magma", [tgt("Feu.incantation"), tgt("Terre.aura", { delay: 300 })]),
  S(["Armure en fusion", "Molten Armor"], "magma", [self("Feu.bouclier"), self("Feu.bouclier_dessous", { below: true })]),
  S(["Tempête de feu", "Firestorm"], "magma", [area("Feu.eruption", { scale: 1.2 }), tgt("Feu.flammes", { delay: 600 }), area("Feu.sol", { below: true, delay: 600 })]),
  S(["Absorber la lave", "Absorb Lava"], "magma", [area("Feu.sol", { below: true }), self("Feu.incantation", { delay: 300 })]),
  S(["Appeler le minerai", "Call Mineral"], "magma", [tgt("Terre.fissure", { below: true }), tgt("Feu.eruption", { scale: .7, delay: 300 })]),
  S(["Geyser"], "magma", [tgt("Terre.fissure", { below: true }), tgt("Eau.gerbe", { scale: 1.3, delay: 300 })]),
  S(["Creuser dans le magma", "Magma Tunneling"], "magma", [tgt("Feu.sol", { below: true }), tgt("Terre.fissure", { below: true, delay: 300 })]),
  S(["Souffle de dragon", "Dragon Breath"], "magma", [self("Feu.incantation"), tgt("Feu.souffle_cone", { delay: 200 }), tgt("Feu.flammes", { delay: 700 })]),
  S(["Éruption volcanique", "Volcanic Eruption"], "magma", [tgt("Terre.seisme", { below: true }), tgt("Feu.eruption", { scale: 1.6, delay: 500 }), tgt("Feu.sol", { below: true, delay: 900 })]),
  S(["Siège en fusion", "Molten Seat"], "magma", [area("Feu.sol", { below: true, scale: 2 }), area("Feu.anneau", { scale: 1.4, delay: 500 }), area("Terre.poussiere", { delay: 900 })]),
  S(["Transport volcanique", "Volcanic Transportation"], "magma", [area("Feu.anneau"), self("Esprit.portail", { delay: 400 })]),
  S(["Dernier rempart", "Last Stand"], "magma", [tgt("Feu.flammes"), tgt("Lumière.lueur", { delay: 300 })]),
  // Bloodmarch : Mentalisme
  S(["Esprit sur corps", "Mind over Body"], "mentalism", [self("Esprit.transe"), self("Esprit.bulle", { delay: 300 })]),
  S(["Esprit compartimenté", "Compartmentalize Mind"], "mentalism", [self("Esprit.transe"), self("Esprit.runes", { scale: .7, delay: 300 })]),
  S(["Images miroirs", "Mirror Images"], "mentalism", [self("Esprit.symbole"), self("Lumière.scintillement", { delay: 300 })]),
  S(["Souffle mental", "Mind Blast"], "mentalism", [beam("Esprit.rayon"), tgt("Esprit.onde_choc"), tgt("Esprit.etourdi", { delay: 300 })]),
  S(["Briser l'esprit", "Break Mind"], "mentalism", [beam("Esprit.filaments"), tgt("Ombre.horreur")]),
  S(["Arrêt du temps", "Time Stop"], "mentalism", [area("Esprit.onde_choc"), self("Lumière.etoiles", { delay: 300 })]),
  S(["Méditer", "Meditate"], "mentalism", [self("Esprit.transe", { scale: 1.2 }), self("Lumière.lueur", { delay: 500 })]),
  S(["Échange de corps", "Body Swap"], "mentalism", [beam("Esprit.filaments"), back("Esprit.filaments", { delay: 200 }), tgt("Esprit.transe")]),
  S(["Confusion de masse", "Mass Confusion"], "mentalism", [area("Esprit.onde_choc", { scale: 1.3 }), tgt("Esprit.etourdi", { delay: 400 })]),
  S(["Clone miroir", "Mirror Clone"], "mentalism", [self("Esprit.symbole", { scale: 1.2 }), area("Lumière.scintillement", { delay: 400 })]),
  S(["Modeler le temps", "Mold Time"], "mentalism", [area("Esprit.portail", { scale: 1.4 }), area("Lumière.etoiles", { delay: 500 })]),
  S(["Fata Morgana améliorée", "Improved Fata Morgana"], "mentalism", [area("Esprit.symbole", { scale: 1.3 }), area("Lumière.scintillement", { delay: 400 })]),
  S(["Transmettre un talent", "Impart Talent"], "mentalism", [beam("Esprit.filaments"), tgt("Lumière.etoiles")]),
  S(["Graine mentale", "Mind Seed"], "mentalism", [beam("Esprit.filaments"), tgt("Esprit.symbole"), tgt("Esprit.chaines", { delay: 400 })]),
  // Bloodmarch : Oniromancie
  S(["Rêverie éveillée", "Daydream"], "dream", [self("Esprit.transe"), self("Lumière.etoiles", { scale: .7, delay: 300 })]),
  S(["Rêves accélérés", "Quickened Dreams"], "dream", [tgt("Esprit.transe"), tgt("Lumière.scintillement", { delay: 300 })]),
  S(["Somnambule", "Sleepwalker"], "dream", [beam("Esprit.filaments"), tgt("Esprit.transe")]),
  S(["Sonder le rêve", "Probe Dream"], "dream", [beam("Esprit.filaments"), tgt("Esprit.symbole")]),
  S(["Lien onirique", "Dream Link"], "dream", [self("Esprit.transe"), beam("Esprit.filaments", { delay: 300 }), tgt("Lumière.etoiles")]),
  S(["Rêves contagieux", "Contagious Dreams"], "dream", [area("Esprit.transe", { scale: 1.6 }), area("Lumière.etoiles", { delay: 500 })]),
  S(["Cauchemar sans fin", "Endless Nightmare"], "dream", [tgt("Esprit.transe"), tgt("Ombre.horreur", { delay: 300 }), tgt("Ombre.tenebres", { delay: 600 })]),
  S(["Rêve magique", "Magic Dream"], "dream", [self("Esprit.transe"), self("Lumière.soin_bleu", { delay: 400 })]),
  S(["Palais onirique", "Dream Palace"], "dream", [tgt("Esprit.transe"), tgt("Esprit.portail", { scale: .6, delay: 400 })]),
  S(["Manifester le rêve", "Manifest Dream"], "dream", [tgt("Lumière.etoiles"), tgt("Esprit.portail", { scale: .8, delay: 400 }), tgt("Terre.poussiere", { delay: 800 })]),
  S(["Souhait", "Wish"], "dream", [self("Lumière.etoiles", { scale: 1.4 }), area("Lumière.benediction", { delay: 500 })]),
  S(["Homme de sable", "Sandman"], "dream", [self("Terre.poussiere"), self("Esprit.transe", { delay: 400 })]),
  S(["Rêve astral", "Astral Dream"], "dream", [self("Esprit.transe"), self("Esprit.regard", { delay: 400 }), self("Lumière.etoiles", { delay: 700 })]),
  S(["Rêve du futur", "Future Dream"], "dream", [self("Esprit.transe"), self("Lumière.etoiles", { scale: 1.3, delay: 400 })]),
  // Bloodmarch : Magnétisme
  S(["Carte magnétique", "Magnetic Map"], "magnetism", [self("Terre.aura_in"), self("Esprit.regard", { delay: 300 })]),
  S(["Aimanter", "Magnetize"], "magnetism", [tgt("Terre.aura"), tgt("Foudre.impact", { scale: .5, delay: 300 })]),
  S(["Dévier le métal", "Deflect Metal"], "magnetism", [self("Terre.aura"), self("Esprit.onde_choc", { scale: .6, delay: 200 })]),
  S(["Désarmer", "Disarm"], "magnetism", [beam("Foudre.trait"), tgt("Esprit.onde_choc", { scale: .6 })]),
  S(["Lancer l'arme", "Launch Weapon"], "magnetism", [self("Terre.aura", { scale: .7 }), orb("Arme.dague_lancee"), tgt("Arme.impact")]),
  S(["Projeter", "Fling"], "magnetism", [beam("Foudre.trait"), tgt("Vent.rafale"), tgt("Esprit.onde_choc", { delay: 200 })]),
  S(["Vol magnétique", "Magnetic Flight"], "magnetism", [tgt("Terre.aura"), tgt("Vent.tourbillon", { scale: .7, delay: 300 })]),
  S(["Tempête de flèches", "Arrow Storm"], "magnetism", [self("Terre.aura"), orb("Arme.fleche", { delay: 300 }), tgt("Arme.impact")]),
  S(["Sentir le métal", "Sense Metal"], "magnetism", [area("Terre.aura_in", { scale: 1.3 }), self("Esprit.detection", { delay: 300 })]),
  S(["Télékinésie", "Telekinesis"], "magnetism", [beam("Foudre.trait"), tgt("Terre.aura"), tgt("Terre.poussiere", { delay: 400 })]),
  S(["Fixer", "Fixate"], "magnetism", [beam("Foudre.trait"), tgt("Esprit.chaines_fer")]),
  S(["Bouclier flottant", "Floating Shield"], "magnetism", [self("Terre.aura"), self("Arme.bouclier", { delay: 300 })]),
  S(["Sphère de lames", "Blade Sphere"], "magnetism", [self("Terre.aura", { scale: 1.2 }), self("Arme.entaille", { delay: 300 }), self("Arme.entaille", { delay: 700 })]),
  S(["Absorber le métal", "Absorb Metal"], "magnetism", [self("Terre.aura_in"), self("Terre.poussiere", { scale: .6, delay: 300 })]),
  S(["Modeler la gravité", "Mold Gravity"], "magnetism", [area("Terre.aura", { scale: 1.6 }), area("Vent.tourbillon", { delay: 500 })]),
  S(["Tenir ensemble", "Hold Together"], "magnetism", [tgt("Terre.aura_in"), tgt("Esprit.sceau", { delay: 300 })]),
  S(["Renverser le sort", "Reverse Spell"], "magnetism", [self("Esprit.bulle"), beam("Esprit.rayon", { delay: 200 }), tgt("Esprit.dissipation")])
];

/* -------------------------------------------- */
/*  Éléments des armes et des monstres          */
/* -------------------------------------------- */

/** Mots-clés d'élément dans le nom d'une arme ou d'une attaque. */
export const ELEMENTS = [
  { id: "feu", re: /feu|flamm|br[uû]l|incendi|fire|flame|burn/i, bolt: "Feu.trait", impact: "Feu.impact", linger: "Feu.flammes", breath: "Feu.souffle", melee: "Feu.epee" },
  { id: "glace", re: /glac|givre|froid|gel[ée]?|neige|frost|ice|cold|snow/i, bolt: "Glace.eclat", impact: "Glace.impact", linger: "Glace.pics", breath: "Glace.souffle" },
  { id: "foudre", re: /foudre|[ée]clair|[ée]lectr|tonnerre|lightning|thunder|shock/i, bolt: "Foudre.trait", impact: "Foudre.impact", breath: "Foudre.souffle" },
  { id: "poison", re: /poison|venin|venim|toxi|veno/i, bolt: "Poison.orbe", boltKind: "orb", impact: "Poison.impact", linger: "Poison.marque", breath: "Poison.souffle" },
  { id: "acide", re: /acid/i, bolt: "Acide.orbe", boltKind: "orb", impact: "Acide.impact", breath: "Acide.souffle" },
  { id: "ombre", re: /ombre|t[ée]n[èe]br|n[ée]cro|shadow|dark/i, bolt: "Ombre.orbe", boltKind: "orb", impact: "Ombre.impact" }
];

/* -------------------------------------------- */
/*  Armes (ordre : du plus précis au plus vague) */
/* -------------------------------------------- */

/** ranged : effet à distance ; opts.rangedKind / rangedScale / speed : réglage du projectile (ex. pierre qui vole). */
const W = (re, melee, ranged, opts = {}) => ({ re: new RegExp(re, "i"), melee, ranged, ...opts });
const HACHE = { rangedKind: "orb", rangedScale: 0.8, speed: 800 };
const JAVELOT = { rangedKind: "orb", rangedScale: 1.2, speed: 1100 };
const CAILLOU = { rangedKind: "orb", rangedScale: 0.35, speed: 900 };

export const WEAPONS = [
  W("deux mains.*(épée|epee)|(épée|epee).*deux mains|two-handed sword|greatsword", "Arme.epee_2m"),
  W("hache.*deux mains|two-handed axe|greataxe", "Arme.hache_2m"),
  W("grand marteau|heavy warhammer|maul", "Arme.grand_marteau"),
  W("francisque|throwing axe", "Arme.hachette", "Combat.hache_lancee", HACHE),
  W("couteau de lancer|throwing knife", "Arme.dague", "Arme.dague_lancee"),
  W("javelot|throwing spear|javelin", "Arme.lance", "Combat.javelot", JAVELOT),
  W("arbal[eè]te|crossbow", null, "Arme.carreau"),
  W("\\barc\\b|bow|fl[eè]che|arrow", null, "Arme.fleche"),
  W("fronde|sling", null, "Arme.bille", CAILLOU),
  W("caillou|pierre|rock|stone", null, "Arme.pierre", CAILLOU),
  W("dague|couteau|dagger|knife", "Arme.dague", "Arme.dague_lancee"),
  W("rapi[eè]re|rapier", "Arme.rapiere"),
  W("fauchon|falchion", "Arme.fauchon"),
  W("cimeterre|scimitar", "Arme.cimeterre"),
  W("épée courte|epee courte|shortsword", "Arme.epee_courte"),
  W("épée|epee|sword", "Arme.epee"),
  W("hache de guerre|battleaxe", "Arme.hache_guerre"),
  W("hachette|hache|axe", "Arme.hachette", "Combat.hache_lancee", HACHE),
  W("hallebarde|halberd", "Arme.hallebarde"),
  W("\\bglaive|vouge|guisarme", "Arme.glaive"),
  W("\\bfaux\\b|scythe", "Arme.faux"),
  W("faucille|serpe|sickle", "Arme.faucille"),
  W("trident", "Arme.trident", "Combat.javelot", JAVELOT),
  W("pique|lance|pike|spear", "Arme.lance", "Combat.javelot", JAVELOT),
  W("fléau|fleau|morgenstern|flail|morningstar", "Arme.fleau"),
  W("marteau de guerre|warhammer", "Arme.marteau_guerre"),
  W("marteau|pioche|hammer|pickaxe", "Arme.marteau"),
  W("masse|mace", "Arme.masse"),
  W("massue|greatclub", "Arme.massue"),
  W("gourdin|club", "Arme.gourdin"),
  W("bâton|baton|staff", "Arme.baton"),
  W("bouclier|shield", "Arme.bouclier")
];

/** Attaques de monstres (objets « monsterAttack »). */
export const CREATURE = [
  W("souffle|haleine|crach|breath|spit", null, "Feu.souffle"),
  W("morsure|mord|m[âa]choire|d[ée]vor|bite|crocs|fangs", null, null, { frappe: "Combat.morsure" }),
  W("tentacul|appendice|[ée]trein|liane|racine|tentacle", null, null, { frappe: "Combat.tentacule" }),
  W("\\bdard|aiguillon|[ée]pine|pique|perfor|sting", null, null, { frappe: "Combat.estoc" }),
  W("toile|\\bweb", null, null, { frappe: "Combat.toile" }),
  W("griff|claw|serre|talon", "Arme.griffe_monstre", null, { impact: "Combat.griffes" }),
  W("pi[ée]tin|[ée]cras|stomp|trampl", null, null, { frappe: "Combat.choc", frappeScale: 1.7, sol: "Terre.fissure" }),
  W("charge|bouscul|renvers|corne|horn", "Arme.charge_monstre", null, { impact: "Combat.bousculade" }),
  W("pince|pincer", "Arme.pince"),
  W("queue|tail", null, null, { frappe: "Combat.tentacule" }),
  W("poing|coup|frappe|fist|punch|slam", "Arme.coup_monstre")
];

export const DEFAULTS = {
  melee: "Arme.entaille",
  ranged: "Arme.fleche",
  creature: "Arme.griffe_monstre",
  unarmed: "Arme.poing",
  hit: "Combat.choc",
  mishap: "Sang.malediction"
};

/** Effets quand un personnage ou un monstre perd des points d'attribut. */
export const DAMAGE = {
  strength: ["Sang.gerbe", "Combat.sang"],
  agility: ["Combat.sang"],
  wits: ["Esprit.etourdi"],
  empathy: ["Ombre.peur"],
  broken: "Combat.flaque"
};

/* -------------------------------------------- */
/*  Effets créés pour ce module                 */
/* -------------------------------------------- */

export const CUSTOM_DB = {
  cercle: Object.fromEntries(["divination", "sang", "mort", "generale", "guerison", "metamorphose", "pierre", "symbolisme", "demon"]
    .map((k) => [k, `modules/fl-effets/assets/cercle_${k}.webm`])),
  orbe: Object.fromEntries(["sang", "poison", "ombre", "acide"].map((k) => [k, `modules/fl-effets/assets/orbe_${k}.webm`])),
  eclat: Object.fromEntries(["sang", "poison", "ombre", "acide"].map((k) => [k, `modules/fl-effets/assets/eclat_${k}.webm`])),
  nuage: { poison: "modules/fl-effets/assets/nuage_poison.webm" },
  brume: { sang: "modules/fl-effets/assets/brume_sang.webm" },
  vrilles: { ombre: "modules/fl-effets/assets/vrilles_ombre.webm" },
  combat: { taille: [1, 2].map((n) => `modules/fl-effets/assets/combat/taille_${n}.webm`),
    ...Object.fromEntries(["estoc", "choc", "griffes", "morsure", "tentacule", "peur", "parade", "bois", "esquive", "armure", "lignes", "sang", "flaque",
      "crane", "mort", "hache_lancee", "javelot", "fleche_plantee", "bousculade", "desarme", "lutte", "fleche", "carreau", "dague_lancee", "rocher"].map((k) => [k, `modules/fl-effets/assets/combat/${k}.webm`])) },
  magie: Object.fromEntries(["lueur", "sonde", "aura_sauvage", "aura_pierre", "tempete_neige", "armure_glace", "gel_sol", "cercle_feu", "cendres", "petales", "vertige", "glas", "marque", "toile", "aspiration", "pousses", "vent", "dissipe", "brume", "lames", "flammes", "explosion", "givre", "pics", "foudre", "arcs", "fissure", "poussiere", "feuilles", "ronces", "essaim", "venin", "oeil", "runes", "portail", "songe", "mains", "ame", "tenebres", "lucioles", "etoiles", "rayons", "soin", "sang_rituel", "eau", "tornade", "lave", "chaines", "bulle", "onde", "limaille"].map((k) => [k, `modules/fl-effets/assets/magie/${k}.webm`])),
  talent: Object.fromEntries(["rage", "atout", "predateur", "masque", "bouclier", "chant", "galop", "vise", "assassin", "or"].map((k) => [k, `modules/fl-effets/assets/magie/${k}.webm`])),
  frappe: Object.fromEntries(["epee", "epee2m", "sabre", "rapiere", "dague", "hache", "hache2m", "masse", "marteau", "fleau", "gourdin", "baton", "lance", "hallebarde", "faux", "trident", "bouclier", "poing", "patte", "epee_feu"].map((k) => [k, `modules/fl-effets/assets/frappe/${k}.webm`])),
  rayon: Object.fromEntries(["magie", "ombre", "eclair", "givre", "feu", "lumiere", "vert", "sang"].map((k) => [k, `modules/fl-effets/assets/rayon/${k}.webm`])),
  souffle: Object.fromEntries(["feu", "glace", "poison"].map((k) => [k, `modules/fl-effets/assets/souffle/${k}.webm`])),
  pierre: { fronde: "modules/fl-effets/assets/pierre_fronde.webm" }
};

/* -------------------------------------------- */
/*  Sons (fichiers du dossier sons/, faits pour  */
/*  ce module ; remplaçables par les vôtres)      */
/* -------------------------------------------- */

export const SONS = {
  whoosh_leger: "Arme légère qui fend l'air",
  whoosh_lourd: "Arme lourde qui fend l'air",
  lame: "Coup de lame (tranchant)",
  chair: "Coup d'estoc (pointe)",
  choc: "Coup contondant",
  griffes: "Griffes",
  morsure: "Morsure",
  rugissement: "Rugissement de monstre",
  corde: "Arc (corde qui claque)",
  arbalete: "Arbalète",
  fronde: "Fronde / arme lancée",
  impact_fleche: "Flèche ou carreau qui se plante",
  parade: "Parade (métal contre métal)",
  feu: "Feu",
  glace: "Glace",
  foudre: "Foudre",
  poison: "Poison / acide",
  ombre: "Ombre / sang / mort",
  terre: "Terre",
  vent: "Vent",
  magie: "Magie",
  soin: "Soin",
  incantation: "Cercle d'incantation",
  cloche: "Cloche (glas)",
  incident: "Incident magique",
  sang: "Blessure (Force ou Agilité perdue)",
  esprit: "Sonné (Esprit perdu)",
  peur: "Effroi (Empathie perdue)",
  brise: "Brisé"
};

/** Nombre de versions de chaque son (lame.ogg, lame-2.ogg…) : on en tire une au hasard. */
export const VARIANTES = {"whoosh_leger": 3, "whoosh_lourd": 3, "lame": 5, "chair": 3, "choc": 3, "brise": 1, "morsure": 3, "rugissement": 5, "impact_fleche": 2, "parade": 5, "feu": 2, "glace": 3, "foudre": 3, "terre": 2, "vent": 2, "soin": 3, "magie": 2, "ombre": 4, "incantation": 1, "griffes": 1, "corde": 1, "arbalete": 1, "fronde": 1, "poison": 1, "incident": 1, "sang": 1, "esprit": 1, "peur": 1};

/**
 * Effet d'impact d'une attaque : taille, estoc ou choc. `type` = coup choisi dans fl-combat (slash, stab, punch…), s'il est connu.
 */
export function impactDe(item, { type = null, distance = false } = {}) {
  if (!item || type === "punch") return "Combat.choc";
  const name = item.name ?? "", f = item.system?.features ?? {};
  const contondant = /fronde|sling|caillou|pierre|rock|stone|masse|marteau|gourdin|massue|b[âa]ton|mace|hammer|club|staff|fl[ée]au|bouclier|shield/i;
  if (item.type === "monsterAttack") return { slash: "Combat.griffes", stab: "Combat.estoc", blunt: "Combat.choc" }[item.system?.damageType] ?? "Combat.choc";
  if (distance) {
    if (contondant.test(name) || (f.blunt && !f.pointed && !f.edged)) return "Combat.choc";
    if (/hache|francisque|axe/i.test(name)) return "Combat.taille";
    return /\barc\b|bow|arbal[eè]te|fl[eè]che|arrow/i.test(name) ? "Combat.fleche_plantee" : "Combat.estoc";
  }
  if (type === "stab") return "Combat.estoc";
  if (f.edged && (type === "slash" || !f.blunt)) return "Combat.taille";
  if (f.blunt) return "Combat.choc";
  if (f.pointed) return "Combat.estoc";
  return contondant.test(name) ? "Combat.choc" : /lance|pique|dague|couteau|trident|rapi[eè]re|spear|pike|dagger|knife/i.test(name) ? "Combat.estoc" : "Combat.taille";
}

/** Actions de combat du système, animées quand le jet réussit : sur la cible, ou sur soi. */
export const ACTIONS = {
  shove: { cible: "Combat.bousculade", son: "choc" },
  disarm: { cible: "Combat.desarme", son: "parade" },
  grapple: { cible: "Combat.lutte", son: "whoosh_lourd" },
  "grapple-attack": { cible: "Combat.choc", son: "choc" },
  "break-free": { soi: "Combat.esquive", son: "whoosh_lourd" },
  dodge: { soi: "Combat.esquive", son: "whoosh_leger" },
  parry: { soi: "Combat.parade", son: "parade" },
  run: { soi: "Combat.esquive", son: "whoosh_leger" },
  retreat: { soi: "Combat.esquive", son: "whoosh_leger" },
  flee: { soi: "Combat.esquive", son: "whoosh_leger" },
  heal: { cible: "Lumière.soin_vert", son: "soin" }
};

const LOURD = /deux mains|two-handed|great|hache|axe|marteau|hammer|masse|mace|massue|gourdin|club|fl[ée]au|flail|morgenstern|morningstar|hallebarde|halberd|pioche/i;
const SON_ELEMENT = { feu: "feu", glace: "glace", foudre: "foudre", poison: "poison", acide: "poison", ombre: "ombre" };
const SON_GROUPE = { "Feu": "feu", "Glace": "glace", "Foudre": "foudre", "Poison": "poison", "Acide": "poison", "Sang": "ombre", "Ombre": "ombre",
  "Terre": "terre", "Vent": "vent", "Lumière": "magie", "Nature": "magie", "Eau": "magie", "Esprit": "magie", "Cercle": "magie", "Arme": "whoosh_leger" };
const SON_RAYON = { feu: "feu", givre: "glace", glace: "glace", eclair: "foudre", sang: "ombre", ombre: "ombre", poison: "poison" };
const SON_MAGIE = { aura_pierre: "terre", tempete_neige: "glace", armure_glace: "glace", gel_sol: "glace", cercle_feu: "feu", cendres: "feu", aura_sauvage: "vent", vent: "vent", glas: "cloche", marque: "ombre", aspiration: "ombre", pousses: "vent", toile: "whoosh_leger", flammes: "feu", explosion: "feu", lave: "feu", givre: "glace", foudre: "foudre", arcs: "foudre", pics: "terre", fissure: "terre", poussiere: "terre", tornade: "vent", feuilles: "vent",
  essaim: "poison", venin: "poison", mains: "ombre", ame: "ombre", tenebres: "ombre", sang_rituel: "ombre", chaines: "parade", rayons: "soin", soin: "soin", onde: "choc" };

/**
 * Sons d'une attaque ou d'un sort : { depart, impact }.
 * depart = au lancement (coup qui part, corde, incantation) ; impact = quand l'effet touche.
 */
export function sonsPour(item, recipe) {
  if (!recipe) return {};
  if (recipe.son) return { depart: recipe.son };
  if (recipe.isSpell) {
    const main = recipe.steps.find((s) => !s.onHit) ?? recipe.steps[0];
    const son = recipe.school === "healing" ? "soin" : SON_MAGIE[main?.fx?.match(/^Magie\.(.+)/)?.[1]] ?? SON_RAYON[main?.fx?.match(/^(?:Rayon|Souffle)\.(.+)/)?.[1]] ?? SON_GROUPE[FX[main?.fx]?.group] ?? "magie";
    return { depart: son };
  }
  if (!item) return { depart: "whoosh_leger", impact: "choc" };
  const name = item.name ?? "";
  const sys = item.system ?? {};
  const el = ELEMENTS.find((e) => e.re.test(name));
  const main = recipe.steps.find((s) => !s.onHit) ?? recipe.steps[0];
  const ranged = main && !["melee", "oriente", "area", "target"].includes(main.kind);
  const elSon = el ? SON_ELEMENT[el.id] : null;

  if (item.type === "monsterAttack") {
    if (ranged) return { depart: elSon ?? "rugissement", impact: elSon ? null : "choc" };
    let impact = /morsure|mord|bite|crocs|fangs/i.test(name) ? "morsure"
      : /griff|claw|serre|talon/i.test(name) ? "griffes"
      : { stab: "chair", slash: "griffes", blunt: "choc", fear: "peur" }[sys.damageType] ?? "choc";
    if (elSon) impact = elSon;
    return { depart: sys.damageType === "fear" ? "rugissement" : "whoosh_lourd", impact };
  }

  if (ranged) {
    const depart = /arbal[eè]te|crossbow/i.test(name) ? "arbalete" : /\barc\b|bow/i.test(name) ? "corde"
      : /fronde|sling/i.test(name) ? "fronde" : "whoosh_leger";
    const impact = /fronde|sling|caillou|pierre|rock|stone/i.test(name) ? "choc" : "impact_fleche";
    return { depart: elSon && el.bolt ? elSon : depart, impact: elSon ?? impact };
  }
  const f = sys.features ?? {};
  const impact = f.blunt && !f.edged ? "choc" : f.pointed && !f.edged ? "chair" : f.edged ? "lame"
    : /masse|marteau|gourdin|massue|b[âa]ton|mace|hammer|club|staff|fl[ée]au|bouclier|shield/i.test(name) ? "choc"
    : /lance|pique|dague|couteau|trident|spear|pike|dagger|knife/i.test(name) ? "chair" : "lame";
  return { depart: LOURD.test(name) ? "whoosh_lourd" : "whoosh_leger", impact: elSon ?? impact };
}

/* -------------------------------------------- */
/*  Sorts réalistes                             */
/* -------------------------------------------- */

/** Effet du pack -> effet réaliste (le catalogue garde les deux). Un objet change aussi la façon de le jouer. */
export const REALISTE = {
  "Feu.incantation": "Magie.cercle_feu",
  "Feu.trait": { fx: "Rayon.feu", kind: "beam", wait: -650 },
  "Feu.rayon": { fx: "Rayon.feu", kind: "beam", wait: -650 },
  "Feu.boule": { fx: "Rayon.feu", kind: "beam", wait: -650 },
  "Feu.explosion": "Magie.explosion",
  "Feu.impact": "Magie.explosion",
  "Feu.flammes": "Magie.flammes",
  "Feu.anneau": "Magie.cercle_feu",
  "Feu.eruption": "Magie.flammes",
  "Feu.sol": "Magie.cendres",
  "Feu.sol2": "Magie.cendres",
  "Feu.bouclier": "Magie.cercle_feu",
  "Feu.bouclier_dessous": "Magie.cercle_feu",
  "Feu.souffle": { fx: "Souffle.feu", kind: "beam", wait: -950 },
  "Feu.souffle_cone": { fx: "Souffle.feu", kind: "beam", wait: -950 },
  "Feu.epee": { fx: "Frappe.epee_feu", kind: "oriente", wait: -600 },
  "Glace.incantation": "Magie.tempete_neige",
  "Glace.aura": "Magie.tempete_neige",
  "Glace.trait": { fx: "Rayon.givre", kind: "beam", wait: -650 },
  "Glace.eclat": { fx: "Rayon.givre", kind: "beam", wait: -650 },
  "Glace.boule": { fx: "Rayon.givre", kind: "beam", wait: -650 },
  "Glace.impact": "Magie.givre",
  "Glace.pics": "Magie.givre",
  "Glace.sol": "Magie.gel_sol",
  "Glace.bouclier": "Magie.armure_glace",
  "Glace.tempete": "Magie.tempete_neige",
  "Glace.souffle": { fx: "Souffle.glace", kind: "beam", wait: -950 },
  "Glace.cone": "Magie.tempete_neige",
  "Foudre.trait": { fx: "Rayon.eclair", kind: "beam", wait: -650 },
  "Foudre.eclair": { fx: "Rayon.eclair", kind: "beam", wait: -650 },
  "Foudre.chaine": { fx: "Rayon.eclair", kind: "beam", wait: -650 },
  "Foudre.frappe": "Magie.foudre",
  "Foudre.impact": "Magie.arcs",
  "Foudre.orage": "Magie.foudre",
  "Foudre.souffle": { fx: "Rayon.eclair", kind: "beam", wait: -650 },
  "Poison.impact": "Magie.venin",
  "Poison.nuage": "Magie.venin",
  "Poison.marque": "Magie.venin",
  "Poison.fleche": { fx: "Combat.fleche", kind: "orb", wait: -50, scale: 1.7, speed: 2200 },
  "Poison.souffle": { fx: "Souffle.poison", kind: "beam", wait: -950 },
  "Acide.impact": "Magie.venin",
  "Acide.souffle": { fx: "Souffle.poison", kind: "beam", wait: -950 },
  "Sang.orbe": { fx: "Rayon.sang", kind: "beam", wait: -650 },
  "Sang.impact": { fx: "Combat.sang", kind: "oriente" },
  "Sang.brume": "Magie.sang_rituel",
  "Sang.gerbe": { fx: "Combat.sang", kind: "oriente" },
  "Sang.gerbe_cote": { fx: "Combat.sang", kind: "oriente" },
  "Sang.goutte": "Magie.sang_rituel",
  "Sang.malediction": "Magie.marque",
  "Ombre.orbe": { fx: "Rayon.ombre", kind: "beam", wait: -650 },
  "Ombre.impact": "Magie.tenebres",
  "Ombre.vrilles": "Magie.mains",
  "Ombre.tenebres": "Magie.tenebres",
  "Ombre.filaments": { fx: "Rayon.ombre", kind: "beam", wait: -650 },
  "Ombre.aspiration": "Magie.aspiration",
  "Ombre.crane": "Magie.ame",
  "Ombre.onde": "Magie.onde",
  "Ombre.glas": "Magie.glas",
  "Ombre.peur": "Combat.peur",
  "Ombre.horreur": "Combat.peur",
  "Ombre.malediction": "Magie.marque",
  "Ombre.desintegration": { fx: "Rayon.vert", kind: "beam", wait: -650 },
  "Ombre.gouffre": "Magie.portail",
  "Lumière.trait": { fx: "Rayon.lumiere", kind: "beam", wait: -650 },
  "Lumière.flamme": "Magie.rayons",
  "Lumière.benediction": "Magie.rayons",
  "Lumière.lueur": "Magie.lueur",
  "Lumière.etoiles": "Magie.etoiles",
  "Lumière.scintillement": "Magie.lucioles",
  "Lumière.soin_or": "Magie.soin",
  "Lumière.soin_vert": "Magie.soin",
  "Lumière.soin_bleu": "Magie.soin",
  "Lumière.soin_grand": "Magie.soin",
  "Lumière.remede": "Magie.soin",
  "Nature.feuilles": "Magie.feuilles",
  "Nature.envol": "Magie.feuilles",
  "Nature.ronces": "Magie.ronces",
  "Nature.liane": "Magie.ronces",
  "Nature.pousse": "Magie.pousses",
  "Nature.aura": "Magie.aura_sauvage",
  "Nature.aura_out": "Magie.aura_sauvage",
  "Nature.aura_bois": "Magie.aura_sauvage",
  "Nature.aura_bois_in": "Magie.aura_sauvage",
  "Nature.griffes": "Combat.griffes",
  "Nature.morsure": "Combat.morsure",
  "Terre.incantation": "Magie.aura_pierre",
  "Terre.rocher": { fx: "Combat.rocher", kind: "orb", wait: -50, scale: 1.1, speed: 800 },
  "Terre.eboulis": "Magie.pics",
  "Terre.fissure": "Magie.fissure",
  "Terre.seisme": "Magie.fissure",
  "Terre.poussiere": "Magie.poussiere",
  "Terre.aura": "Magie.aura_pierre",
  "Terre.aura_in": "Magie.aura_pierre",
  "Vent.rafale": "Magie.vent",
  "Vent.tourbillon": "Magie.tornade",
  "Vent.lignes": "Magie.vent",
  "Vent.mur": "Magie.tornade",
  "Eau.incantation": "Magie.eau",
  "Eau.impact": "Magie.eau",
  "Eau.gerbe": "Magie.eau",
  "Esprit.filaments": { fx: "Rayon.magie", kind: "beam", wait: -650 },
  "Esprit.rayon": { fx: "Rayon.magie", kind: "beam", wait: -650 },
  "Esprit.symbole": "Magie.songe",
  "Esprit.transe": "Magie.songe",
  "Esprit.chaines": "Magie.chaines",
  "Esprit.chaines_fer": "Magie.chaines",
  "Esprit.runes": "Magie.runes",
  "Esprit.bulle": "Magie.bulle",
  "Esprit.sceau": "Magie.runes",
  "Esprit.rune_garde": "Magie.runes",
  "Esprit.detection": "Magie.sonde",
  "Esprit.regard": "Magie.oeil",
  "Esprit.dissipation": "Magie.dissipe",
  "Esprit.portail": "Magie.portail",
  "Esprit.coeur": "Magie.petales",
  "Esprit.musique": "Talent.chant",
  "Esprit.son": "Magie.onde",
  "Esprit.onde_choc": "Magie.onde",
  "Esprit.etourdi": "Magie.vertige",
  "Combat.toile": "Magie.toile",
  "Arme.epee": { fx: "Frappe.epee", kind: "oriente", wait: -450 },
  "Arme.epee_courte": { fx: "Frappe.epee", kind: "oriente", wait: -450, scale: 0.88 },
  "Arme.epee_2m": { fx: "Frappe.epee2m", kind: "oriente", wait: -450, scale: 1.08 },
  "Arme.fauchon": { fx: "Frappe.sabre", kind: "oriente", wait: -450 },
  "Arme.cimeterre": { fx: "Frappe.sabre", kind: "oriente", wait: -450 },
  "Arme.dague": { fx: "Frappe.dague", kind: "oriente", wait: -450 },
  "Arme.hachette": { fx: "Frappe.hache", kind: "oriente", wait: -450, scale: 0.88 },
  "Arme.hache_guerre": { fx: "Frappe.hache", kind: "oriente", wait: -450 },
  "Arme.hache_2m": { fx: "Frappe.hache2m", kind: "oriente", wait: -450, scale: 1.08 },
  "Arme.masse": { fx: "Frappe.masse", kind: "oriente", wait: -450 },
  "Arme.marteau": { fx: "Frappe.marteau", kind: "oriente", wait: -450, scale: 0.9 },
  "Arme.marteau_guerre": { fx: "Frappe.marteau", kind: "oriente", wait: -450 },
  "Arme.grand_marteau": { fx: "Frappe.marteau", kind: "oriente", wait: -450, scale: 1.15 },
  "Arme.fleau": { fx: "Frappe.fleau", kind: "oriente", wait: -450 },
  "Arme.gourdin": { fx: "Frappe.gourdin", kind: "oriente", wait: -450, scale: 0.9 },
  "Arme.massue": { fx: "Frappe.gourdin", kind: "oriente", wait: -450, scale: 1.15 },
  "Arme.baton": { fx: "Frappe.baton", kind: "oriente", wait: -450 },
  "Arme.lance": { fx: "Frappe.lance", kind: "oriente", wait: -450 },
  "Arme.trident": { fx: "Frappe.trident", kind: "oriente", wait: -450 },
  "Arme.hallebarde": { fx: "Frappe.hallebarde", kind: "oriente", wait: -450 },
  "Arme.glaive": { fx: "Frappe.hallebarde", kind: "oriente", wait: -450 },
  "Arme.faux": { fx: "Frappe.faux", kind: "oriente", wait: -450 },
  "Arme.faucille": { fx: "Frappe.sabre", kind: "oriente", wait: -450, scale: 0.72 },
  "Arme.rapiere": { fx: "Frappe.rapiere", kind: "oriente", wait: -450 },
  "Arme.os": { fx: "Frappe.gourdin", kind: "oriente", wait: -450, scale: 0.9 },
  "Arme.bouclier": { fx: "Frappe.bouclier", kind: "oriente", wait: -450 },
  "Arme.poing": { fx: "Frappe.poing", kind: "oriente", wait: -450 },
  "Arme.coup_monstre": { fx: "Frappe.patte", kind: "oriente", wait: -450, scale: 1.4 },
  "Arme.entaille": { fx: "Combat.taille", kind: "oriente", wait: -450 },
  "Arme.griffe_monstre": { fx: "Combat.griffes", kind: "oriente", wait: -900 },
  "Arme.pince": { fx: "Combat.griffes", kind: "oriente", wait: -900 },
  "Arme.charge_monstre": { fx: "Combat.bousculade", kind: "oriente", wait: -850 },
  "Arme.fleche": { fx: "Combat.fleche", kind: "orb", wait: -50, scale: 1.7, speed: 2200 },
  "Arme.carreau": { fx: "Combat.carreau", kind: "orb", wait: -50, scale: 1.5, speed: 2600 },
  "Arme.dague_lancee": { fx: "Combat.dague_lancee", kind: "orb", wait: -50, speed: 1300 },
  "Arme.bille": { fx: "Combat.rocher", kind: "orb", wait: -50, scale: .5, speed: 1500 },
  "Arme.pierre": { fx: "Combat.rocher", kind: "orb", wait: -50, scale: .7, speed: 1000 },
  "Arme.impact": "Combat.estoc"
};
/** Exceptions par école. */
export const REALISTE_ECOLE = {
  swarm: { "Poison.nuage": "Magie.essaim", "Poison.orbe": { fx: "Magie.essaim", kind: "orb", wait: -50, scale: 1.6, speed: 350 } },
  magma: { "Feu.sol": "Magie.lave", "Feu.sol2": "Magie.lave", "Feu.anneau": "Magie.cercle_feu" },
  demon: { "Feu.sol": "Magie.lave", "Feu.sol2": "Magie.lave" },
  magnetism: { "Terre.aura": "Magie.limaille", "Terre.aura_in": "Magie.limaille" }
};
/** Un rayon joué « sur place » (sans cible à atteindre) devient son équivalent rond. */
export const SUR_PLACE = {
  "Rayon.magie": "Magie.songe", "Rayon.ombre": "Magie.tenebres", "Rayon.eclair": "Magie.arcs", "Rayon.givre": "Magie.givre", "Rayon.feu": "Magie.flammes",
  "Rayon.lumiere": "Magie.rayons", "Rayon.vert": "Magie.dissipe", "Rayon.sang": "Magie.sang_rituel", "Souffle.feu": "Magie.explosion", "Souffle.glace": "Magie.tempete_neige", "Souffle.poison": "Magie.venin"
};
/** Taille de chaque effet, en largeurs de jeton, quand il se joue sur un jeton : réglée pour l'entourer sans le noyer. */
export const TAILLES = {
  Frappe: 3.4,
  "Magie.flammes": 1.9, "Magie.explosion": 2.8, "Magie.givre": 2.4, "Magie.pics": 2.3, "Magie.foudre": 3.2, "Magie.arcs": 2.2, "Magie.fissure": 2.8, "Magie.poussiere": 2.6,
  "Magie.feuilles": 2.8, "Magie.ronces": 2.4, "Magie.essaim": 3.2, "Magie.venin": 2.5, "Magie.oeil": 2, "Magie.runes": 2.4, "Magie.portail": 2.3, "Magie.songe": 2.5, "Magie.mains": 2.7,
  "Magie.ame": 2, "Magie.tenebres": 2.4, "Magie.lucioles": 2.8, "Magie.etoiles": 2.8, "Magie.rayons": 2.5, "Magie.soin": 2.6, "Magie.sang_rituel": 2.5, "Magie.eau": 2.6, "Magie.tornade": 2.6,
  "Magie.lave": 2.6, "Magie.chaines": 1.9, "Magie.bulle": 1.7, "Magie.onde": 3, "Magie.limaille": 2.7, "Magie.lueur": 2.8, "Magie.sonde": 3, "Magie.aura_sauvage": 2.3, "Magie.aura_pierre": 2.3,
  "Magie.tempete_neige": 2.7, "Magie.armure_glace": 2.3, "Magie.gel_sol": 2.5, "Magie.cercle_feu": 2.3, "Magie.cendres": 2.6, "Magie.petales": 2.6, "Magie.vertige": 2.3, "Magie.glas": 2.2,
  "Magie.marque": 1.9, "Magie.toile": 2.1, "Magie.aspiration": 2.6, "Magie.pousses": 2.6, "Magie.vent": 3, "Magie.dissipe": 2.8, "Magie.brume": 3, "Magie.lames": 3,
  "Talent.rage": 2.4, "Talent.atout": 3, "Talent.predateur": 2.1, "Talent.masque": 1.8, "Talent.bouclier": 1.7, "Talent.chant": 2.6, "Talent.galop": 2.8, "Talent.vise": 2.2, "Talent.assassin": 2.1, "Talent.or": 2.4,
  "Combat.taille": 2.1, "Combat.estoc": 2, "Combat.choc": 2.1, "Combat.griffes": 1.8, "Combat.morsure": 2, "Combat.tentacule": 2.4, "Combat.peur": 2.4, "Combat.parade": 2, "Combat.bois": 2, "Combat.armure": 1.9,
  "Combat.esquive": 2.1, "Combat.lignes": 2.9, "Combat.sang": 2.2, "Combat.flaque": 2, "Combat.crane": 1.5, "Combat.mort": 2.2, "Combat.fleche_plantee": 1.6, "Combat.bousculade": 2.2, "Combat.desarme": 2.4, "Combat.lutte": 1.6
};
/** Boucles longues du pack : coupées en fondu au bout de ce temps (ms). */
export const DUREE_MAX = 4000;
export const BOUCLES = /^(Lumière\.lueur|Sang\.goutte|Nature\.(aura.*|pousse)|Terre\.aura.*|Glace\.(incantation|aura|sol|bouclier|tempete|souffle)|Feu\.(anneau|sol2?|bouclier.*|souffle.*|flammes)|Esprit\.(coeur|runes|sceau|rune_garde)|Poison\.(marque|souffle)|Acide\.souffle|Vent\.lignes|Ombre\.(peur|horreur|gouffre)|Lumière\.trait|Combat\.toile)$/;
/** Sorts emblématiques : leur propre mise en scène. */
export const SIGNATURES = {
  "Main du destin": [beam("Rayon.ombre"), tgt("Magie.mains", { scale: 1.3 }), tgt("Magie.ame", { delay: 900 })],
  "Arrachement de l'âme": [tgt("Magie.sang_rituel"), tgt("Magie.ame", { scale: 1.2, delay: 500 }), back("Rayon.ombre", { delay: 900 })],
  "Nécromancie": [area("Magie.fissure", { below: true, scale: .8 }), area("Magie.mains", { scale: .8, delay: 500 }), tgt("Magie.ame", { delay: 1000 })],
  "Langage des morts": [tgt("Magie.ame", { scale: 1.2 }), self("Magie.tenebres", { scale: .8, below: true, delay: 200 })],
  "Forme de spectre": [self("Magie.tenebres"), self("Magie.ame", { delay: 500 })],
  "Arrêt du temps": [area("Magie.onde"), area("Magie.etoiles", { delay: 400 })],
  "Forme animale": [self("Magie.feuilles", { scale: 1.2 }), self("Talent.predateur", { delay: 700 })],
  "Forme monstrueuse": [self("Magie.tenebres", { scale: 1.2 }), self("Talent.predateur", { scale: 1.3, delay: 500 }), self("Combat.griffes", { delay: 1500 })],
  "Allure féline": [self("Magie.poussiere", { scale: .6 }), self("Talent.predateur", { delay: 300 })],
  "Nez du loup": [self("Talent.predateur"), area("Magie.lucioles", { delay: 500 })],
  "Œil de faucon": [self("Magie.oeil", { scale: 1.2 }), self("Magie.feuilles", { delay: 500 })],
  "Vision nocturne": [self("Magie.sang_rituel"), self("Talent.predateur", { delay: 900 })],
  "Héroïsme": [tgt("Magie.sang_rituel"), tgt("Talent.rage", { delay: 700 })],
  "Guerrier de sang": [tgt("Magie.sang_rituel"), tgt("Talent.rage", { scale: 1.2, delay: 700 })],
  "Illusion": [tgt("Talent.masque", { scale: 1.2 }), tgt("Magie.lucioles", { delay: 700 })],
  "Images miroirs": [self("Talent.masque"), self("Magie.songe", { delay: 700 })],
  "Bouclier flottant": [self("Magie.limaille"), self("Talent.bouclier", { delay: 400 })],
  "Appel de la foudre": [tgt("Magie.foudre", { scale: 1.7 }), tgt("Magie.arcs", { delay: 450 })],
  "Maître des cieux": [area("Magie.tornade"), area("Magie.foudre", { delay: 700 }), area("Magie.foudre", { delay: 1300, scale: .8 })],
  "Sort divin": [area("Magie.rayons", { scale: 1.4 }), area("Magie.foudre", { scale: 1.3, delay: 700 })],
  "Appeler un météore": [area("Magie.explosion", { scale: 1.2 }), area("Magie.lave", { below: true, delay: 500 })],
  "Foyer": [tgt("Magie.lave", { below: true, scale: .7 }), tgt("Magie.flammes", { scale: .8, delay: 200 })],
  "Geyser": [tgt("Magie.fissure", { below: true }), tgt("Magie.eau", { scale: 1.6, delay: 400 })],
  "Éruption volcanique": [area("Magie.fissure", { below: true }), area("Magie.explosion", { delay: 500 }), area("Magie.lave", { below: true, delay: 900 })],
  "Invocation de golem": [area("Magie.fissure", { below: true }), area("Magie.pics", { scale: .7, delay: 500 })],
  "Croissance des plantes": [tgt("Magie.pousses", { below: true, scale: 1.2 }), tgt("Magie.ronces", { delay: 600 })],
  "Tissage du destin": [tgt("Magie.etoiles", { scale: 1.1 }), tgt("Magie.songe", { delay: 500 })],
  "Flèches de glace": [self("Magie.armure_glace"), beam("Rayon.givre", { delay: 500 }), tgt("Magie.givre", { scale: .8 })],
  "Rayon céleste": [tgt("Magie.rayons", { scale: 1.4 }), tgt("Magie.lueur", { delay: 300 }), tgt("Magie.cendres", { below: true, delay: 700 })],
  "Esprit de ruche": [self("Magie.essaim"), self("Magie.songe", { delay: 500 })],
  "Souffle de dragon": [self("Magie.cercle_feu"), beam("Souffle.feu", { delay: 400, wait: -900 }), tgt("Magie.flammes")],
  "Essaim de bouche": [self("Magie.essaim", { scale: .7 }), orb("Magie.essaim", { scale: 1.6, speed: 350, delay: 400 }), tgt("Magie.essaim")],
  "Brisure glaciaire": [area("Magie.tempete_neige"), area("Magie.givre", { delay: 500 })],
  "Lame flamboyante": [tgt("Magie.cercle_feu"), tgt("Frappe.epee_feu", { delay: 400 })],
  "Animer une arme": [tgt("Magie.aura_pierre", { below: true }), tgt("Frappe.epee", { delay: 500 })],
  "Sphère de lames": [self("Magie.limaille"), self("Magie.lames", { delay: 300 })],
  "Tempête de flèches": [self("Magie.limaille"), ...[0, 1, 2, 3, 4].map((k) => orb("Combat.fleche", { scale: 1.7, speed: 1900 + 90 * (k % 3), delay: k ? 0 : 400, wait: k < 4 ? -260 : -40 })), tgt("Combat.fleche_plantee"), tgt("Combat.sang", { delay: 100 })],
  "Lancer l'arme": [self("Magie.limaille", { scale: .8 }), orb("Combat.dague_lancee", { scale: 1.2, speed: 1100, delay: 400 }), tgt("Combat.estoc")],
  "Brouillard": [area("Magie.brume", { scale: 1.5 }), area("Magie.brume", { scale: 2, delay: 600 })],
  "Les Cloches de la mort": [self("Magie.glas", { scale: 1.4 }), area("Magie.onde", { scale: 1.6, delay: 500 }), area("Magie.mains", { scale: 1.2, delay: 1000 })],
  "Toile": [orb("Magie.toile", { scale: 1, speed: 500 }), tgt("Magie.toile", { scale: 1.2 })],
  "Embrasement": [self("Magie.cercle_feu"), area("Magie.cendres", { below: true, delay: 500 }), area("Magie.cercle_feu", { delay: 700 }), tgt("Magie.flammes", { delay: 1200 })],
  "Colonne de feu": [self("Magie.cercle_feu"), tgt("Magie.cendres", { below: true, delay: 500 }), tgt("Magie.flammes", { scale: 1.5, delay: 600 }), tgt("Magie.cercle_feu", { delay: 900 })],
  "Divination": [self("Magie.sonde"), self("Magie.etoiles", { delay: 500 })],
  "Porteur de lumière": [self("Magie.lueur"), area("Magie.lucioles", { scale: 1.2, delay: 500 })],
  "Bénédiction de la nature": [area("Magie.pousses", { below: true }), area("Magie.rayons", { delay: 600 })],
  "Merveille": [area("Magie.pousses", { below: true, scale: 1.3 }), area("Magie.feuilles", { scale: 1.2, delay: 500 }), area("Magie.rayons", { delay: 1000 })],
  "Vol de vie": [tgt("Magie.sang_rituel"), back("Rayon.ombre", { delay: 300 }), self("Magie.soin")]
};

/* -------------------------------------------- */
/*  Talents et Atout                            */
/* -------------------------------------------- */

const T = (noms, son, ...steps) => ({ noms, son, steps });
/** Un talent envoyé dans le tchat joue sa scène. Noms français et anglais, sans accents ni majuscules. */
export const TALENTS = [
  // Peuples
  T(["adaptation", "adaptive"], "magie", self("Magie.lucioles")),
  T(["paix interieure", "inner peace"], "soin", self("Magie.soin", { scale: 1.2 }), self("Magie.etoiles", { delay: 500 })),
  T(["energie psychique", "psychic power"], "magie", self("Magie.songe"), self("Magie.arcs", { delay: 300 })),
  T(["dur a cuire", "true grit"], "terre", self("Magie.pics", { below: true, scale: 1.2 })),
  T(["insaisissable", "hard to catch"], "whoosh_leger", self("Combat.esquive", { scale: 1.2 })),
  T(["instinct du predateur", "hunting instincts"], "rugissement", tgt("Talent.predateur", { scale: 1.2 })),
  T(["inebranlable", "unbreakable"], "rugissement", self("Talent.rage"), self("Combat.armure", { delay: 500 })),
  T(["nocturne", "nocturnal"], "ombre", self("Talent.predateur", { scale: 1.2 })),
  // Cavalier
  T(["voie du chevalier", "path of the knight"], "terre", self("Talent.galop", { below: true, scale: 1.4 }), self("Talent.bouclier", { delay: 500 })),
  T(["voie du compagnon", "path of the companion"], "terre", self("Talent.galop", { below: true, scale: 1.4 }), self("Magie.soin", { delay: 500 })),
  T(["voie des plaines", "path of the plains"], "vent", self("Talent.galop", { below: true, scale: 1.7 }), self("Combat.esquive", { scale: 1.2, delay: 300 })),
  // Chasseur
  T(["voie de la bete", "path of the beast"], "rugissement", self("Magie.feuilles"), tgt("Talent.predateur", { delay: 400 })),
  T(["voie de la fleche", "path of the arrow"], "corde", tgt("Talent.vise", { scale: 1.2 })),
  T(["voie de la foret", "path of the forest"], "vent", self("Magie.feuilles", { scale: 1.3 })),
  // Colporteur
  T(["voie de l'or", "path of gold"], "magie", self("Talent.or", { scale: 1.2 })),
  T(["voie de l'abondance", "path of many things"], "magie", self("Magie.lucioles"), self("Talent.or", { delay: 300 })),
  T(["voie du mensonge", "path of lies"], "magie", tgt("Talent.masque")),
  // Druide et Sorcier (les sorts ont leurs propres scènes)
  T(["voie de la clairvoyance", "path of sight"], "magie", self("Magie.oeil", { scale: 1.2 })),
  T(["voie de la guerison", "path of healing"], "soin", self("Magie.soin", { scale: 1.2 })),
  T(["voie de la metamorphose", "path of shifting shapes"], "magie", self("Magie.feuilles"), self("Talent.predateur", { delay: 500 })),
  T(["voie de la mort", "path of death"], "ombre", self("Magie.mains", { scale: 1.3 })),
  T(["voie de la pierre", "path of stone"], "terre", self("Magie.pics", { scale: 1.2 })),
  T(["voie du sang", "path of blood"], "ombre", self("Magie.sang_rituel", { scale: 1.2 })),
  T(["voie des signes", "path of signs"], "magie", self("Magie.runes", { scale: 1.2 })),
  // Guerrier
  T(["voie du bouclier", "path of the shield"], "parade", tgt("Talent.bouclier", { scale: 1.1 })),
  T(["voie de l'ennemi", "path of the enemy"], "magie", tgt("Magie.oeil")),
  T(["voie de l'epee", "path of the blade", "path of the sword"], "lame", self("Talent.rage", { scale: .9 }), self("Frappe.epee2m", { delay: 200 })),
  // Ménestrel
  T(["voie du chant", "path of the song"], "magie", area("Talent.chant")),
  T(["voie du cri de guerre", "path of the warcry"], "rugissement", area("Magie.onde"), self("Talent.rage", { delay: 150 })),
  T(["voie de l'hymne", "path of the hymn"], "soin", self("Talent.chant", { scale: 1.3 }), tgt("Magie.soin", { delay: 500 })),
  // Voleur
  T(["voie de l'assassin", "path of the killer"], "ombre", self("Talent.assassin", { scale: 1.1 })),
  T(["voie des masques", "path of the face"], "ombre", self("Talent.masque", { scale: 1.1 })),
  T(["voie du poison", "path of poison"], "poison", self("Magie.venin")),
  // Talents généraux
  T(["berserker"], "rugissement", self("Talent.rage", { scale: 1.2 }), self("Combat.lignes", { scale: 1.6 })),
  T(["bourreau", "executioner"], "ombre", tgt("Magie.ame"), tgt("Talent.assassin", { delay: 700 })),
  T(["chanceux", "lucky"], "magie", self("Talent.or"), self("Magie.lucioles", { delay: 300 })),
  T(["charge percutante", "fearsome charge", "charging attack"], "choc", self("Combat.esquive", { scale: 1.3 }), tgt("Combat.bousculade", { delay: 400 })),
  T(["combat a cheval", "mounted fighter", "horseback fighter"], "terre", self("Talent.galop", { below: true, scale: 1.4 })),
  T(["chasseur", "quartermaster hunter", "master of the hunt", "hunter"], "corde", self("Talent.vise"), self("Magie.feuilles", { delay: 300 })),
  T(["pisteur", "pathfinder", "explorateur", "wanderer"], "vent", self("Magie.feuilles")),
  T(["defenseur", "defender"], "parade", self("Combat.parade")),
  T(["empoisonneur", "poisoner"], "poison", self("Magie.venin", { scale: .8 })),
  T(["herboriste", "herbalist"], "soin", self("Magie.feuilles", { scale: .8 }), self("Magie.soin", { delay: 400 })),
  T(["forgeron", "smith", "blacksmith"], "parade", self("Frappe.marteau", { scale: .8 }), self("Combat.parade", { delay: 330 })),
  T(["batisseur", "builder"], "terre", self("Frappe.marteau", { scale: .8 }), self("Magie.poussiere", { scale: .7, delay: 330 })),
  T(["chef de camp", "quartermaster", "cuisinier", "chef", "cook"], "feu", self("Magie.flammes", { scale: .8 })),
  T(["marin", "sailor", "pecheur", "fisher", "fisherman"], "magie", self("Magie.eau")),
  T(["impassible", "cold blooded", "cold-blooded"], "glace", self("Magie.givre", { below: true, scale: 1.1 })),
  T(["impitoyable", "vaillance", "fearless", "incorruptible"], "parade", self("Combat.armure", { scale: 1.1 })),
  T(["intimidation", "threatening"], "peur", tgt("Combat.peur", { scale: 1.2 })),
  T(["langue de vipere", "sharp tongue"], "poison", tgt("Magie.venin", { scale: .7 })),
  T(["maitre des couteaux", "knife fighter"], "lame", self("Talent.assassin")),
  T(["maitre des haches", "axe fighter"], "lame", self("Frappe.hache"), self("Frappe.hache", { delay: 450 })),
  T(["maitre des marteaux", "hammer fighter"], "choc", self("Frappe.marteau"), self("Combat.choc", { delay: 330 })),
  T(["maitre epeiste", "sword fighter"], "lame", self("Frappe.epee2m"), self("Frappe.epee", { delay: 450 })),
  T(["maitre lancier", "spear fighter"], "lame", self("Frappe.lance"), self("Frappe.lance", { delay: 450 })),
  T(["ambidextre", "ambidextrous"], "lame", self("Frappe.epee"), self("Frappe.dague", { delay: 350 })),
  T(["pret a degainer", "lightning draw", "quick draw"], "lame", self("Frappe.sabre")),
  T(["maitre du bouclier", "shield fighter"], "parade", self("Talent.bouclier")),
  T(["tireur d'elite", "sharpshooter", "tir rapide", "quick shot", "fast shooter", "facteur d'arc", "bowyer", "frondeur", "slinger"], "corde", tgt("Talent.vise", { scale: 1.1 })),
  T(["preste", "fast footwork", "quick footwork", "reflexes fulgurants", "lightning fast", "stabilite", "steady feet"], "whoosh_leger", self("Combat.esquive", { scale: 1.2 })),
  T(["pugilat", "brawler", "poigne ferme", "firm grip"], "choc", self("Frappe.poing"), self("Combat.choc", { scale: .8, delay: 250 })),
  T(["resistance a la douleur", "pain resistant", "pain resistance"], "sang", self("Combat.sang"), self("Talent.rage", { scale: .9, delay: 300 })),
  T(["sixieme sens", "sixth sense"], "magie", self("Magie.oeil")),
  T(["tueur de dragons", "dragonslayer", "dragon slayer"], "feu", self("Talent.bouclier"), self("Magie.flammes", { delay: 500 })),
  T(["crochetage", "locksmith", "lockpicker"], "magie", self("Magie.runes", { scale: .8 }))
];
/** Talent sans scène propre (artisanat, talents inventés). */
export const TALENT_DEFAUT = T([], "magie", self("Magie.lucioles"));
export const ATOUT = { reussi: T([], "soin", self("Talent.atout", { scale: 1.6 })), perdu: T([], "ombre", self("Magie.tenebres", { scale: 1 })) };
