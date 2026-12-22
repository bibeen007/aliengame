# Audit de la base Teeworlds

Base de travail du dépôt [bibeen007/aliengame](https://github.com/bibeen007/aliengame/tree/5d682733e482950f686663c129adc4b751c8d790)
sur `master`, commit `5d682733e482950f686663c129adc4b751c8d790`.
Le moteur annonce 0.7.5 dans `src/game/version.h`. Les chemins ci-dessous
partent de la racine du dépôt.

## De la saisie à l’affichage

| Étape | Code | Responsabilité |
| --- | --- | --- |
| Commandes | `src/game/client/components/controls.cpp`, `src/engine/client/client.cpp` | Produire les entrées, les conserver par tick et les envoyer au serveur. |
| Transport | `src/engine/shared/network*.cpp`, `snapshot.cpp`, `protocol.h` | Connexions UDP, séquences, transport des messages et différences entre instantanés. |
| Simulation | `src/engine/server/server.cpp`, `src/game/server/gamecontext.cpp`, `gameworld.cpp` | Appliquer les entrées dans la boucle serveur, appeler `OnTick` puis produire les états via `DoSnapshot` et `OnSnap`. |
| Déplacement | `src/game/gamecore.cpp`, `tuning.h`, `collision.cpp` | `CCharacterCore::Tick` gère saut, accélération et grappin. `Move` applique les collisions. `Quantize` aligne l’état sur sa représentation réseau. Ce code est partagé avec la prédiction. |
| Joueurs et armes | `src/game/server/player.cpp`, `entities/character.cpp`, `projectile.cpp`, `laser.cpp`, `pickup.cpp` dans `entities/` | Équipe et réapparition, personnage actif, tirs, dégâts et ramassages côté serveur. |
| Partie et CTF | `src/game/server/gamecontroller.cpp`, `gamemodes/ctf.cpp`, `entities/flag.cpp` | Équipes, score, conditions de victoire, port et retour des drapeaux. |
| Prédiction | `src/game/client/gameclient.cpp` | `OnNewSnapshot` lit l’état reçu. `OnPredict` repart de cet état et rejoue les entrées jusqu’au tick prédit. |
| Rendu | `src/engine/client/backend_sdl.cpp`, `src/game/client/components/` | Fenêtre, OpenGL, personnages, HUD et menus. |
| Cartes | `src/game/editor/editor.cpp`, `io.cpp`, `layer_game.cpp`, `src/game/layers.cpp`, `mapitems.h` | Édition, lecture des couches de jeu et séparation des éléments décoratifs. |

Le serveur simule **50 ticks/s**. Il prévoit par défaut un envoi tous les deux
ticks, soit jusqu’à 25 instantanés/s en régime normal. `sv_high_bandwidth`
permet un envoi par tick. Le démarrage et la récupération après perte peuvent
réduire la fréquence. Ces valeurs viennent du code, sans mesure de performance.

CMake appelle `datasrc/compile.py` à partir de `network.py` et `content.py`.
Il produit les fichiers de protocole et de contenu dans le répertoire de
compilation. `scripts/cmd5.py` calcule la version réseau dérivée. Le code
force une autre valeur dans `src/game/version.h` (voir [validation](VALIDATION.md)).
Aucune de ces interfaces n’a changé.

## Provenance, dépendances et licences

| Élément | Référence | Distribution |
| --- | --- | --- |
| Teeworlds | [Projet amont](https://github.com/teeworlds/teeworlds), Magnus Auvinen et contributeurs | Licence de type zlib, [avis et crédits originaux](../../license.txt) conservés. |
| Images, sons et données | `datasrc/`, copie sélectionnée par CMake dans `data/` | CC BY-SA 3.0 selon l’avis racine, polices à part. |
| Cartes | `teeworlds/teeworlds-maps` à `1d3401a37a3334e311faf18a22aeff0e0ac9ee65` | 16 cartes, CC BY-SA 3.0, avis dans `data/maps/`. |
| Traductions | `teeworlds/teeworlds-translation` à `4ed69dd7497ca6e04bab0b042f137bf97f3c5d0a` | CC BY-SA 3.0, avis et auteurs dans `data/languages/`. |
| DejaVu Sans 2.33 et Source Han Sans 2.001 | `datasrc/fonts/VERSION` et [licences](../../datasrc/fonts/LICENSE) | Notices Bitstream Vera, Arev et SIL OFL incluses dans le ZIP. |
| SDL2 et FreeType | Windows MSVC utilise `scripts/download.py` et `teeworlds/teeworlds-libs` à `6c4af62b8c9853bfca1166d672a16abdbf9f0d26`. Les fichiers `other/*/VERSION` indiquent 2.0.8 et 2.9.1. | DLL, licence zlib de SDL et reconnaissance de l’équipe FreeType. Les versions des DLL du runner restent à vérifier. |
| Sources intégrées | `src/engine/external/` contient json-parser (2018), WavPack 4.40, pnglite 0.1.17, zlib 1.2.13 et MD5 | Notices BSD ou de type zlib extraites des fichiers d’origine et ajoutées à `licences/`. |
| GoogleTest | Téléchargement CMake de `v1.13.0` à défaut d’une installation système | Tests uniquement. Le paquet exclut le lanceur de tests et les outils de compilation. |

Les deux sous-modules sont épinglés par Git. Ne pas utiliser `--remote`
pour reproduire cette base. Le client Linux peut employer les bibliothèques
système et OpenSSL. Le paquet Windows utilise les implémentations intégrées
lorsque `PREFER_BUNDLED_LIBS` est activé. Le contenu technique Teeworlds
reste attribué à ses auteurs. L’illustration de conception n’entre pas dans
les ressources du jeu.
