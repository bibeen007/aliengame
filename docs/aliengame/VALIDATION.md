# Compte rendu de validation · jalon 0

**Windows natif et publication GitHub Actions restent à confirmer.** La
compilation croisée ci-dessous fournit une archive d’essai distincte du futur
artefact MSVC. La référence du code moteur est `5d682733e482950f686663c129adc4b751c8d790`.
Les exécutables locaux indiquent `19301a40c2f716f5`, commit d’import documentaire.
Les changements ultérieurs concernent la CI, la préparation du paquet et la documentation.

## Résultats locaux

| Vérification | Résultat constaté |
| --- | --- |
| Dossier V1 | Les deux envois ont le même SHA-256. Les 11 documents et le JPEG sont identiques octet par octet aux fichiers importés. |
| Git | Les deux sous-modules sont propres aux révisions [répertoriées](ARCHITECTURE.md). Le code, les données, le CMake, les licences et le README amont sont inchangés. |
| Linux x86-64 Debug puis Release | Client et serveur compilés. **86/86** tests réussis dans chacune des deux configurations, 16 suites. |
| Linux Release extrait du ZIP | Connexion locale sur `dm1`, entrée du joueur confirmée par le serveur. |
| Windows x64 MinGW sous Wine 10 | Le client extrait charge les polices et `dm1`, rejoint le serveur Windows et entre dans une équipe. |
| Interopérabilité | Le même client sous Wine rejoint le serveur Linux en CTF sur `ctf1`. |
| GoogleTest sous Wine | **85/86** réussis. Échec de `StrFormat.Positional`, détaillé ci-dessous. |
| Contrôle du ZIP MinGW | 677 fichiers extraits et comparés, CRC du ZIP correct. Deux EXE et deux DLL x64. 657 ressources comparées aux sources, dont 16 cartes. Aucun import externe manquant relevé avec `objdump -p`. |
| Tests du conditionnement | Le script refuse les six altérations testées sur des copies du paquet (EXE, DLL, carte, son, configuration de skin, licence). |
| Contrôles statiques | En-têtes, 88 fichiers JSON, `git diff --check` et schéma du nouveau workflow avec `action-validator` 0.6.0 réussis. |

Archive locale **AlienGame-Windows-x64-MinGW.zip**
SHA-256 `a29c3e6574a30ff3c7531ba78339ca442ae145462d98f68b95f2849dc4738375`

