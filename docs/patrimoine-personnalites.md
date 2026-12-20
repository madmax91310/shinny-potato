# Le patrimoine des personnalités

Relecture du 20 décembre 2026. **5 fiches sur 20**, uniquement des participations cotées. L’entrée Pédagogie ouvre `/patrimoine-personnalites`. Aucune date du calendrier éditorial ne change. Les trois [démonstrations historiques](patrimoine-galerie/index.html) restent isolées dans la documentation et les tests. La fiche de production n’importe aucune identité de démonstration.

## Participations vérifiées

Les liens du nom et du cours ouvrent respectivement le Form 4 et le supplément 424B2 déposé par Morgan Stanley. La colonne 5 du tableau I donne le solde d’actions ordinaires après la dernière opération citée. La colonne 6 indique la détention directe (D) ou indirecte (I). Pour le cours, rechercher « closing level of the … Stock » ou « closing price of the AMZN Stock » dans la section historique du sous-jacent. Les deux dates de référence doivent coïncider.

| Titulaire et émetteur | Date | Ligne | Actions | Clôture USD | Valeur du bloc USD | Galerie |
|---|---|---|---:|---:|---:|---|
| [Jeff Bezos](https://www.sec.gov/Archives/edgar/data/1018724/000101872425000082/wk-form4_1753475233.xml) · Amazon | 24/07/2025 | 6 · D | 883 779 901 | [232,23](https://www.sec.gov/Archives/edgar/data/895421/000183988225040556/ms9478_424b2-22357.htm) | 205 240 206 409,23 | [Texte et alternative](patrimoine-sec/AMZN.txt) · [PNG](patrimoine-sec/AMZN.png) |
| [Jensen Huang](https://www.sec.gov/Archives/edgar/data/1045810/000119764925000025/wk-form4_1755550763.xml) · Nvidia | 15/08/2025 | 8 · D | 72 848 225 | [180,45](https://www.sec.gov/Archives/edgar/data/895421/000183988225045602/ms9772_424b2-25233.htm) | 13 145 462 201,25 | [Texte et alternative](patrimoine-sec/NVDA.txt) · [PNG](patrimoine-sec/NVDA.png) |
| [Marc Benioff](https://www.sec.gov/Archives/edgar/data/1108524/000112760225020596/form4.xml) · Salesforce | 15/08/2025 | 8 · D | 11 911 571 | [242,44](https://www.sec.gov/Archives/edgar/data/895421/000183988225045642/ms9807_424b2-25260.htm) | 2 887 841 273,24 | [Texte et alternative](patrimoine-sec/CRM.txt) · [PNG](patrimoine-sec/CRM.png) |
| [Reed Hastings](https://www.sec.gov/Archives/edgar/data/1065280/000106528025000325/wk-form4_1754353085.xml) · Netflix | 01/08/2025 | 23 · D | 394 | [1 158,6](https://www.sec.gov/Archives/edgar/data/895421/000183988225043274/ms9706_424b2-23720.htm) | 456 488,4 | [Texte et alternative](patrimoine-sec/NFLX.txt) · [PNG](patrimoine-sec/NFLX.png) |
| [Elon Musk](https://www.sec.gov/Archives/edgar/data/1318605/000110465925089693/tm2526050-1_4seq1.xml) · Tesla | 12/09/2025 | 25 · I | 413 362 808 | [395,94](https://www.sec.gov/Archives/edgar/data/895421/000183988225050945/ms10350_424b2-28582.htm) | 163 666 870 199,52 | [Texte et alternative](patrimoine-sec/TSLA.txt) · [PNG](patrimoine-sec/TSLA.png) |

Les [observations](../src/pages/patrimoine-personnalites/positions.json) contiennent les dates de dépôt, la consultation, les identifiants SEC et les empreintes des dix pièces. La [SEC autorise la réutilisation des dépôts publics EDGAR](https://www.sec.gov/about/webmaster-frequently-asked-questions) sans échéance indiquée sur cette page. Attribution SEC, Morgan Stanley et liens directs. Aucun portrait ni copie du document brut. La recherche de formulaires 4/A dans EDGAR par CIK du déclarant depuis la date retenue jusqu’au 20 décembre 2026 n’a renvoyé aucun résultat pour ces cinq dossiers. Revérifier les rectifications avant emploi.

La valorisation multiplie la quantité par le cours en cents entiers, à la date historique, sans conversion. Elle exclut les dérivés, les droits de vote, les actions détenues via d’autres structures, le produit des cessions et les dettes personnelles. Aucun pourcentage du capital n’est déduit. Pour Reed Hastings, le bloc se limite aux 394 actions en direct à cette date, sans appliquer de division ultérieure. Pour Elon Musk, la note 2 indique qu’il administre le trust révocable. La valeur se rapporte au bloc du trust, sans attribution économique personnelle.

Contrôles supplémentaires du cours par consultation distincte dans EDGAR, selon les pièces trouvées. [Amazon](https://www.sec.gov/Archives/edgar/data/927971/000121465925010972/y725251424b2.htm), [Nvidia](https://www.sec.gov/Archives/edgar/data/895421/000183988225045628/ms9739_424b2-25296.htm), [Salesforce](https://www.sec.gov/Archives/edgar/data/19617/000183988225045462/jpm_424b2-25225.htm), [Tesla](https://www.sec.gov/Archives/edgar/data/9631/000183988225050886/bns_424b2-28466.htm). Pour Netflix la recherche par montant retrouve le même dépôt. Les valeurs hypothétiques et les prix moyens des transactions du Form 4 ne servent jamais de clôtures.

## Dossiers exclus

**Responsables politiques, 0/10.** Le [portail HATVP](https://www.hatvp.fr/open-data/), la consultation nominative et les deux ressources répondent HTTP 503 avec la même page HTML de maintenance (1 155 877 octets). [L’index CSV](https://www.data.gouv.fr/api/1/datasets/r/8583f5c6-5665-473b-9d3e-1d54bbc88a4a) inventorie les dépôts. [Le XML](https://www.data.gouv.fr/api/1/datasets/r/247995fb-3b98-48fd-95a4-2607c8a1de74) doit en fournir le contenu publiable. Les deux redirections aboutissent à www.hatvp.fr, respectivement /livraison/opendata/liste.csv et /livraison/merge/declarations.xml. Seules les métadonnées data.gouv.fr sont accessibles. Les essais de consultation pour Emmanuel Macron puis d’autres candidats dont Élisabeth Borne, Gabriel Attal et Bruno Le Maire aboutissent à cette maintenance, sans validation de leur fiche.

Pour Emmanuel Macron, les décisions du Conseil constitutionnel [2017](https://www.conseil-constitutionnel.fr/decision/2017/2017165PDR.htm) et [2022](https://www.conseil-constitutionnel.fr/decision/2022/2022187PDR.htm) établissent les candidatures, sans bilan chiffré. Légifrance renvoie un défi HTML 403 sur les recherches de secours du Journal officiel ([2017](https://www.legifrance.gouv.fr/jorf/jo/2017/03/19/0067), [2021](https://www.legifrance.gouv.fr/jorf/jo/2021/12/09/0286), [2022](https://www.legifrance.gouv.fr/jorf/jo/2022/03/08/0056)). L’[archive DILA](https://echanges.dila.gouv.fr/OPENDATA/JORF/) accessible propose un fonds global de 1,6 Go et des mises à jour récentes. Pas de collecte massive. Aucun jalon, y compris le dernier disponible, n’a pu être daté et chiffré de manière sûre. Aucun calcul de SCI ou de variation. Une déclaration d’intérêts ou consultable en préfecture ne convient pas. Contrôler à la main la durée de diffusion et les droits de chaque déclaration avant toute saisie.

**Célébrités et fortunes familiales, 0/5.** Les [conditions Forbes](https://www.forbes.com/terms-and-conditions/) restreignent la republication malgré une [fiche familiale accessible](https://www.forbes.com/profile/bernard-arnault/). [Bloomberg](https://www.bloomberg.com/billionaires/) répond 403 et l’accès à [Challenges](https://www.challenges.fr/classements/fortune/) échoue dans cet environnement. Aucune paire de sources indépendantes avec méthode, périmètre et droits de diffusion confirmés. Ce constat est limité aux pistes contrôlées. Ni des revenus ni un portefeuille de fonds ne permettent de compléter ces catégories.

## Contrôles et reprise

Depuis la racine, Node 24, Python 3.11+, curl, Linux et Chromium.

```sh
npm ci
node scripts/test-patrimoine.mjs
python3 -m unittest discover -s scripts -p 'test_patrimoine*.py'
npm run audit:data-catalog
npm run audit:data-provenance
npm run lint
npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/playwright-cobalt-home.mjs
# Deux terminaux
node_modules/.bin/vite preview --port 5181
GALLERY=/tmp/patrimoine node scripts/playwright-patrimoine.mjs
```

Ouvrir /tmp/patrimoine/index.html hors ligne. Les images 360 et 390 donnent accès aux captures de l’outil. Le navigateur compare le téléchargement à l’aperçu et vérifie le presse-papiers. Seul le marquage explicite alimente l’historique. La SCI fictive des tests donne (500 000 − 200 000) × 20 % = 60 000 €. Une dette soldée à zéro ne modifie pas le net.

## Veille locale manuelle

- `python3 scripts/patrimoine_watch.py` interroge la fiche de métadonnées HATVP et teste l’accessibilité du XML par HEAD. La file de contrôle identifie la version courante par empreinte. Un HEAD ne qualifie jamais de montant. Les deux passages ont signalé XML indisponible (code 1, 2,655 et 2,055 s). La version du 2 décembre est celle du catalogue. Cache de 688 octets.
- `python3 scripts/patrimoine_sec.py` vérifie les dix pièces en mémoire, type, contenu, identifiant, date, quantité, cours et empreinte. Deux passages à 10,646 et 10,424 s, aucune anomalie, même cache de 185 octets. Un appel à la fois avec 600 ms de pause, sous la limite SEC de 10 requêtes par seconde. Relance manuelle après panne. Aucune modification du catalogue par ces scripts.

Fichiers locaux sous ~/.cache/ep-libre/patrimoine (ou PATRIMOINE_CACHE), verrou partagé, remplacement atomique et aucune réécriture à résultat identique. Un seul état par contrôle. En cas d’alerte, consulter hatvp.json et revue-sec.json, suspendre toute réutilisation des pièces concernées, vérifier les nouvelles versions et rectifications, retirer les dossiers révoqués avant reconstruction. La veille locale ne peut pas désactiver à distance un export d’un site statique. La saisie, l’approbation et le retrait des observations SEC restent manuels. Les dates affichées restent celles des pièces validées. Pour revenir en arrière, rétablir uniquement les fichiers du module après contrôle des droits.

Aucun nouvel abonnement, serveur, workflow ni cron installé. Contrôle conseillé chaque semaine et avant réutilisation. Dépôt public, CI existante, aucun runner supplémentaire configuré. Aucun achat ni service facturé engagé. Pas de garantie sur les coûts généraux de l’infrastructure ou les quotas du fournisseur.
