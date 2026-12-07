// Forbidden Lands – Compagnons de route
// Adaptation maison pour Forbidden Lands du supplément « Compagnons de voyage » (Dragonbane) de Cătălin Zima-Zegreanu.
// Les intitulés, les étapes et les effets ont été réécrits pour l'univers et les règles de Forbidden Lands :
// tout ce qui suit est un RÉGLAGE MAISON, pas une règle des livres Forbidden Lands.

/** Les trois degrés du lien. `min` = nombre d'étapes franchies pour l'atteindre. */
export const DEGRES = [
  { id: "errants", nom: "Errants", min: 4, texte: "Des inconnus que la route a jetés ensemble. On commence à se couvrir les uns les autres." },
  { id: "compagnons", nom: "Compagnons", min: 8, texte: "On partage le pain, les secrets et les tours de garde. On sait ce que l'autre va faire avant qu'il le fasse." },
  { id: "freres", nom: "Frères d'armes", min: 12, texte: "Une seule lame à plusieurs mains. Le groupe se bat, voyage et survit comme un seul être." }
];

/** Les étapes du lien (on coche chacune une seule fois). `auto` : cochée toute seule par le module. */
export const ETAPES = [
  { id: "premier-site", nom: "Premiers pas", texte: "Ressortez ensemble, vivants, de votre premier site d'aventure." },
  { id: "contes-1", nom: "Gages de confiance", texte: "Chaque personnage a partagé un Conte du sentier.", auto: 1 },
  { id: "contes-2", nom: "Pain partagé", texte: "Chaque personnage a partagé deux Contes du sentier.", auto: 2 },
  { id: "contes-3", nom: "Frères de route", texte: "Chaque personnage a partagé trois Contes du sentier.", auto: 3 },
  { id: "fuite", nom: "Rescapés", texte: "Fuyez ensemble un combat perdu d'avance contre un monstre." },
  { id: "aide", nom: "Savoir partagé", texte: "Réussissez un jet grâce à l'aide d'un compagnon (Manuel du joueur, « Aider »)." },
  { id: "retour", nom: "Retour aux ruines", texte: "Retournez dans un site d'aventure que vous aviez dû fuir." },
  { id: "souffle", nom: "Arraché à la mort", texte: "Sauvez un compagnon victime d'une blessure critique mortelle, avant qu'il ne meure." },
  { id: "passage", nom: "Passage dérobé", texte: "Découvrez ensemble une porte ou un passage secret." },
  { id: "legende", nom: "Légende mal lue", texte: "Tombez dans un piège ou un danger pour avoir mal compris une légende." },
  { id: "dernier", nom: "Le dernier debout", texte: "Remportez un combat où un seul personnage tient encore debout, tous les autres Brisés." },
  { id: "marque", nom: "Pierre et récit", texte: "Laissez votre marque sur un lieu important : un nom gravé, une tombe élevée, une forteresse fondée…" },
  { id: "sauveurs", nom: "Une légende naît", texte: "Sauvez un village, une auberge ou un convoi d'une catastrophe." },
  { id: "longue-route", nom: "La longue route", texte: "Subissez ensemble l'état Épuisé, faute de sommeil." },
  { id: "allies", nom: "Alliés inattendus", texte: "Obtenez l'aide d'un PNJ ou d'une créature qui vous était d'abord hostile." },
  { id: "morts", nom: "Honneur aux morts", texte: "Perdez un compagnon, et donnez-lui une sépulture ou un adieu." },
  { id: "adieu", nom: "Le prix de la route", texte: "Abandonnez un objet ou une personne chère au groupe, parce qu'il le fallait pour continuer." },
  { id: "serment", nom: "Gardiens du serment", texte: "Prêtez un serment commun (rendre justice, protéger quelqu'un…) et tenez-le jusqu'au bout." },
  { id: "choix", nom: "Le choix difficile", texte: "Prenez ensemble une décision grave sur laquelle vous n'étiez pas d'accord au départ." },
  { id: "brume", nom: "Une nuit dehors", texte: "Passez votre première nuit à la belle étoile, loin de tout village, là où la Brume tuait autrefois." }
];

