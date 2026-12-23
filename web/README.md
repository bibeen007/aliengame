# AlienGame Web 006 · Alien Outpost

Ce prototype solo vient de la branche 005C au commit `0dd925ef`.
Ouvrir **AlienGame.html** dans un navigateur récent avec WebAssembly et WebGL 2.
Cliquer sur **Jouer**. Le fichier autonome contient le moteur de mouvement, les
textures, les polices et cinq effets sonores. Aucune requête réseau en jeu.

## Premier essai

Depuis le départ, viser le bord turquoise au-dessus à gauche. Maintenir
le bouton droit puis le relâcher pour conserver l’élan. Les bandes orange
repoussent le grappin. Les crânes roses renvoient au départ.

| Action | Commande |
|---|---|
| Gauche et droite | Q ou A, puis D, ou les flèches |
| Saut et double saut | Espace, relâcher, puis Espace |
| Viser | Souris |
| Grappin | Maintenir le clic droit ou H |
| Tir d’essai | Clic gauche |
| Retour au départ | R |
| Pause | Échap |
| Son et plein écran | M et F |

Sur écran tactile, les flèches commandent le déplacement et le saut.
Maintenir un doigt sur le décor déclenche le grappin. Un toucher bref tire.
Les deux repères verts indiquent les sauts disponibles.

## Périmètre

Le client Web présente Volt en vert, la grille complète d’Alien Outpost,
les quads et leur parallaxe, les deux calques de terrain et le grappin.
La carabine sert à tester la visée et le recul. Ses tirs d’essai sont illimités
et rencontrent le terrain. Aucun adversaire, dégât, objet à ramasser, équipement
supplémentaire, drapeau actif, compte ou connexion à un serveur.
Les parties CTF et le multijoueur restent dans le client natif.

`bridge.cpp` adapte les indices de la couche Game à IMap et utilise
CLayers, CCollision, CCharacterCore et CVoltMotion directement. Les quatre
unités C++ existantes restent inchangées. Une boucle à 50 ticks/s lit les
entrées, puis appelle Tick, AddDragVelocity, ResetDragVelocity, Move et
Quantize. Le rendu interpole les positions entre deux ticks. En cas de
blocage, le rattrapage est limité à 100 ms par image. Perdre le focus
suspend l’exercice. Le rendu reconstruit le portrait sur un maillage de
12 × 12 et utilise les rectangles de l’arsenal 005C.

Le tableau Float32 de `state()` contient la position et la vitesse (0–3),
l’ancrage et l’état du grappin (4–6), les événements, sauts et appuis (7–9),
le visage et ses paramètres de déformation (10–22), les effets (23–26),
l’âge du dernier tir et le tick (27–28). Chaque entrée de `shots()` contient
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
```

Si Zig est installé hors du PATH, exporter ZIG avec le chemin de son
exécutable. Le script génère le protocole à partir des sources du dépôt.
Le seul fichier à distribuer est `dist/AlienGame.html`.
Pour tester en HTTP local, lancer `python3 -m http.server 3000 --bind 127.0.0.1 --directory dist`
puis ouvrir http://127.0.0.1:3000/AlienGame.html.

Les tests comparent 16 parcours de 200 ticks du même adaptateur natif
et WebAssembly, puis valident les sauts, le refus du troisième saut,
l’accroche et le relâchement, les surfaces non agrippables, un impact
de tir et la gomme. Le test Chromium charge le contenu HTML en mémoire
hors réseau. Les essais tactiles sont émulés. Le chargement par double-clic
sur Windows et les performances sur carte graphique intégrée restent à vérifier.

## Provenance

Les ressources graphiques et sonores viennent de datasrc. Voir les fiches
[VOLT](../docs/aliengame/VOLT.md), [MOTION](../docs/aliengame/MOTION.md),
[ARSENAL](../docs/aliengame/ARSENAL.md) et [OUTPOST](../docs/aliengame/OUTPOST.md).
Les licences du moteur Teeworlds, de ses ressources, de Three.js, des polices
Bangers et Barlow et des bibliothèques de compilation sont intégrées aux crédits.
