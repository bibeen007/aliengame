# Interface AlienGame · mission 005

Cette branche réunit les propositions de personnages (31c0cb01),
d’environnement (d83b8b64) et d’arsenal (36634d01). Ces trois propositions
restent ouvertes à la revue. Les règles sont celles de Teeworlds 0.7.5.

## Démarrer

Extraire le ZIP entier. Exécuter `teeworlds.exe`, choisir une langue et un
pseudo. Un profil existant reste utilisable. Le profil du moteur se trouve
dans le dossier Teeworlds du compte Windows. Il est partagé entre les versions.

- **Accueil** — souris, flèches haut et bas, Tab, Entrée et Échap. P ouvre Jouer,
  C Personnage, E l’éditeur, S les paramètres, D les démos et Q la confirmation
  de sortie. Le socle de l’illustration affiche le préréglage sélectionné.
- **Jouer** — choisir Parties personnalisées ou Réseau local. La liste expose
  le mode et la carte annoncés, l’occupation, la latence et le statut d’accès
  lorsqu’il reste assez de largeur. Le cadenas signale un mot de passe.
  Les informations de découverte ne donnent pas la phase exacte du match.
  Double-cliquer sur un serveur ou saisir son adresse puis valider avec Entrée.
  Les formats compétitifs annoncés ne déclenchent aucune recherche automatique.
- **Entraînement** — lancer `Training.bat` sur Windows, le laisser ouvert,
  puis choisir Rejoindre en local. Le script démarre une instance privée sur
  127.0.0.1:8303 avec Alien Outpost. Un serveur lié à cette adresse peut ne
  pas apparaître par découverte LAN. Fermer sa fenêtre à la fin de la session.
  L’échauffement CTF existant permet de se déplacer, de tirer et d’utiliser
  le grappin. Il n’y a ni parcours chronométré ni tutoriel simulé.
- **Personnage** — sélectionner Volt, Rift, Cortex ou Vesper. Les aperçus des
  équipes sont calculés par le moteur. Les anciens skins restent accessibles.
  Tous les clients doivent posséder les nouvelles ressources pour les voir.
- **Paramètres** — Général, Personnage, Graphismes, Audio, Commandes, Souris,
  Interface et Réseau. Les options utilisent la configuration native du client.
  Le réglage `cl_hud_scale` (80 à 115 %) ajuste le bandeau inférieur.
  Les touches sont relues après modification des raccourcis. Certaines options
  vidéo ou audio du moteur demandent un redémarrage.

## Informations de partie

Le chrono du serveur conserve ses règles selon le mode, y compris le temps
écoulé sans limite de partie. En équipe, le bleu est à gauche du chrono,
le rouge à droite. En CTF, chaque drapeau est fixe à la base, clignotant
au sol ou remplacé par son porteur. Les indications de mort, de reprise,
de vote, de course, de survie et de spectateur restent disponibles.

Le client lit la santé, l’armure, l’arme et les munitions dans le snapshot.
Les deux barres suivent l’échelle de 10 du moteur actuel. Le marteau standard
indique un usage illimité et le ninja conserve son indicateur de durée.
Le protocole ne fournit pas un inventaire complet. En jeu standard, le HUD
utilise l’équipement initial du contrôleur de jeu, les ramassages notifiés et
les armes observées depuis la dernière apparition. En mode modifié, il se
limite aux armes observées et annoncées. Un serveur personnalisé qui retire
une arme sans événement peut laisser une icône obsolète jusqu’à la mort.
En spectateur ou en démo, seule l’arme active est représentée.

Tab ouvre le tableau. Le score et le ping viennent du serveur. K, D et
Captures proviennent des événements observés par le client. Un joueur qui
rejoint tard ne possède pas l’historique antérieur. La colonne Captures
remplace celle du clan en CTF. Aucun classement persistant.

Échap affiche les commandes de partie. Reprendre ferme le menu. Les
changements d’équipe et le mode spectateur réutilisent les vérifications
du serveur. Le menu ne suspend pas le temps de jeu.

## Intégration et droits

Le client conserve CMenus, CUI, les polices existantes et le moteur de rendu.
Le nom est défini par `GAME_DISPLAY_NAME` dans `src/game/version.h`. Les noms
techniques des binaires, du profil et du protocole restent inchangés.
L’illustration originale de l’accueil a été produite avec OpenAI ImageGen
pour cette mission, puis conditionnée avec ImageMagick dans `ui/outpost.png`
(RVB 2048 × 1024, rendu au ratio 16:9). Elle est chargée une fois et cadrée
autour du socle. Le thème automatique l’utilise à la place de la carte
saisonnière. Les thèmes de cartes explicites et le fond uni restent possibles.
Le complément `ui/french.json` utilise le lecteur JSON existant. Les deux
sous-modules restent intacts. Aucun nouveau framework ou service.
Les crédits et notices d’origine sont conservés. Voir aussi
[Personnages](PERSONNAGES.md), [Outpost](OUTPOST.md) et [Arsenal](ARSENAL.md).

## Validation reproductible

Depuis une copie avec sous-modules et GoogleTest disponibles, configurer
CMake en Release et exécuter les commandes suivantes.

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release --parallel 3 --target teeworlds teeworlds_srv run_tests
```

Le [guide Windows](README.md) détaille la configuration Visual Studio et
l’empaquetage. Sous Linux avec Xvfb et Mesa, les 87 tests ont réussi.
Deux clients locaux ont rejoint la carte Outpost via l’adresse du serveur
et l’accès d’entraînement. La vérification inclut l’accueil, le navigateur,
l’éditeur, les onglets, le choix de Cortex et sa persistance, les indications
de tir et du marteau, le score et le retour à la partie. Les captures de
l’accueil et des menus couvrent 720p, 1080p, 1440p et 2160p. Les essais
multijoueurs graphiques ont été effectués à 1600 × 900. Le paquet MinGW
sous Wine a rejoint le serveur local. Le test StrFormat.Positional échoue
comme sur la base MinGW. Les résultats MSVC sont consignés dans la PR.

### Recette Windows restante

1. Sur une machine Windows avec circuit graphique intégré, extraire le ZIP GitHub
   et vérifier le premier démarrage ainsi que la lecture audio en changeant
   le volume. Tester aussi un profil existant et quitter normalement.
2. En 1280 × 720, 1920 × 1080, 2560 × 1440 et 3840 × 2160, alterner plein écran
   et fenêtre. Vérifier le contraste des textes et l’accès à chaque bouton.
   Changer la sensibilité et une touche d’arme. Relancer et contrôler le HUD.
3. Réunir six joueurs sur un serveur de test privé. Contrôler une partie
   complète, le ping, les ramassages, les éliminations, les captures et
   les changements d’équipe autorisés et refusés. Comparer les chronos
   pendant l’ouverture du menu, puis tester le mode spectateur.
4. Relever la fréquence d’images et les temps de trame sur le Ryzen 3 5400U
   à 1080p pendant huit minutes. La cible de 60 images/s reste à confirmer.
