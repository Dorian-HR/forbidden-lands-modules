// Forbidden Lands – Rappel des règles : le contenu.
// Résumé des règles du Manuel du joueur, réécrit en peu de mots. Chaque section renvoie à sa page.
// Rien n'est ajouté : en cas de doute, c'est le Manuel qui fait foi.

const R = "<span class='flr-r'>⚔</span>"; // une réussite (un 6)
const E = "<span class='flr-e'>☠</span>"; // un écueil (un 1)
const p = (n) => `<p class="flr-ref">Manuel du joueur, ${n}</p>`;

export const CHAPITRES = [
{
  id: "des", titre: "Lancer les dés", icone: "fa-solid fa-dice-six",
  sections: [
    { t: "La règle d'or", h: `
      <p>Quand l'issue est incertaine, décrivez d'abord ce que fait votre personnage, puis lancez <b>en même temps</b> :</p>
      <table class="flr-t"><tr><th>Dés</th><th>Combien</th><th>Couleur</th></tr>
        <tr><td>Dés de base</td><td>la valeur <b>actuelle</b> de l'attribut</td><td>blancs</td></tr>
        <tr><td>Dés de compétence</td><td>le niveau de la compétence</td><td>marron</td></tr>
        <tr><td>Dés d'équipement ou d'arme</td><td>le bonus de l'objet</td><td>noirs</td></tr></table>
      <p>Il faut <b>au moins un 6</b> (${R}, une réussite) pour réussir. Les ${R} en plus donnent des effets supplémentaires, selon la compétence.</p>
      <p>Les <b>1</b> (${E}, des écueils) ne font <b>rien</b> au premier jet : ils ne comptent que si vous mettez le paquet.</p>
      ${p("p. 43-44")}` },
    { t: "Sans la compétence", h: `<p>On peut toujours tenter le coup : on lance seulement ses dés de base et ses éventuels dés d'équipement.</p>${p("p. 44")}` },
    { t: "Pas de deuxième chance", h: `<p>Un seul jet par action. Une fois les dés lancés (et le paquet mis, si vous l'avez fait), on ne relance pas pour le même but : il faut changer d'approche, attendre, ou laisser un autre PJ essayer. <b>Exception :</b> en combat, on peut s'acharner sur le même ennemi.</p>${p("p. 46")}` },
    { t: "Modificateurs et difficulté", h: `
      <p>Un modificateur <b>ajoute ou retire des dés de compétence</b>, jamais des dés de base ou d'équipement. +1 = un dé de compétence en plus ; −1 = un en moins. Plusieurs modificateurs s'additionnent.</p>
      <table class="flr-t"><tr><th>Difficulté</th><th>Modificateur</th></tr>
        <tr><td>Enfantin</td><td>+3</td></tr><tr><td>Simple</td><td>+2</td></tr><tr><td>Facile</td><td>+1</td></tr>
        <tr><td>Normal</td><td>0</td></tr><tr><td>Délicat</td><td>−1</td></tr><tr><td>Compliqué</td><td>−2</td></tr><tr><td>Titanesque</td><td>−3</td></tr></table>
      <p><b>Dés négatifs :</b> s'il reste exactement 0 dé de compétence, on lance seulement base + équipement. S'il en reste moins que 0, on lance ce nombre de dés « négatifs » : chacun qui fait ${R} <b>annule</b> une réussite des dés de base ou d'équipement. Quand on met le paquet, on relance aussi les dés négatifs qui n'ont pas fait ${R}.</p>
      ${p("p. 47-48")}` },
    { t: "À l'aide !", h: `<p>Chaque personnage qui aide donne <b>+1</b>, <b>trois aides au plus</b> (+3). L'aide s'annonce <b>avant</b> de lancer les dés, et l'aidant doit être là et en mesure d'aider. En combat, aider coûte une action du même type (lente ou rapide) que l'action aidée.</p>${p("p. 48")}` },
    { t: "Jets de groupe", h: `<p>Face à un défi commun, un seul personnage lance les dés : celui qui a le plus de chances. Les autres peuvent l'aider. S'il rate, l'échec vaut pour tout le groupe. Pas en combat.</p>
      <p><b>Furtivité en groupe :</b> c'est le PJ qui a le <b>moins</b> de dés qui lance. <b>Perception en groupe :</b> c'est celui qui a la <b>meilleure</b> Perception.</p>${p("p. 47 et 53-54")}` },
    { t: "Jets en opposition", h: `<p>Il faut réussir <b>et</b> avoir plus de ${R} que l'adversaire : chacune de ses réussites annule une des vôtres. Seul l'attaquant (celui qui agit) peut mettre le paquet. Exemples : Furtivité contre Perception, Manipulation contre Intuition, Vigueur contre Vigueur pour un bras de fer.</p>${p("p. 49")}` },
    { t: "Dés d'artefact", h: `
      <p>Les objets d'exception donnent un d8 (glorieux), un d10 (épique) ou un d12 (légendaire) en plus. Tout résultat de 6 ou plus est une réussite, et les gros résultats en valent plusieurs. Ces dés ne s'usent jamais.</p>
      <table class="flr-t"><tr><th>Résultat</th><th>d8</th><th>d10</th><th>d12</th></tr>
        <tr><td>6-7</td><td>1</td><td>1</td><td>1</td></tr>
        <tr><td>8</td><td>2</td><td>2</td><td>2</td></tr>
        <tr><td>9</td><td>–</td><td>2</td><td>2</td></tr>
        <tr><td>10</td><td>–</td><td>3</td><td>3</td></tr>
        <tr><td>11</td><td>–</td><td>–</td><td>3</td></tr>
        <tr><td>12</td><td>–</td><td>–</td><td>4</td></tr></table>
      ${p("p. 50-51")}` },
    { t: "L'Atout", h: `<p>Une fois par session, après un jet raté (même après avoir mis le paquet) : lancez 1d12 et ajoutez-le à votre jet. Si c'est encore raté, vous perdez votre Atout ; il faut jouer une session entière sans Atout avant d'en choisir un nouveau.</p>${p("p. 51")}` },
    { t: "Chances de réussite", h: `
      <table class="flr-t"><tr><th>Nombre de dés</th><th>Réussite</th><th>En mettant le paquet</th></tr>
        <tr><td>1</td><td>17 %</td><td>29 %</td></tr><tr><td>2</td><td>31 %</td><td>50 %</td></tr><tr><td>3</td><td>42 %</td><td>64 %</td></tr>
        <tr><td>4</td><td>52 %</td><td>74 %</td></tr><tr><td>5</td><td>60 %</td><td>81 %</td></tr><tr><td>6</td><td>67 %</td><td>87 %</td></tr>
        <tr><td>7</td><td>72 %</td><td>90 %</td></tr><tr><td>8</td><td>77 %</td><td>93 %</td></tr><tr><td>9</td><td>81 %</td><td>95 %</td></tr><tr><td>10</td><td>84 %</td><td>96 %</td></tr></table>
      ${p("p. 46")}` }
  ]
},
{
  id: "paquet", titre: "Mettre le paquet", icone: "fa-solid fa-fire",
  sections: [
    { t: "Comment ça marche", h: `
      <p>Après le jet, si vous voulez réussir à tout prix (ou avoir plus de ${R} quand ça sert à quelque chose, par exemple plus de dégâts) :</p>
      <ul><li>vous relancez <b>tous</b> les dés qui ne montrent ni 6 ni 1 : impossible de n'en relancer qu'une partie ;</li>
        <li>les dés d'équipement et d'arme sont relancés eux aussi ;</li>
        <li><b>une seule fois</b> par jet ;</li>
        <li>on compte ensuite <b>tous</b> les 1, ceux du premier jet comme ceux de la relance.</li></ul>
      ${p("p. 44-45")}` },
    { t: "Quel dé fait quoi", h: `
      <table class="flr-t flr-gros"><tr><th>Dé</th><th>Un 6 (${R})</th><th>Un 1 quand on met le paquet</th></tr>
        <tr><td><span class="flr-de flr-blanc"></span> <b>De base</b> (attribut)</td><td>réussite</td><td><b>1 point de dégâts</b> dans l'attribut utilisé, <b>et +1 point de Volonté</b></td></tr>
        <tr><td><span class="flr-de flr-marron"></span> <b>De compétence</b></td><td>réussite</td><td><b>rien</b> : ce n'est pas un écueil, on le relance comme les autres</td></tr>
        <tr><td><span class="flr-de flr-noir"></span> <b>D'équipement / d'arme</b></td><td>réussite</td><td>le <b>bonus de l'objet baisse de 1</b> (à 0, l'objet est cassé)</td></tr>
        <tr><td><b>Artefact</b> (d8, d10, d12)</td><td>6 et plus, voir le tableau</td><td>aucune usure</td></tr>
        <tr><td><b>Négatif</b></td><td>annule une réussite</td><td>relancé s'il n'a pas fait ${R}</td></tr></table>
      <p>Les 1 sur les dés d'équipement <b>ne donnent pas</b> de Volonté.</p>
      ${p("p. 45-46 et 50")}` },
    { t: "La Volonté", h: `<p>Chaque ${E} des dés de base, quand on met le paquet, rapporte 1 point de Volonté (10 au maximum). La Volonté sert aux talents et à la magie. On en gagne aussi grâce à une forteresse. Le MJ n'a pas de points de Volonté.</p>${p("p. 45-46")}` },
    { t: "On ne meurt pas en mettant le paquet", h: `<p>Si mettre le paquet vous fait tomber à 0, vous êtes Brisé, mais <b>sans blessure critique</b>. Une armure ne protège pas de ces dégâts.</p>${p("p. 105 et 110")}` },
    { t: "Réparer un objet usé", h: `<p>Quelques heures de travail et un jet d'Artisanat : l'objet regagne 1 cran de bonus par ${R}, sans dépasser son bonus de départ. Raté : son bonus ne pourra plus jamais dépasser sa valeur actuelle. Raté sur un objet à 0 : il est détruit pour de bon. Les objets complexes demandent un talent.</p>${p("p. 50-52")}` }
  ]
},
{
  id: "combat", titre: "Combat", icone: "fa-solid fa-khanda",
  sections: [
    { t: "Initiative et rounds", h: `
      <ul><li>Chacun pioche une carte de 1 à 10, une seule fois au début du combat ; le 1 joue en premier. L'ordre ne change plus.</li>
        <li><b>Surprise :</b> si le MJ juge l'attaque surprenante, l'attaquant pioche deux cartes et garde la meilleure.</li>
        <li>Deux PJ qui peuvent se parler peuvent <b>échanger leurs cartes</b>, au début du combat ou d'un round.</li>
        <li>Un round dure de 10 secondes à 1 minute ; un tour (exploration), environ 15 minutes.</li></ul>
      ${p("p. 84-85")}` },
    { t: "Vos actions", h: `<p>À votre tour : <b>1 action lente + 1 action rapide</b>, ou <b>2 actions rapides</b>. Esquiver et parer sont des réactions : elles se font hors de votre tour, mais comptent dans ces deux actions. Une fois vos deux actions utilisées, plus de réaction possible.</p>
      <p>Astuce du livre : tournez votre carte d'un quart de tour par action (à gauche pour une rapide, à droite pour une lente).</p>${p("p. 85 et 91")}` },
    { t: "Actions lentes", h: `
      <table class="flr-t"><tr><th>Action</th><th>Condition</th><th>Compétence</th></tr>
        <tr><td>Coup de taille</td><td>arme tranchante ou contondante</td><td>Mêlée</td></tr>
        <tr><td>Coup d'estoc</td><td>arme pointue</td><td>Mêlée</td></tr>
        <tr><td>Coup de poing / de pied / morsure</td><td>à mains nues</td><td>Mêlée</td></tr>
        <tr><td>Agripper</td><td>à mains nues</td><td>Mêlée</td></tr>
        <tr><td>Se dégager</td><td>être agrippé</td><td>Mêlée</td></tr>
        <tr><td>Tirer</td><td>arme à distance</td><td>Tir</td></tr>
        <tr><td>Persuader</td><td>l'adversaire vous entend</td><td>Manipulation</td></tr>
        <tr><td>Provoquer</td><td>l'adversaire vous entend</td><td>Représentation</td></tr>
        <tr><td>Lancer un sort</td><td>Druide ou Sorcier</td><td>aucune (Volonté)</td></tr>
        <tr><td>Fuir</td><td>aucun ennemi au contact</td><td>Souplesse</td></tr>
        <tr><td>Ramper</td><td>être au sol</td><td>aucune</td></tr>
        <tr><td>Charger</td><td>à portée proche</td><td>talent Charge percutante</td></tr></table>
      ${p("p. 86")}` },
    { t: "Actions rapides", h: `
      <table class="flr-t"><tr><th>Action</th><th>Condition</th><th>Compétence</th></tr>
        <tr><td>Esquive</td><td>réaction</td><td>Souplesse</td></tr>
        <tr><td>Parade</td><td>réaction ; bouclier ou arme</td><td>Mêlée</td></tr>
        <tr><td>Dégainer (ou ramasser un objet au contact)</td><td>–</td><td>–</td></tr>
        <tr><td>Armer un coup (+1 aux dégâts)</td><td>arme lourde, juste avant l'attaque</td><td>–</td></tr>
        <tr><td>Se relever (ou se jeter au sol)</td><td>–</td><td>–</td></tr>
        <tr><td>Renverser</td><td>–</td><td>Mêlée</td></tr>
        <tr><td>Désarmer</td><td>l'adversaire tient une arme</td><td>Mêlée</td></tr>
        <tr><td>Feinte (échanger les cartes d'initiative)</td><td>ennemi au contact</td><td>–</td></tr>
        <tr><td>Courir</td><td>aucun ennemi au contact</td><td>Souplesse en terrain accidenté</td></tr>
        <tr><td>Retraite</td><td>ennemi au contact</td><td>Souplesse</td></tr>
        <tr><td>Strangulation</td><td>vous agrippez quelqu'un</td><td>Mêlée</td></tr>
        <tr><td>Préparer son arme</td><td>arme à distance</td><td>–</td></tr>
        <tr><td>Viser (+1)</td><td>arme à distance</td><td>–</td></tr>
        <tr><td>Mot de pouvoir</td><td>Druide ou Sorcier</td><td>aucune (Volonté)</td></tr>
        <tr><td>Utiliser un objet</td><td>variable</td><td>variable</td></tr></table>
      ${p("p. 87")}` },
    { t: "Toucher et faire mal", h: `<p>Une attaque réussie inflige les <b>dégâts de l'arme</b> en Force, <b>+1 par ${R} supplémentaire</b>. À mains nues : 1 point de dégâts, +1 par ${R} en plus.</p>${p("p. 92 et 104-105")}` },
    { t: "Esquiver et parer", h: `
      <p>Le défenseur annonce sa réaction <b>avant</b> le jet d'attaque. Chaque ${R} de sa réaction <b>annule</b> un ${R} de l'attaque ; les réussites en trop ne servent à rien.</p>
      <ul><li><b>Esquive</b> : Souplesse, sans arme. Après, on finit au sol ; pour rester debout, −2 au jet.</li>
        <li><b>Parade</b> : Mêlée + bonus du bouclier ou de l'arme. Une arme sans le trait Parade : −2.</li></ul>
      <table class="flr-t"><tr><th></th><th>Coup de taille</th><th>Coup d'estoc</th><th>Poing / pied</th></tr>
        <tr><td>Parade avec une arme</td><td>–</td><td>−2</td><td>+2</td></tr>
        <tr><td>Parade avec un bouclier</td><td>–</td><td>+2</td><td>+2</td></tr>
        <tr><td>Esquive</td><td>+2</td><td>–</td><td>–</td></tr></table>
      <p>Contre un tir, on peut esquiver ; pour parer, il faut un bouclier (ou une arme Parade et le rang 2 du talent de l'arme).</p>
      ${p("p. 91-93 et 98")}` },
    { t: "Au sol, renverser, désarmer, agripper", h: `
      <ul><li><b>Au sol</b> : il faut se relever (action rapide) avant d'attaquer au corps-à-corps, sauf pour Renverser. Les ennemis debout ont <b>+2</b> pour vous frapper au corps-à-corps.</li>
        <li><b>Renverser</b> : un ${R} suffit, ou deux si l'adversaire a plus de Force que vous. Arme à crochet ou bouclier possible. On peut l'esquiver ; pour le parer, il faut un bouclier.</li>
        <li><b>Désarmer</b> : un ${R} contre une arme à une main, deux contre une arme à deux mains. Impossible sur un bouclier.</li>
        <li><b>Agripper</b> : sans bonus d'arme. Réussi : vous tombez tous les deux, il lâche son arme et ne peut que tenter de se dégager (Mêlée en opposition). Vous ne pouvez plus que l'étrangler (action rapide, ni esquivable ni parable).</li></ul>
      ${p("p. 91-93")}` },
    { t: "Zones et portées", h: `
      <table class="flr-t"><tr><th>Portée</th><th>Distance</th></tr>
        <tr><td>Au contact</td><td>juste à côté</td></tr><tr><td>Proche</td><td>quelques mètres, même zone</td></tr>
        <tr><td>Courte</td><td>environ 25 m, zone voisine</td></tr><tr><td>Longue</td><td>environ 100 m</td></tr>
        <tr><td>Extrême</td><td>aussi loin que porte le regard</td></tr></table>
      <ul><li><b>Exiguë</b> : armes lourdes −2, impossible d'armer un coup.</li>
        <li><b>Accidentée</b> : jet de Souplesse pour y entrer en courant, sinon on arrive au sol.</li>
        <li><b>Obscure ou brumeuse</b> : tirs −2, on ne peut pas tirer à travers.</li>
        <li><b>Courir</b> (action rapide) : passer dans la zone voisine, ou d'une portée proche au contact.</li>
        <li>Ennemi actif au contact : on ne court pas, on fait <b>Retraite</b> (Souplesse). Raté : vous partez quand même, mais il vous porte une attaque gratuite, ni esquivable ni parable.</li>
        <li>Une porte en bois encaisse 5 points de dégâts.</li></ul>
      ${p("p. 87-89 et 94")}` },
    { t: "Tirer", h: `
      <table class="flr-t"><tr><th>Portée</th><th>Modificateur</th></tr>
        <tr><td>Au contact</td><td>−3 (+3 contre une cible sans défense)</td></tr><tr><td>Proche</td><td>0</td></tr>
        <tr><td>Courte</td><td>−1</td></tr><tr><td>Longue</td><td>−2</td></tr><tr><td>Extrême</td><td>−3, il faut viser</td></tr></table>
      <ul><li>Arc et fronde : <b>préparer son arme</b> (action rapide) avant chaque tir. Faire autre chose oblige à la préparer à nouveau.</li>
        <li>Arbalète : <b>recharger</b> (action lente) ; on peut la porter déjà chargée.</li>
        <li><b>Viser</b> : +1, pour un tir dans le même round. Préparer, viser et tirer dans le même round est impossible sans le talent Tir rapide. On ne vise pas un ennemi conscient au contact.</li></ul>
      ${p("p. 97-98")}` },
    { t: "Armure et couvert", h: `
      <p>Quand une attaque physique vous touche : lancez autant de dés que la <b>protection</b> de votre armure + casque. Chaque ${R} retire 1 point de dégâts. Ce n'est pas une action, on ne met pas le paquet. Si des dégâts passent malgré tout, chaque ${E} de ce jet fait baisser la protection de 1 (au choix sur le casque ou l'armure). L'armure ne protège que des dégâts de Force.</p>
      <p><b>Se mettre à couvert</b> (action rapide) : le couvert marche comme une armure contre les tirs seulement. On lance d'abord le couvert, puis l'armure.</p>
      <table class="flr-t"><tr><th>Couvert</th><th>Protection</th></tr>
        <tr><td>Meuble</td><td>3</td></tr><tr><td>Porte en bois</td><td>4</td></tr><tr><td>Tronc d'arbre</td><td>5</td></tr><tr><td>Mur en bois</td><td>6</td></tr><tr><td>Mur en pierre</td><td>8</td></tr></table>
      ${p("p. 105-106")}` },
    { t: "Fuir le combat", h: `<p>Aucun ennemi au contact : un jet de Souplesse réussi et vous quittez le combat (en repartant d'où vous venez). Pas si vous êtes cerné. Raté : vous restez engagé, et vous pourrez réessayer au round suivant.</p>
      <table class="flr-t"><tr><th>Situation</th><th>Modificateur</th></tr>
        <tr><td>Ennemi à portée proche</td><td>−1</td></tr><tr><td>Courte</td><td>0</td></tr><tr><td>Longue</td><td>+1</td></tr>
        <tr><td>Zone dégagée</td><td>−1</td></tr><tr><td>Zone accidentée</td><td>+1</td></tr></table>${p("p. 89")}` },
    { t: "Attaque furtive et embuscade", h: `
      <p><b>Attaque furtive</b> : Furtivité en opposition pour s'approcher. Gagné : une action gratuite (lente <i>ou</i> rapide) avant l'initiative, que la cible ne peut ni esquiver ni parer. Raté : on vous repère là où vous avez commencé.</p>
      <p><b>Embuscade</b> : pareil, mais avec <b>+2</b>, car c'est la cible qui vient à vous. En groupe : l'attaquant le moins furtif lance, et le défenseur qui a la meilleure Perception répond.</p>
      <table class="flr-t"><tr><th>Distance</th><th>Modificateur</th></tr>
        <tr><td>Au contact</td><td>−2</td></tr><tr><td>Proche</td><td>−1</td></tr><tr><td>Courte</td><td>0</td></tr><tr><td>Longue</td><td>+1</td></tr></table>
      ${p("p. 90")}` }
  ]
},
{
  id: "degats", titre: "Dégâts et Brisé", icone: "fa-solid fa-heart-crack",
  sections: [
    { t: "Les quatre sortes de dégâts", h: `
      <ul><li><b>Force</b> : blessures, fractures, douleur. C'est le cas par défaut.</li>
        <li><b>Agilité</b> : fatigue, épuisement.</li>
        <li><b>Esprit</b> : peur, panique, confusion.</li>
        <li><b>Empathie</b> : cynisme, perte de confiance, cruauté.</li></ul>${p("p. 104-105")}` },
    { t: "Brisé", h: `
      <p>Un attribut à 0 vous rend <b>Brisé</b> : vous êtes hors-jeu.</p>
      <ul><li><b>Force</b> : assommé. Jet de <b>blessure critique</b> selon l'arme. Vous pouvez seulement ramper.</li>
        <li><b>Agilité</b> : à bout de souffle. Vous pouvez seulement ramper.</li>
        <li><b>Esprit</b> : paralysé de peur ou de confusion. Blessure critique sur le tableau des <b>traumatismes psychiques</b> (sauf si c'est en mettant le paquet). Vous pouvez seulement courir vous mettre à l'abri.</li>
        <li><b>Empathie</b> : désespoir, rage ou prostration. On ne peut plus communiquer avec vous avant que vous regagniez 1 point.</li></ul>${p("p. 107")}` },
    { t: "Se relever", h: `
      <ul><li><b>Soins</b> (action lente, pas avec un ennemi au contact) pour la Force ou l'Agilité, <b>Représentation</b> pour l'Esprit ou l'Empathie : +1 point par ${R}. Un même soigneur ne fait qu'une tentative.</li>
        <li>Sans aide : <b>1 point</b> revient au bout de <b>1d6 heures</b>.</li>
        <li>Ensuite, <b>se reposer ou dormir un Quart de jour</b> rend les points perdus, sauf si un état (faim, soif…) l'empêche.</li></ul>${p("p. 58 et 108")}` },
    { t: "Blessures critiques et mort", h: `
      <ul><li>Lancez 1d66 sur le tableau qui correspond : plaies béantes (tranchant), perforations (pointu), chocs violents (contondant), traumatismes psychiques (Esprit), autres blessures (feu, etc.).</li>
        <li><b>Mortelle</b> : un allié doit réussir un jet de Soins avant la fin du délai, sinon c'est la mort. Si vous retrouvez des points avant, vous pouvez vous soigner vous-même à −2. Chacun ne fait qu'un jet sur vous.</li>
        <li>Certaines blessures tuent sur le coup.</li>
        <li>Les effets durent tout le délai de guérison ; un jet de Soins pendant la guérison le divise par deux.</li>
        <li><b>Casque</b> : sur certaines blessures (65 plaie béante, 64 perforation, 64-66 choc violent), lancez sa protection ; un ${R} change la blessure en résultat 11-12 des chocs violents, mais le casque tombe à 0.</li>
        <li>La faim, la soif, etc. peuvent briser sans blessure critique.</li></ul>${p("p. 105 et 108-109")}` },
    { t: "Mise à mort", h: `<p>Un adversaire sans Force ou sans Agilité est sans défense. Pour achever un être doué de raison, il faut <b>rater</b> un jet d'Empathie (dés de base seulement). Dans tous les cas, vous dépensez 1 point de Volonté et subissez 1 point de dégâts d'Empathie, sauf avec le talent Impitoyable.</p>${p("p. 108")}` },
    { t: "Peur", h: `<p>Une attaque de peur lance des dés de base ; chaque ${R} inflige 1 point de dégâts d'Esprit. Sauf indication contraire, elle porte à portée proche.</p>${p("p. 112")}` },
    { t: "Obscurité", h: `<p>Dans le noir complet (sans nyctalopie) : courir demande un jet de Souplesse, et un échec coûte en général 1 point de dégâts. Pour frapper au contact, il faut d'abord réussir un jet de Perception (gratuit). On ne tire pas à portée courte ou plus loin ; au contact ou à portée proche, il faut d'abord réussir un jet de Perception. Tous les tirs subissent −2.</p>${p("p. 113")}` },
    { t: "Chute et noyade", h: `
      <p><b>Chute</b> d'au moins 3 m sur une surface dure : le MJ lance autant de dés de base que la hauteur en mètres moins 2. Chaque ${R} = 1 point de dégâts de Force. Les armures de métal ne protègent pas.</p>
      <p><b>Noyade</b> : un jet d'Endurance par tour (15 min) pour rester à la surface, un par round avec une armure de métal. Si vous coulez : un jet d'Endurance par round pour retenir votre souffle, sinon 1 point de dégâts de Force par round. Brisé sous l'eau : mort en 1d6 minutes.</p>${p("p. 113")}` },
    { t: "Poison et maladie", h: `
      <p><b>Poison</b> : Endurance en opposition contre la Toxicité (3 = faible, 6 = violent, 9 et plus = dévastateur). Si le poison gagne, vous subissez l'effet complet ; sinon, l'effet réduit. Sans effet sur les monstres.</p>
      <table class="flr-t"><tr><th>Poison</th><th>Effet complet</th><th>Effet réduit</th></tr>
        <tr><td>Mortel</td><td>1 Force par round jusqu'à Brisé, puis blessure critique (autres blessures) ; l'antidote l'arrête</td><td>1 Force</td></tr>
        <tr><td>Paralysant</td><td>1 Agilité par round jusqu'à Brisé</td><td>1 Agilité</td></tr>
        <tr><td>Narcotique</td><td>1 Esprit par round jusqu'à Brisé, puis évanoui 1d6 heures</td><td>1 Esprit</td></tr>
        <tr><td>Hallucinogène</td><td>1 Empathie par round jusqu'à Brisé</td><td>1 Empathie</td></tr></table>
      <p><b>Maladie</b> : Endurance en opposition contre la Virulence (3 pour les plus courantes). Raté : vous êtes <b>Malade</b>. Le lendemain, 1 point de Force et d'Agilité ; pas de récupération de Force ni d'Agilité (sauf par magie) ; un nouveau jet chaque jour, et chaque échec coûte encore 1 Force et 1 Agilité.</p>${p("p. 113-114")}` }
  ]
},
{
  id: "etats", titre: "États et provisions", icone: "fa-solid fa-bread-slice",
  sections: [
    { t: "Les dés de ressource", h: `
      <p>Eau, nourriture, flèches et torches ont un dé de ressource (d6 à d12). À chaque ration bue ou mangée, chaque flèche tirée, chaque torche allumée : lancez-le. Sur <b>1 ou 2</b>, il baisse d'un cran (d12 → d10 → d8 → d6). Un 1 ou 2 sur le d6 : plus rien.</p>
      <ul><li>Un <b>lot</b> trouvé ou acheté fait monter le dé d'un cran ; d12 est le maximum qu'une personne peut porter.</li>
        <li>Partager : on baisse son dé d'un ou plusieurs crans et on monte d'autant celui de l'autre.</li>
        <li>Chaque provision compte pour un objet dans l'encombrement, quel que soit son dé.</li></ul>${p("chap. II (Provisions)")}` },
    { t: "Affamé (un jour sans manger)", h: `<ul><li>Pas de récupération de Force (sauf par magie).</li><li>1 point de dégâts de Force par semaine.</li><li>Force Brisée et toujours affamé : mort au bout d'une semaine de plus.</li><li>Manger met fin à l'état.</li></ul>${p("p. 111")}` },
    { t: "Assoiffé (un jour sans boire)", h: `<ul><li>Aucune récupération d'attribut (sauf par magie) ; Brisé, il faut boire pour guérir.</li><li>1 point de dégâts de Force et d'Agilité par jour.</li><li>Force ou Agilité Brisée et toujours assoiffé : mort au bout d'un jour de plus.</li><li>Boire met fin à l'état.</li></ul>${p("p. 111")}` },
    { t: "Épuisé (un jour sans dormir)", h: `<ul><li>Pas de récupération d'Esprit (sauf par magie) ; Brisé, il faut dormir un Quart de jour pour guérir.</li><li>1 point de dégâts d'Esprit par jour ; si ça vous brise, vous vous évanouissez et dormez au moins un Quart de jour.</li><li>Dormir un Quart de jour met fin à l'état.</li></ul>${p("p. 111")}` },
    { t: "Glacé (froid sans abri)", h: `<ul><li>Jets d'Endurance réguliers, d'autant plus souvent qu'il fait froid (une fois par jour dans un automne frais, jusqu'à une fois par heure en plein hiver). Une couverture ou une protection peut donner des dés d'équipement.</li><li>Raté : 1 point de dégâts de Force et d'Esprit, hallucinations possibles ; les jets continuent au même rythme.</li><li>Pas de récupération de Force ni d'Esprit tant qu'on ne s'est pas réchauffé (un feu de camp suffit).</li><li>Force Brisée et glacé : mort au prochain jet d'Endurance.</li></ul>${p("p. 111-112")}` }
  ]
},
{
  id: "voyage", titre: "Voyager", icone: "fa-solid fa-route",
  sections: [
    { t: "Les Quarts de jour", h: `<p>La journée a quatre Quarts : <b>matin, journée, soirée, nuit</b>. Au début de chaque Quart, chacun choisit une activité. Un hexagone fait 10 km de large.</p>
      <table class="flr-t"><tr><th>Activité</th><th>Avec Marcher ?</th><th>Qui</th><th>Jet</th></tr>
        <tr><td>Marcher</td><td>–</td><td>tout le groupe</td><td>–</td></tr>
        <tr><td>Ouvrir la marche</td><td>oui</td><td>un seul</td><td>Survie</td></tr>
        <tr><td>Monter la garde</td><td>oui</td><td>un seul</td><td>Perception, si un danger approche</td></tr>
        <tr><td>Chercher des provisions</td><td>non</td><td>plusieurs</td><td>Survie</td></tr>
        <tr><td>Chasser</td><td>non</td><td>plusieurs</td><td>Survie, puis Tir</td></tr>
        <tr><td>Pêcher</td><td>non (sauf en bateau)</td><td>plusieurs</td><td>Survie</td></tr>
        <tr><td>Préparer le camp</td><td>non</td><td>un seul jet</td><td>Survie</td></tr>
        <tr><td>Se reposer, Dormir, Explorer</td><td>non</td><td>plusieurs</td><td>–</td></tr></table>
      <p>Le guide ne peut pas aussi monter la garde (sauf si on voyage seul).</p>${p("p. 144-145 et 149")}` },
    { t: "Marcher", h: `
      <table class="flr-t"><tr><th>Terrain</th><th>À pied</th><th>À cheval</th></tr>
        <tr><td>Dégagé</td><td>2 hexagones par Quart</td><td>3 hexagones par Quart</td></tr>
        <tr><td>Accidenté</td><td>1 hexagone par Quart</td><td>1 hexagone par Quart</td></tr></table>
      <p><b>Marche forcée</b> : deux Quarts de marche sans souci. Pour un 3<sup>e</sup>, chacun fait un jet d'Endurance ; raté : 1 point de dégâts d'Agilité, et il faut dormir ou se reposer à la place. Un 4<sup>e</sup> Quart : même jet à −2, et l'on finit <b>Épuisé</b>. À cheval : jet de Dressage avec la Force de la monture ; raté, elle boite.</p>${p("p. 145-147")}` },
    { t: "Ouvrir la marche", h: `<p>À chaque nouvel hexagone, le guide fait un jet de Survie (talent Pisteur). Réussi : on passe sans problème. Raté : on passe quand même, mais un <b>incident</b> survient (table du livre). Pas de jet dans un hexagone déjà traversé.</p>
      <p><b>De nuit</b> : le guide a −2, et ceux qui ne voient pas dans le noir font un jet de Perception ; un échec coûte 1 point de dégâts de Force.</p>
      <table class="flr-t"><tr><th></th><th>Printemps</th><th>Été</th><th>Automne</th><th>Hiver</th></tr>
        <tr><td>Matin</td><td>jour</td><td>jour</td><td>jour</td><td>nuit</td></tr>
        <tr><td>Journée</td><td>jour</td><td>jour</td><td>jour</td><td>jour</td></tr>
        <tr><td>Soirée</td><td>nuit</td><td>jour</td><td>nuit</td><td>nuit</td></tr>
        <tr><td>Nuit</td><td>nuit</td><td>nuit</td><td>nuit</td><td>nuit</td></tr></table>${p("p. 147")}` },
    { t: "Terrains", h: `
      <table class="flr-t"><tr><th>Terrain</th><th>Déplacement</th><th>Provisions</th><th>Chasse</th></tr>
        <tr><td>Plaine</td><td>dégagé</td><td>−1</td><td>+1</td></tr>
        <tr><td>Forêt</td><td>dégagé</td><td>+1</td><td>+1</td></tr>
        <tr><td>Forêt dense</td><td>accidenté</td><td>−1</td><td>0</td></tr>
        <tr><td>Collines</td><td>dégagé</td><td>0</td><td>0</td></tr>
        <tr><td>Montagne</td><td>accidenté</td><td>−2</td><td>−1</td></tr>
        <tr><td>Haute montagne</td><td>infranchissable</td><td>–</td><td>–</td></tr>
        <tr><td>Lac / rivière</td><td>bateau ou radeau</td><td>–</td><td>0</td></tr>
        <tr><td>Marécages</td><td>radeau</td><td>+1</td><td>−1</td></tr>
        <tr><td>Tourbière</td><td>accidenté</td><td>−1</td><td>0</td></tr>
        <tr><td>Ruines</td><td>accidenté</td><td>−2</td><td>−1</td></tr></table>
      <p><b>Saison</b> (provisions) : printemps −1, été 0, automne +1, hiver −2.</p>${p("p. 145 et chap. VII")}` },
    { t: "Trouver à manger", h: `
      <ul><li><b>Provisions</b> : annoncez eau ou nourriture, puis Survie avec les modificateurs de terrain et de saison. Nourriture : 1 lot de légumes par ${R}. Eau : les gourdes de tout le groupe remontent à d12. Raté : rien, et un incident.</li>
        <li><b>Chasse</b> : Survie (terrain, talents) pour trouver une piste, puis un seul jet de Tir (avec une arme) ou de Survie (avec un piège) pour tuer, avec le modificateur de l'animal. Le premier jet raté provoque un incident.</li>
        <li><b>Pêche</b> : matériel de pêche, Survie + talent Pêcheur : 1 lot de poissons par ${R}.</li>
        <li>Viande, légumes et poissons crus se mangent le jour même (un lot au lieu du jet de ressource) ; un cuisinier ou un aubergiste en fait de la nourriture.</li></ul>${p("chap. VII")}` },
    { t: "Le camp, le repos, le sommeil", h: `
      <ul><li><b>Préparer le camp</b> : en général la soirée. Survie (talent Chef de camp), les autres peuvent aider. Raté : on s'installe quand même, mais le MJ tire en secret un incident qui peut survenir à tout moment.</li>
        <li>Une sentinelle doit <b>monter la garde</b> la nuit ; elle dormira à un autre moment.</li>
        <li><b>Se reposer</b> un Quart de jour fait récupérer ; une interruption (un combat…) annule le repos.</li>
        <li><b>Dormir</b> au moins un Quart par jour, sinon on finit Épuisé. Réveillé par un événement : impossible de se rendormir avant la fin du Quart.</li>
        <li><b>Explorer</b> un site d'aventure interrompt le voyage. On ne se repose ni ne dort pendant un Quart d'exploration.</li></ul>${p("chap. VII")}` }
  ]
},
{
  id: "magie", titre: "Magie", icone: "fa-solid fa-hat-wizard",
  sections: [
    { t: "Qui peut lancer quoi", h: `<p>On lance les sorts d'un rang <b>inférieur ou égal</b> à son rang dans le talent de la discipline (Voie du sang, etc.).</p>
      <ul><li><b>Lancement aléatoire</b> : un sort d'un rang au-dessus du vôtre est possible, mais l'incident magique est <b>automatique</b>. Deux rangs au-dessus : impossible.</li>
        <li><b>Lancement prudent</b> : pour un sort d'un rang en dessous du vôtre, vous pouvez lancer un dé de moins par rang d'écart. À zéro dé ou moins, on ne lance rien et le sort marche comme prévu.</li></ul>${p("p. 117-118")}` },
    { t: "Lancer un sort", h: `
      <ul><li>Dépensez <b>au moins 1 point de Volonté</b>. Le nombre de points dépensés donne le <b>niveau de puissance</b>.</li>
        <li>Lancez autant de dés de base que de Volonté dépensée. <b>Un sort ne rate jamais.</b></li>
        <li>Chaque ${R} : <b>+1 niveau de puissance</b> (surpuissance).</li>
        <li>Au moins un ${E} : <b>incident magique</b>, 1d66 sur la table p. 119.</li>
        <li>On ne met <b>jamais</b> le paquet sur un sort.</li></ul>${p("p. 118")}` },
    { t: "Temps de lancement", h: `<ul><li>Sort ordinaire : <b>action lente</b>.</li><li><b>Mot de pouvoir</b> : action rapide.</li><li><b>Rituel</b> : en général un Quart de jour, jamais en combat.</li></ul>${p("p. 117-118")}` },
    { t: "Ingrédients", h: `<p>Utiliser l'ingrédient indiqué dans le sort donne <b>+1 niveau de puissance</b>. Il est consommé. Il faut quand même dépenser au moins 1 point de Volonté.</p>${p("p. 118")}` },
    { t: "Portée et durée", h: `<p><b>Personnel</b> : le sort n'agit que sur vous. <b>Instantané</b> : il agit puis se dissipe. Un Quart de jour = un matin, une journée, une soirée ou une nuit.</p>${p("p. 118")}` },
    { t: "Apprendre", h: `<p>Pour apprendre une discipline ou monter de rang, il faut un maître d'un rang supérieur au vôtre. Sans maître, le coût en points d'expérience est <b>triplé</b>.</p>${p("p. 116")}` }
  ]
},
{
  id: "competences", titre: "Les 16 compétences", icone: "fa-solid fa-list-check",
  sections: [
    { t: "Force", h: `<ul>
      <li><b>Artisanat</b> : réparer (1 cran par ${R}) et fabriquer des objets. Prendre deux fois plus de temps donne +1, quatre fois plus +2 (maximum).</li>
      <li><b>Endurance</b> : tenir face au froid, au mauvais temps, aux longues marches, au poison et aux maladies.</li>
      <li><b>Mêlée</b> : attaquer et parer au corps-à-corps.</li>
      <li><b>Vigueur</b> : tirer, soulever, pousser, tenir fermement.</li></ul>${p("p. 51-53")}` },
    { t: "Agilité", h: `<ul>
      <li><b>Dextérité</b> : voler discrètement, crocheter, gestes précis.</li>
      <li><b>Furtivité</b> : passer inaperçu (en opposition contre Perception), se cacher, attaquer par surprise.</li>
      <li><b>Souplesse</b> : sauter, escalader, courir, garder l'équilibre ; esquiver et battre en retraite.</li>
      <li><b>Tir</b> : arcs, frondes, objets lancés.</li></ul>${p("p. 53-54")}` },
    { t: "Esprit", h: `<ul>
      <li><b>Érudition</b> : se rappeler une légende sur un lieu, un grand personnage ou un artefact.</li>
      <li><b>Intuition</b> : résister à la Manipulation (en opposition) ; deviner l'émotion dominante d'un PNJ après l'avoir observé quelques minutes.</li>
      <li><b>Perception</b> : repérer ceux qui se cachent, voir clair au loin. Elle ne trouve <b>pas</b> les portes secrètes ni les indices : il faut décrire où l'on cherche.</li>
      <li><b>Survie</b> : guider, trouver à manger, chasser, pêcher, monter le camp.</li></ul>${p("p. 54-55")}` },
    { t: "Empathie", h: `<ul>
      <li><b>Dressage</b> : acrobaties à cheval (avec l'Agilité de la monture), donner un ordre simple à un animal domestique, calmer une bête sauvage (en opposition contre sa Force), apprivoiser un animal (jamais un monstre).</li>
      <li><b>Manipulation</b> : en opposition contre Intuition. Gagné, l'autre suit votre idée, contre un prix fixé par le MJ, ou vous attaque. Ce n'est pas du contrôle mental.</li>
      <li><b>Représentation</b> : remettre sur pied un allié Brisé en Esprit ou en Empathie ; <b>provoquer</b> (action lente, portée courte, l'ennemi doit comprendre votre langue) : il vous prend pour cible, ou subit −1 à son prochain jet, −1 de plus par ${R} en trop.</li>
      <li><b>Soins</b> : remettre sur pied un allié Brisé en Force ou en Agilité ; sauver un allié d'une blessure critique mortelle (un échec le tue).</li></ul>${p("p. 55-58")}` }
  ]
}
];
