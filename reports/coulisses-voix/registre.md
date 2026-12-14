# Dans les coulisses des indices

## Relecture du 14 décembre 2026

Base master e7641bee. La PR #1532 est intégrée. La branche feat/natural-index-lexicon traite du lexique. Aucun doublon ouvert identifié.

Le sélecteur de /tweets-factsheets part de data.js. App.jsx applique performanceCurrency.js puis choisit le brouillon local de la combinaison ou buildFactsheetTweet dans lib.js. Les accroches et les questions de angles.js servent aussi de repli quand reading.js ne permet pas une comparaison. Les anciennes phrases intro, insight et takeaway des données ne pilotent pas ce texte. Les autres formats ne changent pas.

Les 52 publications ont fait l’objet d’une relecture assistée par IA des passages éditoriaux. Les déclinaisons de devise et de dividendes partagent ce texte. Le contrôle exhaustif des 174 rendus est automatisé. Aucune validation humaine ni nouvelle certification des documents financiers. Les performances reprennent les conventions et les avertissements disponibles dans les données du projet. Les dates de lancement ne sont pas systématiquement renseignées.

CAC 40, Dow Jones Industrial Average, DAX et MSCI Korea sont réservés au graphique de composition. Aucun texte ni historique ajouté. Le contrôle PNG concerne les publications, hors graphique séparé.

## Contrôles communs à chaque ligne

Les 174 copies d’origine sous Chromium à 1 280 px sont comparées aux textes générés. Pour chaque variante, contrôle de la composition, des tableaux, des totaux, de la séquence des blocs, des précisions de méthode et des rendements avec leur devise. Après modification, comparaison de la zone de texte, du presse-papiers, de l’aperçu PNG et du téléchargement sur le build à 1 280 et 375 px. Comparaison des octets avec la capture initiale. La référence comporte 114 PNG distincts pour 174 choix. Seul le titre régional EMEA doit différer. Les petites différences entre sommes des lignes affichées et total peuvent venir des arrondis réalisés après addition.

Reproduction avec npm ci, npm run build, npm run verify:factsheet-tweets et node scripts/test-coulisses-copy.mjs. Lancer npm run preview puis INDEX_TEST_BASE_URL=http://localhost:4173/shinny-potato/tweets-factsheets PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/check-coulisses.mjs. Ajouter --mobile pour le passage exhaustif à 375 px. Les scénarios de données fictives restent en mémoire.

| Indice | Angle | Composition | Variantes contrôlées | Réserves |
|---|---|---|---:|---|
| MSCI EM ex-Egypt ESG Broad CTB Select | TSMC face à l’ensemble de l’Inde | 30 novembre 2026 | 3 | Les pays affichés totalisent 99,99 % après arrondis. Aucun ajustement. Les deux lignes Samsung sont distinctes. |
| EURO STOXX 50 | La frontière de la monnaie commune | 10 décembre 2026 | 3 | Aucune réserve particulière relevée. |
| FTSE All-World | Séoul selon FTSE et MSCI | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| FTSE All-World High Dividend Yield | Le cours et le dividende anticipé | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| FTSE China 50 | Le marché vu de Hong Kong | 30 novembre 2026 | 3 | Seules cinq lignes sont fournies. |
| FTSE EM | La Corée entre deux classifications | 30 novembre 2026 | 3 | FTSE EM dans le titre, FTSE Emerging pour les rendements. |
| FTSE EPRA Nareit Developed Dividend+ | Les locataires et les seuils de rendement | 30 novembre 2026 | 3 | Règles v3.1 appliquées, résumé à 2 % écarté. |
| FTSE Global Core Infrastructure | Le seuil d’entrée et celui de sortie | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI ACWI | La place laissée aux émergents | 30 novembre 2026 | 9 | Aucune réserve particulière relevée. |
| MSCI ACWI IMI | Les petites valeurs en bas de liste | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI China | Les catégories d’actions chinoises | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI China A | Shanghai et Shenzhen | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI EM Asia Screened Select ex Thermal Coal | L’exclusion du charbon thermique | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI EM IMI | Davantage de tailles dans les mêmes marchés | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI EM ex-China | Le partage des poids après une exclusion | 30 novembre 2026 | 3 | Aucune réserve particulière relevée. |
| MSCI EM EMEA Ex-Egypt ESG Broad CTB Select | Les trois régions derrière EMEA | 30 novembre 2026 | 3 | Identité vérifiée par le code MSCI 753537 et les tableaux datés. |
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

## Vérifications du 14 décembre 2026 avant clôture

