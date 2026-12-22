# Instructions permanentes à Codex
## Priorité et périmètre
1. Gameplay, lisibilité, stabilité du multijoueur, plaisir entre six joueurs.
2. Premier livrable : alpha PC Windows, serveur de partie, une carte originale hybride, CTF 3v3 complet.
3. Ne pas développer site, boutique, crédits, matchmaking global, clans, progression ni portage navigateur avant validation de l'alpha.
4. Construire un jeu original sur une base moteur libre auditée; pas de reproduction de personnages, cartes, graphismes, sons ou interface d'un jeu existant. Vérifier les licences, conserver avis et provenance. Ne pas modifier l'amont à l'aveugle.
5. Lire GDD.md, DECISIONS.md, TDD.md et ROADMAP.md avant toute intervention. Respecter les règles VALIDÉES; rendre les chiffres PROVISOIRES configurables côté serveur. Si une décision ouverte bloque, expliquer la conséquence et proposer un choix minimal.

## Méthode
- Commencer par constater les fichiers, la branche et les outils disponibles. Ne jamais effacer des modifications utilisateur.
- Utiliser des commits petits et descriptifs; conserver les références amont. Une fonctionnalité par étape, pas de réécriture massive.
- Décrire le plan, les fichiers touchés, les tests et les limites avant et après le travail.
- Construire client et serveur après chaque étape pertinente; lancer des tests reproductibles. Ne pas prétendre avoir compilé ou joué si ce n'est pas vrai.
- Définir les règles dans des paramètres centralisés avec unités, bornes et valeurs par défaut. Le serveur impose la configuration de jeu; le client ne décide pas des dégâts, captures, munitions ou résultats.
- Pas de hasard de combat qui influence dégâts ou projection. Préserver une physique déterministe ou reproductible à entrées identiques dans les limites du moteur.
- Maintenir la prédiction de mouvement et la réconciliation réseau. Vérifier toutes les combinaisons d'états (bouclier, grappin, drapeau, mort, respawn, changement d'équipement).
- Aucun secret, port public, compte de production, service payant ou publication sans accord. Pas de téléchargement non vérifié ni de contournement de la sécurité.
- Performance sur PC modeste et fluidité prioritaires. Les effets visuels sont optionnels et ne modifient pas la simulation.
- Ne pas ajouter de mécanique, contenu ou dépendance sans justification claire liée au jalon.

## Definition of Done
Le changement est terminé uniquement si les critères du jalon sont vérifiés ou si les vérifications impossibles sont listées, avec les commandes exécutées et les résultats. Documenter les régressions, décisions et dettes restantes. Tenir CHANGELOG.md et les instructions de lancement à jour.
