# Journal technique d’AlienGame

## Web 024 · Capture du drapeau 3v3 local

- Six personnages sur Alien Outpost, deux drapeaux animés, départ en cinq secondes, victoire à cinq captures ou au temps et prolongation décisive.
- Restrictions du porteur, impacts simultanés, éliminations, réapparition à la base, retours et ressources partagées. Les règles de l’entraînement restent séparées.
- Tab ouvre les statistiques et permet de changer de personnage. Douze prises vocales complètent les annonces et réactions.
- [Guide de test](../../web/CTF.md). Une personne aux commandes à la fois. Réseau Web et bots autonomes absents.

## Web 023 · Gum Rope autour des coins

- La corde pendulaire conserve son ancre et contourne jusqu’à 16 coins de la couche solide. Le rayon de balancement tient compte des segments enroulés.
- Le filament suit les pivots de la simulation. Le retour, le relâchement et la garde retirent les pivots devenus inutiles.
- Tests Chromium sur Alien Outpost, tour complet d’une tuile de test, changements rapides de direction, marteau, explosion et relecture locale à plusieurs fréquences. Aucun serveur Web disponible pour une validation réseau.

## Web 022 · Mains au contact du corps

- Les deux mains rondes suivent le contour du personnage. La main libre accompagne le pivot du corps et reste au contact pendant le swing et la traction.
- Vérification des ancrages dans le repère du portrait et scénario Chromium à 100 % dans les deux directions.

## Web 021 · Posture et mains indépendantes

- La main libre accompagne le déplacement à l’opposé de la prise principale, ou suit le Gum Rope pendant la traction.
- Le corps et le visage accompagnent la préparation, la frappe ascendante et le retour du Bubble Hammer. Ajustements visuels au freinage, en saut et en garde.
- Vérification des poses en miroir et des prises dans Chromium. Simulation et équipements inchangés.

## Web 020 · Mains flottantes

- Remplacement des bras articulés et des gants par deux points ronds de taille constante pour Volt et son partenaire.
- Conservation des prises des équipements et du swing ascendant. Aucun changement de la simulation.
- Contrôles des dimensions, de la séparation des deux mains et des poses, y compris au zoom minimal de 65 %.

## Web 019 · correction des bras de Volt

- Deux bras articulés pour Volt et son partenaire. Les mains suivent les poignées, le manche flexible, le bouclier et la corde. Une prise passe à la corde en cas de tir simultané.
- Correction des couches de rendu et des marges transparentes du gant. Les calculs de tir, de swing et de déplacement restent inchangés.
- Tests des poses et des prises dans Node et Chromium.

## Web 018 · mission 010 · Contrôle du centre

- Six points de ravitaillement sur trois hauteurs. Le premier contact utile prend uniquement la quantité manquante, dans les limites de chaque gomme.
- Santé de Volt, dégâts des tirs d’exercice et retour après quatre secondes avec les réserves pleines. Les délais de collecte restent indépendants du rendu.
- HUD, trois icônes, six nouveaux bruitages et quatre répliques. **6** permet de tester le centre. [Guide et limites du prototype solo](../../web/RESOURCES.md).

## Web 017 · mission 009 · Bubble Launcher

- Canon sur 5, chargeur de trois bulles, tir semi-automatique à une seconde d’intervalle. Vol parabolique, adhérence de deux secondes et explosion instantanée sur un rival.
- Dégâts décroissants jusqu’à 30 PV. Projection radiale avec protection par les murs, garde directionnelle, projection alliée et Bubble Jump sans dégâts personnels.
- Quatre expressions pour les bulles, réactions de Volt et six sons originaux en deux variantes. [Commandes, réglages, tests et limites](../../web/LAUNCHER.md).
- Test dans Chromium et comparaison native/WebAssembly. Le jeu Web reste un entraînement local.

## Web 016 · mission 008C · voix et bruitages de Volt

- 26 répliques anglaises synthétisées localement, 15 effets d’arsenal à deux variantes et commandes de volume séparées. Les sept sons sources restent conservés.
- Voix synchronisées avec les réactions confirmées. Fenêtre de dégâts répétés portée à 1 450 ms pour respecter la temporisation vocale de 1 000 ms. Réponse du tireur après le KO local. Aucun changement de simulation.
- Générateur reproductible et [guide audio](../../web/AUDIO.md). Test du décodage et de la lecture dans Chromium.

## Web 015 · mission 008B · réactions de Volt

