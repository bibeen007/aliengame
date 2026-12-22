# Prompt à copier dans Codex
Lis intégralement AGENTS.md, GDD.md, TDD.md, DECISIONS.md, ROADMAP.md, TESTING.md, ART_DIRECTION.md et README.md. Notre projet est un jeu PC 2D PvP original, sans nom définitif, orienté CTF 3v3, aliens cartoon mature, mouvement à grappin et gameplay compétitif. Tu dois respecter les décisions validées et considérer tous les chiffres comme des hypothèses configurables.

**Exécute uniquement le jalon 0 (audit et fondation technique).**
- Inspecte le dossier, les outils Windows disponibles et les instructions du dépôt.
- Propose une version/commit de base du moteur libre https://github.com/teeworlds/teeworlds, vérifie licences et dépendances, et prépare un plan de réutilisation limité au moteur et composants autorisés. Notre identité, géométrie de cartes et ressources restent originales.
- Récupère la base dans un emplacement contrôlé par Git, sans effacer les présents documents ni importer des ressources non autorisées dans la distribution.
- Identifie les fichiers réels responsables du mouvement/grappin, collisions, armes, état joueur, réseau/prédiction, éditeur et CTF. Documente leur rôle et les interfaces à réutiliser.
- Configure et compile client et serveur de référence si l'environnement le permet; exécute un test local et indique exactement ce que tu as pu et n'as pas pu vérifier.
- Décris la stratégie minimale pour le prochain jalon : créer un sandbox de déplacement original et valider le mouvement avec plusieurs clients. Ne commence pas les ajouts de gameplay ni les systèmes compétitifs.
- Crée les instructions de build/lancement reproductibles, le manifeste des droits et un compte rendu des risques. Ajoute CHANGELOG.md, note le commit de base et les commandes/résultats.
- Si quelque chose nécessite mon intervention (installation, droits, décision), arrête-toi à ce point et explique précisément l'action.

L'objectif de cette première mission est une fondation vérifiée et documentée, pas la réalisation complète du jeu. Finis par un résumé clair, les problèmes restants et le prochain petit jalon recommandé.
