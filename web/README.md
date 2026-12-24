# AlienGame Web 024 · Alien Outpost

Ce prototype local vient de la branche 005C au commit `0dd925ef`.
Ouvrir la page à la racine du site ou **AlienGame.html** dans un navigateur récent avec WebAssembly et WebGL 2.
Cliquer sur **Capture du drapeau · 3v3 local** pour le [CTF](CTF.md) ou sur **Jouer** pour l’entraînement. Le fichier autonome contient le moteur de mouvement, les
textures, les polices, 42 prises vocales et 51 bruitages. Aucune requête réseau en jeu.

## Ravitaillement

**6** ouvre la zone centrale d’entraînement. Les croix rendent jusqu’à 25 HP, les boîtes quatre boulettes et les capsules une bulle. [Guide des ressources](RESOURCES.md).

## Réactions de Volt

Les impacts du Blaster, les projections et les parades font réagir le visage et le corps. Le partenaire s’inquiète à 50 % de santé et panique à 25 %. Les [répliques et bruitages](AUDIO.md) ont deux volumes indépendants. Voir [les réactions](REACTIONS.md).

## Essayer le Bubble Launcher

Choisir **5** puis **3**. Tirer sur le rival pour une explosion immédiate ou au sol pour coller une bulle. Elle éclate deux secondes plus tard. Tirer sous ses pieds pour décoller. **4** réapprovisionne le canon en exercice. Voir [le guide du lanceur](LAUNCHER.md).

## Essayer le Gum Blaster

Choisir **2**, puis **3** pour placer une cible à droite. Chaque clic tire une boulette. La jauge indique les munitions restantes. **4** réapprovisionne le fusil en entraînement. Voir [les réglages et les essais](BLASTER.md).

## Essayer le Bubble Hammer

Cliquer sur **Jouer**, puis sur **Cibles** ou appuyer sur **3**. Viser la cible à droite et frapper avec le clic gauche. **R** replace les personnages. La touche **3** passe à la cible suivante et finit par quitter la piste. [Réglages et protocole de mesure](BUBBLE.md).

## Essayer le Gum Rope

Depuis le départ, viser le bord turquoise au-dessus à gauche. Maintenir
le bouton droit. Dès que le compteur apparaît, maintenir W pour monter,
puis S pour donner du mou. Relâcher le bouton droit pour conserver l’élan. Les bandes orange
repoussent le grappin. Les crânes roses renvoient au départ.

| Action | Commande |
|---|---|
| Gauche et droite | Q ou A, puis D, ou les flèches |
| Saut et double saut | Espace, relâcher, puis Espace |
| Viser | Souris |
| Zoom de 65 % à 180 % | Molette, + ou − |
| Zoom à 100 % | 0 ou clic sur le pourcentage |
| Traction classique | Décocher « Grappin pendulaire » dans Commandes ou Pause |
| Grappin | Maintenir le clic droit ou H |
| Raccourcir / dérouler | W / S pendant l’accroche, touches modifiables dans Commandes |
| Bouclier directionnel | Maintenir Maj gauche, touche modifiable dans Commandes |
| Exercice de défense | T ou bouton Exercice |
| Frapper ou tirer | Clic gauche |
| Bubble Hammer / Gum Blaster / Bubble Launcher | 1 / 2 / 5 |
| Munitions en entraînement | 4 |
| Piste des armes, situation suivante ou sortie | 3 |
| Retour au départ | R |
| Pause | Échap |
| Son et plein écran | M et F |

Sur écran tactile, les flèches commandent le déplacement et le saut.
Maintenir un doigt sur le décor déclenche le grappin. Un toucher bref attaque. Les flèches du compteur ajustent la corde.
Les deux repères verts indiquent les sauts disponibles.

Pour essayer le [bouclier directionnel](SHIELD.md), rester près du départ, viser à droite, maintenir Maj gauche et appuyer sur T. La protection dure au maximum 3 s, puis la recharge dure 10 s. Relâcher et appuyer à nouveau quand la jauge est pleine.

## Caméra et grappin

La molette au-dessus du jeu actif, même avec Ctrl, commande la caméra.
Les menus restent utilisables avec les commandes du navigateur. Le zoom est
enregistré dans le stockage local du site si le navigateur l’autorise.
Le HUD reste en pixels CSS. La projection orthographique et la visée
utilisent les mêmes dimensions du canevas, y compris après redimensionnement.
La densité de pixels du rendu est plafonnée à 1,6 pour limiter la charge GPU.

La [corde à longueur variable](ROPE.md) conserve la distance d’accroche
entre 32 et 380 unités. Une fois tendue, elle limite l’éloignement du
joueur et permet de se balancer. Le fil contourne les coins et se désenroule au retour.
W et S ajustent sa longueur totale, portions enroulées comprises.
Les surfaces orange restent non agrippables. La traction classique reste
accessible depuis le menu.

## Périmètre

Le client Web présente Volt en vert, la grille complète d’Alien Outpost,
les quads et leur parallaxe, les deux calques de terrain et le grappin.
Le Gum Blaster tire sur une cible locale de 100 PV, avec huit boulettes par réservoir. Un lanceur facultatif permet de tester les interceptions. Les ressources de santé et de munitions sont disponibles au centre. Le CTF simule deux équipes de trois sur cet appareil. Tab affiche les statistiques et permet de sélectionner un personnage. Aucun serveur Web ou adversaire réseau.

