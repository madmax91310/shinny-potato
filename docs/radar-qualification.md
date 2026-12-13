# Qualification des canaux · 13 décembre 2026

**B — essai restreint envisageable sous accord séparé.** Uniquement l’index XML des actualités Particuliers de la DILA et le flux RSS Épargnants de l’AMF. Objectif limité à la tenue du poste local et à la découverte de pistes pédagogiques institutionnelles. Aucun incident bancaire en direct, lancement de courtier ou avis de modification d’un ETF ne peut être garanti. Aucune activation.

[Registre par canal](radar-canaux.csv) · [Guide local et arrêt](radar-72h.md) · [Références indépendantes](radar-qualification-reference.json)

## Périmètre avant et après

Départ 0479de5c, identique à la tête distante. Entre d4e349a9 et ad67ac6e sur master, modifications parallèles des courtiers et du comparatif ETF sans modification du Radar. Aucun besoin d’intégrer ces changements au brouillon.

|Besoin|Avant|Après|Utilité réelle|
|---|---|---|---|
|Service Public|RSS et fiches HTML, portée du droit incertaine|DILA XML 3.5 uniquement|Droits et démarches au jour, vérification des révisions|
|Pédagogie ETF et courtage|Exemples préparés|RSS officiel AMF 22|PEA, ETF, médiation et précautions. Aucune certification de produit|
|Médiateur AMF|Non testé|RSS 27 vérifié hors ligne après lecture ponctuelle|Recouvre 33 liens, complément historique exclu du pilote|
|Bourse Direct|Bloqué|Bloqué|Veille humaine PEA, offres et tarifs|
|Revolut|Statuts résolus et actualités antérieures|Bloqué sur les quatre canaux|Lecture humaine du statut, des communiqués, des conditions et des avis clients|
|ETF structurels|Fragments et mesures financières|Contrôle de notices synthétiques hors ligne seulement|Pas de flux autorisé de changements de parts identifié|

### Droits et qualité des preuves

