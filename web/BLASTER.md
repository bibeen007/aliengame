# Gum Blaster · Web 014

## Essai rapide

Cliquer sur **Jouer**, choisir **2** puis **3**. Viser le rival à droite. Un clic fait passer sa santé de 100 à 80 PV. Maintenir le bouton ne consomme aucune autre boulette. Relâcher et cliquer de nouveau pour chaque tir. Un toucher bref tire sur écran tactile.

La touche **3** passe du rival à l’allié, à la garde de face, à la garde de dos, à la riposte, puis quitte la piste. **R** replace les personnages et restaure le mannequin. Les munitions et le délai du tireur persistent. **4** ou **+ Munitions** remplit le réservoir du fusil uniquement sur la piste ou dans l’exercice de défense **T**. Les points de ressources ne sont pas encore installés.

## Réglages

[blaster.h](blaster.h) centralise les valeurs. Une tuile mesure 32 unités et le diamètre physique du joueur est de 28 unités.

| Paramètre | Valeur | Conséquence |
|---|---|---|
| Munitions initiales et capacité | 8 et 8 | Un tir accepté consomme une unité, sans régénération |
| Cadence | 350 ms minimum | 18 pas à 50 Hz, soit 360 ms entre tirs simulés au plus rapide |
| Dégâts | 20 PV | Cinq impacts contre un rival à 100 PV. L’allié est transparent et le tireur exclu |
| Vitesse | 2 000 unités/s | 40 unités par pas, quatre fois la vitesse de course au sol |
| Portée depuis le canon | 1 440 unités | 45 tuiles en 720 ms, environ un sixième de la largeur d’Outpost |
| Durée de vie | 900 ms | Le premier plafond atteint arrête la boulette |
| Rayon et sortie du canon | 4 et 48 unités | Le segment initial vérifie les obstacles à bout portant |
| Impulsion de la cible | 1,6 unité/pas | Dans l’axe du tir, contre 38 horizontalement pour un coup de marteau de référence |
| Dispersion, gravité, recul physique, dégâts alliés | 0 | Aucun tir critique, effet de statut ou bonus lié à l’élan |

## Simulation et affichage

Le clic mémorise sa propre visée, indépendante de la commande du grappin. Le navigateur élimine les clics prématurés. La simulation contrôle à nouveau le front d’appui, le délai, le stock et la garde. La reprise après la garde respecte les huit pas existants. Une demande de munitions passe par `CWeapon::Supply`, qui borne la quantité reçue. L’entrée d’entraînement vérifie la présence d’un exercice dans le moteur.

[bridge.cpp](bridge.cpp) conserve le pool de projectiles. À chaque pas, le disque balaie les bords et coins des tuiles solides. Le contact avec le corps se calcule dans le repère mobile de la cible, avec le rayon de la boulette ajouté à celui du corps. Le centre de la boulette rencontre le secteur existant du bouclier. Le premier contact décide du résultat, avec priorité au mur en cas d’égalité. L’emplacement est libéré dès cet impact. Le lanceur automatique de défense conserve sa trajectoire de test historique.

Les indices 0 à 7 de `blaster()` exposent le stock, la capacité, les pas d’attente, le clic à vide, les PV de la cible, la distance du canon, le rayon et le délai minimal en ms. Les états de `shots()` valent 0 au repos, 1 en vol, 2 sur le terrain, 3 sur la garde et 4 sur le corps. Le rendu et le son consomment ces données. Le recul ne modifie aucune entrée du personnage.

Le [dessin original](assets/blaster.svg) est exporté en PNG transparent de 512 × 512 avec `inkscape assets/blaster.svg --export-filename=assets/blaster.png`. [blaster.js](blaster.js) anime le réservoir et le canon séparément, puis les traînées et les filaments pendant huit pas au maximum. Les sons plop, splatch, ploc et empty ont été créés pour AlienGame avec Sound, puis recadrés et convertis en WAV mono 32 kHz avec FFmpeg. Le bouclier réutilise ploing. Les variations de hauteur restent locales.

## Validation et limites

Suivre les [commandes de compilation et de test](README.md). [tests/blaster.mjs](tests/blaster.mjs) compare les entrées avec et sans tir, les collisions, le stock, la garde et les relectures de 30 à 240 Hz. [tests/browser.py](tests/browser.py) vérifie aussi le HUD et les clics dans Chromium.

La version Web simule un tireur et une cible locale. À 0 PV, la cible ignore les nouvelles boulettes jusqu’à sa réinitialisation. La piste n’implémente ni élimination ni réapparition compétitive. Le serveur Web, la réplication des tirs, les contrôles sous latence et les parties réelles à six joueurs restent à valider quand le transport multijoueur sera disponible.
