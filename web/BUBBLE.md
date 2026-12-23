# Bubblegum Punk · Web 014

## Essayer le marteau

Ouvrir AlienGame et cliquer sur **Jouer**. Appuyer sur **3** ou toucher **Cibles**. Le jeu place Volt sur une plateforme existante d’Alien Outpost. Viser la cible à droite, à hauteur du centre de l’écran. Frapper avec le clic gauche ou un toucher bref. **1** sélectionne le Bubble Hammer et **2** le Gum Blaster. Le filet rose sous le bouton du marteau se remplit pendant les 800 ms séparant les frappes.

**R** replace les deux personnages. Le délai de frappe et la recharge du bouclier du joueur continuent. Le partenaire d’exercice est réinitialisé. Chaque pression sur **3** change de situation.

| Situation | Essai |
|---|---|
| Adversaire | Frapper sans bouger, puis recommencer en avançant. |
| Allié | Comparer le déplacement. Le repère menthe distingue l’allié. |
| Face | Frapper pendant les trois secondes de garde. R permet de recommencer si le délai est écoulé. |
| Dos | Frapper pendant que la membrane est du côté opposé. |
| Riposte | Viser à droite et lever Maj gauche. Le partenaire frappe après une seconde puis toutes les deux secondes à portée. |
| Sortie | Retour au départ normal. T ouvre l’exercice de tirs et de grappins. |

Le compteur mesure le déplacement horizontal absolu depuis la dernière frappe réussie. Il inclut le mouvement ultérieur de la cible. Dézoomer pour suivre le vol. La hauteur, les obstacles et les commandes du défenseur changent l’atterrissage.

## Réglages et physique

Les valeurs de départ sont dans [hammer.h](hammer.h). L’attaque valide l’entrée au pas courant de 20 ms. Elle ne crée ni projectile, ni dégâts, ni consommation de munitions, ni effet d’état. Chaque nouveau clic autorisé déclenche le geste, même dans le vide. Maintenir le bouton ne répète pas les frappes. Les 40 pas s’appliquent aussi à une frappe manquée et survivent à un changement d’arme. La levée du bouclier et les huit pas de reprise ont priorité.

### Déroulement d’un coup

Le clic fixe la visée au premier pas accepté. Le maillet s’arme bas derrière Volt en 50 ms. Le manche se courbe et paraît plus court lorsque la tête passe devant le corps. Le balayage ascendant atteint la portée de 64 unités sur la ligne de visée au septième pas, à 140 ms. La gomme se comprime en cas de contact et la tête poursuit sa course au-dessus de l’épaule jusqu’à 200 ms. Le ruban rose suit les 52 dernières millisecondes du geste. Le tracé est symétrique dans le repère de visée. Au pas de contact uniquement, la simulation teste la position courante, les obstacles, l’élan et la garde. Une garde levée par l’attaquant, une réinitialisation ou un changement d’arme avant le contact annule le coup sans rembourser le délai. La phase de retour dure de 200 à 350 ms. Le souffle et le ruban suivent chaque geste. L’écrasement, le son d’impact, l’onde et l’impulsion nécessitent un contact confirmé.

La tête balaie un segment de 64 unités orienté par la visée. Le rayon offensif est de 18 unités. La cible conserve son demi-diamètre de 14 unités. On vérifie la visibilité de la tête et de la cible dans le terrain. Le bonus vaut 65 % de la vitesse d’approche projetée sur la visée, borné entre 0 et 14 unités par pas. Il s’ajoute à une impulsion de 38 dans le sens visé. Une frappe rasante sur une cible au sol ajoute une composante verticale ascendante de 11 multipliée par le carré de la composante horizontale de la visée. Elle permet de décoller malgré le frottement au sol. Elle disparaît en vol et en visée verticale.

La membrane réduit les deux composantes de l’impulsion de moitié sur son arc frontal. On conserve sa durée, sa recharge et son rayon. L’impulsion s’ajoute à la vitesse avant Move et Quantize. Le résultat est borné à 68 unités par pas. Le moteur traite le déplacement par sous-pas avec les collisions habituelles. La corde du joueur conserve sa contrainte et ses règles de rétraction. Aucun déplacement instantané au contact.

