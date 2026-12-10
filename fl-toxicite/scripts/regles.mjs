// Forbidden Lands – Toxicité : les règles, résumées du Manuel du joueur (p. 113-115) et des talents (Voie du poison, Empoisonneur).
// Rien n'est ajouté : en cas de doute, c'est le Manuel qui fait foi.

const R = "<span class='ftx-r'>⚔</span>";
const ref = (t) => `<p class="ftx-ref">Manuel du joueur, ${t}</p>`;

export const TYPES = {
  mortel: { nom: "Poison mortel", attr: "strength", attrNom: "Force", prix: "5 pièces d'argent",
    complet: "1 point de dégâts de Force par round jusqu'à être Brisé, puis un jet sur le tableau des autres blessures critiques.",
    reduit: "1 point de dégâts de Force." },
  paralysant: { nom: "Poison paralysant", attr: "agility", attrNom: "Agilité", prix: "4 pièces d'argent",
    complet: "1 point de dégâts d'Agilité par round jusqu'à être Brisé.",
    reduit: "1 point de dégâts d'Agilité." },
  narcotique: { nom: "Poison narcotique", attr: "wits", attrNom: "Esprit", prix: "3 pièces d'argent",
    complet: "1 point de dégâts d'Esprit par round jusqu'à être Brisé ; la victime s'évanouit alors pendant 1d6 heures, sans blessure critique.",
    reduit: "1 point de dégâts d'Esprit." },
  hallucinogene: { nom: "Poison hallucinogène", attr: "empathy", attrNom: "Empathie", prix: "4 pièces d'argent",
    complet: "1 point de dégâts d'Empathie par round jusqu'à être Brisé.",
    reduit: "1 point de dégâts d'Empathie." }
};

