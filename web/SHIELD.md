# Mission 006B · Bouclier directionnel

## Essai près du départ

1. Cliquer sur Jouer. Maintenir **Maj gauche** et viser à droite, légèrement vers le haut.
2. Appuyer sur **T** ou sur **Exercice**. Un lanceur fixe alterne un tir et un grappin toutes les 1,5 seconde. Les messages indiquent les contacts mesurés. Les tirs ne retirent aucun PV dans cet entraînement. Un grappin qui passe tire réellement Volt.
3. Tourner la souris vers la gauche sans relâcher Maj gauche pour exposer le dos. Revenir au départ avec R si nécessaire. T arrête l’exercice.
4. Une fois le bouclier disponible, lever le bouclier pendant une accroche, puis tester le double saut. Le grappin se détache. Il redevient disponible dès que le bouclier est abaissé. L’attaque attend le délai de transition.

Q est déjà un raccourci de déplacement. **Commandes** et **Pause** proposent une sélection de touches physiques libres. Le navigateur conserve le choix localement si le stockage est autorisé. Sur écran tactile, maintenir le bouton au pictogramme de bouclier et viser d’un autre doigt.

## Réglages de la simulation

Les constantes de [shield.h](shield.h) sont communes à la compilation WebAssembly et aux tests natifs. Relancer la compilation et la construction de la page après modification.

| Paramètre | Valeur initiale | Rôle |
|---|---|---|
| Angle | 120° | Demi-angle inclus de 60° de chaque côté de la visée |
| Radius | 40 unités | Rayon du cercle porteur |
| CenterOffset | 0 | Décalage du centre du cercle le long de la visée. Le sommet est à 40 unités du joueur |
| ActiveMs | 3 000 ms | 150 pas de protection continue au maximum |
| CooldownMs | 10 000 ms | 500 pas dès la fin de chaque utilisation |
| GroundPenalty | 50 % | Limite de commande au sol de 10 à 5 unités par pas |
| EasePerTick | 0,5 | Retour graduel vers 5 en course soutenue, après le premier pas. Aucun plafonnement des impulsions au-delà de la vitesse de course |
| AttackDelayMs | 150 ms | 8 pas à 50 Hz, soit 160 ms pour éviter tout tir anticipé |
| Response | ABSORB, RETRACT, PASS | Projectile supprimé, grappin rétracté, dégâts de zone traités séparément |
| RaiseMs, FadeMs, ImpactMs | 120, 80, 140 ms | Impulsion, extinction et contact uniquement visuels |

Le bouclier est indestructible et ne consomme aucune énergie. Dans [bridge.cpp](bridge.cpp), la commande de défense a priorité sur le tir et le grappin dans le même pas. La libération passe par le moteur. Le saut, le double saut, le contrôle aérien, les collisions et les trajectoires existantes restent identiques. Aucun renvoi. Le délai s’applique aux attaques, jamais au grappin.

## Cycle de défense

- **READY** • La jauge est pleine. Un nouvel appui démarre la protection.
- **ACTIVE** • Le HUD affiche le temps de protection restant et avertit pendant les dernières 0,6 s. Le relâchement ou l’expiration déclenche immédiatement la recharge complète, même pour une utilisation d’un seul pas.
- **COOLDOWN** • L’icône grise accompagne une jauge qui se remplit. L’attaque redevient possible après 8 pas, le grappin et la commande de course normale dès le premier pas. Les tentatives de levée sont ignorées. Il faut appuyer à nouveau après le retour à READY.

La simulation avance à 50 Hz. La pause suspend les durées. Retour au départ, changement de commande, changement d’exercice, retour au menu et réapparition ne remboursent pas une utilisation. Le rechargement intégral du document démarre une nouvelle simulation solo. En ligne, le serveur devra conserver la phase, les pas restants, le verrou d’attaque et le dernier état du bouton entre les réapparitions et les reconnexions.

## Contacts et futur serveur

Chaque segment de vol est comparé au déplacement du défenseur dans le même pas. Seule l’entrée sur le cercle est retenue si sa normale appartient à l’arc. Une sortie à travers la face interne ne bloque rien. Le premier contact décide du résultat. Un mur situé avant l’arc garde la priorité. La simulation de l’exercice utilise la taille de référence du moteur et ses tolérances habituelles de 6 unités pour un tir et 2 pour un grappin. Le lanceur utilise un CCharacterCore isolé avec les états normaux de rétraction.

Pour une future simulation serveur, conserver un CGuard par joueur et appliquer Update aux entrées validées à chaque pas. Soumettre les déplacements relatifs de toutes les cibles admissibles à un même CContact, dans l’ordre des identifiants pour départager les égalités. Consommer le premier impact avant de distribuer les dégâts directs. Répliquer l’état, la visée, l’échéance et les contacts confirmés. Le client actuel est solo. Le test de protection d’un allié utilise deux cibles dans le calcul de collision, sans réseau.

Le [Bubble Hammer](BUBBLE.md) respecte CanAttack et applique 50 % de son impulsion sur la membrane frontale. Le calcul ne consomme aucun pas de garde supplémentaire. Une explosion doit résoudre séparément la zone autour de son origine. AREA ne bénéficie d’aucune immunité, y compris derrière Volt. La version Web ne contient encore ni PV, ni dégâts de zone, ni grenades jouables, ni combat en ligne.

## Rendu et tests

[shield.js](shield.js) applique la membrane de gum.png sur 48 segments. Le bord lumineux suit le rayon et la visée du dernier pas de simulation. Seule l’épaisseur interne ondule. L’effet résiduel après relâchement ne protège pas. Les éclats au contact viennent de gum.png.

Le bloc defense() contient la géométrie (0–2), les durées en ms (3–7), l’exercice et son lanceur (8–13), le dernier événement, sa position et son pas (14–17), la direction normalisée (18–19), la phase (20), le temps restant en pas (21) et les deux durées en pas (22–23). Le signe de l’événement distingue blocage et contact direct. La valeur absolue vaut 1 pour le tir et 2 pour le grappin. La riposte au marteau interceptée est signalée par 3.

Exécuter les commandes du [guide Web](README.md). Les tests couvrent les angles entiers de −180° à 180°, les limites de l’arc, l’ordre des contacts avec un allié et un mur, les commandes simultanées, les sauts, les vitesses et les relectures de 30 à 240 Hz. Le test navigateur contrôle le changement de touche, le rechargement, les deux interceptions et le retour aux contrôles habituels.