## Mesures

Sur la plateforme d’Outpost, départ à (3312, 2321), cible immobile à 84 unités à droite, visée (1000, 0), aucun autre contrôle. Les mêmes distances ont été vérifiées avec un sol plat sans mur.

| Cible | Impulsion (x, y) | Déplacement horizontal | Diamètres physiques |
|---|---|---|---|
| Adversaire ou allié | (38, −11) | 619 u | 22,1 |
| Garde frontale | (19, −5,5) | 251 u | 9,0 |
| Garde de dos | (38, −11) | 619 u | 22,1 |

La distance ne varie pas linéairement avec l’impulsion. La trajectoire plus basse sous protection rejoint le sol plus tôt.

## Rendu et ressources

- [Planche vectorielle originale](assets/gum.svg), dessinée pour cette mission, exportée en [PNG transparent](assets/gum.png) de 1024 × 1024. Le repère du SVG est de 512 × 512. Pour régénérer le PNG, utiliser `inkscape assets/gum.svg --export-filename=assets/gum.png`. Inkscape est facultatif pour construire le jeu.
- [gum.js](gum.js) utilise le centre de la tête (128, 160) et raccorde la poignée par sept sections courbes au gant. La visée est figée au pas de frappe pour le geste, sans bloquer l’entrée suivante. L’onde, les fils et les gouttes s’éteignent en 13 pas. La panique utilise la pose existante de Volt.
- [shield.js](shield.js) projette la zone (274, 87) à (502, 266) sur les 48 segments du secteur physique. Le bord intérieur se gonfle et rebondit. La trace résiduelle ne protège pas.
- [rope.js](rope.js) raccorde la bande (272, 276) à (502, 323). Les extrémités sont épaissies. L’embout s’étale, puis revient en cinq pas visuels quand le joueur lâche le grappin. Les propriétés de [rope.h](rope.h) et [shield.h](shield.h) sont inchangées.
- Sons originaux produits pour AlienGame avec Sound, montés avec FFmpeg puis embarqués en WAV mono 32 kHz. [BOUÏÏÏNK](assets/boink.wav) varie entre 94 % et 105,5 % de sa hauteur. [PLOÏNG](assets/ploing.wav) accompagne la garde et les contacts. [FZWIIIIIP](assets/zip.wav) accompagne le lancer. Les variations restent locales. Aucune ressource d’un autre jeu ajoutée.

## Simulation, tests et limites

Le bloc WebAssembly `hammer()` ajoute une vue séparée. Les indices 0–3 donnent l’équipement, l’exercice et le délai courant et maximal. Les indices 4–6 décrivent la frappe, 7–11 le contact, 12–19 le partenaire et sa défense, 20–21 la riposte et la portée, 22–23 l’impulsion, 24 la phase de garde du partenaire, 25–26 le contact relatif et 27 le déplacement horizontal.

Suivre les commandes du [guide Web](README.md). [tests/hammer.mjs](tests/hammer.mjs) vérifie les projections, la garde sous plusieurs angles, le plafond de cadence, le changement d’arme, les obstacles, les entrées simultanées, le saut après un choc et les relectures de 30 à 240 Hz. Mille états du marteau sont aussi comparés entre compilation native et WebAssembly.

Le partenaire est un second CCharacterCore local, isolé pour ne pas changer les collisions habituelles de la carte ni le ciblage du grappin. Il sert à tester la mêlée et le [Gum Blaster](BLASTER.md). Allié et rival sont deux scénarios locaux partageant le même calcul. Les PV du partenaire servent au tir. Les exercices restent locaux. Le futur serveur devra traiter les candidats à partir du même état de début de pas et répliquer les impulsions et les délais. La latence, la réconciliation et la lisibilité en véritable 3 contre 3 restent à mesurer.

Sur le poste cloud, 10 000 mesures après 2 000 pas de préchauffage donnent un 95e percentile proche de 0,012 ms par groupe de six simulations WebAssembly avec partenaire, hors affichage, initialisation et réseau. Cette mesure ne prédit pas le débit graphique sur un ordinateur de joueur.