/** Les Liens héroïques. Au plus 2 par jour pour tout le groupe, jamais deux fois le même dans la journée. */
export const LIENS = [
  // Errants
  { id: "rattrape", degre: "errants", nom: "Rattrapé de justesse", texte: "Quand un compagnon de votre zone chute, vous le rattrapez au dernier moment : les dégâts de la chute sont partagés entre vous deux (arrondis en faveur de celui qui tombe)." },
  { id: "encourager", degre: "errants", nom: "Un mot qui relève", texte: "Par une action rapide, vous redonnez courage à un compagnon : il gagne 1 point de Volonté.", effet: "volonte" },
  { id: "coups", degre: "errants", nom: "Prendre le coup", texte: "Quand un compagnon de votre zone va être Brisé par des dégâts, vous en prenez la moitié pour vous (arrondie au supérieur)." },
  { id: "fardeau", degre: "errants", nom: "Porter le fardeau", texte: "Vous prenez sur vous l'un des états d'un compagnon : Affamé, Assoiffé, Épuisé ou Gelé. Il en est délivré, vous le subissez." },
  { id: "soin", degre: "errants", nom: "Soins désespérés", texte: "Pour sauver un compagnon mourant, vous acceptez de devenir Épuisé : votre jet de SOINS reçoit +2." },
  // Compagnons
  { id: "camp", degre: "compagnons", nom: "La veillée", texte: "Autour du feu, on parle, on rit, on panse les plaies : pendant un Quart de jour de repos ou de sommeil au camp, chaque compagnon récupère 1 point d'attribut de plus." },
  { id: "appris", degre: "compagnons", nom: "Je l'ai appris de toi", texte: "Après un jet de compétence raté, au lieu de pousser, relancez-le avec le niveau de compétence d'un compagnon présent. Pas pour la magie." },
  { id: "souvenir", degre: "compagnons", nom: "Comme au bon vieux temps", texte: "En plein combat, un souvenir partagé vous fait tenir : deux compagnons récupèrent chacun 1 point d'Esprit ou d'Empathie perdu.", effet: "souvenir" },
  { id: "passe", degre: "compagnons", nom: "Passe-moi ça", texte: "Vous utilisez un objet porté par un compagnon de votre zone comme si vous l'aviez déjà en main." },
  // Frères d'armes
  { id: "plan", degre: "freres", nom: "Ça faisait partie du plan", texte: "Quand un compagnon rate un jet, un autre personnage présent peut tenter aussitôt la même compétence, comme si l'échec était voulu." },
  { id: "echange", degre: "freres", nom: "Les places échangées", texte: "Avant qu'une attaque ennemie ne touche, deux compagnons de la même zone échangent leurs places : c'est l'autre qui reçoit le coup (il peut se défendre normalement)." },
  { id: "maintenant", degre: "freres", nom: "« Maintenant ! »", texte: "Sur un signe convenu, un compagnon gagne une action rapide de plus ce round, quel que soit l'ordre d'initiative." },
  { id: "allie", degre: "freres", nom: "Un vieil ami revient", texte: "Un allié rencontré autrefois surgit pour vous prêter main-forte. Une seule fois par allié ; le MJ décide qui et comment." }
];

/** Contes du sentier : idées de souvenirs à partager (d10). */
export const CONTES = [
  "Un souvenir d'enfance, du temps où la Brume enfermait chacun chez soi.",
  "Un échec, ou un regret qui vous pèse encore.",
  "Une coutume de votre famille ou de votre peuple.",
  "Un amour ou une amitié perdus.",
  "Celui ou celle qui vous a appris ce que vous savez.",
  "L'origine d'une cicatrice, d'un tatouage ou d'une marque.",
  "Pourquoi vous avez quitté votre foyer.",
  "Une chose étrange que vous avez vue et que personne n'a su expliquer.",
  "Un moment où vous vous êtes couvert de ridicule.",
  "Une trahison que vous avez subie… ou commise."
];

export const MAX_PAR_JOUR = 2;
