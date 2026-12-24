# Game Design Document — Alpha 0.1

**Mission 011 · CTF 3v3 local.** [Direction artistique](ART_DIRECTION.md). Web 024 propose l’entraînement et une simulation à six personnages sur un poste. Le jeu en réseau reste à développer. Le nom commercial du jeu reste ouvert.
## 1. Vision
Arena shooter 2D PC temps réel, clavier/souris, PvP 3v3. Univers extraterrestre original cartoon mature, compétitif et lisible. Mouvement rapide, momentum, maîtrise du grappin, stratégies collectives. L'objectif est un jeu facile à comprendre mais difficile à maîtriser. Référence technique : moteur libre Teeworlds (à auditer); identité, cartes et équipements propres au projet. Pas de nom définitif.

**Piliers VALIDÉS**
- Même physique et même arsenal pour tous les joueurs. Aucun avantage lié au compte, au skin ou à l'argent.
- Les actions fortes ont des contreparties : se défendre, transporter, attaquer et se déplacer ne sont pas toujours simultanément possibles.
- Ressources épuisables, aucune régénération automatique de PV ni de munitions.
- Centre des cartes convoité pour les soins et les munitions; bases sans ressources.
- Arènes fixes, non destructibles, grandes et hybrides (routes horizontales et verticales).
- CTF traditionnel prioritaire; pas de passes volontaires de drapeau en alpha.
- Essai direct sur navigateur PC avec WebAssembly et WebGL 2. Aucun programme à installer.

## 2. Boucle de jeu
Rejoindre une partie privée → choisir équipe/skin → apparaître avec ressources pleines → se déplacer, combattre, contrôler le centre → protéger/capturer le drapeau → réapparition après élimination → fin de partie et tableau de scores → rejouer. Pas de récompenses ni de grind nécessaires pour apprécier l'alpha.

## 3. Contrôles et mouvement
Maintenir une base de mouvement 2D rapide, prévisible : vitesse horizontale, accélération, freinage, gravité, double saut, collision, grappin directionnel, conservation du momentum au détachement. Aucun destructible. Les paramètres exacts doivent résulter d'un banc d'essai et non d'une imitation de valeurs d'un autre jeu.
Commandes Web par défaut. A/D déplacent le personnage. Espace permet le saut et le double saut. Maintenir le clic droit ou H lance le Gum Rope. Une fois accroché, W et S ajustent sa longueur. La molette contrôle le zoom. Maj gauche commande le Bubble Shield. Le clic gauche utilise l’équipement sélectionné avec 1 (Bubble Hammer), 2 (Gum Blaster) ou 5 (Bubble Launcher). La touche 3 ouvre ou change la cible d’exercice.

## 4. États et restrictions
| État | Déplacement | Grappin | Attaque | Bouclier |
|---|---|---|---|---|
| Joueur normal | Normal | Oui | Oui | Si prêt |
| Bouclier levé | Course au sol à 50 % | Non | Non | Frontal, 3 s maximum |
| Porteur drapeau | Réduit | Oui | Non | Non |
| Éliminé | Non | Non | Non | Non |

Le bouclier est indestructible. Il couvre 120° autour de la visée et tourne sur 360°. Il relâche la corde, conserve le momentum et laisse les deux sauts disponibles. Toute désactivation engage 10 s de recharge. Il faut un nouvel appui et la reprise d’attaque attend 8 pas de simulation. Les tirs frontaux sont absorbés et les grappins frontaux repoussés. Le Bubble Hammer garde la moitié de son impulsion si le contact touche le secteur protégé.
Le porteur conserve saut et grappin, ne peut ni attaquer ni lever le bouclier. Il est plus lent et dépend de la protection de l'équipe. La vitesse de mouvement réduite ne doit pas rendre le grappin inutile. Définir la manière de limiter la vitesse sans casser la physique; paramètres mesurables.

## 5. Arsenal Bubblegum Punk
Chaque joueur dispose des mêmes équipements. Aucun bonus de classe ou de compte.

| Équipement | Fonction | État Web |
|---|---|---|
| Bubble Hammer | Projection directionnelle d’alliés ou adversaires | Jouable sur cible locale, illimité |
| Bubble Shield | Membrane frontale | Jouable |
| Gum Rope | Balancement à longueur variable | Jouable |
| Bubble Launcher | Bulle adhésive, projection radiale et Bubble Jump | Jouable en entraînement |
| Gum Blaster | Boulettes de gomme comprimée | Jouable sur cible locale |

### Bubble Hammer
La frappe au clic gauche ne coûte aucune munition et n’inflige aucun dégât. Elle agit dans la direction visée avec une composante de décollage pour les frappes rasantes au sol. L’élan vers la cible accroît l’impulsion dans une limite fixe. Les alliés suivent la même règle que les adversaires. La visée est mémorisée au départ. Le contact est évalué une fois à 140 ms pendant un geste de 350 ms. Une frappe manquée consomme aussi le délai de 800 ms. Aucun étourdissement, ralentissement ni déplacement instantané. Voir [les mesures et réglages](../../../web/BUBBLE.md).

