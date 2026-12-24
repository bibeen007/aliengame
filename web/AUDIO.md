# Volt · Production sonore Web 024

## Écoute

Dans **Commandes** ou **Pause**, régler **Voix des aliens** (75 % initialement) et **Bruitages** (85 %). Chaque curseur conserve sa valeur localement. Zéro coupe le groupe. **M** coupe ou rétablit le son général.

**Jouer**, **2**, **3**, viser à droite. Tirer cinq fois à environ 1,2 seconde d’intervalle pour entendre Volt passer de la surprise à la panique. Un tir plus rapide peut déclencher une grimace silencieuse. **R**, **1**, puis frapper la cible. **3** permet de passer à la projection alliée, puis à la garde. Essayer aussi **Maj gauche** et le clic droit sur un rail.

## Banque livrée

[lines.tsv](audio/lines.tsv) donne les répliques, le chemin de chaque prise et sa direction vocale. Les 30 premiers WAV de `assets/voices/volt` couvrent les 24 demandes ainsi que quatre répliques de ravitaillement et deux réactions brèves à l'expiration de la garde. Les 48 WAV de `assets/effects` donnent deux variantes de chaque son ci-dessous. Les sept originaux dans `assets/` restent les sources du mixage. Le build inclut en outre les trois bruitages historiques de saut, double saut et refus du grappin.

| Équipement | Fichiers sans le suffixe de variante | Déclencheur |
|---|---|---|
| Marteau | swing, boink, wobble | Swing même à vide, impact confirmé, vibration 124 ms après le contact |
| Fusil | plop, splatch, ploc, empty | Départ, contact corporel, mur, tentative à vide |
| Lanceur | fwoop, slap, hiss, squeal, kablopop, hollow | Tir, adhérence, pression, alerte, éclatement, tir à vide |
| Garde | inflate, ploing, deflate, ready | Activation, interception, désactivation, retour disponible |
| Corde | zip, stick, stretch, retract | Départ, ancrage, variation réelle de longueur limitée à un son tous les 15 pas, relâchement ou rétraction |

Le soin joue heal, les billes pellets et la capsule pod. Les banques HEALTH_PICKUP et AMMO_PICKUP contiennent chacune deux répliques de Volt. Les réactions positives restent secondaires et occasionnelles.

Les effets alternent entre prises, avec variation de vitesse sur les impacts fréquents. La voix et le visage partent du même événement confirmé. Les dégâts ordinaires espacés de moins de 1 450 ms peuvent appeler la catégorie répétée. La limite vocale reste de 1 000 ms. À 0 PV, « I'm done! » a priorité. Si la cible rivale est toujours à terre 580 ms plus tard, le tireur peut répondre avec un rire et une des trois répliques de KO. Une remise à zéro annule la réponse. En entraînement, aucun résultat de match ou frag n’est attribué.

Le navigateur décode les fichiers avant d'activer Jouer. Il n'ouvre la sortie audio qu'après une interaction. Une prise corrompue est exclue sans rendre muettes les autres. Aucun modèle, service réseau ou outil Python n'est nécessaire au joueur. Voir aussi [les réactions](REACTIONS.md).

## Reproduction hors ligne après installation

Depuis `web/`, avec Python 3.12, npm et les dépendances de construction du [README](README.md). Les commandes utilisent un répertoire temporaire pour les outils de production. Ne pas ajouter le modèle au dépôt.

```sh
studio=$(mktemp -d)
python3 -m venv "$studio/env"
"$studio/env/bin/python" -m pip install -r audio/requirements.txt
npm pack --ignore-scripts --pack-destination "$studio" vowel-lab-voices-float@0.1.0
tar -xzf "$studio/vowel-lab-voices-float-0.1.0.tgz" -C "$studio" package/float.onnx
"$studio/env/bin/python" audio/generate.py --model "$studio/package/float.onnx"
python3 build.py
sh test.sh
python3 tests/browser.py
python3 tests/audio.py
```

Le script vérifie l'empreinte SHA-256 du modèle avant chargement. Sans `--model`, il régénère uniquement les effets. Les WAV versionnés suffisent à la construction ordinaire. Modifier le texte dans `line`, vider `phonemes` pour la prononciation automatique ou préciser les phonèmes anglais pour les interjections. `length` allonge les voyelles, `pitch_Hz` définit le contour mélodique, `vibrato` sa modulation. Les options `--pitch`, `--speed`, `--formants`, `--drive`, `--fx-pitch`, `--seed` et `--variants` s'appliquent à la banque. Les durées, souffles, fréquences, rebonds et gouttes se règlent dans [effects.py](audio/effects.py). Si une prise est renommée ou le nombre de variantes réduit, retirer explicitement les anciens WAV de la banque avant le build.

La synthèse anglaise est suivie d'une resynthèse synchrone à la hauteur avec Praat, d'un déplacement des formants, d'une accentuation nasale, d'une compression douce et de fondus courts. Format PCM mono signé 16 bits à 32 kHz. Normalisation sur le signal actif à −17 dBFS RMS pour la voix et −18 pour les effets, avec crêtes limitées à −3 dBFS. Les interjections restent stylisées et synthétiques. L'écoute au casque et sur haut-parleurs modestes reste utile pour juger le timbre.

## Sources et licences

- [Modèle Piper en_US-joe-medium](https://www.npmjs.com/package/vowel-lab-voices-float/v/0.1.0) distribué sous CC0-1.0 selon le paquet, SHA-256 `58afce0321b8d9c46d7cdf9c16500cc55a793b4220212dba6b70fb788b3baf06`. Aucun clonage ni enregistrement de référence fourni à la synthèse.
- Outils de production externes. Piper TTS 1.3 et eSpeak NG pour les phonèmes (GPLv3), ONNX Runtime (MIT), Praat et Parselmouth (GPLv3 ou ultérieure), NumPy et SciPy (BSD à trois clauses). Le script de production qui utilise les bibliothèques GPL est fourni en source sous GPL-3.0-or-later. Aucun de ces moteurs n'est lié au jeu. Les WAV seuls sont embarqués.
- Les sept prises Bubblegum Punk de départ ont été produites pour le projet avec Sound aux missions 007 et 008. Les bruitages additionnels sont synthétisés dans le projet. Les ressources de mouvement historiques restent soumises aux mentions de Teeworlds. FFmpeg sert à leur conversion au build. Aucune nouvelle génération Sound et aucun extrait de jeu tiers.

## Vérifications

Les tests comparent le comportement natif et WebAssembly. Le test audio suit les tampons décodés dans Chromium, mesure la sortie avec un analyseur Web Audio et vérifie les événements, les volumes indépendants et le retour du bouclier. La piste est solo. Les six simulations isolées du test de performance ne valident pas un mixage en partie réseau.

## Annonces CTF

Douze prises supplémentaires de la même voix synthétique originale couvrent le départ, le vol, la chute, la reprise, le retour, la capture, la dernière minute, la prolongation, la victoire et la défaite, ainsi que deux réactions individuelles. L’option `--only-new` avec `--model` complète les WAV manquants sans réécrire les prises validées. Les annonces utilisent le bus vocal et les mêmes limites de simultanéité. Une victoire ou une défaite peut interrompre une annonce en cours. Le bandeau visuel reste disponible si une phrase est écartée.
