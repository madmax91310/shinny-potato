# Dans les coulisses des indices

## Relecture du 14 décembre 2026

Base master e7641bee. La PR #1532 est intégrée. La branche feat/natural-index-lexicon traite du lexique. Aucun doublon ouvert identifié.

Le sélecteur de /tweets-factsheets part de data.js. App.jsx applique performanceCurrency.js puis choisit le brouillon local de la combinaison ou buildFactsheetTweet dans lib.js. Les accroches et les questions de angles.js servent aussi de repli quand reading.js ne permet pas une comparaison. Les anciennes phrases intro, insight et takeaway des données ne pilotent pas ce texte. Les autres formats ne changent pas.

Les 52 publications ont fait l’objet d’une relecture assistée par IA des passages éditoriaux. Les déclinaisons de devise et de dividendes partagent ce texte. Le contrôle exhaustif des 174 rendus est automatisé. Aucune validation humaine ni nouvelle certification des documents financiers. Les performances reprennent les conventions et les avertissements disponibles dans les données du projet. Les dates de lancement ne sont pas systématiquement renseignées.

CAC 40, Dow Jones Industrial Average, DAX et MSCI Korea sont réservés au graphique de composition. Aucun texte ni historique ajouté. Le contrôle PNG concerne les publications, hors graphique séparé.

## Contrôles communs à chaque ligne

Les 174 copies d’origine sous Chromium à 1 280 px sont comparées aux textes générés. Pour chaque variante, contrôle de la composition, des tableaux, des totaux, de la séquence des blocs, des précisions de méthode et des rendements avec leur devise. Après modification, comparaison de la zone de texte, du presse-papiers, de l’aperçu PNG et du téléchargement sur le build à 1 280 et 375 px. Comparaison des octets avec la capture initiale. Les 114 PNG distincts couvrent 174 choix. Les petites différences entre sommes des lignes affichées et total peuvent venir des arrondis réalisés après addition.

Reproduction avec npm ci, npm run build, npm run verify:factsheet-tweets et node scripts/test-coulisses-copy.mjs. Lancer npm run preview puis INDEX_TEST_BASE_URL=http://localhost:4173/shinny-potato/tweets-factsheets PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/check-coulisses.mjs. Le passage mobile exhaustif a utilisé la même boucle en alternant Réglages et Aperçu. Les scénarios de données fictives restent en mémoire.

| Indice | Angle | Composition | Variantes contrôlées | Réserves |
|---|---|---|---:|---|
| MSCI EM ex-Egypt ESG Broad CTB Select | TSMC face à l’ensemble de l’Inde | 30 novembre 2026 | 3 | Les pays affichés totalisent 99,99 % après arrondis. Aucun ajustement. Les deux lignes Samsung sont distinctes. |
| EURO STOXX 50 | La frontière de la monnaie commune | 10 décembre 2026 | 3 | Aucune réserve particulière relevée. |
| FTSE All-World | Séoul selon FTSE et MSCI | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| FTSE All-World High Dividend Yield | Le cours et le dividende anticipé | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| FTSE China 50 | Le marché vu de Hong Kong | 30 novembre 2026 | 3 | Seules cinq lignes sont fournies. |
| FTSE EM | La Corée entre deux classifications | 30 novembre 2026 | 3 | FTSE EM dans le titre, FTSE Emerging pour les rendements. |
| FTSE EPRA Nareit Developed Dividend+ | Les locataires et les seuils de rendement | 30 novembre 2026 | 3 | La fiche du 31/08 mentionnait 2 %. Les règles de mai indiquent 3 % à l’entrée et 1 % au maintien. Les deux mentions datées restent visibles. |
| FTSE Global Core Infrastructure | Le seuil d’entrée et celui de sortie | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI ACWI | La place laissée aux émergents | 30 novembre 2026 | 9 | Aucune réserve particulière relevée. |
| MSCI ACWI IMI | Les petites valeurs en bas de liste | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI China | Les catégories d’actions chinoises | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI China A | Shanghai et Shenzhen | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI EM Asia Screened Select ex Thermal Coal | L’exclusion du charbon thermique | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI EM IMI | Davantage de tailles dans les mêmes marchés | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI EM ex-China | Le partage des poids après une exclusion | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI Emerging EMEA ESG Transition | Les trois régions derrière EMEA | 30 novembre 2026 | 3 | À confirmer avant diffusion. Le titre ESG Transition et la série ex-Egypt ESG Broad CTB Select ont des noms différents. Même document et même empreinte dans le projet. |
| MSCI Emerging Markets | Les puces électroniques au-delà des frontières | 30 novembre 2026 | 9 | Classement par entreprise séparé au 28/10/2026. |
| MSCI Emerging Markets Latin America | La carte boursière et le PIB | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI Europe | Les secteurs renforcés en Europe | 30 novembre 2026 | 3 | Classement par entreprise séparé au 28/10/2026. |
| MSCI India | Les métiers que renforce une exposition à l’Inde | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI Japan IMI | Les petites valeurs et la demande intérieure | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI Latin America Selection 20/35 Capped | Les plafonds par émetteur | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI USA | La place restante pour les autres valeurs | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World | La première ligne face au Japon | 30 novembre 2026 | 9 | Classement par entreprise séparé au 28/10/2026. |
| MSCI World Communication Services | Abonnements, publicité et classes d’actions | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Consumer Discretionary | Les dépenses qu’on peut reporter | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Consumer Staples | Marques et distributeurs | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Energy | Les marges à prix du brut constant | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Enhanced Value | Prix et valeur économique | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Financials | Deux métiers derrière un paiement | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Growth | Les bénéfices face aux attentes | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Health Care | Le laboratoire et le remboursement des soins | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World High Dividend Yield Advanced Select | Rendement du dividende et performance | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Industrials | Le délai entre la commande et la livraison | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Islamic | Le filtre de l’endettement | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Materials | Les gaz industriels et les métaux | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Minimum Volatility (USD) | Les variations qui se compensent | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Momentum | Le mois absent du calcul | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Sector Neutral Quality | La qualité entre concurrents | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Small Cap | Taille en Bourse et effectifs | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World Utilities | Le financement des réseaux | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI World ex USA | Le premier pays face aux deux suivants | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| Nasdaq-100 | Les banques exclues du Nasdaq-100 | 10 décembre 2026 | 3 | Aucune réserve particulière relevée. |
| Nikkei 225 | Le prix ajusté d’une action | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| Russell 1000 | Le recoupement avec le S&P 500 | 30 juin 2026 | 3 | Photographie du 30 juin 2026, plus ancienne que les autres. |
| Russell 2000 | Les petites valeurs américaines et le coût du crédit | 10 décembre 2026 | 3 | Aucune réserve particulière relevée. |
| S&P 500 | Indice suivi et panier détenu | 10 décembre 2026 | 3 | Aucune réserve particulière relevée. |
| S&P 500 Equal Weight | L’égalité au jour de la révision | 10 décembre 2026 | 3 | Aucune réserve particulière relevée. |
| S&P Euro High Yield Dividend Aristocrats | La régularité des distributions | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| S&P Global Dividend Aristocrats Quality Income | La capacité de renouveler un versement | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| STOXX Europe 600 | Livre et franc suisse en Europe | 10 décembre 2026 | 3 | Classement par entreprise séparé au 02/12/2026. |
| TOPIX | Les actions disponibles à l’échange | 10 décembre 2026 | 3 | Classement par entreprise séparé au 30/10/2026. |