La [fiche DILA, pages 1 et 2](https://echanges.dila.gouv.fr/OPENDATA/SERVICE-PUBLIC/DILA_ACTUALITES_PARTICULIERS_SERVICE-PUBLIC_GOUV_FR_Presentation_20251001.pdf) documente la livraison quotidienne par téléchargement direct, gratuite et réutilisable sous [Licence Ouverte v2.0](https://static.data.gouv.fr/resources/licence-ouverte-2-0/20260909-072646/etalab-licence-ouverte-v2.0.pdf). Le [catalogue](https://www.data.gouv.fr/api/1/datasets/service-public-gouv-fr-actualites-particuliers/) impose la paternité Service-Public.gouv.fr / DILA, le nom du fichier, son URL complète et sa date, ainsi que la prise en compte du forum de corrections. Vérifier ce forum avant et après tout essai. Le fichier robots de l’hôte de téléchargement répond 403. La permission retenue est celle du téléchargement explicite du jeu XML dédié. Pas de parcours du site grand public ni de reconstruction d’un article par scraping.

Source du contrôle : Service-Public.gouv.fr / DILA, [index.xml](https://lecomarquage.service-public.gouv.fr/actu/3.5/part/xml/actualites/index.xml) du 13 décembre 2026. L’index date sa génération à 02 h 41 sans fuseau, le serveur indique une dernière modification à 01 h 41 UTC. Sur 466 références, A15144 est écartée pour incohérence entre première mise en ligne du 7 octobre et mise à jour du 22 septembre. Les autres restent utilisables. Le titre et l’introduction sont comparés par empreinte. Seule une révision datée ultérieure permet une correction établie. Une découverte le jour du démarrage sans heure prouvée reste silencieuse.

L’AMF propose [explicitement les abonnements RSS](https://www.amf-france.org/fr/abonnements-flux-rss). Sa [rubrique de reproduction électronique](https://www.amf-france.org/fr/mentions-legales-et-editoriales) permet l’usage sous conditions. Attribution, date de mise à jour du flux, lien explicite et intégrité des titres, sans logo ni illustration. Pas de lecture des pages liées. [Robots AMF](https://www.amf-france.org/robots.txt) vérifié avant les lectures. Sources du contrôle : [AMF Épargnants](https://www.amf-france.org/fr/flux-rss/display/22) et [Dossiers du médiateur](https://www.amf-france.org/fr/flux-rss/display/27), mis à jour le 13 décembre 2026 à 14 h 05 et 14 h 08 UTC, ©Autorité des marchés financiers – droits réservés. Les 33 publications communes ont mêmes URL canoniques, titres et dates mais des descriptions de rubrique différentes. Un premier décompte par description ne les avait pas groupées. Correction du rapprochement sur ces données, vérification de régression et non validation indépendante de ce rapprochement. L’absence de datation propre à une correction AMF impose la vérification humaine.

L’adaptateur conserve des métadonnées et empreintes des index dans le dossier utilisateur privé et les preuves minimales des sujets retenus. Les cartes pointent vers les pages publiques pour vérification humaine. Aucun texte intégral de tiers ou historique personnel dans le dépôt. La date d’un fichier, la publication initiale et une modification de fond ont trois rôles distincts.

### Limites bancaires

Les [mentions légales de Bourse Direct](https://groupe.boursedirect.fr/mentions-legales) interdisent la récupération automatique. Aucun appel au domaine pour cette qualification. Le [BALO](https://www.data.gouv.fr/datasets/balo) est une piste gratuite pour certaines opérations légales, publiée trois fois par semaine, pas pour l’ouverture commerciale d’un PEA ou une baisse de frais. La recherche du catalogue public sur le nom du courtier ne produit pas de jeu équivalent. Aucune syndication tierce gratuite et autorisée identifiée. Les pages de tarifs suivies par d’autres outils ne confèrent aucun droit supplémentaire.

Les [conditions du site Revolut](https://www.revolut.com/fr-FR/legal/website-terms-and-conditions/) permettent des extraits personnels et réservent les usages commerciaux. Aucune autorisation établie pour ce robot éditorial. Le [robots.txt](https://www.revolut.com/robots.txt) restreint notamment les API et fichiers JSON. Aucun nouvel accès au widget ou aux annonces. Dans la capture publique antérieure du 13 décembre, les 31 services comportent 29 lignes Incident et 12 Maintenance mentionnant FR, toutes résolues. Ce sont des lignes par service, pas nécessairement des événements distincts. Dernière identification FR le 7 décembre à 07 h 45 UTC, pas une preuve de l’heure de publication. L’état actif reste exclusivement simulé. Le statut inconnu ne confirme rien et un rétablissement clôt le dossier.

La page de presse française contient aussi des annonces internationales. Les pages contractuelles publiques lues à titre documentaire montrent une version des conditions applicable le 2 décembre et une version Standard applicable le 19 décembre 2026, sauf exceptions. Aucune des deux dates ne prouve le jour d’annonce. Certaines notifications précontractuelles se font par courriel, certaines indications de coût et fonctionnalités par l’application. Pas d’accès aux comptes, messages, conditions personnalisées, autres formules ou déploiements progressifs. Ces deux changements publics sont des lacunes de couverture et restent manuels.

### Inventaire ETF et courtiers

Les références suivantes de PUBLICATION_SOURCES et radar-news sont inventoriées, sans autorisation présumée. Le registre détaille les vérifications prioritaires. Pour les autres, conditions de collecte, de conservation, de redistribution, cadence et disponibilité non qualifiées. Aucune lecture de données, aucune conservation et zéro demande prévue.

|Canal du dépôt|Point existant et angle mort|
|---|---|
|Invesco|[Médias UK](https://www.invesco.com/uk/en/about-us/media-hub.html), marché français à établir|
|BNP AM|[Presse groupe](https://www.bnpparibas-am.com/en/media-centre/), détail de part absent des garanties|
|Xtrackers et DWS|[ETF UK](https://etf.dws.com/en-gb/about-us/press-releases/) et [groupe](https://www.dws.com/en-gb/Our-Profile/media/media-releases/), risque de reprises|
|WisdomTree|[Presse](https://www.wisdomtree.com/fr/press-room), ETF et ETP à séparer|
|HANetf|[Sitemap](https://hanetf.com/press_releases-sitemap.xml), date de fichier insuffisante|
|Vanguard|[Presse professionnelle UK](https://www.vanguard.co.uk/professional/contact-us/press-releases), aucun droit de collecte grand public établi|
|Autres émetteurs|Pas d’index d’avis qualifié pour VanEck, JPMorgan AM, HSBC AM ou Franklin Templeton|
|Autres banques|[Fortuneo](https://www.fortuneo.fr/tarifs), [BoursoBank](https://www.boursobank.com/), [La Banque Postale](https://www.labanquepostale.fr/particulier/footer/tarifs.html), [BPCE](https://newsroom.groupebpce.fr/), [Saxo](https://www.home.saxo/fr-fr/about-us/media-center) restent hors périmètre, tarifs et offres non couverts|

Les fiches de part enregistrées dans src/data/instrument-pea.js pour FR001400U5Q4 et IE0002XZSHO1 sont des preuves ponctuelles historiques au 29 septembre, pas des avis de modification. Les recherches ETF et OPCVM du catalogue data.gouv.fr n’ont fourni aucun index de remplacement dans ces requêtes. Les avis officiels de l’émetteur, l’ISIN, la part, la devise, le marché et les dates restent à vérifier manuellement. Aucun changement de la base financière.

Le contrôle expérimental etf-notice.mjs vérifie les identités et dates des notices déjà structurées. Six cas positifs fictifs couvrent frais en points de base annuels, éligibilité dans les deux sens, fusion avec ISIN de destination, liquidation du fonds et changement d’indice. Une radiation locale reste séparée. Dix erreurs d’identité, de valeur, de périmètre ou de date restent à vérifier. Six types de mesures courantes sont exclus. Aucune preuve de découverte réelle de ces changements.

## Mesure et comparaison

Le [panel](radar-qualification-reference.json) a été fixé avant le premier passage des adaptateurs sur les captures, séparément des sorties. Les titres étaient visibles lors de la sélection, la revue n’est pas à double insu. Les archives sont évaluées en deux temps. Présence de la notice dans l’index puis intérêt potentiel du titre avant filtrage du stock. Un thème détecté n’est pas une alerte. Les deux contrats bancaires hors périmètre sont suivis séparément.

|Famille|Retrouvés dans les index|Titres repérés parmi les attendus|Manqués|Faux thèmes sur négatifs|
|---|---|---|---|---|
|Courtage AMF|6/6|6/6|0|non mesurable|
|ETF pédagogique|1/1|1/1|0|non mesurable|
|Banque DILA|3/3|2/2|0|0/1|
|Épargne DILA|4/4|3/3|0|0/1|
|Institution AMF|2/2|non mesurable|0|0/2|
|Médiateur, hors pilote|6/6|2/6|4|non mesurable|
|Revolut conditions et frais|0/2 par les canaux retenus|non mesurable|2 hors couverture|non mesurable|

Les quatre omissions par titre du médiateur concernent régime matrimonial, purge du carnet d’ordres, PER unique et information du conseiller. Pas de réglage sur ces échecs. Le contrôle porte sur 22 notices choisies, sans doublon dans la sélection. Aucun sujet proposé sur le stock. Fausses cartes de stock observées : zéro sur les 772 identités des trois listes, dont une incohérente. Rappel prospectif, précision des cartes, délai public et doublons prospectifs **non mesurables pour toutes les familles**. Les 250 signaux techniques ETF historiques relèvent des régressions, pas du panel.

Rejeu indépendant sans réseau, depuis la racine avec les captures locales autorisées non fournies dans le dépôt :

```sh
node scripts/radar-lab/verify-qualification.mjs /chemin/prive/captures
node scripts/radar-lab/qualification.test.mjs
node scripts/radar-lab/pilot72.test.mjs
```

Le script exige les octets XML décompressés amf22.raw, xml3 et amf27.raw correspondant aux trois SHA-256 du panel. À défaut, les tests synthétiques sont autonomes. Lors d’un essai ultérieur, relever indépendamment les deux listes aux bornes, conserver séparément l’arrivée des versions, les preuves et les absents, sceller le corrigé avant ouverture des cartes, puis suivre la procédure review72.mjs du guide. Réserver un autre panel en cas de réglage.

## Budget et décision

Le protocole horaire antérieur avait une erreur 429 injectée à H+4, un refus Retry-After à H+5 et aucun lancement programmé à H+12. Ainsi 71 passages sur 72 et 69 utilisables. Aucune anomalie inexpliquée sur ce décompte. Hors ligne, le test historique conserve son enveloppe de 216 requêtes factices. Le nouveau mode réel est plafonné à 15.

|Canal|Cadence étudiée|Demandes en 72 h|Décision|
|---|---|---|---|
|Incidents|15 min|288 index avant détails|0 autorisée|
|Annonces|30 min|144 index avant détails|0 autorisée|
|Institutions|60 min|72 par source|Non justifié par les mises à jour|
|AMF Épargnants|6 h|12|Âge HTTP constaté de 2 h 56 min 12 s. Aucun SLA de mise en cache|
|DILA XML|24 h|3|Mise à jour quotidienne documentée|

Aucune pagination, aucun détail, aucune reprise additionnelle, aucune redirection, aucune demande vers les autres hôtes. Une erreur consomme sa réservation. Les prochaines tentatives se font dans les créneaux suivants, sans décaler H+72. 3 858 480 octets de corps à taille constante sans réponse 304, maximum utile 15 Mo décodés hors protocole et dépassement du dernier bloc, état privé plafonné à 8 Mo, 651 098 octets pour la simulation de trois listes. Poste local existant, surcoût de service nul. Horloge synchronisée indispensable, pas de rattrapage si poste en veille. Le contrôle des intervalles ne constitue pas un engagement du fournisseur.

Conserver les objectifs de 30, 60, 120 et 720 minutes. Aucun des trois premiers n’est démontrable ici. Même la cible pédagogique de 12 h est incertaine, surtout pour la DILA. Ce protocole technique distinct de 12 passages ne valide ni le seuil horaire 70/72, ni 68/72 DILA, ni le protocole de six semaines. Aucun feu vert éditorial ou élargissement automatique.
