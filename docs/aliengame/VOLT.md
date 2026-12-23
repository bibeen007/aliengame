# Volt · premier passage cartoon punk

Branche de travail issue de la mission 005 (`bdc90b2c`). Choisir **Personnage →
Volt**. Observer l’accueil puis rester immobile sur une plateforme pendant
six secondes. Essayer le tir, la relance du grappin et le double saut.
Le bleu et le rouge sont réservés au jeu d’équipe. Le mode DM et l’accueil
montrent la peau verte. **Paramètres → Interface → Réduire les effets cartoon**
désactive la gomme, le recul du portrait et les déformations, tout en gardant
les expressions de situation. Variable enregistrée `cl_reduce_cartoon 1`.

## Dessin et intégration

[Atlas original de Volt](../../datasrc/characters/volt.png), généré avec
OpenAI ImageGen pour cette mission et conditionné en PNG RGBA 8 bits avec
ImageMagick. La référence V1 et les jeux cités ne fournissent aucun pixel.
Les chaussures et gants proviennent du [premier kit AlienGame](PERSONNAGES.md).
Les autres espèces et les ressources historiques restent disponibles.

Dans la version 005, CRenderTools::RenderTee superposait les yeux mobiles
à un corps peint avec lunettes. Cette séparation ne permettait pas de faire
jouer ensemble les sourcils, la joue et la bouche. Volt utilise une pose
complète par image. La direction horizontale est rendue par miroir et la
visée verticale par une inclinaison limitée. Les pupilles sont peintes.
Le viseur et l’angle de l’arme continuent d’indiquer la direction précise.

- Atlas 1024 × 1024, quatre colonnes et quatre rangées de 256 × 256.
  Pivot (128,128) dans chaque case. Axe horizontal vers la droite.
  Au repos à l’échelle 64, le centre est celui du corps animé décalé
  de quatre unités vers le haut. La case occupe 48 unités, avec marges
  transparentes. Le contour fait partie du dessin.
- CSkins charge la planche une fois et prépare deux variantes. Seules
  les encres vertes changent. Les trois textures RGBA représentent environ
  12 Mio avant mipmaps et éventuelle réduction par le moteur. Aucune
  transformation de pixels pendant le dessin d’une image.
- Les poignées du corps ag_volt et des yeux ag_focus d’origine identifient
  le préréglage. Un corps ou des yeux personnalisés, des marquages, des
  décorations, le ninja et l’absence d’atlas conservent le rendu classique.
  Resélectionner Volt pour rétablir la combinaison. Les anciennes versions
  du client voient l’ancien costume. Aucun nouveau message n’est envoyé.
- Les pieds conservent leur animation. Les chaussures sont réduites de
  18 % et leur décalage compense la position de la semelle. Les bras,
  armes et points de départ du grappin gardent leurs coordonnées.

## Cases et priorité

| Rangée | Colonne 1 | Colonne 2 | Colonne 3 | Colonne 4 |
| --- | --- | --- | --- | --- |
| 1 | Sourire au repos | Vitesse | Concentration | Attaque |
| 2 | Surprise | Panique | Inquiétude | Chute |
| 3 | Victoire | Défaite | Mâche | Petite bulle |
| 4 | Bulle moyenne | Grande bulle | Éclat | Gomme sur le visage |

Les priorités décroissent de haut en bas. Une expression plus prioritaire
interrompt la précédente immédiatement. Le maintien minimal de 120 ms
et deux seuils de vitesse évitent l’alternance à la frontière des états.

1. Victoire ou défaite si le serveur termine le match avec un score
   d’équipe décisif. Seulement pour les personnages encore affichés.
2. Surprise pendant 160 ms sur événement de dégâts. Panique si une vitesse
   horizontale supérieure à 14 unités par tick ou une remontée de plus de
   15 est observée dans les 200 ms suivant le coup. Ce rapprochement
   temporel ne permet pas de connaître la cause exacte de la projection.
3. Attaque pendant 190 ms à partir du tick d’attaque reçu.
4. Inquiétude à un ou deux PV effectivement communiqués. Un zéro peut
   signifier une santé masquée et ne déclenche rien.
5. Chute en vol à plus de 11 unités verticales par tick.
6. Concentration sur variation rapide de visée, accroche ou après le tir.
7. Sourire de vitesse au-dessus de 9 unités horizontales par tick, conservé
   jusqu’à 7. Au repos, démarrage du cycle de gomme.

Le cycle dure six secondes. Après 1,2 s de repos, trois mastications,
gonflement à 2,40 / 2,75 / 3,10 s, maintien, éclat à 4,14 s pendant 120 ms,
visage couvert puis surprise à 4,72 s. Retour au sourire à 5,10 s.
Les étapes sont dessinées image par image. Le mouvement ou l’action
interrompt le cycle. L’accueil et la carte de sélection ont une horloge locale.

CVoltMotion suit chaque joueur séparément dans CPlayers. La compression
commence sur le saut observé, sans délai de commande. L’étirement est
borné à ±8,5 %, le roulis dynamique à ±0,12 rad et le recul à 1,35 unité.
Les effets dépendent des vitesses interpolées, des transitions en l’air,
des accroches réelles et du temps de jeu. Aucun changement du noyau physique,
des collisions, de la prédiction ou de la simulation du serveur.

## Vérifier

Suivre la [configuration du projet](README.md) avec GoogleTest disponible.

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release --parallel 3 --target teeworlds teeworlds_srv testrunner
cmake --build build --config Release --target run_tests
python3 scripts/check_header_guards.py
git diff --check
```

Linux Release, 92 tests réussis dont cinq sur Volt. Jeu réel sous Xvfb et
Mesa à 1600 × 900 sur Alien Outpost. Deux clients locaux ont rejoint des
équipes opposées. Le test Outpost vérifie les collisions et les surfaces
du grappin. Les soumissions Windows et les mesures comparatives figurent
dans la PR. Tester sous Windows à 720p et 1080p, à six pendant huit minutes
sur le Ryzen 3 5400U. Vérifier les deux visées, une attaque durant la bulle,
les impacts, la santé critique, la fin de match et la lecture du drapeau
en pleine mêlée. Les tests synthétiques de priorité ne remplacent pas cette
revue. Les futures morts et les sons sont décrits dans la
[direction artistique](conception/ART_DIRECTION.md).
