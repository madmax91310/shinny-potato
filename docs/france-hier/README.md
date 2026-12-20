# La France d’hier à aujourd’hui

Ouvrir [la galerie locale](index.html) après téléchargement du dossier. Les boutons règlent la largeur des neuf visuels. Chaque fiche comporte le texte intégral, le PNG et son alternative. Les captures [ordinateur](desktop.png), [360 px](mobile-360.png), [390 px](mobile-390.png), [image à 360 px](image-360.png) et [image à 390 px](image-390.png) proviennent de Chromium.

|2005 → 2025|Tweet|Export 1080 × 1350|
|---|---|---|
|A • Baguette|[texte](clock.txt)|[temps de travail](clock.png)|
|B • Automobile|[texte](auto.txt)|[barres](auto.png)|
|C • Courses|[texte](basket.txt)|[panier](basket.png)|
|Synthèse|[texte](summary.txt)|[indices](summary.png)|

Les textes automobile et courses sont prévus pour le format long. Pour le garage, le visuel part de 100 € et le texte de 500 €. Pour les courses, le bandeau compare les deux rapports d’indices avant arrondi, soit 11,91 € d’écart. Le supplément annuel de 2 902 € compare 52 paniers à leur coût en 2005.

La route reste `/pouvoir-achat`. Le sélecteur « Scénarios de pouvoir d’achat » charge l’atelier existant. Ses clés, son moteur, le lien historique Tweet Midi, la suspension du calendrier et « Il y a X ans » restent inchangés. La nouvelle préférence et les 60 derniers choix mémorisés ou suggérés restent dans localStorage. Ni copie ni téléchargement ne créent de publication.

## Données

[Instantané](../../src/pages/france-hier/snapshot.json) • chaque année hérite de l’URL, de la sélection, du champ, de l’unité, de la version et de la collecte de son tableau. La date d’édition est la dernière diffusion du jeu, pas nécessairement la première publication de chaque chiffre. Empreinte SHA-256 du JSON brut Eurostat et des lignes normalisées avec titre et version pour les autres producteurs (en-têtes et identifiants de requête volatils exclus). Les libellés complets figurent dans « Calculs et sources ».

|Sujet|Source, couverture et limites|
|---|---|
|Pain|Insee 000442423, 1992–2025. Moyenne arithmétique des 12 prix de détail mensuels du kg de baguette en métropole. 2020 exclu, cinq mois absents. Prix moyen, composition variable.|
|Salaires|Insee et Dares 1375188 figure 4 B, Smic horaire brut moyen hors Mayotte dès 2000. Eurostat earn_mw_cur S1, minimum mensuel brut au 1er janvier dès 1999, en euros publiés. Aucun raccord manuel de francs.|
|Inflation|Insee 011814639, IPC France ensemble des ménages dès 1996, base 2025. Contrôle croisé avec annual-ipc.json dès 2010. Pas de déflation du pain avant 1996.|
|Alimentation, loyers, énergie, transports, vie quotidienne|Eurostat prc_hicp_ainr, IPCH annuels France ECOICOP v2 dès 1996, base 2025. Aliments et boissons non alcoolisées, loyers effectifs, énergie domestique, habillement, restauration et hébergement, transport de passagers. Pas de prix unitaire dérivé.|
|Automobile|CP0723 et CP0722, véhicules personnels. Le champ de l’assurance transport n’isole pas l’auto. Les barres ont une origine et une échelle communes.|
|Immobilier|Eurostat prc_hpi_a TOTAL I25_A_AVG dès 2005, logements achetés par les ménages, indice distinct des loyers et des prix moyens au m².|
|Épargne|Eurostat tec00131, taux brut des ménages et ISBLSM, 2014–2023. 2024–2025 provisoires exclus.|
|Crédit|Banque de France via BCE MIR.M.FR.B.A2C.AM.R.A.2250.EUR.N dès 2003. Coût composite des nouveaux emprunts logement en euros, ménages et ISBLSM, taux annuel de janvier, hors découverts.|
|Démographie|Eurostat demo_gind LBIRTH, total annuel France dès 1994, géographie de la série publiée. Ne mesure pas la fécondité.|

