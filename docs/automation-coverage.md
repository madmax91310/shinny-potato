# Automatisation des données — état du 2026-12-22

Inventaire courant par champ et motif : [détail des lacunes](automation-gaps.md), avec [version JSON](automation-gaps.json).

Rapport fondé sur les collecteurs configurés et les données actives, pas sur les seuls rappels de fraîcheur. Une source inaccessible conserve ses valeurs précédentes et fait échouer le signal de collecte ; les autres données validées peuvent être publiées. Les publications restent conditionnées aux audits et au déploiement.

## Ce qui fonctionne sans assistant ni saisie manuelle

| Domaine | Couverture active | Fréquence |
|---|---|---|
| Historiques mensuels des simulateurs | 781/781 séries ; 452 collecteurs communs + Bitcoin et or | Marchés : 2, 4, 8 et 16 du mois ; Bitcoin : 2, 4 et 8 ; or : tentatives du 3 au 10 |
| Parts ETF mensuelles raccordées | 312 parts exactes ; investissement et performance revenus réinvestis, anniversaire hors distributions | Même collecte mensuelle et reprise quotidienne des échecs |
| ETF/ETC/ETP | 282/285 instruments, au moins un champ | Quotidienne |
| Actions individuelles (secteur et pays) | 411/411 actions ; secteur GICS et pays de risque issus des compositions complètes iShares ; données du 2026-12-03 au 2026-12-18 | Quotidienne ; une action sortie des fonds sources garde sa dernière classification datée |
| Contrôle des rendements ETF | 278/278 parts raccordées dans 156 blocs ; 260 calendriers actifs, 20 absences qualifiées | Quotidienne ; ajout de part contrôlé en CI |
| Compositions d’indices | 52 indices | 3 et 16 du mois |
| Rendements annuels d’indices | 58 indices | 3 et 16 du mois |
| Pouvoir d’achat | Prix généraux, alimentation, énergie, IRL et SMIC INSEE ; périodes et qualité publiées | Vérification quotidienne |
| Anniversaires | 745 niveaux datés ; saisie manuelle facultative | Quotidienne ; or : dernière moyenne mensuelle |
| Inflation | INSEE, prolongement de la série mensuelle 2026+ | 1 et 16 du mois |
| Portefeuilles d’investisseurs | 28 profils SEC 13F | Vérification quotidienne ; publication trimestrielle par les déclarants |
| Suivi de fraîcheur | Rapport et rappels GitHub | Hebdomadaire ; ces rappels ne collectent pas les données manuelles |

Les mois incomplets sont exclus. Les cours ajustés, cours bruts, rendements NET/GROSS et devises restent distincts. Les clôtures Yahoo sont recoupées entre granularités ou fenêtres du même fournisseur ; ce ne sont pas deux fournisseurs indépendants. L’or reste une moyenne mensuelle Banque mondiale. Pour SI=F, Yahoo omet des bougies mensuelles : ces mois sont recoupés avec une seconde requête quotidienne de fin de mois. Les niveaux STOXX viennent de son tableau quotidien officiel.

## Disponibilité à fiabiliser

WPEA (IE0002XZSHO1) : le calendrier EUR 2025 est raccordé à la fiche exacte de la part. UBS World (IE00BD4TXV59) : les calendriers USD 2022–2025 sont raccordés. SPEA (IE000DQLYVB9) ne publie pas encore d’année civile complète. Ces historiques courts ne remplacent pas une fenêtre de simulation complète. WPEA et SPEA : les pages officielles iShares peuvent renvoyer HTTP 403. Le repli vers les fiches officielles courantes est désormais contrôlé (ISIN, devise, dates) et a été validé en production. Une modification de schéma reste signalée et conserve les dernières valeurs fiables. Les 282 instruments décrivent donc une couverture configurée et validée au moins une fois, pas 282 accès réussis à chaque exécution.

Les pages HTML WisdomTree Gold/Bitcoin/Copper/Defence/Quantum/Dividend Growth publient des encours datés ; elles peuvent renvoyer HTTP 403 depuis GitHub. Les six pages ont été qualifiées en collecte réelle, avec ISIN, devise et date propres contrôlés. Le connecteur utilise alors les fiches officielles courantes Dataspan : frais et calendriers complets publiés peuvent être actualisés. Pour Defence, Quantum et Dividend Growth, les tableaux PDF raccordent aussi les secteurs et dix principales positions. Les dix pays ne remplacent la répartition complète que si leur somme atteint 99–101 % ; aucun résidu n’est inventé. Les encours absents du PDF restent à leur dernière date validée tant que les pages sont bloquées. Les encours CoinShares utilisent désormais les widgets officiels liés à la page produit : ISIN et devise USD contrôlés, Rate Date de valorisation (jamais la date de cache). Les documents PDF restent la preuve des frais ; leurs rendements crypto de référence ne sont pas assimilés à ceux de la part. VanEck Gaming : URL régionale officielle France, puis fiches Pays-Bas/Royaume-Uni en cas de problème de transport ; le même nom de document, ISIN, devise et date sont contrôlés avant application. UBS : découverte du dernier PDF mensuel publié, avec repli entre les deux adresses officielles Swiss Fund Data puis le mois précédent ; identité, devise et fraîcheur sont contrôlées. WisdomTree : une panne du PDF conserve les champs HTML validés indépendamment et reste signalée comme erreur de collecte.

## Extension du 6 octobre 2026

