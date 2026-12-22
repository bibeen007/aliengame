# Alien Outpost · validation

![Base rouge dans le moteur](outpost/crimson.png)

[Base bleue](outpost/bleu.png) · [Cortex au grappin](outpost/grappin.png) · [Plateformes et parallaxe](outpost/lookout.png) · [Carte ouverte dans l’éditeur](outpost/opened.png) · [Guide du kit](OUTPOST.md)

## Périmètre

La branche part de `dd7b8a69` (base Windows issue de `master` à `5d682733`).
La PR des personnages était ouverte sans avis d’approbation lors du démarrage.
La livraison conserve donc le client de référence. Les essais de cohérence
graphique utilisent en plus le client de la mission 002 à `31c0cb01` sur la
même carte. Le sous-module des cartes reste intact. CMake copie uniquement
`datasrc/aliengame/alien_outpost.map` vers `data/maps/alien_outpost.map`
en complément des cartes existantes.

## Intégrité et jeu

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DDOWNLOAD_GTEST=ON
cmake --build build --parallel 3 --target teeworlds teeworlds_srv testrunner
cmake --build build --target run_tests
cd build
./testrunner --gtest_filter=Outpost.* --gtest_output=xml:hooks.xml
```

Linux Release, **87/87 tests réussis**. Le test `Outpost.GeometryAndHookSurfaces`
charge les deux cartes avec le moteur et compare les 270 × 120 cellules
décompressées avant initialisation de la collision. Les entités, drapeaux et
points d’apparition sont inclus. La couche physique compressée d’origine a été
reprise telle quelle. Le test vérifie les bords visibles du blindage, les cases
mortelles et les espaces vides. Il déclenche ensuite un tick du grappin face
aux parois avec deux cases de recul libres sur l’axe testé. Le moteur confirme
1 349 ancrages et 534 rétractions. Aucun fichier de simulation ou rendu modifié.

Le client Linux a ouvert la carte dans l’éditeur intégré. En local, trois
clients du jalon 002 ont rejoint la partie CTF. Les vues en jeu et en
spectateur servent à inspecter les contrastes entre les deux bases, les armes,
les rails et les arrière-plans. Les images sont des captures du moteur à
1600 × 900. Vérifier encore les trajectoires dans un combat à six et la
lisibilité sur écran Windows. Un essai court ne couvre pas toutes les situations.

## Coût graphique

Mesure indicative sous Xvfb avec rendu logiciel Mesa, 960 × 540, deux cœurs,
sans VSync ni limite de débit. Un client immobile sur serveur CTF local.
Deux passages par configuration, dans l’ordre ctf5, Outpost complet, Outpost
allégé puis en ordre inverse. Huit secondes après entrée en jeu, médiane
des douze derniers relevés par passage réunis par configuration, via
`GALLIUM_HUD=fps` et `GALLIUM_HUD_DUMP_DIR`.

| Carte | Médiane en images/s |
| --- | ---: |
| ctf5, détails élevés | 117,7 |
| Alien Outpost, détails élevés | 67,5 |
| Alien Outpost, détails réduits | 95,9 |

Le coût des textures et des plans superposés reste significatif sur ce rendu
logiciel. Le passage des panoramas à 1024 × 512 a ramené la carte de 6,94 à
4,02 Mo. Désactiver les détails élevés supprime les plans industriels et les
géodes tout en conservant le ciel, les bases et les marquages. Les performances
sur GPU Windows à 1080p restent à mesurer avant approbation compétitive.
