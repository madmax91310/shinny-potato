# Portefeuille et DCA

- `data.js` : 170 scénarios éditoriaux. Aucun témoignage, contribution reçue ou citation n'est inventé. Les exports utilisent une narration neutre.
- `engine.js` : poids actuels indépendants du DCA, sommes des poids à 100 %, flux >= 0, pas de capital inféré. Les poids préparés sont des choix éditoriaux, pas des observations de personnes.
- `exposures.json` : extrait généré, jamais édité à la main. `scripts/build-dca-exposures.mjs` réutilise les registres communs et s'exécute avant dev/build. Les noms de supports restent ceux du registre d'instruments.
- Expositions : 24 références ETF disposent de pays/secteurs. Les quatre LifeStrategy sont identifiés mais n'ont pas de ventilation géographique/sectorielle qualifiée dans le registre. Les 37 actions sont classées par ISIN à partir des positions officielles iShares World (pays de risque et secteurs publiés). Les métaux et cryptos apparaissent hors classification, sans leur inventer de pays ou de secteur. Couverture et détail des sources sont visibles.
- Une participation commence sans ISIN confirmé. Le choix du support est explicite, jamais déduit d'un libellé générique. Pour un autre support, laisser l'absence de confirmation : il n'est pas remplacé silencieusement par un proxy.
- `publishedExposure` produit une synthèse indicative des répartitions publiées pour les graphiques du portefeuille : les libellés des émetteurs sont agrégés, sans affirmer l’équivalence de leurs taxonomies. Chaque contribution conserve sa source, sa date, sa base et sa classification. Les gardes sur les dates, les données manquantes et les poids restent appliquées.
- `dcaExposure` agrège les dernières observations compatibles (93 jours maximum, écart de 45 jours maximum). Le visuel affiche le groupe couvrant le plus grand poids ; chaque source conserve sa date et sa base fonds/indice/action dans les détails. Les règles historiques communes de `portfolioExposure` ne sont pas modifiées. Les poids sont toujours rapportés au portefeuille total. Une photographie partielle n'est pas une répartition exhaustive.
- Aucun score, conseil d'achat/vente, adéquation au profil de risque ou chiffre de chevauchement sans compositions complètes.
- Les contributions restent dans l'état du navigateur ; sauvegarde locale facultative, pas d'envoi serveur. Toute modification révoque la validation de publication. Une restauration nécessite une nouvelle validation.
- Export PNG 1600 × 1067 et texte modifiable. Modifier une position régénère le texte ; le message dans l'interface l'annonce.

Validation : `npm run test:dca`, `node scripts/test-dca-images.mjs` (avec `CHROMIUM_PATH` si nécessaire), `npm run build`.

## Publication validée le 15 octobre 2026

Accroche : prénom, âge et activité, revenu mensuel, puis DCA. Répartition détenue, versements par support et commentaire factuel sur la composition. Conclusion « Que pensez-vous du DCA de… ? ». Aucun paragraphe sur les versements suivant la répartition.

Image 1600 × 1067 : montant mensuel dominant, versements à gauche et donut géographique ou sectoriel au choix. Le donut utilise une synthèse compatible ; la couverture non représentée reste grise. La date, la base et la couverture restent discrètes. Les légendes longues et 1 à 8 lignes s’adaptent au cadre.

## Révision validée : 50/50 et grand donut

100 profils : 50 classiques, 50 convictions plus marquées (classification interne uniquement). Tous conservent un ETF socle et 2 à 5 lignes ; les petits budgets ont deux lignes. À deux lignes, le complément est une conviction (thème, facteur, action, métal ou crypto), pas un second indice régional. Budgets et identités conservés. Poids détenus explicites et stables dans `holdings`, indépendants des flux mensuels. Les allocations ne sont pas déduites du métier ni copiées de témoignages.