Douze des quinze instruments auparavant hors collecte sont désormais raccordés : Bitwise Bitcoin, WisdomTree Copper/Defence/Quantum/Dividend Growth, CoinShares Bitcoin/Ethereum, UBS World, L&G Battery/AI/Clean Energy et Global X QYLD. Les calendriers complets WisdomTree Copper et Dividend Growth proviennent des fiches PDF officielles. L&G Cyber Security reçoit aussi les calendriers exacts de la part ; WisdomTree Gold reçoit un encours daté depuis sa page officielle. Les séries complètes Battery, AI et Cyber Security sont intégrées lorsque leur devise correspond à la simulation. Clean Energy conserve son proxy : lancement en 2020, année incomplète.
MSCI EM IMI, MSCI EM Latin America et Selection 20/35 Capped : compositions et rendements nets USD issus des fiches MSCI actuelles. La fiche Selection conserve son titre historique ; son URL certifiée et son intitulé exact sont contrôlés. Nikkei 225 : composition officielle et rendement total JPY. STOXX 600 et EURO STOXX 50 : rendements prix EUR calculés sur les clôtures de décembre du tableau quotidien officiel. TOPIX : ligne indice total JPY de BlackRock. S&P Global/Euro Dividend Aristocrats : lignes indice nettes State Street ; 2020 Global est exclue à cause du changement d’indice en cours d’année. Les trois BNP reçoivent les frais courants publiés, encours et rendements calendaires exacts depuis les fiches rédigées par BNP et republiées sur Analizy. Chaque page produit est relue pour découvrir la dernière édition ; ISIN, devise, indice, millésime et fraîcheur sont contrôlés. Le domaine BNP reste indisponible (composant HTTP 502). Le miroir est explicitement identifié dans la provenance ; aucune donnée calculée par Analizy ne remplace celle du PDF émetteur. Les trois BNP raccordent maintenant les secteurs et dix positions : expositions de l’indice pour S&P 500/STOXX 600, portefeuille du fonds pour Nasdaq. STOXX 600 publie aussi une table complète de pays ; S&P 500 n’en publie pas et Nasdaq publie des régions, qui ne deviennent pas des pays.

## Avancement des priorités 1 et 2

Quatre compositions supplémentaires sont raccordées : S&P 500, S&P 500 Equal Weight, STOXX Europe 600 et EURO STOXX 50. La couverture atteint 39 compositions avec le Russell 2000 ; 46 séries annuelles sont automatisées. Deux calendriers de parts sont ajoutés : WPEA EUR 2025 et UBS World USD 2022–2025. Le calendrier TOTAL USD S&P 500 Equal Weight est raccordé à la ligne indice SPXEWTR de la fiche trimestrielle Invesco. Les trois BNP sont raccordés pour frais, encours et calendriers ; les trois compositions restent à qualifier ; voir [la qualification du 7 octobre](source-reliability-index-coverage-2026-10-07.md).

## Complément des champs BNP, VanEck et obligations

25 instruments reçoivent des champs supplémentaires. Les huit VanEck découvrent les widgets sectoriels de leur page UCITS exacte à chaque exécution ; seules les tables du fonds sont utilisées, avec dates et classification Sector/SubIndustry propres. Les calendriers de cinq parts supplémentaires (Real Estate, Dividend Leaders, Uranium, Space et Defense) sont raccordés ; les années incomplètes au lancement restent exclues. Les deux fonds néerlandais conservent leur convention publiée de distributions brutes de retenue néerlandaise, après frais du fonds.
Douze ETF obligataires iShares reçoivent secteurs et dix positions obligataires individuelles, avec pays lorsque publiés ou issus du portefeuille complet. Les classifications obligataires (Treasury, Sovereign, Banking, titrisations…) restent distinctes des secteurs actions. Les positions sont distinguées par ISIN ; les rares pools hypothécaires sans ISIN publié conservent nom, coupon et échéance. Le SPDR Euro Corporate Bond raccorde pays, secteurs et positions depuis sa page et son XLSX daté. Vanguard Euro Corporate Bond raccorde les pays du widget GPX CNTRYATPCB, la répartition par type d’émetteur de la fiche et les dix obligations principales du portefeuille GPX paginé ; SEDOL, coupon et échéance distinguent les émissions.
Les compléments BNP et VanEck invalides conservent les données antérieures et signalent un échec, tout en laissant les frais/encours/calendriers valides être appliqués. Aucun poids résiduel n’est inventé et aucun tableau régional n’est converti en pays. Les parts récentes et les actifs crypto/métaux gardent leurs limites de publication ou d’applicabilité.

## Poursuite : positions et expositions exactes

