# Forbidden Lands – Effets (fl-effets) · v2.5.0

Animations automatiques pour Foundry 14 + système forbidden-lands 14.
Les modules requis (Sequencer et le pack d'animations) sont proposés par Foundry à l'activation.

## Ce qui est animé
- **Armes** : une animation par arme du livre. Touche = impact sur la cible ; aucun succès = le coup ou le tir part à côté.
- **Élément dans le nom** d'une arme ou d'une attaque de monstre :
  feu / flamme, glace / givre / froid, foudre / éclair, poison / venin, acide, ombre / ténèbres.
  Tir → projectile de l'élément ; mêlée → impact de l'élément ; « Souffle… » d'un monstre → souffle de l'élément.
- **Sorts** : les 68 sorts du livre de base + Embrasement et Colonne de feu (Le Châtiment du Corbeau).
  Cercle d'incantation de l'école (Divination, Sang, Mort, Générale, Guérison, Métamorphose, Chant de pierre,
  Symbolisme, Démoniaque), puis une suite d'effets : incantation, trajet, impact, effet persistant.
  Un incident magique ajoute un contrecoup rouge sur le lanceur. Un sort inconnu prend l'effet de son école.
- **Dégâts** : le sang gicle quand la Force baisse (plus de dégâts = plus de sang, flaque si Brisé),
  étoiles pour l'Esprit, effroi pour l'Empathie.

## Effets maison (dossier assets/)
Créés pour ce module : les 9 cercles d'incantation des écoles de Forbidden Lands, les orbes et éclats
de sang, poison, ombre et acide, le nuage de poison, la brume de sang et les vrilles d'ombre.

## Comment jouer
1. Le joueur **cible** l'adversaire (touche T).
2. Il lance l'attaque ou le sort depuis sa fiche.
3. L'animation se joue pour tout le monde quand le résultat arrive dans le tchat.
Un sort sans cible se joue sur le lanceur.

## Changer l'animation d'un objet
Bouton **Animation** en haut de la fiche d'une arme, d'un sort ou d'une attaque de monstre :
choix d'un effet dans la liste (classée par élément), type, école, bouton **Tester**.
Toutes les recettes sont dans `scripts/recipes.mjs`.

## Macro
```js
FLEffets.play(item, true); // joue l'animation de l'objet, du jeton sélectionné vers les cibles
```


## Sorts de Reforged Power (2.4.0)
Les 245 nouveaux sorts de Reforged Power 3.3 ont chacun leur animation, reconnue par leur nom français ou anglais. Huit nouvelles écoles s'ajoutent, avec le cercle d'incantation le plus proche : Glace et Oniromancie (bleu), Nature et Essaim (métamorphose), Éléments (magie générale), Chant de magma (démoniaque), Mentalisme (symbolisme), Magnétisme (chant de pierre).


## Combat (2.5.0)
Effets réalistes créés pour ce module (dossiers `assets/combat` et `assets/frappe`).
- **Armes en relief** : l'arme elle-même frappe la cible. Épée, épée à deux mains, sabre, rapière, dague, hache, hache à deux mains, masse, marteau, fléau, gourdin, bâton, lance, hallebarde, faux, trident, bouclier, poing, poing de monstre, épée de feu.
- **Impacts** : taille, estoc ou choc selon l'arme et le coup choisi ; plus il y a de succès, plus l'impact est grand. À partir de trois succès, le coup est souligné et l'écran tremble (réglable).
- **Défenses** (avec Combat automatisé) : parade à l'arme, éclats du bouclier, pas de côté de l'esquive, armure qui arrête tout.
- **Monstres** : morsure, griffes, tentacule, dard, toile, poing, piétinement, charge, attaque de peur, souffles de feu, de glace et de poison.
- **Actions** : bousculer, désarmer, empoigner, se libérer, esquiver, courir, fuir, soigner, quand le jet réussit.
- **Tirs** : flèche, carreau, dague, hache, javelot et pierre volent jusqu'à la cible ; la flèche reste plantée un instant.
- **Brisé** : crâne pour un personnage, fumée noire pour un monstre ou un PNJ, flaque de sang.
Chaque famille se coupe dans les réglages du module.

## Sorts, talents et Atout (2.5.0)
Effets réalistes créés pour ce module (dossiers `assets/magie`, `assets/rayon` et `assets/souffle`).
- **Sorts** : feu, givre, foudre, pics de pierre, lave, runes, portail, mains de squelette, âme, essaim, ronces, brouillard, ronde de lames, rayons… Les sorts emblématiques ont leur propre mise en scène. Chaque effet a sa taille, mesurée en largeurs de jeton, et une scène dure 2 à 4 secondes.
- **Talents** : envoyer un talent dans le tchat (fiche ou barre d'actions) joue sa scène. Certains visent la cible (touche T) : Voie de la Flèche, Voie du Bouclier, Intimidation…
- **Atout** : éclat doré si le d12 réussit, ombre s'il échoue.
- Le réglage « Animations réalistes » permet de revenir aux effets du pack.

## Pour les autres modules
`FLEffets.surJeton("Magie.explosion", jeton, "feu")` joue un effet du catalogue sur un jeton, avec un son. Le module Pièges et énigmes s'en sert.
