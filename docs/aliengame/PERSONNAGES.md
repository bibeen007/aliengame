# Mission 002 · Personnages AlienGame

Ouvrir **Paramètres → Joueur → AlienGame**. Un clic choisit le personnage complet.
Les quatre sont disponibles gratuitement. La sélection s’enregistre dans le profil
Teeworlds partagé. L’onglet **Skins** et la personnalisation restent accessibles.
Volt est proposé à la validation du premier pseudonyme sur un profil par défaut.
Un joueur ayant déjà terminé l’accueil peut sélectionner son alien dans le menu.

![Sélection des quatre personnages dans le client](captures/selection.png)

| Nom de travail | Identité | Corps, mains et pieds | Regard |
| --- | --- | --- | --- |
| Volt | Vert acide, cornes et lunettes ambrées | `ag_volt` | `ag_focus` |
| Rift | Bleu et violet, crête de cristaux et foulard rouge | `ag_rift` | `ag_focus` |
| Cortex | Pilote turquoise, dôme et cerveau rose | `ag_cortex` | `ag_focus` |
| Vesper | Cyclope violet, tentacules et iris orange | `ag_vesper` | `ag_iris` |

## De la référence aux sprites

La [référence du dossier V1](conception/references/skins_alien_direction_validee.jpg)
a servi de guide à la création d’illustrations originales avec un outil de génération
d’images. Les éléments ont été détourés, alignés et assemblés avec ImageMagick.
Les cornes courtes de Volt suivent la demande de la mission. Les armes et le
grappin restent ceux de Teeworlds. Les illustrations incorporent les ombres,
les reflets et les accessoires fixes. Les yeux et les appuis restent indépendants.
Les noms restent à valider, ainsi que l’appréciation artistique finale.

Les fichiers `datasrc/skins/ag_*.json` référencent les PNG RGBA 8 bits ci-dessous.
Les dimensions des cellules sont en pixels de texture. Le moteur sélectionne
les rectangles par coordonnées normalisées selon `datasrc/content.py`.

| Dossier | Atlas | Cellule | Contenu, de gauche à droite et de haut en bas |
| --- | --- | --- | --- |
| `body` | 512 × 512 | 256 × 256 | Contour, couleur, deux cases transparentes pour les passes déjà peintes |
| `eyes` | 256 × 256 | 128 × 64 | Normal, colère, douleur, joie, surprise, trois cases vides |
| `hands` | 256 × 128 | 128 × 128 | Couleur, contour |
| `feet` | 256 × 128 | 128 × 128 | Couleur, contour |

## Rendu et compatibilité

- À l’échelle de jeu 64, le corps conserve son pivot en (0, −4) et les pieds
  au repos en (−7, 10) et (7, 10). Le dessin du corps est centré en (128, 110)
  dans sa cellule. L’appui est décalé de 8 pixels vers le bas dans la sienne
  pour dégager la ceinture. Les coordonnées de collision restent celles du moteur.
- `CRenderTools::RenderTee` conserve les deux passes et les rotations des
  animations d’origine. Le corps, les yeux et les pieds suivent la visée gauche
  ou droite. Le regard des aliens est limité à 6,5 % de la taille en horizontal
  et 4,2 % en vertical, sous le dôme ou les lunettes. Le clignement comprime la
  hauteur. Les deux couches transparentes du corps sont omises pour ces portraits.
- `RenderTeeHand`, le recul des armes, le câble du grappin, la marche,
  le saut et l’indicateur de saut aérien utilisent toujours le code existant.
  Le costume temporaire ninja utilise son rendu habituel.
- Les textures de couleur d’équipe sont préparées au chargement. Pour les
  pièces `ag_`, le canal le plus lumineux fournit la valeur à teinter.
  Les yeux gardent leur contraste. Le menu présente les deux variantes.
- Aucun nouveau message réseau. Les six emplacements et la procédure existante
  de changement de skin sont conservés. Les clients qui ne possèdent pas les
  nouveaux PNG utilisent leurs pièces de repli. Pour voir les mêmes personnages,
  tous les joueurs doivent installer la nouvelle version.