La relecture porte sur les textes copiés. Le contrôle automatique parcourt les devises, les conventions de dividendes et les scénarios de données partielles. Les conclusions peuvent être des observations ou des questions. La variante mobile exhaustive se reproduit avec le même script et l’argument `--mobile`.

### MSCI régional et mondial

- Le [catalogue MSCI 753537](https://www.msci.com/indexes/index/753537/msci-em-emea-ex-egypt-esg-broad-ctb-select-index) et la [fiche nette USD](https://www.msci.com/documents/10199/255599/msci-em-emea-ex-egypt-esg-leaders-select-issuer-capped-index-usd-net.pdf) au 30 novembre 2026 identifient le **MSCI EM EMEA Ex-Egypt ESG Broad CTB Select**. L’[autre adresse MSCI](https://www.msci.com/documents/10199/39939d5d-24c6-df4f-969c-dfdc3d076189) mène au même document. Le rapprochement porte sur le nom, le code, la date de calcul, les grandes et moyennes capitalisations émergentes de la région hors Égypte, les 127 titres, Al Rajhi à 4,50 %, l’Afrique du Sud à 28,97 % et la série nette USD de la première colonne (+22,66 %, −25,99 %, +8,80 %, +6,96 %, +31,92 % de 2021 à 2025). La somme des dix lignes affichées donne 28,86 % contre 28,88 % dans le PDF. La note géographique du PDF énumère dix pays alors que son introduction indique neuf sur dix. Aucun décompte de pays n’est repris. Le début de série du 31 mai 2013 ne prouve pas une date de lancement.
- « Emerging EMEA ESG Transition » est un libellé hérité, sans preuve qu’il soit un nom officiel équivalent. La correction est limitée à la publication, au sélecteur et aux références du format. Les données numériques, les collectes et le dessin des images restent inchangés. Le titre intégré au PNG régional change nécessairement. Les variantes d’origine et USD ont la même image, la variante EUR en a une autre.
- Le [catalogue MSCI 753835](https://www.msci.com/indexes/index/753835/msci-em-ex-egypt-esg-broad-ctb-select-index) et la [fiche mondiale nette USD](https://www.msci.com/documents/10199/255599/msci-em-ex-egypt-esg-leaders-select-issuer-capped-index-usd-net.pdf) du 30 novembre confirment 1 037 titres. La ligne TAIWAN SEMICONDUCTOR MFG (TW) vaut 15,56 %. Le tableau complet des pays donne 13,79 % à l’Inde, toutes valeurs indiennes comprises. Les pays avec le solde totalisent 99,99 %. L’écart de 1,77 point résiste aux arrondis. Sur 1 000 €, 155,60 € et 137,90 € s’arrondissent à 156 € et 138 €. Somme des dix poids affichés 36,30 %, total MSCI 36,31 %. L’indice a été lancé le 6 juillet 2023 et les performances précédentes sont rétrospectives. Les années converties suivent les [taux BCE](https://data.ecb.europa.eu/data/datasets/EXR/EXR.D.USD.EUR.SP00.A) de fin d’année du projet.
- La comparaison nécessite le même instantané daté, une répartition complète à 0,1 point près, une ligne Inde unique et explicite, l’identité exacte de TSMC, un poids compatible avec Taïwan et au moins 0,25 point d’avance sur l’Inde et le deuxième titre. À défaut, l’accroche et la conclusion reviennent à la méthode.

### Immobilier coté

La [fiche FTSE ENGD](https://research.ftserussell.com/Analytics/FactSheets/Home/DownloadSingleIssue?isManual=False&issueName=ENGD) du 30 novembre 2026 reprend la description à 2 % du [relevé du 31 août conservé le 5 octobre](../../scripts/source-snapshots/property-infrastructure-2026-10-05.json). Ce taux décrit un rendement prévisionnel à un an dans le résumé. Il ne correspond ni au rendement agrégé du 30 novembre (4,36 %), ni à une distribution garantie. Le résumé ne distingue pas entrée et maintien.

Les [Ground Rules v3.1 de mai 2026](https://www.lseg.com/content/dam/ftse-russell/en_us/documents/ground-rules/ftse-epra-nareit-dividend-plus-index-ground-rules.pdf) consultées le 14 décembre régissent la révision de septembre 2026. Sections 4.3 à 4.5, entrée à partir de 3 %, maintien à partir de 1 %, filtre de liquidité séparé, dividendes par action prévus à un an divisés par le cours à la date de référence, historique utilisé si la prévision manque. Le texte retient les règles opérationnelles. Il ne date pas un changement de seuil et n’utilise pas le résumé pour reconstruire les constituants.
