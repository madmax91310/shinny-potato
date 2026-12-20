# Le patrimoine des personnalités

Relecture du 20 décembre 2026. **20 fiches dont 5 françaises** dans Pédagogie, route `/patrimoine-personnalites`. Les [démonstrations historiques](patrimoine-galerie/index.html) restent isolées dans la documentation et les tests. Les liens PNG ouvrent les téléchargements de la version compilée. Les fichiers texte contiennent le tweet et son alternative.

## Cinq participations françaises historiques

Les [observations](../src/pages/patrimoine-personnalites/france.json) conservent les rubriques, dates de dépôt, dates de référence et empreintes SHA-256. Les documents publics EDGAR sont [réutilisables selon la SEC](https://www.sec.gov/about/webmaster-frequently-asked-questions). Seuls des faits sont repris dans les fiches, textes et visuels originaux, sans portrait. Le pays désigne le groupe actionnaire. La fraction porte sur les actions ordinaires émises, y compris les actions propres. Diviser la quantité du bloc par le total puis multiplier par 100 et arrondir au centième. Aucune devise ne s’applique. Aucun cours de clôture réutilisable n’a été validé pour ces couples titre/date. Aucune valeur monétaire, quote-part individuelle, dette, SCI ou somme des étages de contrôle n’en est déduite.

| Détenteur ou famille | Société | Référence | Actions du bloc / total | Part | Relecture |
|---|---|---|---:|---:|---|
| [Famille Niel](https://www.sec.gov/Archives/edgar/data/912958/000162828026020831/tigo-20251231.htm) | Millicom | 2025-12-31 | 70 470 018 / 169 000 000 | 41,70 % | [Texte](patrimoine-france/FR-NIEL.txt) · [PNG](patrimoine-france/FR-NIEL.png) |
| [Établissements Peugeot Frères](https://www.sec.gov/Archives/edgar/data/1605484/000160548426000021/stellantis-20251231.htm) | Stellantis | 2026-02-25 | 224 228 121 / 2 903 716 295 | 7,72 % | [Texte](patrimoine-france/FR-PEUGEOT.txt) · [PNG](patrimoine-france/FR-PEUGEOT.png) |
| [Groupe Arnault](https://www.sec.gov/Archives/edgar/data/824046/000095010303001457/jun0303_20f.htm) | LVMH | 2003-06-01 | 234 217 590 / 489 937 410 | 47,81 % | [Texte](patrimoine-france/FR-ARNAULT.txt) · [PNG](patrimoine-france/FR-ARNAULT.png) |
| [Famille Bettencourt](https://www.sec.gov/Archives/edgar/data/1121404/000095012304011645/y03060exv99w3.htm) | L’Oréal | 2004-09-30 | 185 661 879 / 676 062 160 | 27,46 % | [Texte](patrimoine-france/FR-BETTENCOURT.txt) · [PNG](patrimoine-france/FR-BETTENCOURT.png) |
| [Famille Dassault](https://www.sec.gov/Archives/edgar/data/1016118/000104746908004103/a2184159z20-f.htm) | Dassault Systèmes | 2008-02-29 | 51 887 334 / 117 645 813 | 44,10 % | [Texte](patrimoine-france/FR-DASSAULT.txt) · [PNG](patrimoine-france/FR-DASSAULT.png) |

- Millicom · 20-F, Shareholder protection et Share capital. Atlas Investissement, via Iliad Holding et Maya. Les 42,2 % de droits de vote excluent 1 906 226 actions propres. Les achats futurs sont exclus.
- Stellantis · 20-F, Shareholders, note 3 et Share Capital. Via Peugeot Invest et Peugeot 1810. Les actions spéciales de vote de classe A sont exclues des deux termes du calcul.
- LVMH · 20-F, rubrique 7, Major Shareholders, p. 79 et suivantes. Le groupe réunit détentions directes et indirectes, dont Financière Jean Goujon et Financière Agache. Les droits de vote atteignaient 64,43 %.
- Sanofi-Aventis · Offre Hoechst, annexe 99.3, section 6, p. 6. Le document signé le 30/09/2004 décrit les avoirs des actionnaires familiaux, Téthys comprise, sans autre date de mesure. Les droits de vote représentaient 28,57 %. Nestlé est exclu.
- Dassault Systèmes · 20-F, rubrique 7, Major Shareholders. Le Groupe Industriel Marcel Dassault (GIMD), détenu intégralement par la famille, disposait de 46,41 % des droits de vote.

## Dix déclarations de candidature

Le Tribunal Superior Eleitoral du Brésil publie ses jeux sous licence Creative Commons Attribution, sans échéance particulière indiquée. Chaque texte cite le TSE, la licence et le jeu du scrutin. Extraction limitée aux deux tables nationales BR dans chaque paire d’archives. Les lignes du fichier des candidats ont été rapprochées par SQ_CANDIDATO, fonction PRESIDENTE, NR_TURNO 1, candidature APTO. Le contrôle a exclu les candidatures à la vice-présidence et les autres millésimes des mêmes personnes. Aucune copie brute, adresse, coordonnée, donnée de conjoint ou description de bien n’est conservée.

Dans [les observations](../src/pages/patrimoine-personnalites/declarations.json), le suffixe numérique après BR est la clé publique du dossier. Les valeurs en centavos suivent NR_ORDEM_BEM_CANDIDATO, sans doublon. Le montant additionne VR_BEM_CANDIDATO des lignes du candidat dans bem_candidato_AAAA_BR.csv. La date indiquée est le premier tour de l’élection de référence. Ni la date de valorisation de chaque bien ni celle de la publication initiale ne sont établies. DT_GERACAO date l’extrait public et DT_ULT_ATUAL_BEM_CANDIDATO sa dernière mise à jour par ligne. Aucune extrapolation à aujourd’hui, réallocation au conjoint ou déduction de passifs. Les créances sont des biens déclarés. Aucune valeur immobilière sous-jacente ajoutée à des parts.

- [TSE 2022 · CC BY](https://dadosabertos.tse.jus.br/dataset/candidatos-2022) · [Candidats](https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2022.zip) · [Biens](https://cdn.tse.jus.br/estatistica/sead/odsele/bem_candidato/bem_candidato_2022.zip)
- [TSE 2018 · CC BY](https://dadosabertos.tse.jus.br/dataset/candidatos-2018) · [Candidats](https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2018.zip) · [Biens](https://cdn.tse.jus.br/estatistica/sead/odsele/bem_candidato/bem_candidato_2018.zip)
- [TSE 2014 · CC BY](https://dadosabertos.tse.jus.br/dataset/candidatos-2014) · [Candidats](https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2014.zip) · [Biens](https://cdn.tse.jus.br/estatistica/sead/odsele/bem_candidato/bem_candidato_2014.zip)

| Nom | Premier tour | Extrait des biens | Lignes | Total brut BRL | Relecture |
|---|---|---|---:|---:|---|
| Luiz Inácio Lula da Silva | 02/10/2022 | 20/12/2026 | 23 | 7 423 725,78 | [Texte](patrimoine-tse/BR280001607829.txt) · [PNG](patrimoine-tse/BR280001607829.png) |
| Ciro Gomes | 02/10/2022 | 20/12/2026 | 17 | 3 039 761,97 | [Texte](patrimoine-tse/BR280001612393.txt) · [PNG](patrimoine-tse/BR280001612393.png) |
| Jair Bolsonaro | 02/10/2022 | 20/12/2026 | 13 | 2 317 554,73 | [Texte](patrimoine-tse/BR280001618036.txt) · [PNG](patrimoine-tse/BR280001618036.png) |
| Simone Tebet | 02/10/2022 | 20/12/2026 | 14 | 2 323 735,38 | [Texte](patrimoine-tse/BR280001607833.txt) · [PNG](patrimoine-tse/BR280001607833.png) |
| Fernando Haddad | 07/10/2018 | 13/11/2024 | 4 | 428 451,09 | [Texte](patrimoine-tse/BR280000629808.txt) · [PNG](patrimoine-tse/BR280000629808.png) |
| Geraldo Alckmin | 07/10/2018 | 13/11/2024 | 16 | 1 379 131,70 | [Texte](patrimoine-tse/BR280000602477.txt) · [PNG](patrimoine-tse/BR280000602477.png) |
| Marina Silva | 07/10/2018 | 13/11/2024 | 6 | 118 835,13 | [Texte](patrimoine-tse/BR280000622171.txt) · [PNG](patrimoine-tse/BR280000622171.png) |
| Henrique Meirelles | 07/10/2018 | 13/11/2024 | 16 | 377 496 700,70 | [Texte](patrimoine-tse/BR280000622281.txt) · [PNG](patrimoine-tse/BR280000622281.png) |
| Aécio Neves | 05/10/2014 | 23/06/2021 | 23 | 2 503 521,81 | [Texte](patrimoine-tse/BR280000000085.txt) · [PNG](patrimoine-tse/BR280000000085.png) |
| Dilma Rousseff | 05/10/2014 | 23/06/2021 | 14 | 1 750 695,64 | [Texte](patrimoine-tse/BR280000000083.txt) · [PNG](patrimoine-tse/BR280000000083.png) |

## Cinq blocs d’actions ordinaires

Le nom ouvre le Form 4, le cours ouvre le 424B2 Morgan Stanley. Dans la rubrique historique du sous-jacent, lire « closing level of the … Stock » ou « closing price of the AMZN Stock ». Pour le tableau I du Form 4, la colonne 4 est le prix de transaction, la colonne 5 le solde et la colonne 6 la forme de détention. Les lignes de détention distinctes précisent les blocs indirects en fin de déclaration. Le volume de la dernière opération est indiqué uniquement pour contrôler le rapprochement. Les lignes successives ne sont jamais additionnées.

| Nom et émetteur | Date | Dernier mouvement | Solde après mouvement | Bloc retenu | Clôture USD | Valeur USD | Relecture |
|---|---|---:|---:|---:|---:|---:|---|
| [Jeff Bezos](https://www.sec.gov/Archives/edgar/data/1018724/000101872425000082/wk-form4_1753475233.xml) · Amazon | 24/07/2025 | 145443 | 883779901 | 883779901 | [232,23](https://www.sec.gov/Archives/edgar/data/895421/000183988225040556/ms9478_424b2-22357.htm) | 205 240 206 409,23 | [Texte](patrimoine-sec/AMZN.txt) · [PNG](patrimoine-sec/AMZN.png) |
| [Jensen Huang](https://www.sec.gov/Archives/edgar/data/1045810/000119764925000025/wk-form4_1755550763.xml) · Nvidia | 15/08/2025 | 1950 | 72848225 | 582503470 | [180,45](https://www.sec.gov/Archives/edgar/data/895421/000183988225045602/ms9772_424b2-25233.htm) | 105 112 751 161,50 | [Texte](patrimoine-sec/NVDA.txt) · [PNG](patrimoine-sec/NVDA.png) |
| [Marc Benioff](https://www.sec.gov/Archives/edgar/data/1108524/000112760225020596/form4.xml) · Salesforce | 15/08/2025 | 81 | 11911571 | 11911571 | [242,44](https://www.sec.gov/Archives/edgar/data/895421/000183988225045642/ms9807_424b2-25260.htm) | 2 887 841 273,24 | [Texte](patrimoine-sec/CRM.txt) · [PNG](patrimoine-sec/CRM.png) |
| [Reed Hastings](https://www.sec.gov/Archives/edgar/data/1065280/000106528025000325/wk-form4_1754353085.xml) · Netflix | 01/08/2025 | 100 | 394 | 2154241 | [1 158,60](https://www.sec.gov/Archives/edgar/data/895421/000183988225043274/ms9706_424b2-23720.htm) | 2 495 903 622,60 | [Texte](patrimoine-sec/NFLX.txt) · [PNG](patrimoine-sec/NFLX.png) |
| [Elon Musk](https://www.sec.gov/Archives/edgar/data/1318605/000110465925089693/tm2526050-1_4seq1.xml) · Tesla | 12/09/2025 | 17536 | 413362808 | 413362808 | [395,94](https://www.sec.gov/Archives/edgar/data/895421/000183988225050945/ms10350_424b2-28582.htm) | 163 666 870 199,52 | [Texte](patrimoine-sec/TSLA.txt) · [PNG](patrimoine-sec/TSLA.png) |

- Amazon, opération 6, D. Le bloc direct est le solde après cession.
- Nvidia, opération 8, D. L’ancien montant de 13 145 462 201,25 USD correspond aux seules 72 848 225 actions directes. La fiche retient désormais la première ligne de détention indirecte, note 10, un trust coadministré. Aucune addition des autres trusts. Le [fractionnement par dix de juin 2024](https://www.sec.gov/Archives/edgar/data/1045810/000104581025000023/nvda-20250126.htm) précède les deux observations.
- Salesforce, opération 8, D. La note 2 autorise une détention en nom propre ou via le trust révocable. La ventilation est inconnue. Les deux autres lignes indirectes sont exclues.
- Netflix, opération 23, D. Les 394 titres à 456 488,40 USD étaient un solde direct réel mais partiel. La première ligne de détention indirecte, note 22, décrit le trust familial. Le [fractionnement par dix du 14 novembre 2025](https://www.sec.gov/Archives/edgar/data/1065280/000106528026000034/nflx-20251231.htm) est postérieur au 1er août. Les cours et quantités de ce dossier sont antérieurs au fractionnement.
- Tesla, opération 25, I. Le trust révocable est identifié en note 2. La ligne directe distincte de 96 millions de titres n’est pas incluse. Aucune part personnelle n’est attribuée à l’administrateur d’un trust.

Les [observations](../src/pages/patrimoine-personnalites/positions.json) contiennent les dates de dépôt, la consultation, les identifiants SEC et les empreintes des dix pièces. La [SEC autorise la réutilisation des dépôts publics EDGAR](https://www.sec.gov/about/webmaster-frequently-asked-questions) sans échéance indiquée sur cette page. Attribution SEC, Morgan Stanley et liens directs. Aucun portrait ni copie du document brut. La recherche de formulaires 4/A dans EDGAR par CIK du déclarant depuis la date retenue jusqu’au 20 décembre 2026 n’a renvoyé aucun résultat pour ces cinq dossiers. Revérifier les rectifications avant emploi.

La valorisation multiplie la quantité par le cours en cents entiers, à la date historique, sans conversion. Elle exclut les dérivés, les droits de vote, les actions hors du bloc retenu, le produit des cessions et les dettes personnelles. Aucun pourcentage du capital n’est déduit. Pour Elon Musk, la note 2 indique qu’il administre le trust révocable. La valeur se rapporte au bloc du trust, sans attribution économique personnelle.

Contrôles supplémentaires du cours par consultation distincte dans EDGAR, selon les pièces trouvées. [Amazon](https://www.sec.gov/Archives/edgar/data/927971/000121465925010972/y725251424b2.htm), [Nvidia](https://www.sec.gov/Archives/edgar/data/895421/000183988225045628/ms9739_424b2-25296.htm), [Salesforce](https://www.sec.gov/Archives/edgar/data/19617/000183988225045462/jpm_424b2-25225.htm), [Tesla](https://www.sec.gov/Archives/edgar/data/9631/000183988225050886/bns_424b2-28466.htm). Pour Netflix la recherche par montant retrouve le même dépôt. Les valeurs hypothétiques et les prix moyens des transactions du Form 4 ne servent jamais de clôtures.

## Dossiers exclus

**Politique française.** Même réponse pour les douze candidatures de 2022, notamment Emmanuel Macron, Marine Le Pen, Jean-Luc Mélenchon, Valérie Pécresse, Éric Zemmour, Yannick Jadot, Anne Hidalgo, Fabien Roussel et Nicolas Dupont-Aignan. Le [portail HATVP](https://www.hatvp.fr/open-data/), la consultation nominative et les deux ressources répondent HTTP 503 avec la même page HTML de maintenance (1 155 877 octets). [L’index CSV](https://www.data.gouv.fr/api/1/datasets/r/8583f5c6-5665-473b-9d3e-1d54bbc88a4a) inventorie les dépôts. [Le XML](https://www.data.gouv.fr/api/1/datasets/r/247995fb-3b98-48fd-95a4-2607c8a1de74) doit en fournir le contenu publiable. Les deux redirections aboutissent à www.hatvp.fr, respectivement /livraison/opendata/liste.csv et /livraison/merge/declarations.xml. Seules les métadonnées data.gouv.fr sont accessibles. Les essais de consultation pour Emmanuel Macron puis pour des membres et anciens membres du gouvernement dont Élisabeth Borne, Gabriel Attal et Bruno Le Maire aboutissent à cette maintenance, sans validation de leur fiche.

Pour Emmanuel Macron, les décisions du Conseil constitutionnel [2017](https://www.conseil-constitutionnel.fr/decision/2017/2017165PDR.htm) et [2022](https://www.conseil-constitutionnel.fr/decision/2022/2022187PDR.htm) établissent les candidatures, sans bilan chiffré. Les archives du Conseil [2017](https://presidentielle2017.conseil-constitutionnel.fr/tout-savoir/candidatures/contient-declaration-de-patrimoine-dun-candidat/) et [2022](https://presidentielle2022.conseil-constitutionnel.fr/les-candidats/etre-candidat/qui-rend-publique-la-declaration-de-patrimoine-d-un-candidat.html) décrivent les formalités. Le Conseil confirme une publication le 8 mars 2022 sur le site HATVP, sans fournir les montants. Légifrance renvoie un défi HTML 403 sur les recherches de secours du Journal officiel ([2017](https://www.legifrance.gouv.fr/jorf/jo/2017/03/19/0067), [2021](https://www.legifrance.gouv.fr/jorf/jo/2021/12/09/0286), [2022](https://www.legifrance.gouv.fr/jorf/jo/2022/03/08/0056)). L’[archive DILA](https://echanges.dila.gouv.fr/OPENDATA/JORF/) accessible propose un fonds global de 1,6 Go et des mises à jour récentes. Pas de collecte massive. Aucun jalon, y compris le dernier disponible, n’a pu être daté et chiffré de manière sûre. Aucun calcul de SCI ou de variation. Une déclaration d’intérêts ou consultable en préfecture ne convient pas. Contrôler à la main la durée de diffusion et les droits de chaque déclaration avant toute saisie.

**Autres actionnaires.** Les portails de [Kering](https://www.kering.com/fr/finance/), [Hermès](https://finance.hermes.com/), [Bouygues](https://www.bouygues.com/presentation-investisseurs/), [JCDecaux](https://www.jcdecaux.com/fr/investisseurs) et de la [BDIF](https://bdif.amf-france.org/) sont accessibles. Les recherches complémentaires dans EDGAR sur Pinault, Hermès, Bouygues et Decaux n’ont pas permis de valider ensemble la chaîne de détention, le tableau daté et les conditions de réutilisation pour ces quatre dossiers. Le contrôle familial d’une holding ne suffit pas à attribuer ses titres à une personne.

**Estimations globales.** Pour [Kylian Mbappé](https://www.forbes.com/profile/kylian-mbappe/) et [David Guetta](https://www.forbes.com/profile/david-guetta/), les revenus ne suffisent pas à établir un patrimoine et les droits de republication ne sont pas acquis. Les [conditions Forbes](https://www.forbes.com/terms-and-conditions/) restreignent la republication malgré une [fiche familiale accessible](https://www.forbes.com/profile/bernard-arnault/). [Bloomberg](https://www.bloomberg.com/billionaires/) répond 403 et l’accès à [Challenges](https://www.challenges.fr/classements/fortune/) échoue dans cet environnement. Aucune paire de sources indépendantes avec méthode, périmètre et droits de diffusion confirmés. [Hurun 2025](https://www.hurun.net/en-US/Info/Detail?num=2QJ1CKW4OBC4) donne un instantané au 15 janvier. Les mentions de Taylor Swift, Rihanna, Jay-Z et Paul McCartney dans le communiqué ne suffisent pas à chiffrer leurs fortunes. Les périmètres et droits restent à établir pour Bernard Arnault, Françoise Bettencourt Meyers, François Pinault et Alice Walton. Les [conditions du Sunday Times](https://www.thetimes.com/static/terms-and-conditions/) limitent aussi la réutilisation. Wikidata ne constitue pas un recoupement indépendant lorsqu’il renvoie au même classement. Ce constat est limité aux pistes contrôlées. Ni des revenus ni un portefeuille de fonds ne permettent de compléter ces catégories.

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

Ouvrir /tmp/patrimoine/index.html hors ligne. Les images 320, 360 et 390 donnent accès aux captures de l’outil. Le navigateur compare le téléchargement à l’aperçu et vérifie le presse-papiers. Seul le marquage explicite alimente l’historique. La SCI fictive des tests donne (500 000 − 200 000) × 20 % = 60 000 €. Une dette soldée à zéro ne modifie pas le net.

## Veille locale manuelle

- `python3 scripts/patrimoine_watch.py` interroge la fiche de métadonnées HATVP et teste l’accessibilité du XML par HEAD. La file de contrôle identifie la version courante par empreinte. Un HEAD ne qualifie jamais de montant. Les deux passages ont signalé XML indisponible (code 1). La version du 2 décembre est celle du catalogue. Cache de 688 octets.
- `python3 scripts/patrimoine_sec.py` vérifie les dix pièces en mémoire, type, contenu, identifiant, date, quantité, cours et empreinte. Cinq requêtes supplémentaires aux index des déclarants permettent de signaler le dernier Form 4 et le dernier 4/A plus récents pour revue humaine. Le déclarant peut avoir d’autres mandats, toujours vérifier la société. Le même script compare aussi les empreintes des cinq rapports sur les groupes français. Revoir manuellement chaque rubrique, le détenteur, la date et les deux quantités avant toute évolution. Deux passages identiques pour les quinze pièces, aucune alerte. Les cinq index indiquent des dépôts ultérieurs qui ne remplacent pas les positions historiques. Un appel à la fois avec 600 ms de pause, sous la limite SEC de 10 requêtes par seconde. Relance manuelle après panne. Aucune modification du catalogue par ces scripts.

Fichiers locaux sous ~/.cache/ep-libre/patrimoine (ou PATRIMOINE_CACHE), verrou partagé, remplacement atomique et aucune réécriture à résultat identique. Un seul état par contrôle. En cas d’alerte, consulter hatvp.json et revue-sec.json, suspendre toute réutilisation des pièces concernées, vérifier les nouvelles versions et rectifications, retirer les dossiers révoqués avant reconstruction. La veille locale ne peut pas désactiver à distance un export d’un site statique. La saisie, l’approbation et le retrait des observations restent manuels. Vérifier également les fichiers BR et la licence sur le portail TSE. Aucun bilan brésilien n’est actualisé automatiquement. Les dates affichées restent celles des pièces validées. Pour revenir en arrière, rétablir uniquement les fichiers du module après contrôle des droits.

Les traitements mensuels de marché, or et bitcoin ont leurs propres chemins de données et de publication. Y ajouter un suivi de déclarations nécessiterait de modifier ces autres chantiers. Veille manuelle à 0 €. Aucun nouvel abonnement, serveur, workflow ni cron installé. Contrôle conseillé chaque mois et avant réutilisation. Dépôt public, CI existante, aucun runner supplémentaire configuré. Aucun achat ni service facturé engagé. Pas de garantie sur les coûts généraux de l’infrastructure ou les quotas du fournisseur.
