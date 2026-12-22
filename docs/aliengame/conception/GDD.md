# Game Design Document — Alpha 0.1
## 1. Vision
Arena shooter 2D PC temps réel, clavier/souris, PvP 3v3. Univers extraterrestre original cartoon mature, compétitif et lisible. Mouvement rapide, momentum, maîtrise du grappin, stratégies collectives. L'objectif est un jeu facile à comprendre mais difficile à maîtriser. Référence technique : moteur libre Teeworlds (à auditer); identité, cartes et équipements propres au projet. Pas de nom définitif.

**Piliers VALIDÉS**
- Même physique et même arsenal pour tous les joueurs. Aucun avantage lié au compte, au skin ou à l'argent.
- Les actions fortes ont des contreparties : se défendre, transporter, attaquer et se déplacer ne sont pas toujours simultanément possibles.
- Ressources épuisables, aucune régénération automatique de PV ni de munitions.
- Centre des cartes convoité pour les soins et les munitions; bases sans ressources.
- Arènes fixes, non destructibles, grandes et hybrides (routes horizontales et verticales).
- CTF traditionnel prioritaire; pas de passes volontaires de drapeau en alpha.
- Distribution PC par notre site à terme; pas de Steam, pas de navigateur comme cible initiale.

## 2. Boucle de jeu
Rejoindre une partie privée → choisir équipe/skin → apparaître avec ressources pleines → se déplacer, combattre, contrôler le centre → protéger/capturer le drapeau → réapparition après élimination → fin de partie et tableau de scores → rejouer. Pas de récompenses ni de grind nécessaires pour apprécier l'alpha.

## 3. Contrôles et mouvement
Maintenir une base de mouvement 2D rapide, prévisible : vitesse horizontale, accélération, freinage, gravité, double saut, collision, grappin directionnel, conservation du momentum au détachement. Aucun destructible. Les paramètres exacts doivent résulter d'un banc d'essai et non d'une imitation de valeurs d'un autre jeu.
Configuration de départ PROVISOIRE : A/D (ou touches reconfigurables) déplacement, Espace saut, clic droit grappin, clic gauche équipement actif, 1 marteau, 2 bouclier, 3 fusil, 4 lance-grenades. Déplacement, sensibilité et touches remappables.
Grappin sans munitions, portée limitée, ancrages autorisés définis par la carte, relâchement libre. Son comportement sur joueurs et les effets de collision interjoueurs restent à tester; ne pas ajouter une mécanique coopérative sophistiquée sans validation.

## 4. États et restrictions
| État | Déplacement | Grappin | Attaque | Bouclier |
|---|---|---|---|---|
| Joueur normal | Normal | Oui | Équipement actif | Peut être activé |
| Bouclier levé | Réduit | Non | Non | Frontal, permanent |
| Porteur drapeau | Réduit | Oui | Non | Non |
| Éliminé | Non | Non | Non | Non |

Le bouclier ne se brise jamais, n'a ni durabilité ni énergie et peut être maintenu sans limite de temps. Il bloque les attaques frontales dans une direction liée à la visée; flancs et arrière vulnérables. Lors de son activation, toute accroche existante est libérée. Un délai de transition avant le retour à l'attaque a été proposé; durée à tester. Une parade avec renvoi n'est pas requise pour l'alpha.
Le porteur conserve saut et grappin, ne peut ni attaquer ni lever le bouclier. Il est plus lent et dépend de la protection de l'équipe. La vitesse de mouvement réduite ne doit pas rendre le grappin inutile. Définir la manière de limiter la vitesse sans casser la physique; paramètres mesurables.

## 5. Arsenal (quatre équipements + grappin)
Chaque joueur réapparaît avec le même arsenal. Aucun ramassage d'arme, aucune classe, aucun pouvoir ultime.
| Équipement | Rôle | Munitions |
|---|---|---|
| Marteau gravitationnel | Frappe courte, projection directionnelle contrôlée, momentum | Illimité |
| Bouclier énergétique | Protection directionnelle, permanent, non destructible | Illimité |
| Fusil | Tir précis et polyvalent à distance | Limité |
| Lance-grenades | Tir à trajectoire courbe, explosion, projection radiale chaotique | Limité |

### Marteau
Portée courte. La projection est orientée par la visée; son intensité peut augmenter avec la vitesse d'approche (bornée). Dégâts constants indépendants de la vitesse pour le premier test. Peut propulser un allié sans lui infliger de dégâts selon la proposition de coopération retenue à tester. Aucune attaque chargée ni capacité supplémentaire.
### Fusil
Projectile rapide, cadence modérée, précision. Amplitude de recul/projection faible ou nulle. Aucune dispersion aléatoire. Délai entre tirs et capacité fixe.
### Lance-grenades
Projectile courbe, explosion à zone. Dégâts et intensité de projection varient avec la distance au centre. Direction de projection radiale, calculée d'après la position relative à l'explosion; pas d'angle aléatoire. Effet plus difficile à anticiper qu'un marteau, mais reproductible. Possibilité de se propulser. Le traitement exact du bouclier face à une explosion, les dégâts de sa propre grenade et le friendly fire restent des décisions à valider.
### Bouclier
Voir états; le serveur décide de l'orientation et de la protection. Ne doit jamais se dégrader avec le temps ou les impacts. Pas d'attaque, de tir ni de grappin tant que levé.

