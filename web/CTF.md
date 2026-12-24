# Capture du drapeau 3v3 · Alien Outpost

## Essayer une manche

Ouvrir la page Web, choisir **Capture du drapeau · 3v3 local**, cliquer sur un nom puis sur **Lancer**. Après cinq secondes, le match démarre. **Tab** ou le bouton portant le nom du joueur ouvre le tableau sans arrêter le temps. Cliquer sur un autre nom pour changer de personnage. Échap ouvre la pause locale pendant le jeu.

Une seule personne pilote un personnage à la fois. Les cinq autres restent soumis à la gravité, aux attaques et aux objectifs, avec des commandes au repos. Ils ne prennent aucune décision. Les triangles identifient les rouges, les losanges les bleus. Le drapeau suit le porteur. Les indicateurs des adversaires sont masqués à travers le terrain.

### Vérification rapide

1. Cocher **Outils de placement local** avant le départ. Les boutons apparaissent dans le tableau pendant la partie. Ils placent le joueur près du drapeau choisi ou au centre et coupent sa corde. Ils ne donnent aucun point et ne modifient ni les PV ni les munitions.
2. Avec Volt, ouvrir Tab, cliquer sur **Base bleue** et marcher vers la droite. Le drapeau doit suivre Volt. Essayer de tirer et de lever le bouclier. Le saut et le grappin restent disponibles.
3. Revenir par la carte ou utiliser **Base rouge** puis marcher à gauche. Répéter cinq fois pour afficher le résultat. **Rejouer** recrée les six personnages, les drapeaux, les compteurs, les stocks et les statistiques.
4. Pour provoquer une impasse, avant de rapporter le bleu, sélectionner Mox et voler le rouge. Aucun des deux ne peut marquer tant que son propre drapeau manque. Sélectionner un défenseur pour éliminer le porteur avec cinq tirs du Blaster. Toucher le drapeau tombé ou attendre 15 secondes.

## Règles

| Paramètre | Valeur |
|---|---|
| Composition | 3 rouges et 3 bleus, arsenal identique |
| Départ | 5 s, aucun déplacement, dégât ou point avant le départ |
| Fin | 5 captures ou avantage après 8 min. Égalité prolongée jusqu’à la première capture |
| Porteur | 85 % de vitesse contrôlée, sans armes ni bouclier. La garde active passe en recharge |
| Mort | Drapeau lâché sur place, réapparition à la base après 4 s avec 100 PV, 8 boulettes et 3 bulles |
| Récupération | Contact à 29 unités, ligne dégagée. Priorité à la défense sur un drapeau tombé, puis ordre des places |
| Retour | Contact d’un défenseur ou 15 s au sol. Hors carte ou dans un solide, retour immédiat |

Les drapeaux utilisent les balises 195 et 196 de la couche de jeu d’Outpost. Chaque équipe dispose de cinq emplacements sur sa plateforme, en miroir à partir du drapeau. Les trois premiers servent au départ. À la réapparition, la simulation privilégie l’emplacement le plus éloigné des joueurs, en pénalisant la proximité adverse. Ce calcul ne prédit pas la course des bombes. Le relief et les rails existants offrent plusieurs itinéraires. Les six [ressources](RESOURCES.md) restent au centre, aux rangées 58, 70 et 72. Aucune capture ne réinitialise le terrain ni les joueurs.

Le tableau compte les éliminations, morts, captures, retours par contact, PV réellement retirés (hors excédent létal), dégâts bloqués et temps de possession cumulé. Une boulette bloquée compte pour 20 PV. Pour une explosion, on mesure la perte théorique au même endroit sans la garde. Un marteau, une corde ou une bombe neutralisée avant explosion n'ajoutent aucun dégât fictif.

## Architecture et vérifications

Les réglages de match se trouvent dans `ctf.js`, les capacités, le délai de réapparition et les ressources dans `economy.h`. Le match avance à 50 Hz. Chaque place utilise une instance indépendante de l'adaptateur WebAssembly. Les déplacements sont calculés avant les contacts. Les six tableaux de contacts sont lus avant d'appliquer les pertes, ce qui permet les éliminations croisées. Chaque ressource possède un compteur partagé. Les objectifs passent après les éliminations et avant la fin du chrono. Un drapeau a au plus un porteur. Les transitions de possession pilotent directement les restrictions dans le moteur.

Après le [build Web](README.md), exécuter `sh test.sh` et `python3 tests/ctf.py`. La variable `CAPTURE=/tmp/CTF` enregistre les quatre écrans du scénario Chromium. Le test accélère l’horloge de rendu et déplace les personnages avec les outils locaux. Il rejoue aussi les scénarios de simulation sur le WASM du HTML, y compris deux chronomètres complets, les contacts simultanés, les projections alliées et le changement d’équipe.

Un second scénario joue une manche entière sans placement, directement dans la simulation. Il pilote Volt avec seulement la direction et les sauts, à travers la voie centrale. Les cinq allers-retours prennent 7 731 pas, soit 154,62 s simulées après le départ avec les cinq autres personnages immobiles. Ce test vérifie que la carte est traversable à l’aller comme au retour avec la pénalité du porteur. Il ne mesure pas le rythme d’un affrontement entre deux équipes humaines.

Le Web ne dispose ni d’une session réseau ni de bots autonomes. Les méthodes `disconnect` et `changeTeam` sont vérifiées en simulation. Pour le jeu en ligne, il reste à exécuter la boucle de match sur le serveur, valider les commandes reçues, transmettre les états, réconcilier la prédiction et vérifier six connexions sous latence. Les outils de placement sont réservés au test local. L’équilibrage à six personnes et la future carte Gum Factory restent à valider.
