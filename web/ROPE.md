# Corde pendulaire · Web 010

## Prendre de l’élan

Depuis le départ d’Alien Outpost, vise le rail turquoise au-dessus à gauche et maintiens le clic droit. Attends que le compteur de corde apparaisse. Raccourcis avec W pour quitter la plateforme, puis accompagne le mouvement avec A ou D. Déroule avec S pour agrandir le prochain arc. Relâche le clic droit dans la direction de sortie souhaitée. L’élan vient du mouvement déjà acquis.

Dans **Commandes**, les raccourcis du grappin, du treuil, des déplacements et du bouclier sont modifiables. Les touches sont des positions physiques de clavier. Les doublons sont grisés. Si S était déjà affecté au bouclier, le jeu propose X pour dérouler. Les choix sont conservés dans `aliengame.controls.v1` si le navigateur autorise le stockage local.

- W garde sa fonction de saut hors accroche. Si le joueur garde W enfoncé après avoir actionné le treuil, il doit le relâcher avant de sauter avec W. Espace reste toujours disponible.
- Les deux commandes de longueur simultanées se neutralisent. Les relâcher conserve la longueur atteinte.
- Maj gauche a priorité et libère la corde. Le bouclier conserve ses 3 s d’activité maximale, 10 s de recharge et 8 pas avant reprise du tir. La molette contrôle toujours le zoom.
- En mode tactile, maintenir le doigt sur la cible puis utiliser les flèches du compteur avec un autre doigt. En désactivant « Grappin pendulaire », on retrouve la traction classique du moteur, sans treuil.

## Réglages de départ

Ces valeurs sont provisoires. Elles se trouvent dans [rope.h](rope.h). Un pas dure 20 ms, une tuile mesure 32 unités et la boîte de collision mesure 28 unités de côté.

| Paramètre | Valeur | Repère |
|---|---:|---|
| Minimum / Maximum | 32 / 380 u | Une tuile au minimum, portée du grappin d’origine au maximum |
| InitialLength | distance centre–ancre bornée | Mesurée au contact, avant le déplacement du pas |
| InRate | 4 u/pas | 200 u/s, une tuile en 160 ms |
| OutRate | 5 u/pas | 250 u/s, moitié de la vitesse de course contrôlée, sans poussée vers le bas |
| AirSpeed / AirAcceleration | 10 u/pas / 0,60 u/pas² | Vitesse de course comme cible de commande, accélération légèrement supérieure à la gravité de 0,5 |
| Damping | 0,003 | Perte tangentielle de 0,3 % par correction en tension |
| TangentGainLimit | 0,5 u/pas par pas | Gain dû au raccourcissement borné à l’équivalent d’un pas de gravité |
| SpeedLimit | 36 u/pas | Plafond du solveur à trois fois l’impulsion du double saut |
| CorrectionLimit / TensionLimit | 32 u / 32 u/pas | Rétraction de sécurité au-delà d’une tuile de correction ou de la variation de vitesse maximale par pas |
| GridTolerance / AnchorTolerance | 0,71 / 2 u | Arrondi du centre au pixel et tolérance de contact au bord d’une tuile |

## Simulation et rendu

[bridge.cpp](bridge.cpp) conserve le tir du grappin de CCharacterCore et vérifie aussi les 42 premières unités devant le joueur et la dernière portion de portée. Les plafonds, murs et sols solides ordinaires sont valides. Les bandes orange portent le marqueur explicite NOHOOK et conservent leur refus.

À l’accroche, le point est fixe. Le huitième argument de `step` vaut −1 pour rentrer, 0 pour conserver, +1 pour dérouler. La simulation l’ignore pendant le vol, à l’accroche initiale et sans corde. Chaque pas commence par le mouvement ordinaire avec collisions. Une corde détendue laisse agir les commandes et la gravité. Quand la distance dépasse la longueur, le solveur vérifie le déplacement correctif avec MoveBox. Il limite la vitesse radiale sortante et transporte la vitesse tangentielle sur la nouvelle tangente. Le rapport des rayons module cette vitesse lors d’un changement de longueur. Le freinage aérien habituel reprend au relâchement. Aucun bonus de vitesse.

Si le segment vers l’ancre rencontre un obstacle ou si la boîte ne peut plus respecter la contrainte, le grappin se rétracte. Il faut relâcher puis relancer. Aucun enroulement autour des angles. Le centre est borné à une demi-boîte des bords de la carte en mode pendulaire.

[rope.js](rope.js) dessine un ruban à raccords communs. Sa courbe varie selon le mou, la gravité visuelle et la vitesse. La recherche de longueur est bornée par le décor, ce qui peut réduire la courbure visible près d’un mur. Le compteur affiche la longueur physique en unités du monde.

## Comparaison reproductible

À partir de la réinitialisation, huit pas avec grappin maintenu, cible (−707, −707), sans marche ni saut. La même ancre (1951, 767) est atteinte au troisième pas.

| Version | Centre après huit pas | Comportement |
|---|---|---|
| Web 009 | (2063, 882) | Ressort réglé à 55 % de la distance, remontée automatique |
| Web 010 | (2096, 913) | Longueur 205,77 u, appui au sol conservé |
| Web 010 avec W aux pas 4 à 8 | (2082, 899) | Longueur 185,77 u, remontée commandée |

`sh test.sh` compare C++ et WebAssembly, rejoue les commandes à différentes fréquences et teste le bouclier. [tests/rope.mjs](tests/rope.mjs) couvre les contacts, les bornes, la chute libre, le balancement rapide, le relâchement, les relances, la priorité de la défense et les collisions. Le parcours navigateur se lance avec `python3 tests/browser.py`.

Le Web est solo. Une future simulation autoritaire devra rejouer les mêmes entrées à 50 Hz et restaurer la longueur et le point libre de contact de CLine avec l’état du grappin lors d’une réconciliation. La tension du rendu se recalcule par pas. Aucune synchronisation en ligne n’a été testée.