Neuf champs supplémentaires sont raccordés sur cinq instruments : dix obligations Vanguard EUR Corporate Bond, dix positions HSBC EURO STOXX 50, pays/secteurs/positions WPEA et SPEA, pays BNP S&P 500. Vanguard vérifie toutes les pages (3 598 lignes au 31/08/2026, somme 99,99984 %) avant de classer les obligations individuelles ; liquidités et futures sont exclus des dix positions, sans renormaliser les poids. HSBC utilise le tableau explicitement consacré aux positions du fonds ; ses rendements glissants ne deviennent pas des calendriers annuels.
WPEA et SPEA vérifient le benchmark de leur fiche courante puis relisent la composition officielle MSCI World ou les tableaux d’indice S&P 500 Amundi. BNP S&P 500 conserve ses tableaux BNP et reçoit uniquement les pays de cet indice exact. Ces champs portent basis=index, une source, une empreinte et une date distinctes. Le panier de swap est exclu ; les rendements d’indice ne remplacent pas ceux des parts. Une panne ou un changement d’identité conserve les champs indépendants valides et signale l’échec.
Russell 1000 : comptage et secteurs qualifiés dans le graphique imprimé, poids individuels du top dix non publiés. S&P Dividend Aristocrats : compositions datées conservées ; le JSON numérique exact reste bloqué en 403 depuis GitHub. Les performances annuelles déjà raccordées continuent leur collecte. Les 13 calendriers de parts restant absents incluent douze parts récentes sans année complète qualifiée et QYLD distribuante sans calendrier exact raccordé. Ils ne sont pas treize collecteurs à simplement activer. 21Shares Bitcoin : calendrier USD 2020–2025 raccordé à son historique NAV officiel, déjà ajusté du fractionnement 14:1, contrôlé contre les douze rendements mensuels de chaque année ; le vieux PDF PRIIPs non ajusté reste exclu. HSBC EURO STOXX 50 : rendements EUR 2016–2025 du KIID, fonds distinct du benchmark, revenus réinvestis, précision publiée 0,1 %. Bitwise Bitcoin : calendrier NAV USD 2021–2025, année de lancement 2020 exclue. CoinShares Bitcoin et Ethereum : calendriers USD 2022–2025 calculés depuis la série produit normalisée officielle, frais et staking reflétés ; année de lancement 2021 exclue. Les niveaux publiés sont arrondis ; les rendements dérivés ne prétendent pas être plus précis. Voir [qualification des calendriers](product-calendars-2026-10-07.md). Les expositions actions ne sont pas applicables aux métaux, crypto ou overnight ; les expositions QYLD restent à qualifier ; les groupes matières premières BCOM des deux fonds diversifiés sont raccordés. BNP Nasdaq ne publie que des régions, pas des pays. Voir le détail des sources et blocages dans la qualification du 7 octobre.

## Allocations matières premières

Deux allocations de groupes BCOM sont raccordées (Invesco IE00BD6FTQ80 et iShares IE00BDFL4P12). La fiche Invesco publie explicitement la composition de l’indice ; l’identité BCOMTR et le benchmark exact de chaque part sont contrôlés. Ces groupes ne sont ni des secteurs actions ni le panier du swap. Leur date et leur source restent distinctes des performances des parts. Voir [qualification](missing-compositions-2026-10-07.md). 8 allocations actives.

## Limites par champ ETF

Les frais collectés peuvent être ceux du dernier exercice publié : leur date distincte est conservée lorsqu’elle existe. Un document republié par un tiers garde son hébergeur et son auteur dans la provenance. La couverture ci-dessous compte les champs actifs après protection contre la régression de date.

| Champ collecté et consommé | Instruments |
|---|---:|
| Frais annuels | 282 |
| Encours daté | 282 |
| Rendements calendaires de la part (au moins une année complète) | 261 |
| Pays | 252 |
| Secteurs ou sous-secteurs publiés | 253 |
| Principales positions | 257 |

Ces couvertures ne s’additionnent pas : plusieurs champs concernent le même instrument. Les 23 expositions Amundi à l’indice suivi recouvrent des parts déjà collectées ; elles ne sont pas 23 fonds supplémentaires. Les compositions d’indice, portefeuilles de fonds et paniers de substitution ne sont jamais assimilés. Les simulations choisissent automatiquement la dernière fenêtre complète commune : six ans pour le Générateur, trois à six ans pour les Duels. Les comparatifs alignent les années des produits. Une publication tardive ou un change BCE manquant conserve la dernière période commune ; aucun rendement n’est extrapolé. Les getters historiques et photographies archivées gardent leur période fixe.

Les performances cumulées ou glissantes publiées par les émetteurs sont suivies séparément des calendriers annuels : elles ne deviennent jamais des années civiles. Les historiques mensuels de cotation gardent leur devise, leur source et leur convention, indépendamment des rendements NAV.

## Instruments entièrement hors collecte active

| ISIN | Instrument | Blocage actuel |
|---|---|---|
| IE00BFMXYX26 | Vanguard FTSE Japan UCITS ETF | Connecteur officiel exact à qualifier ; les données existantes restent manuelles |
| IE00BKX55R35 | Vanguard FTSE North America UCITS ETF | Connecteur officiel exact à qualifier ; les données existantes restent manuelles |
| IE00BK5BQZ41 | Vanguard FTSE Developed Asia Pacific ex Japan UCITS ETF | Connecteur officiel exact à qualifier ; les données existantes restent manuelles |

## Champs restant manuels sur les instruments partiellement couverts

Les identités, domiciles, modes de réplication, couvertures de change, politiques de distribution, nombres de positions, statuts PEA et cotations ne sont pas raccordés à une actualisation automatique. Les données intermédiaires d’indice/distribution récupérées par certains collecteurs ne suffisent pas : elles ne remplacent pas encore ces registres dans l’application.