## Contrôles réalisés

Les captures proviennent du client Linux Release à 1600 × 900 sous Xvfb.
Elles montrent le jeu sans retouche. Ouvrir les PNG à 100 % pour juger la taille réelle.

- [Partie locale](captures/partie.png) et [deux équipes de deux joueurs](captures/equipes.png).
  Quatre clients aux profils séparés ont rejoint `dm1` en DM puis en TDM,
  serveur limité à `127.0.0.1`, `sv_register 0`. Le tableau des scores montre
  les quatre silhouettes et les deux couleurs. L’avertissement de version réseau
  [déjà documenté](VALIDATION.md) reste présent.
- [Rift en l’air au grappin](captures/grappin.png). Essais de déplacement,
  saut, tir, visée des deux côtés et grappin. Les captures permettent de vérifier
  les appuis et la superposition de la main, de l’arme et du câble. Aucun
  changement du serveur, de la simulation ou de la prédiction.
- Profil neuf, accueil, menu Joueur en français, clic sur chacune des quatre
  fiches. Le fichier de configuration sauvegardé contient les pièces de Volt
  après la dernière sélection.
- Mesure indicative sous Linux avec rendu logiciel Mesa, Xvfb, 960 × 540,
  VSync et limite d’images désactivées. Sur `dm1`, un client immobile, deux
  passages par version dans l’ordre base, Volt, Volt, base. Médiane des 12
  derniers échantillons `GALLIUM_HUD=fps` de chaque passage regroupés par version,
  **66,2 i/s** pour la base et **69,3 i/s** pour Volt. La dispersion est importante.
  Aucune baisse décelée sur cet essai court. Il ne mesure ni les temps d’image
  sur un GPU Windows ni la fluidité d’une partie à six.

### Compilation et livraison

La branche part de `master` (`5d682733`) et reprend le dossier et le workflow
de la mission 001 (`dd7b8a69`) qui n’étaient pas encore intégrés à `master`.

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DDOWNLOAD_GTEST=ON
cmake --build build --parallel 3 --target teeworlds teeworlds_srv run_tests
python3 scripts/check_header_guards.py
git diff --check
```

- Client et serveur Linux Release compilés. **86 tests sur 86 réussis**.
  Les gardes d’inclusion, le YAML du workflow dédié et les différences Git
  ont été vérifiés. Le détail des dépendances est dans le [guide technique](README.md).
- [GitHub Actions Windows x64, commit 8b8316c3](https://github.com/bibeen007/aliengame/actions/runs/50944614556)
  a réussi avec Visual Studio 2022. Le workflow compile les deux exécutables,
  lance GoogleTest, vérifie les quatre JSON, les dimensions et le format RGBA
  des atlas, compare les données aux sources, charge les DLL et lance le serveur
  localement avant de publier [le ZIP](https://github.com/bibeen007/aliengame/actions/runs/50944614556/artifacts/17498193971).
  Le téléchargement nécessite une connexion GitHub et reste soumis à la rétention
  des artefacts. Le client graphique de cette version reste à essayer sous Windows.
- Le contrôle historique [Check clang-tidy](https://github.com/bibeen007/aliengame/actions/runs/50944614591)
  a échoué à l’étape de compilation. Le journal détaillé renvoie HTTP 403
  dans l’environnement cloud. La cause exacte reste à établir.
- Archive de secours distincte, compilée en Release avec MinGW x64.
  `unzip -tq` a réussi. Après extraction sous Wine, le client a chargé `dm1`
  et rejoint le serveur de l’archive. `wine64 testrunner.exe` donne **85/86**.
  L’échec de `StrFormat.Positional` était [déjà présent](VALIDATION.md).
  Le téléchargement de l’artefact MSVC depuis ce poste cloud a renvoyé HTTP 403.
  L’essai sous Wine porte exclusivement sur la compilation MinGW.