export const REGLES = [
  { t: "La Toxicité", h: `
    <p>La <b>Toxicité</b> mesure la force d'un poison :</p>
    <table class="ftx-t"><tr><th>Toxicité</th><th>Poison</th></tr>
      <tr><td>3</td><td>faiblement vénéneux</td></tr><tr><td>6</td><td>poison violent</td></tr><tr><td>9 et plus</td><td>les plus dévastateurs</td></tr></table>
    ${ref("p. 113")}` },
  { t: "Le jet contre le poison", h: `
    <ol><li>La victime fait un jet d'<b>Endurance</b> (Force + Endurance).</li>
      <li>En face, le MJ lance autant de <b>dés de base</b> que la Toxicité.</li>
      <li>C'est un jet <b>en opposition</b> : chaque ${R} du poison annule un ${R} de la victime.</li>
      <li><b>Le poison gagne</b> : la victime subit l'<b>effet complet</b>. <b>La victime gagne</b> : seulement l'<b>effet réduit</b>.</li></ol>
    <p><b>Le poison n'a aucun effet sur les monstres.</b></p>
    <p class="ftx-note">Dans ce module, la victime gagne s'il lui reste au moins un ${R} une fois ceux du poison retirés (règle des jets en opposition, p. 49). Le MJ peut toujours trancher à la main.</p>
    ${ref("p. 49 et 113")}` },
  { t: "Les quatre poisons", h: `
    <table class="ftx-t"><tr><th>Poison</th><th>Effet complet</th><th>Effet réduit</th></tr>
      ${Object.values(TYPES).map((x) => `<tr><td><b>${x.nom}</b></td><td>${x.complet}</td><td>${x.reduit}</td></tr>`).join("")}</table>
    <p><b>Antidote</b> : pour les quatre poisons, si la victime boit un antidote à temps, l'effet du poison s'estompe.</p>
    ${ref("p. 113-114")}` },
  { t: "Lire une carte de poison", h: `
    <ul><li><b>Poison</b> : les dés du poison (autant que la Toxicité). Chaque 6 est une réussite pour le poison.</li>
      <li><b>Victime (Endurance)</b> : ses réussites, moins celles du poison. S'il lui en reste au moins une, elle résiste.</li>
      <li><b>Le bandeau</b> : « Résiste : effet réduit » ou « Le poison l'emporte : Empoisonné ! ».</li>
      <li><b>La ligne verte</b> : l'effet, tel que le dit le livre.</li>
      <li><b>En petit (MJ)</b> : ce qui a été appliqué sur la fiche, par exemple « Agilité 4 → 3 ».</li></ul>
    <h3>Exemple 1 : elle résiste</h3>
    <p>Poison paralysant, Toxicité 3. Le poison fait 2, 5, 3 : aucune réussite. La victime fait 1 réussite : il lui en reste 1, elle résiste. Effet réduit : 1 point d'Agilité (4 → 3), et <b>c'est fini</b>. Pas d'antidote nécessaire, elle récupère ce point normalement en se reposant.</p>
    <h3>Exemple 2 : le poison l'emporte</h3>
    <p>Poison paralysant, Toxicité 6. Le poison fait deux 6 : 2 réussites. La victime n'en fait qu'une : 1 − 2 = 0, elle perd. Elle est Empoisonnée : 1 point d'Agilité tout de suite, puis 1 par round. Arrivée à 0, elle est <b>Brisée</b> et le poison s'arrête. Une carte « Brisé » explique alors comment la relever.</p>` },
  { t: "Brisé par le poison", h: `
    <table class="ftx-t"><tr><th>Poison</th><th>Attribut à 0</th><th>Ce qui arrive</th></tr>
      <tr><td>Mortel</td><td>Force</td><td>Assommé, ne peut que ramper. <b>Blessure critique</b> sur le tableau des autres blessures (elle peut être mortelle).</td></tr>
      <tr><td>Paralysant</td><td>Agilité</td><td>À bout de forces, ne peut que ramper. Pas de blessure critique.</td></tr>
      <tr><td>Narcotique</td><td>Esprit</td><td>Évanoui pendant 1d6 heures. Pas de blessure critique.</td></tr>
      <tr><td>Hallucinogène</td><td>Empathie</td><td>Plus de communication possible avant d'avoir récupéré 1 point.</td></tr></table>
    <p>Une fois Brisé, le poison cesse d'agir : la victime ne perd plus de points.</p>
    ${ref("p. 107-108 et 113-114")}` },
  { t: "Le soigner hors combat", h: `
    <p><b>Les rounds hors combat</b> : un round dure de 10 secondes à 1 minute (p. 84). Hors combat, le poison va donc jusqu'au bout en quelques minutes. Deux façons de le jouer :</p>
    <ul><li><b>Le temps presse</b> : chaque fois que le groupe agit (fouiller un sac, courir chercher un antidote, lancer un sort), un round passe : clique sur « +1 round » dans l'onglet Victimes. Les joueurs voient la victime faiblir et doivent réagir vite.</li>
      <li><b>Personne ne peut rien faire</b> : clique sur « Jusqu'au bout » : la victime perd ses points jusqu'à être Brisée, en une fois.</li></ul>
    <p><b>Pendant que le poison agit</b> (avant d'être Brisé) : seul un <b>antidote</b> ou le sort <b>Remède de la nature</b> l'arrête. Dans l'onglet Victimes : « Antidote / guéri ».</p>
    <p><b>Une fois Brisé</b>, trois façons de le relever :</p>
    <ol><li><b>Un compagnon le soigne</b> : jet de <b>Soins</b> (Force ou Agilité Brisée) ou de <b>Représentation</b> (Esprit ou Empathie). C'est une action lente, impossible avec un ennemi au contact. Chaque ⚔ rend 1 point. Un même soigneur n'essaie qu'une fois.
        <br><i>Dans Foundry</i> : le soigneur <b>cible</b> la victime, puis clique sur Soins sur sa fiche. Avec Combat automatisé, une carte de soins apparaît et le MJ clique sur « Rendre ». Sans ce module, le MJ utilise « Rendre 1 point » sur la carte Brisé, une fois par ⚔.</li>
      <li><b>Il attend</b> : seul, il récupère <b>1 point au bout de 1d6 heures</b>. Le bouton « Seul : tirer les 1d6 heures » de la carte Brisé tire la durée ; une fois ce temps passé, « Rendre 1 point ».</li>
      <li><b>Ensuite, il se repose</b> : <b>se reposer ou dormir un Quart de jour</b> rend tous les points perdus (bouton <b>Repos</b> en haut de sa fiche), sauf si un état comme la faim ou la soif l'en empêche.</li></ol>
    <p><b>Poison mortel</b> : regarde d'abord la blessure critique. Si elle est <b>mortelle</b>, un allié doit réussir un jet de Soins avant la fin du délai indiqué, sinon la victime meurt. Les autres effets de la blessure durent tout son temps de guérison.</p>
    ${ref("p. 58, 107-109")}` },
  { t: "Armes empoisonnées", h: `
    <ul><li>Seules les armes <b>pointues</b> ou <b>tranchantes</b> peuvent être enduites.</li>
      <li>Enduire une arme est une <b>action lente</b>.</li>
      <li>Le poison agit après une attaque qui a infligé <b>au moins 1 point de dégâts</b>.</li>
      <li>Il reste efficace un <b>Quart de jour</b>, ou jusqu'à ce qu'il agisse lors d'une attaque.</li></ul>
    ${ref("p. 114")}` },
  { t: "Guérir par la magie", h: `<p>Le sort <b>Remède de la nature</b> chasse le poison si son niveau de puissance est au moins égal à la Toxicité divisée par 3, arrondie à l'inférieur.</p>
    <table class="ftx-t"><tr><th>Toxicité</th><th>Puissance nécessaire</th></tr>
      <tr><td>3 à 5</td><td>1</td></tr><tr><td>6 à 8</td><td>2</td></tr><tr><td>9 à 11</td><td>3</td></tr><tr><td>12 à 14</td><td>4</td></tr></table>
    ${ref("p. 123 (Remède de la nature)")}` },
  { t: "Se procurer du poison", h: `
    <table class="ftx-t"><tr><th>Poison</th><th>Prix</th><th>Disponibilité</th></tr>
      ${Object.values(TYPES).map((x) => `<tr><td>${x.nom}</td><td>${x.prix}</td><td>rare</td></tr>`).join("")}</table>
    <p>Fabrication (talent <b>Empoisonneur</b>) : 1 herbe, un Quart de jour, chaudron et feu. Toxicité 3 de base ; chaque point de Toxicité en plus double le prix.</p>
    <ul><li><b>Empoisonneur</b> rang 1 : préparer des poisons avec Artisanat ; Toxicité +1 par ${R} au-delà du premier. Rang 2 : +1 aux jets de préparation. Rang 3 : un d8 d'artefact en plus.</li>
      <li><b>Voie du poison</b> rang 1 : dépenser de la Volonté pour sortir une dose de poison mortel de Toxicité égale à 3 × la Volonté dépensée. Rang 2 : un autre type de poison au choix. Rang 3 : l'appliquer directement sur son arme, sans que cela compte comme une action. Les fioles sont des objets minuscules.</li></ul>
    ${ref("p. 72, chap. IV (talents) et chap. IX (équipement)")}` },
  { t: "Autres sources de poison", h: `<p>En voyage, l'incident « Empoisonné » de la recherche de provisions donne un lot de légumes empoisonnés, de Toxicité 3, découvert au repas suivant.</p>${ref("chap. VII")}` },
  { t: "Les maladies", h: `
    <ul><li>Exposé à une maladie : jet d'<b>Endurance</b> en opposition avec la <b>Virulence</b> (3 pour les infections courantes, plus pour les maux graves). C'est le <b>jet de maladie</b>.</li>
      <li>Raté : la victime est <b>Malade</b>. Dès le lendemain, les premiers symptômes lui font perdre 1 point de Force et 1 point d'Agilité.</li>
      <li>Tant qu'elle est Malade, elle ne récupère ni Force ni Agilité, sauf par magie.</li>
      <li>Un jet de maladie <b>par jour</b>. Raté : encore 1 point de Force et 1 point d'Agilité.</li>
      <li>Force Brisée alors qu'elle est Malade : elle meurt le lendemain si rien n'améliore son état.</li>
      <li>Un jet de maladie réussi : elle n'est plus Malade, et récupère normalement.</li>
      <li><b>À son chevet</b> : quelqu'un qui veille sur elle peut faire les jets de maladie à sa place, avec un jet de <b>Soins</b> contre la Virulence (bonus possible d'une potion de santé).</li></ul>
    ${ref("p. 114-115")}` }
];

