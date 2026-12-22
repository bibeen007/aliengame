# Alien Outpost · kit d’environnement 01

Cette carte d’essai reprend la couche de jeu de `ctf5`. L’ancienne station
minière, ses bannières et ses formations de basalte sont propres à AlienGame.
La carte d’origine reste disponible. La carte autonome fonctionne aussi dans
le client de la mission 002 si on la copie dans son dossier `data/maps`.

## Jouer

Après extraction de l’archive Windows complète, terminer le premier accueil
dans `teeworlds.exe`, puis fermer le client. Lancer `Alien-Outpost.bat`.
Le serveur écoute sur la boucle locale, port 8303, sans annonce publique.
Fermer sa fenêtre après la session. Pour utiliser un serveur déjà installé,
choisir `sv_gametype ctf` et `sv_map alien_outpost`.

| Marquage | Fonction |
| --- | --- |
| Rail turquoise sur métal | Le grappin s’ancre. |
| Bandes diagonales orange et noires | Mur solide qui rejette le grappin. |
| Triangle rose avec crâne | Zone de mort de la carte de référence. |
| Bannière rouge au crâne, bleue à la planète ailée | Repères fixes des bases. Seul le petit drapeau du jeu est transportable. |
| Antennes, câbles, cristaux et installations en retrait | Décor traversable sans collision propre. |

## Réutiliser le kit dans l’éditeur

1. Le paquet complet installe la carte dans `data/maps` et les quatre PNG
   dans `data/mapres`. Pour le kit seul, copier les deux répertoires dans
   le dossier du jeu en conservant les autres fichiers. La carte contient
   aussi les textures, ce qui permet de la transférer seule.
2. Ouvrir l’éditeur avec **Ctrl + Maj + E**, puis **Ctrl + O** et choisir
   `alien_outpost.map`. Utiliser **File → Save As** avec un nouveau nom.
   Garder le groupe Game à 100/100, sans décalage ni découpage.
3. Pour partir d’une carte vierge, aller dans **Images → Add**, choisir
   les PNG et garder les images incorporées (**Embed** si nécessaire).
   Créer les groupes ci-dessous dans l’ordre. Pour les plans illustrés,
   ajouter une couche **Quads**, choisir l’image et utiliser **Add Quad**.
   Ajuster les sommets et les UV. Les quads de relais, cristaux et bannières
   utilisent des découpes différentes du même fichier. Copier les quads
   existants depuis la carte exemple permet de reprendre ces découpes.
4. Pour les plateformes, ajouter un calque **Tiles** associé à
   `ao_hull`, aux dimensions de la grille Game. Maintenir **Espace** pour
   ouvrir la palette, sélectionner une tuile ou un bloc et peindre.
   Reporter séparément les collisions dans Game pour une nouvelle carte.
   Un changement de peinture seul ne change jamais la physique.
5. Conserver les décors avant Game dans la liste de rendu pour que les
   joueurs, armes et drapeaux passent devant. Vérifier les raccords dans
   les deux sens et les bases avec `gfx_high_detail 0` puis `1`.
   Les animations par enveloppe de couleur ou de position sont disponibles
   dans l’éditeur. Cette version utilise seulement la parallaxe, sans pulsation.

| Groupe | Parallaxe X/Y en % | Image, fonction |
| --- | --- | --- |
| Orbit | 2 / 2 | ao_sky, planète et relief lointain |
| Foundry | 25 / 12 | ao_spires, deux panoramas en miroir, détails élevés |
| Relays | 63 / 36 | ao_relay, antennes et câbles, détails élevés |
| Geodes | 100 / 100 | ao_relay, formations cristallines, détails élevés |
| Banners | 100 / 100 | ao_relay, emblèmes de base permanents |
| Game | 100 / 100 | Hull et Joints sur ao_hull, puis couche physique Game |

### Index de la palette

Les PNG sont RGBA 8 bits. Les trois images de décor mesurent 1024 × 512.
L’atlas `ao_hull.png` mesure 1024 × 1024. Ses 16 × 16 cellules de 64 pixels
sont rendues sur des cases de 32 unités. Les indices partent de zéro,
de gauche à droite. L’indice 0 efface la case.

| Indices | Usage |
| --- | --- |
| 16–31 | Blindage avec rails turquoise |
| 32–47 | Blindage avec hachures orange |
| 48–59 | Variante de roche en deux rangées de six |
| 60–63 | Conduits et panneaux, à poser en bande |
| 64 | Danger mortel |
| 65–68 | Raccords intérieurs sur Joints, du haut gauche au bas gauche dans le sens horaire |
| 80–255 | Massif de basalte de 16 × 11 cases, utilisable en miroir |

Pour le métal, additionner 1 pour le bord haut, 2 à droite, 4 en bas
et 8 à gauche, puis ajouter 16 ou 32 selon la matière. Une plateforme
agrippable d’une case d’épaisseur utilise **29, 21, …, 21, 23**.
Un mur non agrippable exposé à gauche et à droite utilise **42**.
Les extrémités et coins extérieurs suivent la même règle.

## Provenance

Adaptation de [ctf5, contributeurs de Teeworlds](https://github.com/teeworlds/teeworlds-maps/blob/1d3401a37a3334e311faf18a22aeff0e0ac9ee65/ctf5.map).
Géométrie et entités conservées, groupes visuels remplacés. Les illustrations
ont été créées pour AlienGame avec assistance générative, puis découpées et
assemblées en atlas. Carte adaptée et PNG ao_* sous
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
Conserver ces crédits et indiquer les changements lors d’une redistribution.