## 6. Équilibrage initial PROVISOIRE
Ces valeurs sont des hypothèses testables et non des données finales.
| Paramètre | Valeur initiale |
|---|---|
| Santé max | 100 PV |
| Marteau | 25 PV, 0,55 s entre frappes |
| Fusil | 20 PV, 0,35 s entre tirs, 8 projectiles max |
| Lance-grenades | 15–40 PV dans rayon d'effet, 1 s entre tirs, 3 grenades max |
| Bouclier | 0 PV, réduction de vitesse 20 % levé |
| Porteur | réduction de vitesse 15 % |
| PV récupérés | +25 par soin, réapparition 15 s |
| Munitions fusil | +8, réapparition 10 s |
| Munitions grenades | +3, réapparition 15 s |

PV et munitions plafonnés au maximum de la capacité. Aucun rechargement gratuit des réserves/aucune régénération par le temps. Si une animation de rechargement est retenue, elle ne produit pas de nouvelles munitions. Un joueur à zéro munitions peut toujours utiliser marteau, bouclier, grappin. Ressources au centre uniquement. Configurer le comportement de ramassage lorsque plein, le délai de respawn et une règle déterministe en cas de contact simultané. Indicateur visible de disponibilité. Chaque réapparition rend la santé et les munitions initiales.
Nombre de soins (2 en première carte) et nombre de munitions à ajuster. Répartir les ressources à différentes hauteurs et accessibles par plusieurs routes; ne pas créer un seul point dominant.

## 7. CTF 3v3
Mode traditionnel. Deux équipes de trois, un drapeau par base. Voler l'ennemi, ramener son drapeau alors que le sien est à la base. Drapeau lâché automatiquement à l'élimination; récupération alliée renvoie son drapeau à sa base; aucune passe volontaire pour l'alpha. Ne pas ajouter de drapeau lancé ou intercepté en vol.
**Paramètres PROVISOIRES** : 8 min, victoire à 5 captures ou score supérieur à la fin, prolongation à capture décisive en cas d'égalité, respawn 4 s, retour du drapeau abandonné après 15 s. Symétrie des cartes sans changement de côté proposé. Après capture, seul le drapeau capturé retourne à sa base : conserver santé, munitions, positions et état des pickups. Réinitialiser toutes les ressources au début du match.
Points ouverts : retour du drapeau hors zone jouable, déconnexion du porteur, gestion d'abandon/forfait, limite éventuelle de prolongation. Choisir la règle la plus simple pour la partie privée et la documenter.

## 8. Cartes
Grandes, hybrides, symétriques, non destructibles. Trois familles de routes reliées : haute (grappin et mobilité), centrale (ressources contestées), basse (contournement). Plusieurs entrées/sorties des bases et alternatives pour les porteurs. Protéger les zones d'apparition sans rendre la défense infranchissable.
Objectif indicatif de traversée complète (à mesurer) : expert 10–15 s, intermédiaire 15–20 s, débutant 25–35 s. L'arène ne doit pas être tellement vaste que six joueurs ne se croisent pas. Concevoir d'abord une carte de test indépendante, sans décoration. Éditeur moteur conservé si possible; générateur de géométrie originale optionnel. Dangers instantanés environnementaux non tranchés; première carte prototype fermée sans mort environnementale est une hypothèse de test, pas une règle définitive.

## 9. Modes et interface
Alpha : CTF 3v3 privé uniquement en priorité. Duel 1v1, Team Deathmatch 3v3, Time Trial solo : retenus après fondation. Aucun FFA.
HUD minimal : score, temps, PV, munitions de l'équipement actif, équipement sélectionné, état des deux drapeaux. État bouclier et porteur visible en jeu; différencier les équipes autrement que par couleur si possible (contour/symbole). Menu simple : rejoindre/héberger partie, choisir équipe, options, quitter. Scoreboard : captures, éliminations, morts, ping, score d'équipe.
## 10. Hors périmètre alpha
MMR, clans, comptes, progression cosmétique avancée, économie, boutique, tournois automatiques, site public, launcher, navigateur, destructibilité, passes de drapeau. Quatre skins visés, purement visuels, peuvent arriver après le premier test gris si leur intégration n'est pas bloquante.
