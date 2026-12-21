# Ma journée

La route `/ma-journee?date=AAAA-MM-JJ` reçoit le jour civil sélectionné dans le semainier.
Sans date, elle utilise le jour de Paris. Les cinq cartes viennent de `editorialWeek` et de
`periods`. La date de préparation ne sert jamais de date de marché.

## Inventaire de la grille

Les comptes correspondent aux deux cycles de `editorial-week.json`.
Les modules `daily.js` des outils et les trois moteurs de Tweet Midi sont importés à la demande.
Les choix initiaux s'entendent sur un navigateur sans historique. Les cartes utilisent les
profils et les données livrés dans le site. Les réglages privés des éditeurs ne sont pas importés.

| Format | Cases | Sélection et contrôles | Texte et rendu |
| --- | ---: | --- | --- |
| Performance depuis | 2 | Tirage simple dans les calendriers qualifiés | buildTweetText et renderPerformanceImage |
| Il y a X ans | 2 | Tirage simple, historique et observation automatique encore valide | buildAnniversaryPublication, buildTweetText et renderAnniversaryImage |
| Fiche lexique | 2 | Terme du catalogue, historique des propositions de la carte | buildTweetText et renderFicheLexiqueImage |
| La France en chiffres | 3 | N01, bornes du sujet et contrôle needsReview | edition et renderPortrait |
| Où te situes-tu ? | 2 | mode=position, choix parmi les exemples fictifs avec une source valide | calculate et poster |
| Combien faut-il gagner ? | 2 | sujet=P64 et mode=revenu, objectifs présélectionnés, contrôle des repères | prepare et render |
| La France en cartes | 2 | Appartements, 200 000 €, puis suggestions de la semaine | generate et draw |
| La France d’hier à aujourd’hui | 2 | Temps de travail pour une baguette sur vingt ans, puis suggestions | compare et draw |
| Investisseur connu | 2 | Tepper, contrôle du relevé et du statut éditorial | buildTweet et session D4 |
| Coulisses des indices | 2 | Première fiche avec historique, devise native et concentration disponible | buildFactsheetTweet et renderFactsheetImage |
| Portefeuille & DCA | 1 | Premier profil fourni, expositions validées, onglet mode=dca | buildTweetText et renderImageSeries dans l’ordre natif |
| Le budget de… | 1 | Profil fourni le plus récent, validation du budget | buildBudgetText et toutes les pages de renderBudgetImages |
| Présentation ETF | 3 | sp500, cotation préférée, devise native, contrôles de publication | publication.long et renderETFImage |
| Guides pratiques | 2 | Banque filtrée sur Guide ETF, vérification du texte et du délai de republication | copyPayload, texte seul ou PNG joint à la fiche |
| Classement de performances | 2 | Catégorie world, années communes, puis randomSuggestion | buildTweet et renderAnnualRankingImage |
| Générateur de portefeuilles | 2 | Profil et risque automatiques, composition précédente pour le tirage suivant | renderTweetText et renderPortfolioImage |
| Patrimoine des personnalités | 4 | Déclaration de la rotation et premier angle inédit | prepare et render |
| Et si tu avais investi ? | 2 | Simulation standard, 1 000 € sur le bitcoin en janvier 2020, année variable | derive, buildTweetText et renderInvestmentImage |
| Humour boursier | 2 | Scène passif puis autres scènes avec leurs entrées par défaut | compose et draw |
| Comparatif courtiers | 2 | Trade Republic et BoursoBank puis duels non publiés, blocages tarifaires | brokerDuel et drawBrokerVersus |

Les 28 autres cases demandent une rédaction personnelle. Elles comprennent 12 récaps marchés,
4 actualités, 2 bilans, 2 questions du dimanche, 2 tweets du vendredi soir, 2 « Les 4 quadrants de Max »,
2 « Classement en thread » et 2 duels bancaires entre banques connues.
Les deux rappels quotidiens du semainier restent hors des cinq cartes de Ma journée.
Aucun texte ni visuel personnel n’est fourni par défaut.

## Brouillons et recette

IndexedDB conserve séparément la carte et les PNG, avec une clé par date, période et destination.
Un changement de date démonte la journée en cours. Les calculs tardifs ne peuvent plus l’enregistrer.
Les données résident dans le navigateur, sans synchronisation entre appareils.
La navigation privée, un quota épuisé ou l’effacement des données du site peuvent empêcher la restauration.

Après `npm run build`, lancer `npm run preview` puis `node scripts/playwright-ma-journee.mjs`.
Le script accepte `BASE_URL` avec le préfixe et la barre finale, `BROWSER=webkit` ou
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Il utilise des contextes de navigateur temporaires.