Les comparaisons portent sur deux points disponibles, sans interpolation. Aucun mélange de dates ponctuelles et de moyennes. Les synthèses utilisent seulement des indices annuels. Rapports calculés avant arrondi. Variation nominale = final / initial − 1. Montant ancien actualisé = initial × IPC final / IPC initial. Variation réelle = final / montant actualisé − 1. Durée en minutes = 60 × prix moyen / Smic horaire brut moyen. Les taux se soustraient en points. Les minutes expriment un équivalent brut, sans estimation du net. Le panier est une hypothèse de 100 € indexée séparément sur deux IPCH.

## Exploitation locale

Linux, Python 3.11+, curl, openpyxl 3.1.5 (contraintes du dépôt), Node 24 et npm ci. Depuis la racine, sur une copie de travail isolée.

```sh
python3 scripts/collect_france_hier.py --refresh
# Exemple crontab mensuel, non installé
# 15 9 21 * * cd /chemin/shinny-potato && python3 scripts/collect_france_hier.py --refresh
# Recette isolée
tmp=$(mktemp -d)
python3 scripts/collect_france_hier.py --output "$tmp/data.json" --capture "$tmp/raw"
python3 scripts/test_france_hier.py "$tmp/raw"
node scripts/test-france-hier.mjs
node scripts/test-annual-ipc.mjs
node scripts/test-format-loading.mjs
node scripts/test-editorial-week.mjs
npm run lint
npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/test-weekly-publications.mjs
# Avec npm run preview -- --host 127.0.0.1 --port 4545 dans un autre terminal
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/playwright-france-hier.mjs docs/france-hier
# Galerie complète hors dépôt, depuis l’accueil
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/playwright-france-hier.mjs /tmp/france-revue --full
```

Cache du mois de collecte, forçage par --refresh. Une seule exécution par répertoire (flock), dix lectures HTTPS séquentielles, deux reprises, 35 s par tentative, plafond de 115 s par appel. Aucun envoi de paramètres utilisateur. Relecture de tout l’historique, signalement des révisions, vérification des retraits, unités, libellés, champs et bases. Un changement de méthode exige une revue humaine. Le programme conserve le tableau précédent et place warning sur la source concernée (sortie 1). Les autres tableaux restent utilisables. Rejouer après rétablissement. Une modification effective passe par un fichier temporaire relu puis os.replace. La sauvegarde snapshot.previous, locale uniquement, peut être renommée snapshot.json pour revenir à la dernière version saine. Les calculs sont refaits à l’ouverture après reconstruction. Ne pas publier sans revue du diff et des tests.

## Droits et coût

[Insee, Licence Ouverte 2.0](https://www.insee.fr/fr/information/2008466), [Eurostat, CC BY 4.0 et conditions](https://ec.europa.eu/eurostat/web/main/help/copyright-notice), [BCE, conditions de réutilisation](https://www.ecb.europa.eu/services/disclaimer/html/index.en.html). Sources créditées, calculs de l’application. Filtrage France, requêtes unitaires de petite taille, sans compte ni clé. [FAQ des API Eurostat](https://ec.europa.eu/eurostat/web/user-guides/data-browser/api-data-access/api-faq). Aucun plafond uniforme garanti pour les trois diffuseurs. Ne pas paralléliser les appels.

Dépôt GitHub public. Aucune nouvelle Action ni planification activée. Deux collectes locales isolées le 20 décembre 2026 en 29,866 s et 17,840 s. Même fichier de 22 327 octets, SHA-256 aaa92b979c5170910f5173d39fef710176fab93e647cfb544c141e926da6cf75. Douze passages annuels sur machine existante, un instantané suivi, une sauvegarde locale remplaçable, fichiers temporaires supprimés à la sortie, captures facultatives à conserver uniquement pour la recette. Aucun service payant ni stockage cloud ajouté. Électricité et coût effectif des CI existantes non mesurés. [Gratuité des runners standard GitHub hébergés pour les dépôts publics](https://docs.github.com/en/billing/concepts/product-billing/github-actions). Aucune garantie pour un autre type de runner.

## Recette V2

Le test du modèle parcourt 8 163 couples sujet-période sur l’instantané actuel, puis les 582 choix de trois à cinq indices sur 2005–2025. La galerie complète comprend les 17 séries et les quatre modes combinés, ainsi qu’une synthèse à cinq lignes. L’épargne couvre 2014–2023. Ouvrir `index.html` dans le dossier produit pour lire les textes alternatifs. Pour comparer une autre instance aux téléchargements de référence, définir `BASE_URL` avec la racine de l’application et `REFERENCE=/tmp/france-revue`, puis relancer la commande complète dans un autre dossier.
