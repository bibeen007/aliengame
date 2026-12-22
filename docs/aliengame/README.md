# AlienGame · base technique Windows x64

La [mission 005](INTERFACE.md) regroupe les [personnages](PERSONNAGES.md),
[Alien Outpost](OUTPOST.md) et l’[arsenal](ARSENAL.md) dans une interface commune.
Le moteur Teeworlds 0.7.5 conserve ses cartes et ses règles. Le [dossier de conception V1](conception/README.md) décrit
la future alpha. Le [guide du dépôt](../../AGENTS.md) est à la racine.
Les mentions de noms et de tâches dans la V1 datent de la conception.
L’illustration reste dans la documentation.

## Télécharger et jouer

1. Se connecter à GitHub et ouvrir [AlienGame Windows x64](https://github.com/bibeen007/aliengame/actions/workflows/windows-x64.yml).
2. Choisir l’exécution **réussie** correspondant à la branche et au commit voulus.
   Dans **Artifacts**, télécharger **AlienGame-Interface-Windows-x64**. Le ZIP est conservé
   14 jours, dans la limite de la politique du dépôt.
3. Extraire tout le ZIP. Ouvrir le sous-dossier et lancer `teeworlds.exe`.
   Conserver les DLL, `storage.cfg` et `data/` à côté de l’exécutable.
   Le rendu utilise OpenGL. Le jeu partage le profil Teeworlds du compte Windows.
4. Pour lancer Alien Outpost, fermer le client après la configuration initiale
   et ouvrir `Alien-Outpost.bat`. Pour un essai manuel, ouvrir PowerShell dans le dossier des exécutables
   et lancer la commande suivante. Dans le client, appuyer sur F1, saisir
   `connect 127.0.0.1:8303`, puis appuyer sur Entrée et F1.

```powershell
.\teeworlds_srv.exe "bindaddr 127.0.0.1" "sv_register 0" "sv_gametype ctf" "sv_map alien_outpost"
```

Aucun compilateur n’est nécessaire pour jouer. Le [guide inclus dans le ZIP](LIRE-MOI.txt)
reprend les étapes de lancement. Le serveur démarré sans arguments utilise
les paramètres Teeworlds par défaut, dont l’annonce publique.

## Reproduire le paquet pour le développement

Le [workflow](../../.github/workflows/windows-x64.yml) utilise Windows Server 2022,
Visual Studio 2022 avec les outils C++ x64 et le SDK Windows, Python 3.12,
Git et CMake. Depuis la racine d’une copie propre, dans PowerShell, exécuter
chaque ligne uniquement si la précédente réussit.

```powershell
git submodule update --init --recursive
$env:CMAKE_POLICY_VERSION_MINIMUM = "3.5"
cmake -S . -B build -G "Visual Studio 17 2022" -A x64 -DCLIENT=ON -DHEADLESS_CLIENT=OFF -DDEV=OFF -DPREFER_BUNDLED_LIBS=ON -DDOWNLOAD_DEPENDENCIES=ON -DDOWNLOAD_GTEST=ON
cmake --build build --config Release --parallel 4 --target teeworlds teeworlds_srv testrunner
cmake --build build --config Release --target run_tests
cmake --install build --config Release --component portable --prefix "$PWD/dist"
python scripts/prepare_windows.py dist
Compress-Archive -Path dist\* -DestinationPath AlienGame-Windows-x64.zip
```

GitHub compresse directement le contenu de `dist/` en une seule archive.
Le workflow s’exécute lors des pushes sur `codex/alien-interface`, `codex/windows-portable` et
`master`, et lors des PR vers `master`. Le lancement manuel depuis l’interface
est disponible une fois le workflow présent sur la branche par défaut.
Le contrôle vérifie les fichiers x64, les ressources et le chargement des
DLL, puis démarre le serveur sur la boucle locale avec arrêt immédiat.
Une session graphique sur Windows reste à tester séparément.

## Suivi

- [Architecture, versions et droits](ARCHITECTURE.md)
- [Commandes, résultats et limites](VALIDATION.md)
- [Journal technique](CHANGELOG.md) et [historique de conception](conception/CHANGELOG.md)
- [Plan de validation de l’alpha](conception/TESTING.md)