- Trois réactions aux dégâts du Gum Blaster, expressions persistantes selon la santé, KO de la cible locale et distinction entre projection alliée et adverse. Parade satisfaite et surprise occasionnelle à l’expiration de la garde.
- Les animations lisent les événements confirmés. Aucun changement de physique, de combat ou de réseau.
- Banques vocales par profil, priorité, limite de trois voix, atténuation et volume indépendant. Les [prises de voix](../../web/REACTIONS.md) restent à enregistrer. Les tests de mixage utilisent des doublures logicielles.

## Web 014 · mission 008 · Gum Blaster

- Un clic par tir, huit boulettes et 20 PV par impact adverse. Le minimum de 350 ms représente 18 pas de simulation, soit 360 ms. Les clics refusés sont oubliés.
- Trajectoire rectiligne et premier contact avec la carte, la garde ou la cible. Aucune modification du mouvement du tireur, du marteau, de la corde ou des paramètres du bouclier.
- Réservoir animé, canon flexible, traînée, impacts et quatre sons nouveaux. Affichage des munitions et des PV du partenaire local. La touche 4 réapprovisionne en entraînement.
- [Réglages, tests et limites du prototype local](../../web/BLASTER.md).

## Web 013 · swing ascendant du Bubble Hammer

- Préparation basse derrière Volt, passage devant le corps, contact en remontant puis fin de geste au-dessus de l’épaule. La traînée suit la trajectoire de la tête.
- Le rendu vise le point de contact existant à 140 ms. Aucun changement de simulation, de puissance, de portée, de hitbox ou de délai.
- Tests de la position de la tête pendant la remontée, en miroir et en diagonale.

## Web 012 · correctif Bubble Hammer

- La Web 011 présentait la pose de frappe dès le clic et revenait presque au repos en trois pas. Désormais le geste s’étend sur 350 ms avec anticipation, balayage, contact et récupération, y compris dans le vide.
- Une commande par clic du marteau. Le contrôle de contact intervient à 140 ms sur la visée enregistrée. Le délai de 800 ms commence au départ du geste.
- Tests de la trajectoire de la tête, des clics répétés, de l’annulation et de la projection unique. Le fusil conserve le tir maintenu.

## Web 011 · mission 007

- [Bubblegum Punk](conception/ART_DIRECTION.md) devient la direction artistique. Le nom AlienGame reste temporaire.
- [Bubble Hammer](../../web/BUBBLE.md) avec impulsion orientée sans dégâts, bonus d’élan plafonné et intervalle de 800 ms. Les essais locaux donnent 619 unités en terrain libre, 251 avec une garde frontale.
- Cinq situations d’entraînement dans Alien Outpost, dont une riposte. La touche 3 change de situation. R replace les personnages. Le fusil d’essai reste sur 2.
- Nouvelle matière pour le Bubble Shield et le Gum Rope, trois sons originaux. Les règles de mobilité, de corde et de défense sont conservées.
- Comparaison native et WebAssembly de 1 000 pas supplémentaires. Aucun serveur Web ou mode en ligne ajouté.

## Web 010 · mission 006C

- [Corde à longueur variable](../../web/ROPE.md) à 50 pas/s. Accroche à distance réelle, W pour remonter, S pour dérouler. Aucun bonus de vitesse au relâchement.
- Contrôle pendulaire, vérification des collisions et rétraction si un obstacle coupe la corde. Traction classique toujours disponible.
- Raccourcis personnalisables, boutons tactiles, compteur de longueur et courbure du câble selon le mou. Maj gauche libère immédiatement la corde.
- Tests sur Alien Outpost et en salle fermée, avec mouvements rapides et comparaison C++ / WebAssembly. Le client Web reste solo.

## Web 009 · mission 006B

- [Bouclier](../../web/SHIELD.md) sur Maj gauche par défaut, modifiable dans Commandes. Q reste affectée au déplacement.
- Limite de 3 s puis 10 s de recharge complète, y compris après usage bref. Aucun redémarrage automatique si la touche reste enfoncée.
- Vitesse de course contrôlée réduite de 50 % pendant la défense. Le délai de reprise du tir reste de 8 pas.
- Jauge et décompte dans le HUD. Tests des transitions, des réinitialisations et des tentatives répétées à différentes fréquences.

## Web 008 · mission 006, bouclier directionnel

