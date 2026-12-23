# Mission 005C · Le mouvement de Volt

La référence est la [planche 005B](../../datasrc/characters/volt.png).
Le rendu réutilise ses seize poses et les palettes d’équipe. Ce passage
n’ajoute aucun fichier d’art, son, paquet réseau ou paramètre serveur.

## Du moteur à l’image

1. Dans `components/players.cpp`, lire les copies des personnages utilisées
   par le rendu. La vitesse interpolée est en unités par tick. Pour les sauts,
   combiner les événements reçus et les changements des bits de saut.
   Les deux sondes sous les pieds reproduisent les appuis du moteur. Un mur
   doit être présent du côté où la vitesse s’annule après plus de 8 unités
   par tick. Un choc visuel ne cause aucun dégât.
2. `gameclient.cpp` transmet la quantité et la direction des dégâts reçus.
   Le message ne désigne aucune arme. Une explosion antérieure dans le même
   instantané, à portée et dans la direction de la source, permet d’estimer
   la réaction de panique. Une explosion seule ne déclenche aucune blessure.
   Des tirs simultanés de même direction peuvent rendre l’attribution ambiguë.
3. Chaque joueur conserve un `CVoltMotion` dans le client. `Observe` date
   les impulsions. `Expression` réserve la pose pendant 120 ms sauf urgence.
   `Deform` combine les impulsions amorties et les charges continues filtrées
   selon le temps écoulé. La pause fige le dessin et suspend les émissions.
   Une absence, un retour en arrière ou un trou de plus de 500 ms réinitialise
   l’historique. Aucun calcul de pose ne réécrit le personnage.
4. `render.cpp` applique le mouvement autour du pivot 005B. Le portrait de
   48 unités à taille normale utilise 12 × 12 quadrilatères dans un même lot.
   Le couple étirement et cisaillement est limité à 0,0849. La matrice de
   déformation principale conserve l’aire avant les retouches locales.
   L’inclinaison élastique est limitée à 0,12 radian. La mèche et les cornes
   suivent le crâne avec retard. Chaque botte garde son articulation d’origine.
5. Le gant suit le recul du dessin. La bouche du canon, la visée, la tête
   et la chaîne du grappin gardent le calcul existant. Les autres aliens
   reprennent les proportions, l’inclinaison, les appuis et les émoticônes
   compatibles. Les portraits personnalisés gardent leurs textures natives.

## Lire les réactions

Le résultat d’équipe connu prime sur la surprise, la panique, l’attaque,
l’inquiétude, la chute, la concentration puis l’excitation. Le sourire
insolent revient au repos. L’arrêt brutal emprunte brièvement la pose
inquiète avec les paupières basses. L’impact léger resserre le regard.
La bulle peut suivre une marche lente. Si elle est déjà gonflée lors
d’un choc fort, le gag occupe 90 ms pour l’éclat puis 190 ms pour le résidu.
Le résultat final conserve la priorité.

Les particules utilisent les sprites existants. La traînée apparaît au-dessus
de 12 unités par tick avec une cible de 15 émissions par seconde, sans rafale
de rattrapage. Les poussières et étincelles partent par deux. Les étoiles
s’effacent en 180 ms au plus. L’option Interface de réduction des animations
(`cl_reduce_cartoon 1` dans la console F1) garde les expressions et coupe
les déformations, la gomme et les nouveaux effets. Remettre la valeur à 0
pour retrouver le mouvement complet.

## Limites du dessin et prochaine planche

Les pupilles, les sourcils et la langue restent peints dans le portrait.
Le regard et la mâchoire bougent par déformation locale. Les silences entre
poses sont temporisés, le passage entre deux expressions dessinées reste
une coupe. Les trois autres espèces n’ont pas de planche équivalente.

Pour une articulation indépendante, livrer par espèce des PNG RGBA transparents
1024 × 1024 en grille 4 × 4, cases 256 × 256, ordre de `CVoltPose::EFace`.
Conserver la même origine au centre (128, 128) et le regard vers la droite.
Séparer crâne sans pupilles, pupilles gauche et droite, paupières, sourcils,
bouche avec langue, gomme et accessoires. Pour Volt, aligner les yeux autour
de (132, 124) et (205, 124), la bouche vers (163, 184), la gomme à (192, 190).
Prévoir trois intermédiaires de fermeture, une grimace de douleur, un souffle
de fatigue, une langue tirée et une reprise satisfaite. Les tentacules et
antennes demandent des couches détachées avec leur base marquée dans une fiche.
Vérifier chaque expression à 48 unités avant de remplacer une pose.

## Contrôles de revue

Compiler avec les sous-modules de la branche et GoogleTest disponible.

```sh
cmake -S . -B build -DCLIENT=ON -DDOWNLOAD_GTEST=ON
cmake --build build --target teeworlds teeworlds_srv testrunner
cmake --build build --target run_tests
```

Sous Linux, 99 tests réussis, dont 12 sur Volt. Le contrôle de cadence
échantillonne un mouvement constant et sa réaction au choc aux mêmes instants
à 30, 60, 75, 90, 120, 144, 165 et 240 Hz. Les événements très courts
restent tributaires des instantanés reçus et des images réellement rendues.

En complément, un essai local a rejoué les mêmes entrées sur le cœur
physique d’Alien Outpost avec les poses 005B puis 005C. Les 16 départs de
200 ticks donnent les mêmes positions, vitesses, bits de saut, états et
coordonnées du grappin et événements. Le binaire serveur Linux est identique.
Le test CTF local a connecté six clients, trois par équipe. Il ne mesure
ni les latences Internet ni la lisibilité de six joueurs humains en duel.

Sur Windows, extraire l’intégralité de l’archive et lancer Training.bat
puis rejoindre le serveur local. Tester les deux couleurs, le départ au bord
d’une plateforme, le double saut, une inversion et un grappin diagonal.
Comparer l’arrêt sur mur et le freinage libre. Avec un second joueur, tester
le marteau, les tirs et la grenade à proximité puis hors de portée pendant
la bulle. Vérifier en particulier la lisibilité du câble, du porteur de
drapeau et des projectiles. Répéter avec effets réduits et relever les
temps d’image en 3 contre 3 sur le PC cible.
