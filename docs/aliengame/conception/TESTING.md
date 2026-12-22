# Plan de validation
## Règles bloquantes alpha
| ID | Scénario | Résultat attendu |
|---|---|---|
| MOV-01 | Saut, double saut, grappin puis détachement | Déplacement fluide, collisions stables, momentum conservé |
| MOV-02 | Même trajectoire répétée avec mêmes inputs | Résultat cohérent; pas de hasard de simulation |
| EQ-01 | Lever bouclier avec grappin actif | Grappin libéré; attaque et accroche refusées tant qu'il est levé |
| EQ-02 | Attaque frontale répétée sur bouclier | Bloquée; aucune perte de durabilité, même longue utilisation |
| EQ-03 | Attaques latérales/arrière | Protection seulement dans le cône validé |
| EQ-04 | Changement rapide d'équipement | Impossible de déclencher des actions contradictoires |
| EQ-05 | Marteau à vitesses différentes | Direction contrôlée, intensité bornée augmente selon le modèle retenu; dégâts constants |
| EQ-06 | Grenade près de plusieurs joueurs | Projection radiale reproductible, non aléatoire, selon distance |
| RES-01 | Attendre, sans pickup ni mort | Aucun PV/ammo ne se régénère |
| RES-02 | Épuiser munitions | Tir impossible, marteau/bouclier/grappin encore disponibles selon état |
| RES-03 | Ramasser ressource au centre | Quantité plafonnée, pickup désactivé puis réapparaît après délai |
| RES-04 | Deux joueurs touchent un pickup simultanément | Une seule acquisition selon l'ordre serveur, pas de duplication |
| RES-05 | Élimination puis respawn | Inventaire et PV initiaux, états transitoires effacés |
| CTF-01 | Ramasser drapeau | Ralenti, attaque et bouclier impossibles; grappin possible |
| CTF-02 | Porteur éliminé/déconnecté | Drapeau abandon/retour selon règle, aucune disparition |
| CTF-03 | Retour avec drapeau ennemi alors que le sien manque | Capture refusée |
| CTF-04 | Capture valide | +1 à l'équipe, drapeau ennemi à sa base; autres joueurs/ressources non réinitialisés |
| CTF-05 | Drapeau abandonné, contact allié, délai et simultanéité | Retour valide et déterministe selon règles |
| CTF-06 | Temps écoulé, égalité, score limite | Fin/OT conforme; transition contrôlée |
| NET-01 | 6 joueurs, partie complète | Score/états cohérents sur tous les clients |
| NET-02 | Latence simulée puis reconnexion | Corrections acceptables, aucun double ramassage ni capture en double |
| MAP-01 | Traverser les 3 routes, rejoindre chaque base | Toutes routes viables, aucune sortie bloquante ou point de spawn dangereux |
| UI-01 | Jouer sans connaître les règles | PV/muns/temps/score/drapeaux visibles, équipement et équipes distinguables |
## Tests de plaisir
Au moins deux sessions en 3v3 si des testeurs sont disponibles : observer fréquence des combats, temps passé à naviguer, usage des 4 équipements, durée de possession, captures, contrôle des ressources, camping, disparités entre équipes, frustration bouclier, interruptions réseau. Collecter commentaires et mesures avant de modifier chiffres. Si aucun playtest à 6 humains possible, documenter précisément la limite et prévoir une session; tests automatisés ne sont pas une preuve de fun.
## Rapport
Version/commit, OS et matériel, commandes, nombre de joueurs/clients, carte, paramètres, résultats, bugs et étapes de reproduction. Ne jamais confondre une compilation réussie et une validation de gameplay. Les tests de coups alliés et auto-dégâts sont à compléter dès leur arbitrage.
