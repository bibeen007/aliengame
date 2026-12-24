# Bubble Launcher · Web 017

## Essai rapide

- **5** sélectionne le canon. **3** ouvre les cibles ou passe à la situation suivante. **4** remplit uniquement l’arme sélectionnée pendant un exercice. **R** replace les personnages et retire les bulles sans rendre de munition ni annuler le délai de tir.
- **Tir direct**. Viser le rival à droite et cliquer une fois. Sa santé passe de 100 à 70 PV. Les deux personnages partent en sens opposés si le tireur est encore assez proche.
- **Piège**. Viser le sol entre les deux joueurs. Sur la piste plate, un angle d’environ 9,5° sous l’horizontale place la bulle à mi-chemin. Dans cet exemple les deux personnages reçoivent une impulsion d’environ 23,3 unités par pas, et le rival perd 24 PV. La cible alliée conserve 100 PV.
- **Bubble Jump**. Viser verticalement sous ses pieds et attendre deux secondes sur la bulle. Le couinement prévient du départ. Se décaler légèrement pour donner de l’angle à la projection. Le clic droit permet d’attraper une surface pendant le vol.
- **Garde**. Dès l’entrée dans la situation Face, tirer sur le rival pour tester l’interception. Pour le souffle, recommencer avec R puis tirer à ses propres pieds dans la première seconde. Comparer avec Dos. À la même distance, on mesure 0 PV et une poussée de 6,85 de face, 12 PV et 13,70 de dos. Après trois secondes la garde expire.

## Réglages

Les paramètres de [launcher.h](launcher.h) s’appliquent aux deux compilations C++ et WebAssembly. Le temps de jeu avance à 50 Hz. Une tuile mesure 32 unités et la boîte du joueur mesure 28 unités de côté.

| Paramètre | Valeur | Effet |
|---|---:|---|
| Stock initial et plafond | 3 | Une munition par appui valide, aucune régénération |
| Délai de tir | 1 000 ms | 50 pas, même en changeant d’arme |
| Bouche du canon et rayon de la bulle | 58 et 8 unités | Balayage dès le centre du tireur pour respecter un mur proche |
| Vitesse | 920 unités/s | 18,4 unités par pas, moins de la moitié de la vitesse du Blaster |
| Gravité | 1 250 unités/s² | 0,5 unité par pas au carré. À 45°, vol libre d’environ 21 tuiles entre deux points de même hauteur à partir du canon |
| Vol maximal | 3 000 ms | Éclatement en vol si aucun contact |
| Après adhérence | 2 000 ms | 100 pas complets, alerte pendant les 400 dernières ms. Vie totale bornée à 5 s |
| Zone centrale et rayon extérieur | 22 et 144 unités | Puissance pleine au contact puis décroissance sur 122 unités. Portée extérieure de 4,5 tuiles |
| Dégâts | 30 PV maximum | Exposant 1,3. Allié et propriétaire à 0 PV de dégâts |
| Projection | 28 unités par pas au maximum | Exposant 1. Le marteau a une puissance de base de 38. Multiplicateurs personnel et allié indépendants, tous deux à 1 |
| Garde frontale | 0 dégât, projection × 0,5 | Direction du centre du souffle, arc existant de 120° |

À distance d, le poids vaut (144 − d) / (144 − 22), borné entre 0 et 1. Dégâts et force utilisent chacun leur exposant. Les PV sont arrondis à l’entier le plus proche. Un contact direct produit une seule explosion. La garde intercepte le projectile frontal et le dissipe sans souffle. Le projectile traverse un allié en vol. Le souffle peut ensuite le projeter. Les bulles fixées ignorent les contacts corporels.

## Simulation et présentation

Le chargeur et le balayage du terrain sont partagés avec le fusil. Le calcul compare le premier contact du disque contre les tuiles physiques et celui du segment relatif à la cible mobile. Une paroi solide entre le centre de l’explosion et le centre du personnage annule dégâts et poussée. Le décor et les résidus n’interviennent jamais. La force s’ajoute à la vitesse existante. Le plafond de sécurité est celui du marteau, avec une marge pour la correction de tension quand la corde est attachée. Le déplacement suivant passe par les collisions et la contrainte habituelles. Aucune téléportation, aucune impulsion de tir.

Le tableau `launcher()` contient le stock, la capacité, le délai restant en pas, le signal à vide, l’âge du tir, la bouche, le rayon du projectile, l’intervalle en ms, la mèche en pas, le rayon d’explosion, l’alerte en pas et le nombre de cases. Chaque ligne de 12 nombres de `bubbles()` contient la phase (0 libre, 1 vol, 2 fixée, 3 éclatée, 4 interceptée), les positions précédente et courante, la normale, l’âge de phase, les deux poussées, les dégâts et le masque de protection. Seule une ligne active est lue. Les deux états terminaux durent un pas.

L’[atlas original](assets/launcher.svg) de 768 × 768 contient deux parties du canon, quatre expressions, la gerbe, l’anneau, les traînées et l’alerte. Export avec `inkscape assets/launcher.svg -o assets/launcher.png`. La taille du dessin varie indépendamment de la collision. L’anneau suit le rayon de la simulation et s’interrompt contre les tuiles. Les six sons et leurs variantes suivent la [procédure audio](AUDIO.md). Les réactions réutilisent les cris de panique de Volt et les priorités du mixeur.

## Portée des vérifications

Exécuter les [commandes de build](README.md), puis `python3 tests/launcher.py` avec Chromium et Playwright. Avec `CAPTURE=1`, les captures sont enregistrées sous dist. Le test observe les états du véritable module WebAssembly et les sons joués dans le navigateur. Il utilise une deuxième instance isolée avec un mur ajouté pour contrôler l’occlusion. La carte livrée reste intacte. Le test Node compare les simulations de 30 à 240 Hz et 250 pas natifs et WebAssembly.

Le mode Web actuel est un entraînement local avec le tireur et un partenaire. Seule la cible dispose d’un compteur de PV. Les dégâts personnels sont configurés à zéro. Les réglages de combat sont dans la simulation et aucun message réseau n’a été ajouté. Il reste à tester un véritable serveur Web autoritaire, la synchronisation sous latence et une partie 3 contre 3 lorsque ce mode existera.