| ISIN | Instrument | Champs courants hors collecte active |
|---|---|---|
| IE00B52SF786 | iShares MSCI Canada UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B5377D42 | iShares MSCI Australia UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B5WHFQ43 | iShares MSCI Mexico Capped UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B0M63516 | iShares MSCI Brazil UCITS ETF USD (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B4M7GH52 | iShares MSCI Poland UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B52XQP83 | iShares MSCI South Africa UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BJ5JPJ87 | iShares MSCI Saudi Arabia Capped UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B1FZS574 | iShares MSCI Turkey UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B8KGV557 | iShares Edge MSCI EM Minimum Volatility UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B86MWN23 | iShares Edge MSCI Europe Minimum Volatility UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B2QWDY88 | iShares MSCI Japan Small Cap UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B14X4S71 | iShares $ Treasury Bond 1-3yr UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B1FZS798 | iShares $ Treasury Bond 7-10yr UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BSKRJZ44 | iShares $ Treasury Bond 20+yr UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B1FZSC47 | iShares $ TIPS UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BZ048462 | iShares $ Floating Rate Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BFM6T814 | iShares Emerging Asia Local Govt Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BYPC1H27 | iShares China CNY Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BZ6V7883 | iShares US Mortgage Backed Securities UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B3F81K65 | iShares Global Govt Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BSKRJX20 | iShares € Govt Bond 20yr Target Duration UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1681038672 | Amundi Russell 2000 UCITS ETF EUR Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0011869304 | Amundi PEA Immobilier Europe UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013346681 | Amundi PEA Euro Court Terme UCITS ETF Acc | Pays, Secteurs, Principales positions |
| LU3180074463 | Amundi European Strategic Autonomy UCITS ETF Acc | Rendements calendaires |
| LU1829219390 | Amundi Euro Stoxx Banks UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0007054358 | Amundi EURO STOXX 50 II UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1681040223 | Amundi STOXX Europe 600 ESG UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE0003XJA0J9 | Amundi Prime All Country World UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE0009HF1MK9 | Amundi Prime All Country World UCITS ETF Dist | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU0380865021 | Xtrackers EURO STOXX 50 UCITS ETF 1C | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU0328475792 | Xtrackers STOXX Europe 600 UCITS ETF 1C | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU0274209237 | Xtrackers MSCI Europe UCITS ETF 1C | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BJ0KDQ92 | Xtrackers MSCI World UCITS ETF 1C | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK1PV551 | Xtrackers MSCI World UCITS ETF 1D | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU2903252349 | Xtrackers Scalable MSCI AC World UCITS ETF 1C | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE0008471009 | iShares Core EURO STOXX 50 UCITS ETF Dist | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE0008470928 | iShares STOXX Europe 50 UCITS ETF Dist | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| DE0002635307 | iShares STOXX Europe 600 UCITS ETF Dist | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B1YZSC51 | iShares Core MSCI Europe UCITS ETF Dist | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK5BQX27 | Vanguard FTSE Developed Europe UCITS ETF Accumulating | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B945VV12 | Vanguard FTSE Developed Europe UCITS ETF Distributing | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B3RBWM25 | Vanguard FTSE All-World UCITS ETF Distributing | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK5BQV03 | Vanguard FTSE Developed World UCITS ETF Accumulating | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BFMXXD54 | Vanguard S&P 500 UCITS ETF Accumulating | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B3XXRP09 | Vanguard S&P 500 UCITS ETF Distributing | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BKWQ0Q14 | State Street SPDR MSCI Europe UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BFY0GT14 | State Street SPDR MSCI World UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000716YHJ7 | Invesco FTSE All-World UCITS ETF Accumulating | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE0000QLH0G6 | Invesco FTSE All-World UCITS ETF Distributing | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BMC38736 | VanEck Semiconductor UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BDVPNG13 | WisdomTree Artificial Intelligence UCITS ETF USD Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BKLF1R75 | WisdomTree Battery Solutions UCITS ETF USD Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BLCHJB90 | Global X Robotics & Artificial Intelligence UCITS ETF USD Acc | Rendements calendaires |
| IE000NDWFGA5 | Global X Uranium UCITS ETF USD Acc | Rendements calendaires |
| IE00BMH5Y871 | Global X Cybersecurity UCITS ETF USD Acc | Rendements calendaires |
| IE000L2SA8K5 | Invesco NASDAQ-100 Equal Weight UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BSPLC298 | State Street SPDR MSCI Europe Small Cap Value Weighted UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| JE00B78CGV99 | WisdomTree Brent Crude Oil | Pays, Secteurs, Principales positions |
| GB00B15KXV33 | WisdomTree WTI Crude Oil | Pays, Secteurs, Principales positions |
| JE00BN7KB334 | WisdomTree Natural Gas | Pays, Secteurs, Principales positions |
| JE00BN7KB557 | WisdomTree Coffee | Pays, Secteurs, Principales positions |
| JE00B2QXZK10 | WisdomTree Cocoa | Pays, Secteurs, Principales positions |
| JE00BN7KB664 | WisdomTree Wheat | Pays, Secteurs, Principales positions |
| IE00BSPLC413 | State Street SPDR MSCI USA Small Cap Value Weighted UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BMVB5K07 | Vanguard LifeStrategy 20% Equity UCITS ETF (EUR) Accumulating | Pays, Secteurs |
| IE00BMVB5M21 | Vanguard LifeStrategy 40% Equity UCITS ETF (EUR) Accumulating | Pays, Secteurs |
| IE00BMVB5P51 | Vanguard LifeStrategy 60% Equity UCITS ETF (EUR) Accumulating | Pays, Secteurs |
| IE00BMVB5R75 | Vanguard LifeStrategy 80% Equity UCITS ETF (EUR) Accumulating | Pays, Secteurs |
| IE00BP3QZD73 | iShares MSCI World Mid-Cap Equal Weight UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B1TXK627 | iShares Global Water UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B6R52143 | iShares Agribusiness UCITS ETF USD (Acc) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B27YCF74 | iShares Global Timber & Forestry UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B1TXHL60 | iShares Listed Private Equity UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BJ5JP659 | iShares MSCI World Industrials Sector Advanced UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BJ5JP329 | iShares MSCI World Consumer Staples Sector Advanced UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BJ5JP212 | iShares MSCI World Consumer Discretionary Sector Advanced UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BJ5JP105 | iShares MSCI World Energy Sector UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BJ5JP436 | iShares MSCI World Communication Services Sector Advanced UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BJ5JNZ06 | iShares MSCI World Health Care Sector Advanced UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BJ5JP766 | iShares MSCI World Materials Sector Advanced UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BZ0PKT83 | iShares STOXX World Equity Multifactor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE0008UEVOE0 | iShares iBonds Dec 2028 Term € Corp UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| DE000A0H08F7 | iShares STOXX Europe 600 Construction & Materials UCITS ETF (DE) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B441G979 | iShares MSCI World EUR Hedged UCITS ETF (Acc) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B4WXJG34 | iShares € Govt Bond 5-7yr UCITS ETF EUR (Dist) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B0M63284 | iShares European Property Yield UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE000SNLFDR7 | iShares iBonds Dec 2029 Term € Corp UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| DE000A0Q4R02 | iShares STOXX Europe 600 Utilities UCITS ETF (DE) | Les six champs, caractéristiques et cotations sont automatisés |
| DE000A0H08R2 | iShares STOXX Europe 600 Telecommunications UCITS ETF (DE) | Les six champs, caractéristiques et cotations sont automatisés |
| DE000A0H08H3 | iShares STOXX Europe 600 Food & Beverage UCITS ETF (DE) | Les six champs, caractéristiques et cotations sont automatisés |
| DE000A0H08L5 | iShares STOXX Europe 600 Media UCITS ETF (DE) | Les six champs, caractéristiques et cotations sont automatisés |
| DE000A0H08P6 | iShares STOXX Europe 600 Retail UCITS ETF (DE) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BG0SKF03 | iShares Edge MSCI EM Value Factor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BCRY6557 | iShares € Ultrashort Bond UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B53QG562 | iShares Core MSCI EMU UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B3VWMM18 | iShares MSCI EMU Small Cap UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B0M62S72 | iShares Euro Dividend UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BQN1K901 | iShares Edge MSCI Europe Value Factor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BQN1K786 | iShares Edge MSCI Europe Momentum Factor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BQN1K562 | iShares Edge MSCI Europe Quality Factor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BD1F4L37 | iShares Edge MSCI USA Quality Factor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BD1F4M44 | iShares Edge MSCI USA Value Factor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BD1F4N50 | iShares Edge MSCI USA Momentum Factor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B2QWCY14 | iShares S&P SmallCap 600 UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BYX2JD69 | iShares MSCI World SRI UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BGL86Z12 | iShares Electric Vehicles and Driving Technology UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE000U9ODG19 | iShares Global Aerospace & Defence UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BYZK4669 | iShares Ageing Population UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B27YCN58 | iShares MSCI World Islamic UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| DE000A0F5UJ7 | iShares STOXX Europe 600 Banks UCITS ETF (DE) | Les six champs, caractéristiques et cotations sont automatisés |
| DE000A0H08K7 | iShares STOXX Europe 600 Insurance UCITS ETF (DE) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BM67HS53 | Xtrackers MSCI World Materials UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BM67HQ30 | Xtrackers MSCI World Utilities UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000UL6CLP7 | Global X Silver Miners UCITS ETF USD Accumulating | Rendements calendaires, Secteurs |
| IE00B4556L06 | iShares Physical Palladium ETC | Pays, Secteurs, Principales positions |
| IE0003R87OG3 | Avantis Global Small Cap Value UCITS ETF USD Acc | Rendements calendaires, Pays |
| IE00B4LHWP62 | iShares Physical Platinum ETC | Pays, Secteurs, Principales positions |
| IE00B1FZSF77 | iShares US Property Yield UCITS ETF USD (Dist) | Pays, Principales positions |
| IE00BM67HK77 | Xtrackers MSCI World Health Care UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0010524777 | Amundi MSCI New Energy UCITS ETF Dist | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK5BCH80 | L&G Clean Energy UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BM67HV82 | Xtrackers MSCI World Industrials UCITS ETF 1C | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B3F81G20 | iShares MSCI EM Small Cap UCITS ETF USD (Dist) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B52MJY50 | iShares Core MSCI Pacific ex-Japan UCITS ETF USD (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BJGWQN72 | WisdomTree Cloud Computing UCITS ETF USD Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BQQP9F84 | VanEck Gold Miners UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE0003Z9E2Y3 | Global X Copper Miners UCITS ETF USD Acc | Rendements calendaires |
| IE0003UVYC20 | JPM Global Equity Premium Income Active UCITS ETF USD (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000VAHT5T0 | Vanguard FTSE Global All-Cap UCITS ETF USD Accumulating | Rendements calendaires |
| FR001400ZGO4 | Amundi PEA Emergent (MSCI Emerging) ESG Transition UCITS ETF S - Acc | Rendements calendaires |
| FR0007056841 | Amundi Dow Jones Industrial Average UCITS ETF Dist | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BYWQWR46 | VanEck Video Gaming and eSports UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BYZK4776 | iShares Healthcare Innovation UCITS ETF USD (Acc) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B3YLTY66 | State Street SPDR MSCI All Country World Investable Market UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BLNMYC90 | Xtrackers S&P 500 Equal Weight UCITS ETF 1C | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BJ38QD84 | State Street SPDR Russell 2000 U.S. Small Cap UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B2NPKV68 | iShares J.P. Morgan $ EM Bond UCITS ETF USD (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B1FZS913 | iShares € Govt Bond 15-30yr UCITS ETF EUR (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE0006WW1TQ4 | Xtrackers MSCI World ex USA UCITS ETF 1C | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0014017NX3 | Amundi PEA Global (MSCI ACWI) UCITS ETF (Acc) | Rendements calendaires |
| LU0290358497 | Xtrackers II EUR Overnight Rate Swap UCITS ETF 1C | Pays, Secteurs, Principales positions |
| IE00B3FH7618 | iShares € Govt Bond 0-1yr UCITS ETF EUR (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BDBRDM35 | iShares Core Global Aggregate Bond UCITS ETF EUR Hedged (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BZCQB185 | iShares MSCI India UCITS ETF USD (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B1FZS467 | iShares Global Infrastructure UCITS ETF USD (Dist) | Les six champs, caractéristiques et cotations sont automatisés |
| CH0454664001 | 21Shares Bitcoin ETP | Pays, Secteurs, Principales positions |
| DE000A0H08Q4 | iShares STOXX Europe 600 Technology UCITS ETF (DE) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| DE000A27Z304 | Bitwise Physical Bitcoin ETP | Pays, Secteurs, Principales positions |
| FR0010342592 | Amundi Nasdaq-100 Daily (2x) Leveraged UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0010527275 | Amundi MSCI Water UCITS ETF (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0010755611 | Amundi MSCI USA Daily (2x) Leveraged UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0011440478 | Amundi PEA Emergent EMEA (MSCI Emerging EMEA) ESG Transition UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0011550185 | BNP Paribas Easy S&P 500 UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0011550193 | BNP Paribas Easy STOXX Europe 600 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0011869320 | Amundi PEA Inde (MSCI India) UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0011871078 | Amundi PEA Chine (MSCI China) Screened UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0011871110 | Amundi PEA Nasdaq-100 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0011871128 | Amundi PEA S&P 500 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013380607 | Amundi CAC 40 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013411980 | Amundi PEA Japan (TOPIX) UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013411998 | Amundi PEA Japon (TOPIX) UCITS ETF EUR Hedged Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013412004 | Amundi PEA Amérique Latine (MSCI Emerging Latin America Selection) UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013412269 | Amundi PEA US Tech Screened UCITS ETF - Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013412012 | Amundi PEA Asie Emergente (MSCI Emerging Asia) Screened UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013412020 | Amundi PEA Emergent (MSCI Emerging) ESG Transition UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013412038 | Amundi PEA MSCI Europe UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR0013416716 | Amundi Physical Gold ETC | Pays, Secteurs, Principales positions |
| FR001400S9V0 | Amundi PEA Luxe Monde UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| FR001400U5Q4 | Amundi PEA Monde (MSCI World) UCITS ETF | Rendements calendaires |
| GB00B15KXQ89 | WisdomTree Copper | Pays, Secteurs, Principales positions |
| GB00BJYDH287 | WisdomTree Physical Bitcoin | Pays, Secteurs, Principales positions |
| GB00BLD4ZL17 | CoinShares Physical Bitcoin ETP | Pays, Secteurs, Principales positions |
| GB00BLD4ZM24 | CoinShares Ethereum Staking ETP | Pays, Secteurs, Principales positions |
| IE0000N55FP4 | iShares MSCI Europe Small Cap UCITS ETF | Rendements calendaires |
| IE0002XZSHO1 | iShares MSCI World Swap PEA UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE0002Y8CX98 | WisdomTree Europe Defence UCITS ETF | Rendements calendaires |
| IE0007Y8Y157 | VanEck Quantum Computing UCITS ETF A | Rendements calendaires |
| IE000C6ITGC8 | iShares Quantum Computing UCITS ETF | Rendements calendaires |
| IE000DQLYVB9 | iShares S&P 500 Swap PEA UCITS ETF | Rendements calendaires |
| IE000I8KRLL9 | iShares MSCI Global Semiconductors UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000L6ZMMC4 | Xtrackers FTSE All-World UCITS ETF 1C | Rendements calendaires |
| IE000M7V94E1 | VanEck Uranium and Nuclear Technologies UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000QDFFK00 | BNP Paribas Easy II Nasdaq 100 UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000RDRMSD1 | iShares Blockchain Technology UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000W8WMSL2 | WisdomTree Quantum Computing UCITS ETF | Rendements calendaires |
| IE000XZSV718 | SPDR S&P 500 UCITS ETF Acc | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000YU9K6K2 | VanEck Space Innovators UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE000YYE6WK5 | VanEck Defense UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B02KXK85 | iShares China Large Cap UCITS ETF (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B0M62X26 | iShares € Inflation Linked Govt Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B0M63623 | iShares MSCI Taiwan UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B14X4Q57 | iShares € Govt Bond 1-3yr UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B1FZS350 | iShares Developed Markets Property Yield UCITS ETF USD (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B1XNHC34 | iShares Global Clean Energy Transition UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00B3F81R35 | iShares Core € Corp Bond UCITS ETF (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B3T9LM79 | SPDR € Corp Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B3VVMM84 | Vanguard FTSE Emerging Markets UCITS ETF (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B3WJKG14 | iShares S&P 500 Information Technology Sector UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B40B8R38 | iShares S&P 500 Consumer Staples Sector UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B42NKQ00 | iShares S&P 500 Energy Sector UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B43HR379 | iShares S&P 500 Health Care Sector UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B44Z5B48 | SPDR MSCI ACWI UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B469F816 | SPDR MSCI Emerging Markets UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B4JNQZ49 | iShares S&P 500 Financials Sector UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B4K48X80 | iShares Core MSCI Europe UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B4K6B022 | HSBC EURO STOXX 50 | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B4KBBD01 | iShares S&P 500 Utilities Sector UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B4L5Y983 | iShares Core MSCI World UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B4L5YX21 | iShares Core MSCI Japan IMI UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B4NCWG09 | iShares Physical Silver ETC | Pays, Secteurs, Principales positions |
| IE00B4ND3602 | iShares Physical Gold ETC | Pays, Secteurs, Principales positions |
| IE00B4WXJJ64 | iShares Core Euro Government Bond UCITS ETF (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B52SFT06 | iShares MSCI USA UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B53L3W79 | iShares Core EURO STOXX 50 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B53SZB19 | iShares Nasdaq 100 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B579F325 | Invesco Physical Gold ETC | Pays, Secteurs, Principales positions |
| IE00B5BMR087 | iShares Core S&P 500 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B5M1WJ87 | SPDR S&P Euro Dividend Aristocrats UCITS ETF (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B5W4TY14 | iShares MSCI Korea UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B66F4759 | iShares Euro High Yield Corporate Bond UCITS ETF (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B6R52259 | iShares MSCI ACWI UCITS ETF USD (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B6YX5D40 | SPDR S&P US Dividend Aristocrats UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B8FHGS14 | iShares Edge MSCI World Minimum Volatility UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B8GKDB10 | Vanguard FTSE All-World High Dividend Yield UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00B9CQXS71 | SPDR S&P Global Dividend Aristocrats UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BD4TXV59 | UBS Core MSCI World UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BD6FTQ80 | Invesco Bloomberg Commodity UCITS ETF | Pays, Secteurs, Principales positions |
| IE00BDFBTQ78 | VanEck S&P Global Mining UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BDFL4P12 | iShares Diversified Commodity Swap UCITS ETF | Pays, Secteurs, Principales positions |
| IE00BF0M2Z96 | L&G Battery Value-Chain UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BF3N7094 | iShares € High Yield Corp Bond UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BF4RFH31 | iShares MSCI World Small Cap UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BFZPF546 | iShares J.P. Morgan EM Local Govt Bond UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BG0J4C88 | iShares Digital Security UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BGV5VN51 | Xtrackers Artificial Intelligence and Big Data UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BJ5JNY98 | iShares MSCI World Information Technology Sector Advanced UCITS ETF USD (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BJ5JP097 | iShares MSCI World Financials Sector Advanced UCITS ETF USD (Dist) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BJ5JPG56 | iShares MSCI China UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK5BCD43 | L&G Artificial Intelligence UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK5BQT80 | Vanguard FTSE All-World UCITS ETF (USD) Accumulating | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK5BR626 | Vanguard FTSE All-World High Dividend Yield UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK5BR733 | Vanguard FTSE Emerging Markets UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BK95B138 | iShares $ Treasury Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BKM4GZ66 | iShares Core MSCI EM IMI UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BKPSFC54 | iShares MSCI World Quality Dividend Advanced UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BKPX3K41 | iShares MSCI AC Far East ex-Japan UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BM8R0J59 | Global X Nasdaq 100 Covered Call UCITS ETF | Rendements calendaires, Pays, Secteurs, Principales positions |
| IE00BMG6Z448 | iShares MSCI EM ex-China UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BMW42413 | iShares MSCI Europe Information Technology Sector UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BP3QZ601 | iShares Edge MSCI World Quality Factor UCITS ETF (Acc) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BP3QZ825 | iShares Edge MSCI World Momentum Factor UCITS ETF (Acc) | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BP3QZB59 | iShares Edge MSCI World Value Factor UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BQT3WG13 | iShares MSCI China A UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BTJRMP35 | Xtrackers MSCI Emerging Markets UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BYPLS672 | L&G Cyber Security UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BYTRR863 | SPDR MSCI World Energy UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BYXG2H39 | iShares Nasdaq US Biotechnology UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BYYHSQ67 | iShares MSCI World Quality Dividend Advanced UCITS ETF (Dist) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BYZK4552 | iShares Automation & Robotics UCITS ETF | Les six champs, caractéristiques et cotations sont automatisés |
| IE00BZ163G84 | Vanguard € Corp Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| IE00BZ56SW52 | WisdomTree Global Quality Dividend Growth UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| JE00B1VS3770 | WisdomTree Physical Gold | Pays, Secteurs, Principales positions |
| LU0908500753 | Amundi Core STOXX Europe 600 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1437018838 | Amundi FTSE EPRA NAREIT Global UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1681043599 | Amundi MSCI World Swap UCITS ETF (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1681045370 | Amundi MSCI Emerging Markets UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1681047236 | Amundi Core EURO STOXX 50 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1681048630 | Amundi S&P Global Luxury UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1737652823 | Amundi FTSE EPRA NAREIT Global UCITS ETF Dist | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1834983550 | Amundi STOXX Europe 600 Basic Resources UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1834983634 | Amundi STOXX Europe 600 Basic Materials UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1834986900 | Amundi STOXX Europe 600 Healthcare UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1834988518 | Amundi STOXX Europe 600 Technology UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1875395870 | Xtrackers Nikkei 225 UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU1931975079 | Amundi Core EUR Corporate Bond UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU2089238385 | Amundi Prime Japan UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU2196470426 | Xtrackers Nikkei 225 UCITS ETF 1C (Acc) | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| LU2970735911 | Amundi Core EUR High Yield Bond UCITS ETF | Rendements calendaires |
| LU3038520774 | Amundi STOXX Europe Defense UCITS ETF | Rendements calendaires |
| NL0009690239 | VanEck Global Real Estate UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |
| NL0011683594 | VanEck Morningstar Developed Markets Dividend Leaders UCITS ETF | Les six champs sont couverts ; caractéristiques et cotations restent manuelles |

« Hors collecte » peut aussi signifier non publié ou non applicable. Une part récente n’a pas six années complètes : ses performances YTD, depuis création et périodes glissantes restent manuelles lorsqu’elles existent. Les proxys de simulation ne sont pas remplacés par une série incomplète. Le monétaire overnight n’a pas de composition actions pertinente ; publier son panier de swap comme exposition économique serait incorrect.

## Indices avec au moins un bloc restant manuel

S&P 500, S&P 500 Equal Weight, STOXX Europe 600 et EURO STOXX 50 : les compositions complètes sont raccordées aux fiches mensuelles Amundi avec identité exacte, nombre de titres et poids numériques. Les éditions sont découvertes à chaque collecte ; les dates de composition restent celles de la publication. Le benchmark NET de ces fiches ne remplace pas les conventions de rendement existantes. Voir [qualification du 7 octobre](source-reliability-index-coverage-2026-10-07.md).

| Indice | Bloc hors collecte active |
|---|---|
| CAC 40 (cac40) | Composition / méthodologie, Rendements annuels |
| Dow Jones Industrial Average (dow-jones) | Composition / méthodologie, Rendements annuels |
| DAX (dax) | Composition / méthodologie, Rendements annuels |
| MSCI Korea (msci-korea) | Composition / méthodologie, Rendements annuels |

Russell 2000 : composition automatisée depuis les tables explicitement consacrées à l’indice de la fiche mensuelle Amundi LU1681038672 (pays, secteurs, dix positions pondérées et nombre de titres). Sa convention de rendement TOTAL USD reste issue de FTSE Russell, distincte du NET de la fiche Amundi. Russell 1000 : lecteur du comptage et des onze secteurs imprimés raccordé ; poids individuels du top dix toujours absents de la publication. L’inventaire par champ distingue les observations actives du connecteur configuré. Les photographies archivées ne changent pas de date. Les quatre séries annuelles de sous-jacents sont automatisées : or/argent depuis les lignes Benchmark USD des fiches BlackRock (cours du métal, jamais rendement ETC), Bitcoin/Ethereum depuis les clôtures décembre/décembre de leurs séries spot USD validées. S&P 500 utilise également sa série exacte ^SP500TR USD, dividendes réinvestis. Les mises à jour mensuelles recalculent ces annuels avant leurs audits et publications. Les moyennes mensuelles Banque mondiale pour l’or et les contrats SI=F pour l’argent ne servent pas de substitut aux références métal annuelles.

## Autres données de l’application encore manuelles

- Courtiers : offres commerciales, disponibilité détaillée des produits et conditions hors des profils de tarifs déjà raccordés aux preuves officielles.
- Épargne réglementée : nouvelles règles et hypothèses de simulation hors des paramètres qualifiés. Le taux Livret A et les paramètres réglementaires raccordés sont déjà collectés séparément.
- Fiscalité : nouvelles interprétations et cas particuliers ; lexique et scénarios éditoriaux. Les paramètres structurés qualifiés sont déjà actualisés par la collecte réglementaire.
- Statistiques de ménages : choix des comparaisons et hypothèses hors des publications raccordées. Les collecteurs INSEE actualisent déjà les séries qualifiées de patrimoine, détention, privations, salaires, profils par âge et transmissions.
- Fonds euros et SCPI : rendements de chaque produit et hypothèses éditoriales hors des sources qualifiées. Les moyennes annuelles ACPR et ASPIM sont collectées ; elles ne remplacent pas le rendement d’un produit individuel.
- Profils et biographies des investisseurs : seule la déclaration 13F est collectée. Les actifs hors périmètre 13F ne sont pas ajoutés automatiquement.
- Ajout de nouveaux instruments, choix des sources, compatibilité de nouvelles devises/méthodes et remplacement de sources devenues incompatibles.
- Réparation des connecteurs si un émetteur change son schéma, bloque l’accès ou retire une publication : les tâches réessaient et signalent l’échec, mais ne réécrivent pas seules le code.

## Priorités suivantes

Les lacunes ne se traitent pas toutes de la même manière : une donnée non applicable (pays actions d’un ETC or) doit rester absente ; un calendrier non encore publié attend sa première année complète ; une source exploitable mais non raccordée nécessite un connecteur.

1. Compléter les champs des instruments partiellement raccordés et fiabiliser la disponibilité des pages WisdomTree et du miroir des fiches BNP. 3 instruments restent entièrement hors collecte. Les pays, secteurs et dix positions du Dow Jones Amundi sont raccordés à ses tableaux d’indice datés, en conservant les caractéristiques de la part. Les encours CoinShares sont raccordés aux widgets officiels, avec leur Rate Date réelle ; les pages WisdomTree accessibles fournissent leurs encours datés ; compléter les calendriers exacts et compositions restant listés ci-dessus. CoinShares : les fiches publient un rendement crypto de référence, qui ne remplace pas celui de la part après frais ou staking. Distinguer explicitement les données non applicables, non publiées et réellement à connecter.
2. Compléter les poids du top dix Russell 1000 encore non publiés ; les deux Dividend Aristocrats utilisent désormais leurs fiches S&P exactes (tables natives et lecture concordante des légendes sectorielles à deux résolutions) en conservant exactement la variante de rendement et la devise existantes. Suivre le renouvellement annuel automatique ; les sources sans nouveau millésime gardent leur dernière période documentée.
3. Étendre les sources renouvelables aux produits et paramètres encore hors des collectes économiques et réglementaires déjà qualifiées. Les caractéristiques (réplication, distribution, domicile, couverture de change, PEA) sont exclues des priorités à la demande de l’utilisateur.
4. Fiabiliser la disponibilité des collecteurs ; conserver la distinction entre taux réglementaire effectif, moyenne de marché et rendement d’un produit individuel.

Régénération : `npm run report:automation`. Ce rapport décrit une couverture, pas une garantie de disponibilité permanente des émetteurs.