export const TUTO = `
  <h2>Utiliser le module</h2>
  <ol>
    <li><b>Empoisonner</b> : sélectionne ou cible les jetons, choisis le poison et sa Toxicité, puis clique sur « Empoisonner ». Une carte apparaît dans le chat avec les dés du poison déjà lancés.</li>
    <li>Le joueur de la victime (ou toi, pour un PNJ) clique sur <b>« Jet d'Endurance »</b> sur la carte. Il peut mettre le paquet comme d'habitude.</li>
    <li>La carte compare les deux jets et applique l'effet tout seul : effet réduit (1 point), ou <b>Empoisonné</b> (1 point tout de suite).</li>
    <li>En combat, un Empoisonné perd 1 point au <b>début de chaque round</b>. Hors combat, utilise les boutons de l'onglet « Victimes » : « +1 round », « Jusqu'au bout », « Antidote ».</li>
    <li>À 0, la victime est Brisée : le module le dit, propose la blessure critique (poison mortel) ou tire la durée d'évanouissement (narcotique).</li>
    <li><b>Arme empoisonnée</b> : dans l'onglet « Armes », enduis l'arme d'un personnage. Avec le module Combat automatisé, le poison agit tout seul dès qu'une attaque de cette arme inflige au moins 1 dégât.</li>
    <li><b>Maladie</b> : même principe avec la Virulence. Les malades apparaissent dans « Victimes », avec « Premiers symptômes » et « Jet de maladie du jour » (seul, ou par quelqu'un à son chevet).</li>
  </ol>
  <p class="ftx-note">Si un jet est poussé après coup et change le vainqueur, la carte se met à jour : le poison démarre ou s'arrête. Le MJ peut aussi trancher avec « Le poison gagne » ou « La victime gagne ».</p>`;
