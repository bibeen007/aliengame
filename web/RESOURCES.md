# Web 018 · Contrôle du centre

Dans Alien Outpost, appuyer sur **6** ou cliquer sur **Centre** pour essayer la zone sans traverser la carte. Répéter pour retrouver le départ normal. Le raccourci d’entraînement replace Volt sans restaurer ses réserves. Les emplacements restent actifs quand on vient à pied.

1. Au centre, appuyer sur **T**. Laisser passer un tir puis désactiver l’exercice avec **T**. Sans bouclier, la santé descend à 80. Courir vers une croix verte donne exactement 20 HP.
2. Tirer avec **2**. Descendre du plateau central et freiner pour ramasser les billes dans les fosses latérales. Un chargeur plein laisse la boîte disponible.
3. Tirer avec **5**, puis grimper au grappin jusqu’à l’une des corniches hautes. La grosse capsule rend une bulle.

| Ressource | Plafond | Gain maximal | Retour | Tuiles (x, y) |
|---|---:|---:|---:|---|
| Health Gum | 100 HP | 25 | 15 s | (130,70) et (139,70) |
| Gum Ammo | 8 | 4 | 10 s | (124,72) et (145,72) |
| Bubble Ammo | 3 | 1 | 15 s | (120,58) et (149,58) |

## Simulation

Les règles et les centres de tuiles sont dans [economy.h](economy.h). Les chargeurs existants utilisent ces capacités. Le délai est converti en pas de 20 ms, soit 750 ou 500 pas après le ramassage. La pause suspend le temps de jeu. Un socle vide reste visible. Le fantôme apparaît pendant les trois dernières secondes.

Le moteur balaie le segment entre deux positions du personnage. La distance de prise vaut le demi-gabarit et 12 unités. Un rayon de visibilité vérifie les solides. Les contacts se résolvent après les dégâts dans l’ordre des identifiants locaux. La première prise utile verrouille immédiatement la ressource. Un joueur éliminé ou déjà plein passe son tour. Le gain réel et l’acteur sont publiés pendant un pas dans le tableau supplies. Les animations, voix et sons lisent cet état.

Aucun soin ni rechargement par le temps. À zéro HP, le personnage reste hors jeu 200 pas puis revient à 100 HP, 8 et 3 munitions. **R** ne recharge pas Volt. **4** reste un outil de test du chargeur sélectionné dans les exercices. La piste de tir recrée sa cible lors d’une remise à zéro manuelle. Le marteau reste sans dégâts.

L’entraînement tourne dans une seule instance locale. Le [CTF Web](CTF.md) partage les six réserves entre six instances locales. Le test de concurrence utilise deux corps dans une instance WebAssembly de test. Il ne valide ni transport réseau, ni arbitrage distant. Un futur serveur devra exécuter la même résolution et publier les échéances et inventaires confirmés. Le raccourci de placement est réservé à l’entraînement.

## Vérification

Après le build normal, avec le même Zig et Chromium installé, exécuter

```sh
BRIDGE=tests/contest.cpp OUTPUT=dist/contest.wasm sh compile.sh
CAPTURE=1 python tests/resources.py
```

Le réacteur de test séparé vérifie le contact simultané, le second bénéficiaire au cycle suivant et le refus devant un obstacle. Le build du jeu contient seulement engine.wasm. Les trois icônes et le socle sont dessinés dans assets/supplies.svg, exportés en PNG 512 × 128 avec Inkscape. Les effets et les voix suivent [le procédé audio existant](AUDIO.md).