Le SHA-256 concerne exclusivement cette archive. Le nom et les bibliothèques
diffèrent du paquet produit par [GitHub Actions](https://github.com/bibeen007/aliengame/actions/workflows/windows-x64.yml).

## Commandes et environnement

Debian 13 x86-64, CMake 3.31.10, Ninja et Python 3.12. Les chemins locaux
ci-dessous correspondent à l’environnement cloud déjà préparé. La première
configuration Release n’a pas trouvé les en-têtes SDL2 du préfixe local.
La sélection explicite du SDK installé a permis la compilation.

```bash
export PATH="/workspace/alien-tools/bin:$PATH"
git submodule status --recursive
cmake --build ../alien-build --parallel 3 --target teeworlds teeworlds_srv run_tests
deps=/workspace/alien-deps/usr
cmake -S . -B ../scratch/release -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_PREFIX_PATH="$deps" -DDOWNLOAD_GTEST=OFF -DPREFER_BUNDLED_LIBS=OFF \
  -DCMAKE_CXX_FLAGS="-I$deps/include/x86_64-linux-gnu -I$deps/include" \
  -DOPENGL_opengl_LIBRARY=/usr/lib/x86_64-linux-gnu/libOpenGL.so.0 \
  -DSDL2_DIR="$deps/lib/x86_64-linux-gnu/cmake/SDL2" \
  -DSDL2_INCLUDEDIR="$deps/include/SDL2" \
  -DSDL2_LIBRARY="$deps/lib/x86_64-linux-gnu/libSDL2.so"
cmake --build ../scratch/release --parallel 3 --target package_zip run_tests
python3 scripts/check_header_guards.py
git diff --check origin/master
```

Pour l’essai croisé, MinGW-w64 GCC 14 a utilisé la chaîne
`cmake/toolchains/mingw64.toolchain`. SDL 2.32.4 et FreeType 2.13.3 ont été
compilés séparément en DLL depuis les archives sources Debian, vérifiées par
SHA-256. Les outils temporaires et Wine restent hors du dépôt. La configuration
utilise les chemins explicites des bibliothèques d’import et des en-têtes.

```bash
work=/workspace/scratch
cmake -S . -B "$work/win" -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_TOOLCHAIN_FILE="$PWD/cmake/toolchains/mingw64.toolchain" \
  -DDOWNLOAD_GTEST=OFF -DDOWNLOAD_DEPENDENCIES=OFF -DPREFER_BUNDLED_LIBS=ON \
  -DSDL2_LIBRARY="$work/winlib/lib/libSDL2.dll.a" -DSDL2_INCLUDEDIR="$work/sdl-src/include" \
  -DFREETYPE_LIBRARY="$work/winlib/lib/libfreetype.dll.a" \
  -DFREETYPE_INCLUDEDIR="$work/winlib/include/freetype2" -DCMAKE_EXE_LINKER_FLAGS="-static -s"
cmake --build "$work/win" --target teeworlds_srv teeworlds
cmake --install "$work/win" --component portable --prefix "$work/portable"
cp "$work"/winlib/bin/{SDL2,freetype}.dll "$work"/portable/*-win64/
python3 scripts/prepare_windows.py "$work/portable"
```

Le ZIP local inclut aussi les notices FTL et SDL de ces deux compilations.
Après extraction, un client graphique a fonctionné sous Xvfb avec rendu logiciel
et son désactivé. Les commandes suivantes résument les arguments de la session
Windows sous Wine, dans le dossier extrait, avec un terminal par processus.

```bash
wine64 teeworlds_srv.exe "sv_register 0" "bindaddr 127.0.0.1" "sv_port 18303" "sv_map dm1"
wine64 teeworlds.exe "gfx_fullscreen 0" "gfx_screen_width 800" "gfx_screen_height 600" \
  "snd_enable 0" "cl_show_welcome 0" "player_name LocalTest" "connect 127.0.0.1:18303"
```

Les journaux indiquent `player has entered the game`, `team_join` et
`loaded map 'maps/dm1.map'`. Le deuxième essai a utilisé le serveur Linux
avec `sv_map ctf1` et `sv_gametype ctf`.

## Écarts et vérifications restantes

- Avec MinGW et GoogleTest 1.16.0, les en-têtes de synchronisation nécessitaient
  une cible Windows plus récente. Seule la cible locale `testrunner` a reçu
  `-U_WIN32_WINNT -D_WIN32_WINNT=0x0A00` via un fichier CMake temporaire.
  Après `cmake --build ../scratch/win --target testrunner`, l’exécution de
  `wine64 testrunner.exe` laisse les marqueurs `%1$s %2$s` en clair au lieu
  de produire `first second` (`src/test/str.cpp`). Sous GCC, `str_format`
  appelle `vsnprintf`. Sous MSVC, il appelle `_vsprintf_p`. Le test est conservé.
- L’avertissement `netversion hash differs` est présent sur la base existante.
  La valeur générée est `5f47dc497efac6c2`, celle imposée par le moteur est
  `802f1be60a05665f`. Les connexions testées aboutissent. Aucun changement réseau.
- GCC signale notamment des accès potentiels hors limites dans `src/base/tl/array.h`.
  MinGW signale aussi des conversions dans le lecteur JSON et le rendu OpenGL.
  Ces avertissements d’origine restent à examiner séparément.
- Les workflows historiques utilisent notamment `ubuntu-20.04` et
  `actions/upload-artifact@v1`. Vérifier le résultat du workflow dédié
  **AlienGame Windows x64** sur le commit concerné. Attendre la réussite de
  `portable`, télécharger le ZIP et appliquer le [guide de lancement](README.md)
  sur un PC Windows sans environnement de développement.
- Le son, les performances sur PC physique et une partie à six joueurs restent
  à tester. L’essai de connexion ne couvre pas les règles de la future alpha.