### Équipements à distance
Le [Gum Blaster](../../../web/BLASTER.md) tire une boulette par clic. Chaque tir inflige 20 PV à un rival avec une impulsion légère. La garde frontale l’absorbe. Le joueur conserve son élan et sa corde. Le réservoir contient huit boulettes. La touche 4 permet un appoint manuel en entraînement. Le [Bubble Launcher](../../../web/LAUNCHER.md) propulse une bulle en cloche. Elle éclate au contact d’un adversaire ou deux secondes après adhérence. Le souffle projette aussi les alliés et le tireur, sans leur infliger de dégâts.

Les [réactions de combat](../../../web/REACTIONS.md) traduisent les dégâts, la garde et les projections. Elles restent cosmétiques. Le KO local ne donne aucun point.

## 6. Équilibrage initial PROVISOIRE
Ces valeurs sont des hypothèses testables et non des données finales.
| Paramètre | Valeur initiale |
|---|---|
| Santé max | 100 PV |
| Bubble Hammer | 0 PV, 0,8 s entre frappes |
| Fusil | 20 PV, 0,35 s entre tirs, 8 projectiles max |
| Bubble Launcher | Jusqu’à 30 PV, rayon de 144 unités, 1 s entre tirs, 3 bulles max |
| Bubble Shield | 0 PV, vitesse contrôlée au sol à 50 % |
| Porteur | réduction de vitesse 15 % |
| PV récupérés | +25 par soin, réapparition 15 s |
| Munitions fusil | +4, réapparition 10 s |
| Munitions du lanceur | +1, réapparition 15 s |

PV et munitions plafonnés au maximum de la capacité. Aucun rechargement gratuit des réserves/aucune régénération par le temps. Si une animation de rechargement est retenue, elle ne produit pas de nouvelles munitions. Un joueur à zéro munitions peut toujours utiliser marteau, bouclier, grappin. Ressources au centre uniquement. Configurer le comportement de ramassage lorsque plein, le délai de respawn et une règle déterministe en cas de contact simultané. Indicateur visible de disponibilité. Chaque réapparition rend la santé et les munitions initiales.
Nombre de soins (2 en première carte) et nombre de munitions à ajuster. Répartir les ressources à différentes hauteurs et accessibles par plusieurs routes; ne pas créer un seul point dominant.

## 7. CTF 3v3
Mode traditionnel. Deux équipes de trois, un drapeau par base. Voler l'ennemi, ramener son drapeau alors que le sien est à la base. Drapeau lâché automatiquement à l'élimination; récupération alliée renvoie son drapeau à sa base; aucune passe volontaire pour l'alpha. Ne pas ajouter de drapeau lancé ou intercepté en vol.
**Paramètres PROVISOIRES** : 8 min, victoire à 5 captures ou score supérieur à la fin, prolongation à capture décisive en cas d'égalité, respawn 4 s, retour du drapeau abandonné après 15 s. Symétrie des cartes sans changement de côté proposé. Après capture, seul le drapeau capturé retourne à sa base : conserver santé, munitions, positions et état des pickups. Réinitialiser toutes les ressources au début du match.
Le [mode Web local](../../../web/CTF.md) commence après 5 secondes. La prolongation est illimitée. Déconnexion et changement de camp font tomber le drapeau. Un emplacement invalide provoque le retour immédiat. Sur un drapeau tombé, le défenseur a priorité en cas de contact simultané. La prise annule la garde avec son délai normal. Le porteur conserve le double saut, la corde, les projections et le ravitaillement. Le contrôle de vitesse baisse de 15 % hors traction. Le résultat fige la partie jusqu’à la relance.

## 8. Cartes
Grandes, hybrides, symétriques, non destructibles. Trois familles de routes reliées : haute (grappin et mobilité), centrale (ressources contestées), basse (contournement). Plusieurs entrées/sorties des bases et alternatives pour les porteurs. Protéger les zones d'apparition sans rendre la défense infranchissable.
Objectif indicatif de traversée complète (à mesurer) : expert 10–15 s, intermédiaire 15–20 s, débutant 25–35 s. L'arène ne doit pas être tellement vaste que six joueurs ne se croisent pas. Concevoir d'abord une carte de test indépendante, sans décoration. Éditeur moteur conservé si possible; générateur de géométrie originale optionnel. Dangers instantanés environnementaux non tranchés; première carte prototype fermée sans mort environnementale est une hypothèse de test, pas une règle définitive.

## 9. Modes et interface
Alpha : CTF 3v3 privé uniquement en priorité. Duel 1v1, Team Deathmatch 3v3, Time Trial solo : retenus après fondation. Aucun FFA.
HUD minimal : score, temps, PV, munitions de l'équipement actif, équipement sélectionné, état des deux drapeaux. État bouclier et porteur visible en jeu; différencier les équipes autrement que par couleur si possible (contour/symbole). Menu simple : rejoindre/héberger partie, choisir équipe, options, quitter. Scoreboard : captures, éliminations, morts, ping, score d'équipe.
## 10. Hors périmètre alpha
MMR, clans, comptes, progression cosmétique avancée, économie, boutique, tournois automatiques, site public, launcher, destructibilité, passes de drapeau. Quatre skins visés, purement visuels, peuvent arriver après le premier test gris si leur intégration n'est pas bloquante.
