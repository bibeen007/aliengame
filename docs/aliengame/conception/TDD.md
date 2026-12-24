# Technical Design Document — V1
## Web 024 · Simulation CTF locale

Pour cette livraison, la cible est le navigateur. Les sections natives ci-dessous décrivent les fondations historiques et la cible réseau. Le [guide CTF](../../../web/CTF.md) précise les limites et le protocole de test.

`Match.tick(commands)` dans `web/ctf.js` traite les entrées des six places à 50 Hz sans dépendance au DOM. WAITING → COUNTDOWN → PLAYING → OVERTIME si égalité → FINISHED. Chaque drapeau passe entre AT_BASE, CARRIED et DROPPED. Le match détient l’unique état des drapeaux, équipes, réserves communes, compteurs et résultats. Le rendu lit ces états.

Les six instances de `bridge.cpp` partagent le même binaire. `ctf.h` et `ctf_api.h` adaptent les balayages, projections et règles du porteur. La simulation collecte les contacts sur les positions avant et après mouvement, applique les effets, puis traite les ressources, les objectifs et la fin du temps. Le serveur Web n’existe pas encore. Une future autorité distante devra posséder cette boucle et exclure les outils de placement du protocole.

## Fondations
Approche recommandée : évaluer le code moteur C++ libre de https://github.com/teeworlds/teeworlds. Déterminer version/commit, licence du moteur, de chaque dépendance et des ressources; retenir uniquement les éléments dont les droits permettent la distribution prévue. Examiner CMake/Bam et les scripts existants avant de choisir le pipeline. Ne pas partir sur une réécriture Phaser/Godot/Unity ou sur un port web. Le projet doit avoir ses propres niveaux, assets et identité.
Les cartes disponibles publiquement ne constituent pas une permission générale de redistribution : auditer les licences; utiliser les dépôts uniquement pour apprendre les formats et les principes. Conserver notices, attribution et provenance des dépendances. Aucune ressource originale d'un autre jeu n'est destinée à la version publique.

## Environnement et build
Cible Windows x64 en premier, serveur local puis Linux à évaluer. PC de référence modeste : Ryzen 3 5400U, 16 Go RAM, SSD. Les prérequis exacts doivent être relevés au jalon 0. Fournir commandes de configure/build/test versionnées, chemin d'exécutables et dépendances. Ne pas nécessiter d'outils payants ou de serveur public pour compiler et jouer en local.
Git : référencer un commit amont immuable, isoler les modifications, ignorer builds/artefacts/secrets, documenter la procédure pour reproduire un build; branches petites et commits réversibles. Conserver un manifeste de licences et dépendances.

## Architecture et réseau
Serveur autoritaire pour simulation, scores, ressources, état des drapeaux, état de protection, dégâts, respawn et validation des entrées. Client : inputs, prédiction du mouvement et rendu/snapshot; réconciliation à la réception des états serveur. Réutiliser les primitives réseau/physique du moteur après audit et ne modifier que les modules nécessaires. Identifier la fréquence existante et mesurer avant changement. Pas de nouvelles dépendances réseau pour l'alpha.
États à répliquer : position/vitesse, activité et ancrage du grappin, sauts, joueur vivant, équipement actif, bouclier et son orientation, état porteur, PV/munitions nécessaires au HUD, événements d'impacts, états des drapeaux, pickups disponibles et compte à rebours, équipe, score et horloge. Le serveur refuse les actions interdites. Ne pas envoyer plus de données que nécessaire; tester clients avec latence réelle ou simulée.

## Décomposition recommandée (noms conceptuels, pas une architecture imposée)
- CoreMovement : paramètres de déplacement et grappin, transitions.
- Combat : validation des inputs et cooldowns, projectiles, hit detection, dégâts, projection.
- PlayerState : état normal, porteur, bouclier levé, éliminé; transitions atomiques.
- ResourceSystem : pickups de PV et munitions, remise en place serveur.
- MatchController : équipes, temps, victoire et prolongation, respawn.
- FlagController : à la base / porté / abandonné, retour, capture; cas de déconnexion.
- MapLoader/Editor : couches collision, ancrages, spawns, drapeaux, pickups, visuel indépendant.
- ClientPresentation : sprites, animations, indications de direction/état, HUD et menu.
Ne pas créer des abstractions redondantes si le moteur fournit déjà l'équivalent. Faire un inventaire des fichiers réels au jalon 0.

## Règles et robustesse
Définir une table de priorités : élimination/fin de match > état porteur > bouclier > attaque/grappin. Valider les transitions dans le même tick : ramassage du drapeau annule attaque/levée de bouclier; bouclier levé annule grappin; une action refusée ne consomme pas munitions. Fixer l'ordre déterministe des impacts simultanés et des pickups contestés. Les détails du cône/construction géométrique du bouclier et de l'explosion sont configurables et mesurés; vérifier l'absence de protection depuis l'arrière et l'absence de dégâts alliés si la règle est retenue.
Les cartes sont fixes : aucune réplication de destruction dynamique. Le moteur de rendu ne doit pas influer sur les collisions.

## Performance et métriques
Mesurer FPS, temps de frame, tick serveur, fréquence d'updates, ping, corrections de prédiction et CPU/RAM avec 1 puis 6 clients locaux ou réseau. Cible indicative à vérifier : rendu >= 60 FPS stable sur PC de référence à 1080p avec effets réduits, match de 8 min sans crash/désynchronisation visible. Ne pas prétendre que la cible est atteinte sans bench de référence. Ajouter limitation d'effets non essentiels. Configurer séparément les options de serveur et de client.
## Distribution future
Build Windows empaquetable avec dépendances nécessaires et documentation. Serveur dédié autoritaire. Site de téléchargement et mises à jour vérifiables plus tard (signatures/hash, HTTPS, mises à jour sûres); pas de Steam. Matchmaking, authentification et persistance sont des services distincts, à définir après l'alpha.