- [Bouclier orientable](../../web/SHIELD.md) sur 120°, maintien de E configurable et bouton tactile. L’activation libère le grappin et interdit les attaques.
- Vitesse de course contrôlée réduite de 20 % au sol. Délai de reprise du tir réglé à 150 ms et arrondi au pas supérieur.
- Exercice solo facultatif avec tirs et grappins entrants, contacts sur l’arc, rétraction et effets localisés.
- Tests de collision multi-cibles, de priorité des commandes et de simulation à différentes fréquences. Pas de serveur Web ni de dégâts de zone à ce stade.

## Web 007 · caméra et grappin

- Zoom mémorisé de 65 à 180 %, visée adaptée au canevas et HUD indépendant.
- Grappin pendulaire amorti dans l’entraînement solo, traction classique
  disponible dans le menu. Aucun changement du serveur ou du protocole.
- Simulation à pas de 20 ms partagée par les commandes et le rendu.
  Relecture déterministe de 30 à 240 Hz et vérification de la visée.
- [Page Web autonome](../../web/README.md), construction et tests sous Linux.

## Mission 006 · prototype Web solo

- [Alien Outpost dans le navigateur](../../web/README.md), export autonome
  WebAssembly et Three.js avec Volt, double saut, grappin et tirs d’essai.
- Tests de comparaison C++ natif et WebAssembly et parcours Chromium
  hors connexion. Le client Windows et le serveur restent inchangés.

## Mission 005C · mouvement cartoon

- [Mouvement de Volt](MOTION.md) piloté par le temps du jeu. Déformation
  selon la vitesse et la traction, appuis, double saut, freinage et recul.
- Regard, clignement, mâchoire, gomme interrompue au choc et effets brefs.
  Les autres aliens reprennent les appuis, les réactions et leurs yeux natifs.
- Sept tests de régression supplémentaires, option de réduction conservée.
  Aucun changement du serveur, des règles, de la prédiction ou du protocole.

## Mission 005B · Volt

- [Direction artistique cartoon punk](conception/ART_DIRECTION.md) et
  [premier personnage de référence](VOLT.md) sur la base de la mission 005.
- Seize poses peintes, cycle de gomme au repos, priorités d’expression,
  couleurs d’équipe et déformations limitées au dessin du corps.
- Option de réduction des effets, cinq tests supplémentaires. Aucun changement
  des règles serveur, de la prédiction, des collisions ou du protocole.

## Mission 005 · interface

- [Accueil et HUD](INTERFACE.md), navigation au clavier et à la souris,
  sélecteur des quatre personnages et réglages persistants.
- Tableau de scores CTF et menu en partie, sans pause du serveur.
- Lancement privé avec Training.bat et accès direct au serveur local.
- Intégration sur branche de revue des missions 002, 003 et 004.
  Aucun changement des règles ou du protocole.

## Mission 004 · arsenal

- [Atlas, animations et droits](ARSENAL.md) du marteau, de la carabine, du lance-grenades, du grappin et des effets.
- Champ directionnel et pistes d’animation fournis sans équipement jouable.
- Rendu client uniquement. Les armes, règles serveur et données de prédiction restent en place.

## Mission 002 · personnages

- Quatre personnages gratuits, 14 atlas PNG et quatre préréglages dans
  **Paramètres → Joueur → AlienGame**. Les anciens skins restent accessibles.
- Regard orienté, expressions et variantes rouge et bleue. Les armes, les
  cartes, les règles et les collisions restent identiques.
- Contrôle du format des personnages dans le paquet Windows x64.
  [Rendu, captures, tests et limites](PERSONNAGES.md).

## Mission 003 · Alien Outpost

- Carte CTF distincte basée sur la couche Game inchangée de ctf5.
- Quatre PNG réutilisables, trois profondeurs de parallaxe et un marquage
  des surfaces au grappin. [Guide du kit](OUTPOST.md).
- Test de géométrie et de grappin, paquet Windows et lanceur local.
  [Captures et mesures](OUTPOST-TESTS.md).

## Jalon 0 · préparation Windows

- Import à l’identique du [dossier V1](conception/README.md), avec ses
  [notes initiales](conception/CHANGELOG.md). Les consignes sont à la racine.
- Audit de Teeworlds au commit `5d682733`, de ses deux sous-modules et des licences.
- Ajout du workflow Windows x64 et du contrôle de l’archive portable.
- [Essais Linux et Wine](VALIDATION.md) documentés. Validation MSVC et
  lancement sur un poste Windows à confirmer avant diffusion.