`bridge.cpp` adapte les indices de la couche Game à IMap et utilise
CLayers, CCollision, CCharacterCore et CVoltMotion directement. Les quatre
unités C++ existantes restent inchangées. Une boucle à 50 ticks/s lit les
entrées, puis appelle Tick, AddDragVelocity, ResetDragVelocity, Move et
Quantize. Le rendu interpole les positions entre deux ticks. En cas de
blocage, chaque appel traite au plus 12 pas de 20 ms et conserve le retard
pour la suite. Les entrées font avancer la même horloge avant de changer
de valeur. Perdre le focus
suspend l’exercice. Le rendu reconstruit le portrait sur un maillage de
12 × 12 et utilise les rectangles de l’arsenal 005C.

Le tableau Float32 de `state()` contient la position et la vitesse (0–3),
l’ancrage et l’état du grappin (4–6), les événements, sauts et appuis (7–9),
le visage et ses paramètres de déformation (10–22), les effets (23–26),
l’âge du dernier tir et le tick (27–28), le mou de la corde (29), le bouclier levé (30), le délai de tir restant en pas (31), la longueur de corde (32) et la tension (33). Chaque entrée de `shots()` contient
deux positions et un état. Les emplacements sont réutilisés sans allocation.

## Reproduire sous Linux

Outils utilisés pour la construction et les tests avec Python 3, Zig 0.13.0,
Node 24, npm, FFmpeg, g++, Chromium et Playwright pour Python.

```sh
cd web
npm ci
sh compile.sh
python3 build.py
sh test.sh
python3 tests/browser.py
python3 tests/ctf.py
python3 tests/audio.py
python3 tests/launcher.py
```

Si Zig est installé hors du PATH, exporter ZIG avec le chemin de son
exécutable. Le script génère le protocole à partir des sources du dépôt.
Publier uniquement `dist/index.html` à la racine du site. Son double
`dist/AlienGame.html` peut être téléchargé pour jouer hors connexion.
Le workflow AlienGame Web construit et teste la page sous Linux puis
conserve le fichier index.html comme artefact.
Pour tester en HTTP local, lancer `python3 -m http.server 3000 --bind 127.0.0.1 --directory dist`
puis ouvrir http://127.0.0.1:3000/AlienGame.html.

Les tests comparent 16 parcours de 200 ticks du même adaptateur natif
et WebAssembly, puis valident les sauts, le refus du troisième saut,
l’accroche et le relâchement, les surfaces non agrippables, un impact
de tir et la gomme. Le test Chromium charge le contenu HTML en mémoire
hors réseau. Les essais tactiles sont émulés. Le chargement par double-clic
sur les appareils des joueurs et les performances GPU restent à vérifier.
La variable BROWSER_BIN sélectionne un exécutable Chrome ou Edge.
Le test timing.mjs rejoue les mêmes commandes horodatées à neuf fréquences
simulées entre 30 et 240 Hz et vérifie la visée du format portrait à la 4K.
Il mesure aussi six instances WASM isolées. Cette mesure exclut le rendu et
les échanges réseau. Toute future intégration en ligne du mode pendulaire
devra partager la contrainte et les commandes de longueur avec le serveur avant de pouvoir activer
la prédiction de ce mouvement.

## Provenance

Les ressources de base viennent de datasrc. Les illustrations et les trois sons de la mission 007 sont dans [assets](assets), voir [leur provenance](BUBBLE.md). Voir les fiches
[VOLT](../docs/aliengame/VOLT.md), [MOTION](../docs/aliengame/MOTION.md),
[ARSENAL](../docs/aliengame/ARSENAL.md) et [OUTPOST](../docs/aliengame/OUTPOST.md).
Les licences du moteur Teeworlds, de ses ressources, de Three.js, des polices
Bangers et Barlow et des bibliothèques de compilation sont intégrées aux crédits.

## Mains flottantes · Web 022

Les deux mains utilisent le même sprite rond de 7,5 unités. Le centre de chaque main suit le contour du portrait dans son repère local. La main libre accompagne la rotation sur un rayon de 18,2 unités. La corde peut l’incliner de 0,12 radian. La prise de l’équipement oriente la main principale sur un rayon de 19,6 unités. Seules les positions suivent la déformation du corps. Le manche du marteau peut passer brièvement du même côté pendant la préparation. Le portrait pivote en miroir sur les 350 ms du swing ascendant (−12° à 50 ms, +15° à 140 ms, +18° à 172 ms, retour à zéro). Le cumul des inclinaisons est limité à 0,35 radian. Les pieds, la visée et les armes conservent leurs repères.

Après le build, `node tests/hands.mjs` vérifie les prises par pas de 5 degrés et `CAPTURE=/tmp/Volt python tests/hands.py` rejoue les commandes dans Chromium. Les captures se trouvent dans /tmp. La visée basse conserve la position du canon existant, y compris au bord du plancher.

Pour vérifier les cinq équipements à taille réelle dans les deux sens, lancer `NATURAL=1 CAPTURE=/tmp/Volt python tests/hands.py` après le build (Chromium, zoom 100 %, échelle 1). Le test attend la recharge du bouclier et change la visée après accrochage sur le surplomb de départ.
