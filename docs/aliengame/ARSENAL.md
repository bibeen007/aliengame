# Arsenal · mission 004

Base Windows dd7b8a69. Les propositions de personnages et de carte restent indépendantes.
Le pistolet de départ porte le fusil énergétique car il émet déjà un projectile unique
visible. Le fusil à pompe, le laser et le ninja restent disponibles avec leurs corps
d’origine. Le laser partage les éclats de l’élimination et le fusil à pompe la traînée
des balles. Les réticules sont conservés.

## Atlas et intégration

Dans `datasrc/arsenal`, PNG RGBA 8 bits. Les rectangles sont donnés en pixels
(x, y, largeur, hauteur) depuis le coin supérieur gauche. Origine locale centrée
pour les quads. Les identifiants supplémentaires sont à la fin de la liste des
sprites de `datasrc/content.py`. Les dimensions des quads en jeu dépendent du zoom.

| combat.png · 1024 × 512 · grille 32 × 16 | Rectangle | Rendu en unités du monde |
|---|---|---|
| Marteau | 64,32,128,96 | Diagonale 96, attache à −20 en Y, correction de −4 vers la gauche |
| Carabine | 64,128,128,64 | Diagonale 64, centre à 32 vers la cible avant recul, main (−15,4) |
| Projectile bleu | 192,128,64,64 | Quad 32 × 32 aligné sur la vitesse |
| Trois flashs bleus | x = 256,384,512 puis y = 128, 96 × 64 | Choix existant pendant 5 ticks, 50 en avant, 6 vers le haut local |
| Lance-grenades | 64,256,224,64 | Diagonale 96, 24 en avant et −2 en Y, main (−4,7) |
| Grenade | 320,256,64,64 | Quad 32 × 32 en rotation |
| Flash ambre | 640,320,96,64 | Diagonale 40, 56 en avant du centre, fondu sur 4 ticks |
| Arc du marteau | 640,384,128,128 | Centre à 25 le long du manche, opacité sinusoïdale sur 7 ticks |
| Câble et tête | 64,0,32,32 et 96,0,64,32 | Pas de 16, tête 24 × 16 au point du crochet |
| Dégâts et contact du grappin | 480,0,64,64 | Diagonale 48 pour les dégâts, 28 puis 13 au contact confirmé ou prédit |

Les corps suivent la visée avec inversion verticale à gauche. Le marteau garde
la rotation de l’attache et son animation de 200 ms. Les positions de tir et
d’accrochage viennent du jeu. Les objets à ramasser et les icônes partagent les
zones du jeu. Le HUD reprend les projectiles pour les munitions.

| flux.png · 512 × 512 · grille 8 × 8 | Rectangle | Durée |
|---|---|---|
| Éclat bleu | 64,0,64,64 | Traînée 85–125 ms, contact 95 ms |
| Cristaux | x = 128,192,256 puis y = 0, 64 × 64 | 24 fragments teintés à la mort, 210–360 ms |
| Étincelles ambrées | 320,0,64,64 | Traînée 120–180 ms, 12 gerbes de 160–260 ms par explosion |
| Impulsion de mêlée | 256,64,128,128 | 160 ms au point transmis par le serveur |
| Réapparition | 0,128,128,128 | 7 volutes, 180–300 ms |
| Explosion | 0,256,256,256 | 220 ms, dimension initiale 150, alpha initial 0,78 puis fondu |

Le flash d’explosion rétrécit sans tracer de périmètre de dégâts. Le client reçoit
la direction de la source des dégâts sans indication de l’arme. Une étincelle
commune apparaît de ce côté du joueur touché. Aucun contact mural n’est déduit
de la disparition d’un projectile.

`LoadClientTexture` dans `gameclient.cpp` copie une seule fois les rectangles
entiers, transparence comprise, avant le transfert GPU. Les deux atlas amont
restent intacts. Les tailles non standard conservent la texture de base.
`players.cpp` utilise le lot courant et `effects.cpp` le pool existant.
`particles.cpp` applique le fondu aux groupes explosions et traînées.

## Bouclier du prototype Web

La [mission 006](../../web/SHIELD.md) utilise le PNG sur un arc calculé par la simulation. Les indications suivantes décrivent la maquette graphique initiale.

`shield.json` décrit des pistes linéaires en millisecondes pour `shield.png`
(256 × 512, pivot 64,256) et l’éclat bleu de flux. Axe local +X vers la cible.
Tourner le décalage (16,0) autour du joueur puis le champ de 32 × 64 autour de
son pivot. Activer sur 140 ms, maintenir à 46 % d’opacité, jouer la piste
d’impact sur 120 ms avec l’éclat centré au contact. La maquette JSON reste indépendante des paramètres du jeu Web.

## Provenance et droits

Illustrations générées pour AlienGame avec OpenAI ImageGen à partir des
descriptions de la mission, puis découpées et assemblées avec ImageMagick.
Aucun pack tiers importé. Les conditions applicables aux sorties OpenAI
s’appliquent aux créations. Aucune licence de redistribution supplémentaire
n’est déclarée pour ces nouveaux PNG. Les avis et licences de Teeworlds et des
ressources d’origine restent dans la distribution.