Pistes éditoriales consultées : discussions Finary « Création portefeuille ETF PEA » (https://community.finary.com/t/creation-portefeuille-etf-pea/32907) et « Meilleure sélection d’ETFs » (https://community.finary.com/t/meilleure-selection-detfs/39439), Reddit « Allocation portefeuille CTOQ » (https://www.reddit.com/r/vosfinances/comments/18zoy6c). Ces discussions ne valident pas les scénarios ; les scénarios restent éditoriaux.

Visuel : bleu nuit, crème et jaune ; typographie serif pour les titres et montants ; versements à gauche sans cartes ; donut de 560 px à droite, centre vide, légende dessous. Parts exactes utilisées pour les arcs ; pourcentages entiers affichés par méthode des plus forts restes (total 100 %), sans altérer les données ni imposer des nombres moins ronds. Couverture manquante conservée en gris, sources et bases séparées comme auparavant. Aucune donnée illustrative de la maquette utilisée en production.

## Expositions et gestion des profils (15 octobre 2026)

- `collect_dca_equities.py` contrôle l’ISIN de la source, son portefeuille complet, ses colonnes, chaque ISIN et les secteurs reconnus. Les absences conservent leurs anciennes dates (jamais renouvelées artificiellement), font échouer le bilan et deviennent hors couverture après 93 jours. Collecte quotidienne dans `update-qualified-exposures.yml`, puis régénération de `exposures.json` et déploiement.
- Nasdaq-100 : support corrigé vers IE00B53SZB19. IE00B53L3W79 est un Euro STOXX 50 et ne doit jamais servir de proxy.
- Les secteurs ICB, GICS et autres classifications non qualifiées ne sont pas fusionnés. Les pays d’enregistrement DWS restent séparés des pays de risque. Les bases de chaque observation sont conservées. Une couverture partielle ne représente pas l’ensemble du portefeuille.
- Choix pays/secteurs indépendant du texte. Il invalide seulement l’autorisation de publication d’une participation. Aucun changement du générateur de texte, des allocations ou des 100 profils.
- Filtres de budget, nombre de positions, type d’actif et utilisation. « Utilisé » est explicite et persistant ; voir un profil ne le marque pas comme publié. Le tirage respecte les filtres et gère les listes vides ou uniques.
- Recherche dans le catalogue par nom, nom du support ou ISIN ; aucune correspondance floue n’attribue un support sans confirmation.
- Duplication et jusqu’à 50 sauvegardes locales nommées, contenant portefeuille, texte personnalisé et choix du donut. Mise à jour et suppression individuelles ; restauration sans autorisation de publication. Ancien brouillon unique conservé. Les données corrompues ne sont pas écrasées silencieusement.

Validation supplémentaire : `node scripts/test-dca-upgrade.mjs`, `python -m unittest discover -s scripts -p 'test_dca_equities.py'`, 206 rendus (deux modes), filtres, recherche, duplication, sauvegardes après rechargement et mobile.

## Images d’exposition

Option « Expositions uniquement » : aucun pseudonyme, âge, activité, revenu ou montant de versement dans le PNG. Un nom vide est accepté dans ce mode. Choix géographie, secteurs ou les deux côte à côte, conservé dans les sauvegardes et brouillons. Chaque donut garde sa propre couverture et ses dates. Le mode avec identité reste disponible.

## Sélections de préparation (25 octobre 2026)

Les 100 scénarios historiques (`PROFILES`, y compris les 50 anciens groupes internes
« conviction ») restent disponibles dans « Profils classiques ». Les 50 scénarios ajoutés
sont définis dans `controversial-profiles.js`, exposés par `CONTROVERSIAL_PROFILES` et
exclusivement accessibles via « Profils polémiques ». `ALL_PROFILES` réunit les trois
banques pour l’interface ; `filterProfiles` applique la sélection avant les autres
critères et retourne une liste vide sans repli. Effacer les filtres conserve la sélection.

`selection` est une métadonnée interne, conservée dans les brouillons et sauvegardes.
Son absence vaut `classic`, indépendamment de l’ancien `editorialGroup`. Restaurer un
portefeuille restaure aussi sa sélection. Les règles historiques de cœur diversifié
restent testées sur les 100 profils classiques ; elles ne s’appliquent pas aux nouveaux.
Les supports sont ceux du catalogue existant, confirmés par ISIN dans `prepareProfile`.

Les tweets conservent identité, salaire, DCA, poids détenus, versements, question et
disclaimer ; les paragraphes automatiques de commentaire de l’allocation sont retirés.
Aucune catégorie n’est transmise aux libellés publics.

Contrôles supplémentaires : `node scripts/test-dca-selections.mjs` (également inclus dans
`npm run test:dca`) et `CHROMIUM_PATH=/usr/bin/chromium node scripts/playwright-dca-selections.mjs`.
`test-dca-images.mjs` couvre les 150 profils dans les quatre mises en page existantes,
ainsi que les cas limites historiques (620 rendus), avec contrôle des textes et débordements.

## DCA à huit positions et suivi Publié (1er novembre 2026)

Les anciennes limites de huit et cinquante positions ont été supprimées. Le moteur accepte un nombre de lignes sans plafond produit (`MAX_EXPOSURE_POSITIONS = Infinity`), dans les deux parcours, le stockage et le transport. La limite des 50 sauvegardes nommées reste indépendante. Les poids et versements ne sont pas recalculés à la migration.

L'éditeur DCA présente allocation et versements en deux listes, liées au même tableau. L'ordre visuel se fige au focus du groupe et se recalcule à sa sortie ou avec Entrée. Les clés d'actifs et l'ordre canonique des données sont conservés ; les égalités restent stables. Les positions détenues sans flux restent dans l'allocation, les zéros mensuels restent éditables mais ne sont pas publiés. Le texte personnalisé reste conservé lors de l'édition (le premier descriptif historique de ce README est remplacé par ce comportement).

L'historique garde la clé `el-dca-used-v1` : lecture des anciens tableaux d'IDs sans écriture au montage, puis écriture v2 `{version:2,entries:[{id,publishedAt}]}` au marquage explicite. `publishedAt: null` signifie date ancienne inconnue. Date du nouveau marquage, annulation et filtre des non-publiés ; historique local à l'appareil. Copie/téléchargement ne le modifient pas. Une donnée illisible ou un changement entre lecture et écriture empêche toute réécriture partielle.

Recette : `npm run test:dca`, `node scripts/test-dca-usage-storage.mjs`, build, puis `CHROMIUM_PATH=/usr/bin/chromium node scripts/playwright-dca-eight.mjs` et `node scripts/playwright-dca-usage-storage.mjs`. `test-dca-images.mjs` couvre désormais 636 rendus, dont 1/2/4/8 positions avec noms longs, petits poids, gros montants, égalités et zéros. Les anciennes allocations de 50 positions restent testées dans le parcours d'expositions. [Roadmap courante](../../../docs/portefeuille-dca-roadmap.md).

## Supports d’épargne et placements manuels

`placements.js` définit les sept supports descriptifs (Livret A, LDDS, LEP, PEL,
fonds en euros, compte à terme, liquidités), sans ISIN ni taux. Ils complètent
les références à l’exécution et dans la projection Vite ; les fichiers générés
`catalog.json` et `exposures*.json` ne sont pas édités à la main.

L’éditeur commun propose une saisie par formulaire, sans JSON : nom personnalisable
obligatoire (250 caractères maximum), catégorie, poids et, en DCA, versement
facultatif initialisé à zéro. Chaque ligne manuelle porte `manual: true`, une clé
`asset` de forme `manual:<UUID>` et sa catégorie. Deux noms ou catégories identiques
peuvent coexister. Le nom n’est jamais utilisé pour retrouver un instrument.
Les remplacements conservent poids et versement et remplacent toute l’identité.
Les formats de stockage et de transport historiques restent compatibles ; les
identifiants manuels sont conservés lors des copies, sauvegardes et restaurations.

Tous les supports entrent dans l’allocation détenue et les totaux. Les limites
de nombre de positions ont été supprimées dans les deux parcours, sans troncature. Un poids nul
avec un versement positif est accepté en DCA ; une position détenue sans versement
reste dans l’allocation, mais pas dans la liste des versements exportée.

Les supports d’épargne et catégories manuelles explicitement hors classification
restent hors des donuts pays/secteurs. Les autres lignes manuelles conservent une
part « Non ventilé ici » : leur composition est inconnue, sans erreur de validité
liée à l’absence d’ISIN. Aucun pays, secteur, titre ni recouvrement n’est inventé.
Les graphiques indiquent leur périmètre ; le détail conserve les parts du
portefeuille entier. Un fonds en euros n’est pas assimilé à des obligations.
L’assurance-vie est une enveloppe : le formulaire rappelle de saisir les supports
sans ajouter le contrat une deuxième fois. Aucune projection d’intérêts n’est ajoutée.

Recette : `npm run test:dca` inclut `test-dca-placements.mjs` ; après le build,
`CHROMIUM_PATH=/usr/bin/chromium node scripts/playwright-dca-placements.mjs`
exerce les deux parcours à 1440, 390 et 320 px. Le contrôle existant
`test-dca-images.mjs` couvre désormais 644 rendus, dont le portefeuille mixte et
les sept supports d’épargne. Les PNG et fichiers de recette sont dans
`test-artifacts/dca*` (non versionnés).

## Profils reçus d’abonnés

L’onglet « Profils d’abonnés » (`?mode=subscribers`) ouvre une bibliothèque locale,
chargée à la demande, puis réutilise le même éditeur DCA. « Ajouter un profil d’abonné »
commence avec un pseudonyme et une allocation vides, sans reprendre un scénario fictif.
Le pseudonyme et l’allocation à 100 % permettent d’enregistrer le profil ; un brouillon
incomplet reste conservé automatiquement. La liste se recherche par pseudonyme ou activité.

Les enregistrements réutilisent `el-dca-portfolios-v2`, ses validations et sa limite
commune de 50 sauvegardes. Les anciennes participations enregistrées apparaissent
sans déplacement ni réécriture au montage. Les scénarios préparés et allocations
sans identité restent disponibles dans « Mes portefeuilles ». Les fichiers de
portefeuille restent compatibles et accessibles depuis le parcours DCA habituel.

Chaque nouveau profil porte une identité `subscriber:<UUID>`, distincte des scénarios
préparés et des autres profils du même nom. Les anciennes participations reçoivent
une identité stable dérivée de leur sauvegarde à l’ouverture ; la sauvegarde d’origine
reste inchangée jusqu’à sa mise à jour explicite. L’historique de publication existant
est réutilisé, sans déduire la publication d’un abonné de celle d’un scénario préparé.
Ouvrir un profil révoque toujours son autorisation de publication.

La mise à jour garde l’identifiant de la sauvegarde, le texte personnalisé, les lignes
manuelles et les options d’image. Le brouillon conserve la sauvegarde sélectionnée
après rechargement, afin de mettre à jour le même profil. Changer de profil avec des
modifications non enregistrées propose de les enregistrer ou de les abandonner
explicitement. Une suppression garde le brouillon ouvert. Les conflits entre onglets,
corruptions et quotas ne remplacent pas silencieusement les données enregistrées.

Validation : `node scripts/test-subscriber-profiles.mjs` (inclus dans `test:dca`),
`CHROMIUM_PATH=/usr/bin/chromium node scripts/playwright-subscriber-profiles.mjs`
après build. La recette couvre 1440, 390 et 320 px et figure dans les contrôles CI
navigateur. Les captures sont dans `test-artifacts/subscriber-profiles/`.

### Export de plusieurs images et nombre de positions

Les deux parcours acceptent les positions sans plafond de nombre, sans option à
activer. Le choix « Vue complète et donuts individuels » prépare la vue complète,
la répartition de tous les actifs, les pays et les secteurs. Chaque PNG est
sélectionnable et téléchargeable séparément. Le top entreprises optionnel et
l’image de recouvrement conservent leur fonctionnement.

La répartition individuelle conserve tous les actifs détenus et garde le rendu de #1366 : noms semi-gras, tirets et pourcentages internes. La vue complète et les vues de versements adaptent aussi leur résolution au même budget.
Pour un très grand portefeuille, sa résolution est réduite afin de respecter les
capacités du canevas (16 000 pixels par côté, 32 mégapixels au maximum), sans
retirer ni regrouper de ligne. La lisibilité d’une image unique dépend donc de la
taille réelle du portefeuille. Les limites de mémoire et de stockage du navigateur,
ainsi que la limite existante de 1 Mo des fichiers importés et exportés, restent applicables. Les 50 sauvegardes nommées restent une limite distincte.
Les périmètres géographiques et sectoriels restent explicites.

Les brouillons et sauvegardes conservent les longs textes sans seuil de 20 000
caractères. La répartition égale adapte sa précision au-delà de 10 000 positions,
pour ne pas créer de poids nuls. Les anciens portefeuilles gardent leurs données.

Validation : `npm run test:dca`,
`node scripts/playwright-unlimited-positions.mjs`,
`node scripts/playwright-unlimited-rendering.mjs`
et `node scripts/playwright-dca-image-series.mjs` après build.
Les contrats couvrent 51, 200, 1 000 et 20 001 lignes ; la recette navigateur couvre
l’ajout d’une 201e ligne, les sauvegardes, les textes longs, les deux parcours,
le mobile à 1440/390/320 px et le PNG à 1 000 libellés. Les tests de rendu rouvrent les PNG des quatre volumes, y compris la vue complète, les versements et le panneau entreprises. La sérialisation se fait image par image pour libérer les canevas avant le rendu suivant.

Une image unique de milliers de positions peut devenir illisible malgré la conservation de ses lignes ; aucune garantie de lisibilité mobile n’est déduite du seul comptage des libellés.

## Versements décalés et relecture

La sélection « Versements décalés » contient 20 exemples. Les lignes détenues sans versement figurent dans la répartition des actifs et sont signalées séparément dans le texte. Les codes btc et eth représentent des ETP. Les codes crypto-btc et crypto-eth désignent les cryptos en direct.

Les questions correspondent aux montants et aux supports du scénario. Une modification de la composition rétablit une question générale pour les textes automatiques. Un texte personnalisé reste intact. Le bouton de copie attend une relecture si les informations publiées ont changé ou si un ancien texte personnel sans référence a été restauré. La confirmation ne vaut pas accord du participant. Les modifications purement graphiques ne déclenchent pas cette alerte.
