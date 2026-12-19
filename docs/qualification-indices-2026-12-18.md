# Synchronisation des compositions du 18 décembre 2026

Heure de Paris. Base de travail `a5ac121277aae9774904aa7c6d30898107ff0636`. La [PR cartes](https://github.com/madmax91310/shinny-potato/pull/1616) est ouverte à `5efacc1b770d888366ec5705bd65697d2462b1a4`. Son ancienne fusion de test `77654cc61becca55df2b0494e7dd6c61561da259` reposait sur `9d86d798b1e06d3e0ac8502c584c4b084e46278b`.

## Ce qui a réellement été publié

- Le 17, [indices](https://github.com/madmax91310/shinny-potato/actions/runs/50066801657) à 14 h 43, succès, commit `47a62714fb`. [ETF](https://github.com/madmax91310/shinny-potato/actions/runs/50072564550) à 15 h 12 et [expositions](https://github.com/madmax91310/shinny-potato/actions/runs/50078209832) à 15 h 39, tous deux en échec global malgré les commits `81e222c83e` et `a0ab13a254`. Trois passages planifiés, tentative 1. Artefacts d’observation 17121414717, 17128247649 et 17129927924.
- Le 18 à 08 h 57, [PR, tentative 1](https://github.com/madmax91310/shinny-potato/actions/runs/50252491387/job/154991009749). Collecte réussie. À 08 h 59 min 12 s le rapport refuse ex-China 16/15/15. Artefact 17206892362, 32 143 octets. `report-failures` échoue, déploiement ignoré, aucun commit. Aucun passage ultérieur des trois workflows principaux dans le relevé de 13 h 52, y compris manuel.
- À 12 h 32, [LifeStrategy](https://github.com/madmax91310/shinny-potato/actions/runs/50286570240), planifié, tentative 1, touche le registre commun sur cinq autres parts. Actualisation et publication réussies, commit `a5ac1212`, rapport final en échec. Observation 17222117307, reçu 17222971978. Aucun rattrapage ex-China dans la base.

## Preuves et limites

IE00BMG6Z448, 315592, USD, structure physique, MSCI Emerging Markets ex China Index (Net). Livre du 16 contrôlé le 17 à 15 h 56, SHA-256 `55121af44b60d1296509e79c0a9766865137224252a1e2ea0da6c10b0ddaf463`. Pas de composition embarquée. Pays et secteurs résolus du 15 contrôlés le 17, sans empreinte brute individuelle. Qualification du 15 contrôlée le 16 à 19 h 39. La réponse brute historique n’a pas été retrouvée dans les 189 entrées de l’artefact 17129927924. La cause historique reste une hypothèse.

Le 18, la requête officielle `holdings.all&asOfDate=20261216` donne `65aedf04c4539692284484917cd182a072b76856430faa17dab8871f44495f03`. Les 533 lignes sélectionnées et tout le rapprochement NAV sont identiques au registre. L’identité provient de la réponse complète du 17, SHA-256 `7f7bce722939faa2fb9f2da5b929007881ebdb2fbad8ebf9857e6b4a56cf399c`. La requête datée incluant keyFundFacts retourne HTTP 400. Aucun poids de cette preuve d’identité n’est repris.

Sur les 596 lignes du 16, 557 actions dont 24 à zéro, 25 cash (0,31755 %), une marge (0,03208 %), 12 FX (0,00002 % net), un future nul. Actions 99,65039 %, NAV 100,00004000000006 %. Aucune substitution d’identité ou exclusion de droit. ACCTON TECHNOLOGY CORP DUMMY reste sans ISIN (0,00124 %), sous le contrôle spécialisé de l’écart entre les rangs 10 et 11. Aucun pays inconnu, champ vide, tiret, Unknown ou traduction sur les lignes retenues. Une ligne sectorielle Other, INVERSIONES DE CAPITALES INCA, MX01IN4V0006, Mexique, 0,00004 %, également présente le 17 (actions 99,64998 %). Elle suffit à supprimer les deux agrégats dans l’ancien parseur. La nouvelle convention conserve ce poids en Non classé. Les deux sommes concordent avant et après sérialisation. Les plafonds de répartition (100 %) et de livre (100,5 %) restent distincts.

## Reproduction dans une copie jetable

Utiliser Python 3.12, Node avec imports JSON, Poppler et `npm ci`. Exécuter les étapes de [collecte](../.github/workflows/refresh-automated-index-sheets.yml) jusqu’à Detect partial failures, sans commit ni déploiement. Lire `failed` dans GITHUB_OUTPUT, car le script de rapport retourne lui-même 0. Contrôles ciblés et collecte facultative des sept livres dans la copie uniquement.

```sh
python -m unittest discover -s scripts -p 'test_index*.py'
python -m unittest discover -s scripts -p 'test_dca*.py'
node scripts/test-index-books.mjs
node scripts/build-index-company-compositions.mjs --report /tmp/offline.json
flock -n src/data node scripts/build-index-company-compositions.mjs --recover --apply --report /tmp/dated.json
python scripts/collect_dca_complete_holdings.py --apply --output /tmp/books.json --only IE00BMG6Z448 IE00BLNMYC90 IE0006WW1TQ4 IE00BM67HK77 IE00BM67HS53 IE00BM67HQ30 IE00BM67HV82
flock -n src/data node scripts/build-index-company-compositions.mjs --recover --apply --report /tmp/fresh.json
```

Deux copies, correctif seul et avec les 32 fichiers de la PR (5 identiques après #1617). Sur la base, six conflits DWS réels à date égale le 15 subsistent après récupération ex-China, par exemple ASML 2,20184054 % contre 2,25510267 % pour World ex-USA. Conservation intégrale et échec final. Après collecte locale des sept parts, les six livres DWS passent au 16 et ex-China au 17. Les deux rapports finaux sont sans erreur et le registre qualifié reste identique au second passage. Aucun envoi de données. Validation locale sur Node 24, GitHub utilise Node 20.

Aucun nouvel horaire, service, job ou portefeuille archivé. Le passage commun de 07 h 40 en hiver vérifie toutes les fiches et ne récupère que les livres iShares décalés susceptibles d’avancer. Zéro appel de récupération auparavant et après convergence, deux pendant l’incident reproduit (548 005 et 217 968 octets). Qualification locale 5 à 6 s avec récupération, 3 à 4 s après convergence. Douze URL en cache mémoire au maximum, délai global 90 s. Dépôt public et runners Ubuntu standard. Facturation et quotas du compte non accessibles. Aucun coût supplémentaire identifié, facture non vérifiée.

## Comparaison des 56 identifiants

Dates financières de 2026. La colonne des trois dates concerne le proxy même si le chemin natif prime. Sur 32 proxies, 17 écarts bruts et deux entrées absentes du registre de base (STOXX 600 et World Islamic), soit 19 écarts après résolution. Sept chemins natifs, 37 compositions admises, 19 non admises. Les dates conservées dans le registre ne valent pas admission à l’affichage. Les approximations ETF restent signalées.

| Fiche | Source prioritaire | Livre · pays · secteurs | Qualifiée avant | Après reprise datée | Après collecte des 7 parts | Décision sur la base |
|---|---|---|---|---|---|---|
| acwi | State Street | 16/12 · 16/12 · 16/12 | 15/12 | 16/12 | 16/12 | couverte |
| acwi-imi | State Street | 16/12 · 16/12 · 16/12 | 15/12 | 16/12 | 16/12 | couverte |
| cac40 | table indice | — | 15/12 | 16/12 | 16/12 | couverte |
| dax | table indice | — | 15/12 | 16/12 | 16/12 | couverte |
| dow-jones | table indice | — | 15/12 | 16/12 | 16/12 | couverte |
| em-esg | — | — | — | — | — | non admise |
| em-standard | natif LU1681045370 | 16/12 · 16/12 · 16/12 | 30/10 | 02/11 | 02/11 | couverte |
| eurostoxx50 | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| ftse-all-world | Vanguard externe | 30/11 · 30/11 · 30/11 | 30/11 | 30/11 | 30/11 | couverte |
| ftse-all-world-high-dividend-yield | Vanguard externe | 30/11 · 30/11 · 30/11 | 30/11 | 30/11 | 30/11 | couverte |
| ftse-china-50 | — | — | — | — | — | non admise |
| ftse-em | Vanguard externe | 30/11 · 30/11 · 30/11 | 30/11 | 30/11 | 30/11 | couverte |
| ftse-epra-nareit-developed-dividend-plus | iShares intégré | 16/12 · 16/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| ftse-global-core-infrastructure | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-china | — | — | — | — | — | non admise |
| msci-china-a | — | — | — | — | — | non admise |
| msci-em-asia-screened | — | — | — | — | — | non admise |
| msci-em-emea-esg | — | — | — | — | — | non admise |
| msci-em-ex-china | iShares daté | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 17/12 | récupération datée |
| msci-em-imi | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-em-latin-america | — | — | — | — | — | non admise |
| msci-em-latin-america-selection | — | — | — | — | — | non admise |
| msci-india | iShares intégré | 16/12 · 16/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-japan-imi | iShares intégré | 16/12 · 16/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-korea | panier | — | 16/12 | 17/12 | 17/12 | couverte |
| msci-usa | — | — | — | — | — | non admise |
| msci-world-communication-services | — | — | — | — | — | non admise |
| msci-world-consumer-discretionary | — | — | — | — | — | non admise |
| msci-world-consumer-staples | — | — | — | — | — | non admise |
| msci-world-energy | — | — | — | — | — | non admise |
| msci-world-enhanced-value | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-world-financials | — | — | — | — | — | non admise |
| msci-world-growth | — | — | — | — | — | non admise |
| msci-world-health-care | DWS | 15/12 · 15/12 · 15/12 | 15/12 | 15/12 | 16/12 | conflit, attendre DWS |
| msci-world-high-dividend-yield-advanced-select | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-world-industrials | DWS | 15/12 · 15/12 · 15/12 | 15/12 | 15/12 | 16/12 | conflit, attendre DWS |
| msci-world-materials | DWS | 15/12 · 15/12 · 15/12 | 15/12 | 15/12 | 16/12 | conflit, attendre DWS |
| msci-world-minimum-volatility-usd | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-world-momentum | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-world-sector-neutral-quality | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| msci-world-utilities | DWS | 15/12 · 15/12 · 15/12 | 15/12 | 15/12 | 16/12 | conflit, attendre DWS |
| mscieurope | natif FR0013412038 | 16/12 · 15/12 · 15/12 | 30/10 | 02/11 | 02/11 | couverte |
| nasdaq-pea | natif FR0011871110 | 16/12 · 16/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| nikkei225 | — | — | — | — | — | non admise |
| russell-1000 | — | — | — | — | — | non admise |
| russell-2000 | natif LU1681038672 | 16/12 · 16/12 · 16/12 | 10/12 | 10/12 | 10/12 | couverte |
| sp-euro-dividend-aristocrats | — | — | 03/12 | 03/12 | 03/12 | non admise |
| sp-global-dividend-aristocrats | — | — | — | — | — | non admise |
| sp500-equal-weight | DWS | 15/12 · 15/12 · 15/12 | 15/12 | 15/12 | 16/12 | conflit, attendre DWS |
| sp500-pea | iShares intégré | 16/12 · 16/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| stoxx600 | natif FR0011550193 | 16/12 · 15/12 · 15/12 | 04/12 | 07/12 | 07/12 | couverte |
| topix | natif FR0013411980 | — | 30/10 | 30/10 | 30/10 | couverte |
| world | natif FR001400U5Q4 | 16/12 · 15/12 · 15/12 | 30/10 | 02/11 | 02/11 | couverte |
| world-ex-usa | DWS | 15/12 · 15/12 · 15/12 | 15/12 | 15/12 | 16/12 | conflit, attendre DWS |
| world-islamic | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
| world-small-cap | iShares intégré | 16/12 · 15/12 · 15/12 | 15/12 | 16/12 | 16/12 | couverte |
