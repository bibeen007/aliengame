# Volt · réactions de combat · Web 015

## Essai dans le jeu

Choisir **2** puis **3**. Viser le rival à droite et tirer cinq fois. Espacer les premiers tirs d’au moins une seconde pour voir les retours au repos. Recommencer avec **R** et tirer dès que le délai le permet. **4** rend les munitions en entraînement.

| Événement confirmé | Réaction visible |
|---|---|
| Dégâts au-dessus de 50 % | Grimace de 240 ms puis retour à l’expression courante |
| Dégâts au-dessus de 25 % et jusqu’à 50 % inclus | Réaction de 280 ms puis sourcils relevés et dents serrées |
| Dégâts au-dessus de zéro et jusqu’à 25 % inclus | Réaction de 320 ms puis tremblement, regard nerveux et bouche ouverte |
| Passage à 0 PV | Panique, regard étourdi puis défaite jusqu’à la remise en place |
| Projection par le marteau | Panique face au rival, enthousiasme entre alliés. Déformation proportionnelle à l’impulsion |
| Projectile absorbé par la garde | Sourire en coin pendant 340 ms |
| Fin automatique de garde | Surprise occasionnelle, probabilité de 35 % |

**3** change la situation. Pour tester deux réactions simultanées, choisir **Riposte**, rester sur place et tirer juste avant que le partenaire ne frappe, vers la fin de la première seconde. Essayer aussi le blocage au départ avec **T**, en visant à droite et en maintenant Maj gauche.

## Séparation du jeu et du rendu

[reactions.js](reactions.js) observe les tableaux existants après chaque pas confirmé. Un impact du Blaster doit réunir un contact corporel et une baisse des PV du partenaire pendant le même pas. Le lanceur de défense enlève 20 PV à Volt sur contact non protégé. Le marteau utilise exclusivement l’événement de projection et le vecteur d’impulsion. La garde réagit à l’absorption confirmée ou à la transition vers la recharge au terme des trois secondes.

Le contrôleur lit chaque pas une seule fois par exercice et ignore les pas plus anciens. Une réinitialisation explicite ouvre une nouvelle séquence. La cible repart avec ses PV initiaux. Le rendu échantillonne les courbes au temps interpolé de simulation. Les copies locales du portrait ajoutent trois paramètres pour les pupilles et l’asymétrie des sourcils. Aucune écriture dans la mémoire de jeu et aucun message réseau. Le débit d’affichage ne détermine ni la quantité de réactions ni la fréquence des voix.

Le KO a priorité sur les dégâts, puis viennent la projection, la parade, l’expiration, la santé persistante et la pose de base. Les états de victoire et défaite de match restent disponibles pour un futur résultat confirmé. Un acteur à zéro PV revient après quatre secondes. Le prototype ne déclare aucune victoire de match, ne compte aucun frag et ne possède pas de serveur Web. Un futur client réseau devra fournir les événements confirmés dans leur ordre de simulation, avec une identité de manche et un identifiant stable par acteur.

## Banque vocale intégrée

Les 26 réactions de Volt, les commandes et les réglages de production sont détaillés dans le [guide audio](AUDIO.md). Les noms de fichiers et les inflexions sont définis dans [lines.tsv](audio/lines.tsv). Les catégories de ressources, de drapeaux et de fin de match restent réservées.

## Mixage et vérification

Les réglages de [voices.js](voices.js) limitent le mixage à trois voix et une par personnage. Les réactions ordinaires attendent 1 000 ms entre deux départs. Des dégâts peuvent interrompre un commentaire secondaire et un KO peut interrompre toute catégorie inférieure. À saturation, seule une réplique plus prioritaire remplace celle de plus faible priorité. Les tirages excluent la dernière prise quand plusieurs existent. Les blocages ont une probabilité vocale de 33 %. L’atténuation quadratique part de 128 unités et atteint le silence à 900 unités. La variation de vitesse est limitée à ±3 %.

Exécuter les [tests Web](README.md). Le test [reactions.mjs](tests/reactions.mjs) utilise la simulation WebAssembly, puis un contexte audio de test pour les règles du mixeur. Le test [audio.py](tests/audio.py) suit les vrais tampons en lecture. Le mixage réseau à six reste à valider.
