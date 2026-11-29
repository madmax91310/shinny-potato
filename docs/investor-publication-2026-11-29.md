# Portefeuilles d’investisseurs · audit du 29 novembre 2026

La version publique de départ servait le code `f9e6984de5d774ab1de4fcccf929f150d953277a` avec les données `83badeb0c7c70593c24529c76c23c849b4ae54d9`. La route directe passe par la redirection du document 404 Pages. Les PR #1407 et #1409 sont incluses dans l’historique. La PR #1386, encore ouverte, modifie le rendu investisseur sur sa branche. [Outil public](https://madmax91310.github.io/shinny-potato/portefeuilles-investisseurs) · [Build public](https://madmax91310.github.io/shinny-potato/build-info.json) · [PR #1386](https://github.com/madmax91310/shinny-potato/pull/1386)

Sur le site de départ, les 28 métadonnées signalaient un HTTP 403 le 28 novembre. Le navigateur a téléchargé 26 images, contre deux blocages. Brad Gerstner avait déjà le PNG du T3, avec un texte T2 à revoir. Les 26 profils disposant d’un texte de référence partageaient la même phrase de contexte. Le presse-papiers Chromium, après autorisation de lecture et d’écriture, a restitué les deux textes d’Ackman à l’identique. [Run initial](https://github.com/madmax91310/shinny-potato/actions/runs/46185786383)

## Données et collecte

Le collecteur commence par le CIK et l’historique EDGAR officiel, puis lit la couverture et les tables XML du dernier dépôt de positions. Les notifications sans table restent distinctes. Une correction qui ajoute des lignes demande une consolidation documentée. Les relevés identiques conservent leur date de collecte. Une tentative en échec préserve les données et la date déjà enregistrées. La cadence EDGAR est de quatre requêtes par seconde au plus, et le client réutilise le transport SEC du dépôt avec l’adresse de contact publique déjà déclarée. Un refus ouvre une pause de cinq minutes. [Accès SEC](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data) · [Formulaire et unité](https://www.sec.gov/files/form13f.pdf)

La collecte réelle du 29 novembre a relu et rapproché 26 dépôts déjà qualifiés. Le journal du 28 novembre montre que FolioFact avait commencé à paginer les positions avant les 403. Dans le premier essai CI de cette PR, le runner a reproduit le refus sur `data.sec.gov/submissions/CIK0001418814.json` puis sur `www.sec.gov/Archives/edgar/data/1418814/000141881426000006/index.json` après la découverte FolioFact. La requête de découverte et les fichiers d’origine ont répondu depuis l’environnement de travail. Le correctif réutilise l’identité de collecte fournie par le propriétaire en octobre, qui avait déjà rétabli l’accès SEC depuis un runner GitHub pour les fiches pratiques. [Premier essai CI](https://github.com/madmax91310/shinny-potato/actions/runs/46291362830/job/141435474445) · [PR #775](https://github.com/madmax91310/shinny-potato/pull/775)

- **Ackman.** Le déclarant 13F est Pershing Square Inc., société cotée englobant la société de gestion Pershing Square Capital Management, L.P. Cette dernière renvoie au dépôt du groupe dans son 13F-NT. Les 17 lignes brutes, regroupées en 16 positions, totalisent 30 796 550 126 $US sans options. La ligne COM 71531U102 représente 184 289 699 actions ordinaires et 10 309 165 762 $US, soit 33,4751 %. Le 13G/A identifie Pershing Square Partner Group, LLC comme détenteur direct de ce bloc. Les actions supplémentaires sous convention de vote relèvent du calcul de détention effective du 13G/A. Le 10-Q distingue la société, la gestion des fonds et les actifs sous gestion. Le relevé du groupe ne mesure ni ces actifs ni le patrimoine personnel d’Ackman. [13F et table](https://www.sec.gov/Archives/edgar/data/2026053/000117266126005427/0001172661-26-005427-index.htm) · [13F-NT](https://www.sec.gov/Archives/edgar/data/1336528/000117266126005462/xslForm13F_X02/primary_doc.xml) · [13G/A](https://www.sec.gov/Archives/edgar/data/2026053/000119312526460730/xslSCHEDULE_13G_X02/primary_doc.xml) · [10-Q du T3](https://www.sec.gov/Archives/edgar/data/2026053/000119312526450239/ps-20260930.htm)
- **Comparaisons Ackman.** Uber, Amazon, Microsoft et Meta classe A totalisent 8 606 411 550 $US, soit 27,946 %. Les deux lignes Howard Hughes COM 44267T102, déclarées avec des combinaisons différentes de gérants, valent 1 387 888 952 et 662 580 000 $US. Leur somme de 2 050 468 952 $US représente 6,658 %. Restaurant Brands COM 76131D103 vaut 1 564 263 175 $US, soit 5,079 %. Le texte arrondit respectivement à 33,5 %, 30,8 et 10,3 milliards, 27,9 %, 6,7 % et 5,1 %. [Table SEC](https://www.sec.gov/Archives/edgar/data/2026053/000117266126005427/infotable.xml)
- **Altimeter.** T3 2026, 17 lignes brutes pour 10 308 735 663 $US. L’unique ligne d’options vaut 511 560 000 $US. Le dénominateur hors options est 9 797 175 663 $US. La couverture indique 10 309 080 051 $US, soit 344 388 $US de plus. L’écart reste signalé dans l’outil, les exports et le texte long. Nvidia, Cerebras et TSMC totalisent 40,3 % hors options. [Dépôt SEC](https://www.sec.gov/Archives/edgar/data/1541617/000154161726000010/0001541617-26-000010-index.htm)
- **Duquesne.** 65 lignes au T3, pour 4 470 867 unités brutes dans la table, 4 470 866 en couverture et 4 148 873 hors options. Le formulaire prévoit des dollars entiers. Les 4 470 867 000 $US du fournisseur restent contradictoires. Aucun amendement correctif T3 identifié dans les soumissions récentes. Le T2 incomplet reste visible dans le détail. [Dépôt SEC](https://www.sec.gov/Archives/edgar/data/1536411/000153641126000011/0001536411-26-000011-index.htm) · [Historique](https://data.sec.gov/submissions/CIK0001536411.json)
- **Baupost.** 21 lignes au T3, 5 045 853 en couverture et dans la table, sans options. Le fournisseur indique 5 045 853 000 $US. Aucun amendement correctif T3 identifié. Le dossier reste bloqué. [Dépôt SEC](https://www.sec.gov/Archives/edgar/data/1061768/000106176826000015/0001061768-26-000015-index.htm) · [Historique](https://data.sec.gov/submissions/CIK0001061768.json)
- **Oaktree.** T2 conservé pour le déclarant de ce profil. Le T3 est une notification sans table de ce déclarant. [Historique SEC](https://data.sec.gov/submissions/CIK0000949509.json)

## Portraits

Le manifeste passe de 15 à 16 portraits prêts et de 13 à 12 remplacements. Le nouveau portrait de Stanley Druckenmiller est l’image fixe de son entretien publiée par The Bridgespan Group sous CC BY 4.0. L’original Brightcove est conservé. Le détourage conserve les proportions et la marque de la source sur l’image. Le portrait peut être utilisé après qualification financière du dossier. Les références, crédits et modifications figurent dans le registre et le manifeste. [Entretien et licence](https://www.bridgespan.org/insights/stanley-druckenmiller/a-vehicle-for-structured-giving-stanley-druckenmi) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Registre](../public/asset-art/investors/sources.json) · [Manifeste](../public/data/investors/media/manifest.json)

| Profil | Sources examinées et issue |
| --- | --- |
| Daniel Loeb | Le fichier Commons sous CC BY 3.0 est un dessin signé, comme le montre l’original en pleine résolution. Le portrait Third Point et la photo Telegraph reproduite dans un document de l’assemblée de New York ne présentent pas de licence de réutilisation. Le Daniel Loeb photographié par l’US Air Force est un homonyme. [Commons](https://commons.wikimedia.org/wiki/File:Daniel_Loeb,_Third_Point.jpg) · [Third Point](https://www.thirdpoint.com/) · [Assemblée](https://nyassembly.gov/write/upload/publichearing/000739/000531.pdf) · [US Air Force](https://www.dvidshub.net/news/109982/self-defense-dont-helpless-victim) |
| Leopold Aschenbrenner | Auteur identifié sur son blog et dans l’entretien Dwarkesh. Aucun droit de détourage et de republication affiché pour les images. Pas de fichier Commons identifié. [Blog](https://www.forourposterity.com/) · [Entretien](https://www.dwarkesh.com/p/leopold-aschenbrenner) |
| Stanley Druckenmiller | Biographie Berkeley et photos d’agence écartées pour les droits. Image fixe The Bridgespan Group retenue avec la licence affichée pour l’entretien. [Berkeley](https://gspp.berkeley.edu/archived/files/page/Druckenmiller_Bio.pdf) · [Bridgespan](https://www.bridgespan.org/insights/stanley-druckenmiller/a-vehicle-for-structured-giving-stanley-druckenmi) |
| Terry Smith | L’image Commons homonyme est celle d’un musicien. La page Fundsmith identifie le gérant, sans autorisation de réutilisation de la photo. [Commons](https://commons.wikimedia.org/wiki/File:Terry_Smith.jpg) · [Fundsmith](https://www.fundsmith.co.uk/about-us/) |
| Baker Bros. Advisors | Felix Baker est identifié comme cofondateur par Stanford. La légende attribue son portrait à Felix Baker sans licence de republication. Aucune photo Commons correspondante qualifiée. Le déclarant reste Baker Bros. Advisors LP. [Stanford](https://news.stanford.edu/stories/2017/08/stanfords-board-trustees-elects-two-new-members) |
| Philippe Laffont | Milken et CFA Montréal identifient le fondateur de Coatue. Les portraits de conférence examinés ne donnent pas d’autorisation de modifier et republier. [Milken](https://milkeninstitute.org/events/middle-east-and-africa-summit-2022/speakers/philippe-laffont) · [CFA Montréal](https://www.cfamontreal.org/static/uploaded/Files/Conferenciers/2024-2025/2024_11_19_Philippe-Laffont_BIO.pdf) |
| David Einhorn | Sohn et WSOP identifient le gérant. La photo WSOP est créditée à Neil Stoddart, sans licence de réutilisation publiée. Aucun fichier Commons admissible trouvé. [Sohn](https://www.sohnconference.org/davideinhorn) · [WSOP](https://www.wsop.com/news/introducing-eight-millionaires-meet-your-final-table-for-the-big-one-for-one-drop/) |
| Andreas Halvorsen | La photo Sun Valley identifie le gérant et porte le crédit Scott Olson/Getty Images. Les recherches Commons et Flickr n’ont pas confirmé de photo libre du même sujet. [Getty](https://www.gettyimages.co.uk/detail/news-photo/andreas-halvorsen-chief-executive-officer-of-viking-global-news-photo/480051214) |
| Tom Gayner | La biographie Coca-Cola et les publications du fonds universitaire identifient la personne. Licence de détourage et republication non trouvée. [Coca-Cola](https://www.coca-colacompany.com/about-us/board-of-directors/thomas-gayner) · [Rapport universitaire](https://static1.squarespace.com/static/653c3f03dc9e247d2878c59a/t/653eef3046e40866c7aebe32/1698623285780/GFSIF%2BYear%2B1%2BAnnual%2BReport.pdf) |
| Mason Morfit | Stanford Directors’ College propose une photo sans licence de réutilisation vérifiée. Les photos Getty/IMDB sont des images d’agence. [Stanford](https://conferences.law.stanford.edu/directorscollege2023/speakers/mason-morfit/) · [Getty](https://www.gettyimages.co.uk/photos/mason-morfit) |
| Pat Dorsey | La page de Dorsey Asset Management et le document YIS identifient le fondateur. Droits de réutilisation non documentés. Les portraits historiques Commons/Library of Congress sont des homonymes. [Dorsey Asset Management](https://dorseyasset.com/who-we-are/) · [YIS](https://yis.org/wp-content/uploads/2017/03/YIS-Interview-with-Pat-Dorsey.pdf) |
| Robert Vinall | La conférence Value Investor a un portrait identifié. Pas de licence de modification et republication affichée sur la fiche. [Value Investor Conference](https://www.geniusofbuffett.com/es/past-speakers) |
| Gavin Baker | Atreides, Sohn Montréal et Columbia Business School identifient le fondateur. Le droit de reproduire et détourer leurs portraits n’est pas indiqué. [Atreides](https://atreidesmgmt.com/team/) · [Sohn](https://sohnmontreal.org/speaker/gavin-baker/) · [Columbia](https://business.columbia.edu/sites/default/files-efs/imce-uploads/Graham%20%26%20Doddsville_Issue%2043_vF.pdf) |

## Maintenance

Les textes suivent le dénominateur hors options. Les variantes réutilisables ont des conditions explicites et s’appuient sur les CUSIP et classes du relevé relu. Elles exigent une déclaration financière qualifiée, le même déclarant, l’absence d’avertissement de rapprochement et la présence des titres. Selon l’angle, elles imposent aussi un rang, un nombre de positions, un ordre entre deux sommes ou une plage de poids. Pour Dorsey, deux rédactions couvrent les deux sens de la comparaison pharma/publicité. L’égalité ne déclenche aucune des deux. Les observations liées à une détention directe ou à une anomalie de source, comme Ackman, Altimeter et Fundsmith, sont liées au dépôt relu. Un angle qui cesse d’être vrai passe à « À réviser ». Les brouillons personnalisés conservent leur base de validation.

Les textes comportent la mention « Pas un conseil financier ». Pour les portraits sous licence avec attribution, l’auteur, la licence, le détourage et le lien d’origine accompagnent aussi le texte à copier. Les crédits demeurent dans le PNG et l’export détaillé.

## Matrice

| Profil | Déclarant et trimestre | Finance | Texte | Centre du PNG | PNG |
|---|---|---|---|---|---|
| Mason Morfit | [ValueAct Holdings, L.P. · T3 2026](https://www.sec.gov/Archives/edgar/data/1418814/000141881426000006/) | 6 177 720 948 $US hors options | Relu · court 265/280 | Symbole | Disponible |
| Pat Dorsey | [Dorsey Asset Management, LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1671657/000139834426020103/) | 1 712 548 933 $US hors options | Relu · court 245/280 | Symbole | Disponible |
| Robert Vinall | [RV Capital AG · T3 2026](https://www.sec.gov/Archives/edgar/data/1766596/000176659626000014/) | 403 936 420 $US hors options | Relu · court 243/280 | Symbole | Disponible |
| Howard Marks | [OAKTREE CAPITAL MANAGEMENT LP · T2 2026](https://www.sec.gov/Archives/edgar/data/949509/000094950926000005/) | 5 310 831 670 $US hors options · notification au T3 | Relu · court 266/280 | Portrait prêt | Disponible |
| Prem Watsa | [FAIRFAX FINANCIAL HOLDINGS LTD/ CAN · T3 2026](https://www.sec.gov/Archives/edgar/data/915191/000110465926127473/) | 2 648 176 662 $US hors options | Relu · court 241/280 | Portrait prêt | Disponible |
| Gavin Baker | [Atreides Management, LP · T3 2026](https://www.sec.gov/Archives/edgar/data/1777813/000177781326000013/) | 10 741 425 085 $US hors options | Relu · court 245/280 | Symbole | Disponible |
| David Einhorn | [DME Capital Management, LP · T3 2026](https://www.sec.gov/Archives/edgar/data/1489933/000117266126005372/) | 3 553 265 746 $US hors options | Relu · court 254/280 | Symbole | Disponible |
| Andreas Halvorsen | [VIKING GLOBAL INVESTORS LP · T3 2026](https://www.sec.gov/Archives/edgar/data/1103804/000110380426000010/) | 32 703 894 076 $US hors options | Relu · court 239/280 | Symbole | Disponible |
| Brad Gerstner | [Altimeter Capital Management, LP · T3 2026](https://www.sec.gov/Archives/edgar/data/1541617/000154161726000010/) | 9 797 175 663 $US hors options · écart de couverture documenté | Relu · court 198/280 | Portrait prêt | Disponible |
| Tom Gayner | [Markel Group Inc. · T3 2026](https://www.sec.gov/Archives/edgar/data/1096343/000109634326000085/) | 12 839 103 847 $US hors options | Relu · court 226/280 | Symbole | Disponible |
| David Tepper | [APPALOOSA LP · T3 2026](https://www.sec.gov/Archives/edgar/data/1656456/000165645626000004/) | 7 559 628 593 $US hors options | Relu · court 268/280 | Portrait prêt | Disponible |
| Bill Ackman | [PERSHING SQUARE INC. · T3 2026](https://www.sec.gov/Archives/edgar/data/2026053/000117266126005427/0001172661-26-005427-index.htm) | 30 796 550 126 $US hors options | Relu · court 254/280 | Portrait prêt | Disponible |
| Berkshire Hathaway | [Berkshire Hathaway Inc · T3 2026](https://www.sec.gov/Archives/edgar/data/1067983/000119312526463399/) | 304 196 581 325 $US hors options | Relu · court 239/280 | Portrait prêt | Disponible |
| Cathie Wood | [ARK Investment Management LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1697748/000110465926126785/) | 17 373 614 456 $US hors options | Relu · court 254/280 | Portrait prêt | Disponible |
| Peter Thiel | [Thiel Macro LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1562087/000131586326000787/) | 460 194 159 $US hors options | Relu · court 246/280 | Portrait prêt | Disponible |
| Stanley Druckenmiller | [Duquesne Family Office LLC · T3 examiné, T2 conservé](https://www.sec.gov/Archives/edgar/data/1536411/000153641126000011/) | Bloquée · facteur 1 000 non établi | Bloqué | Portrait prêt | Bloqué |
| Daniel Loeb | [Third Point LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1040273/000104027326000004/) | 4 542 594 933 $US hors options | Relu · court 246/280 | Symbole | Disponible |
| Leopold Aschenbrenner | [Situational Awareness LP · T3 2026](https://www.sec.gov/Archives/edgar/data/2045724/000093583626000610/) | 532 680 878 $US hors options | Relu · court 235/280 | Symbole | Disponible |
| Li Lu | [Himalaya Capital Management LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1709323/000204358526000030/) | 3 781 431 260 $US hors options | Relu · court 241/280 | Portrait prêt | Disponible |
| Gates Foundation Trust | [GATES FOUNDATION TRUST · T3 2026](https://www.sec.gov/Archives/edgar/data/1166559/000110465926128337/) | 29 893 737 492 $US hors options | Relu · court 262/280 | Portrait prêt | Disponible |
| Seth Klarman | [Baupost Group LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1061768/000106176826000015/) | Bloquée · facteur 1 000 non établi | Bloqué | Portrait prêt | Bloqué |
| Terry Smith | [Fundsmith LLP · T3 2026](https://www.sec.gov/Archives/edgar/data/1569205/000156920526000014/) | 12 922 460 889 $US hors options · écart fournisseur documenté | Relu · court 248/280 | Symbole | Disponible |
| Mohnish Pabrai | [Dalal Street, LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1549575/000154957526000023/) | 362 064 212 $US hors options | Relu · court 253/280 | Portrait prêt | Disponible |
| Christopher Hohn | [TCI FUND MANAGEMENT LTD · T3 2026](https://www.sec.gov/Archives/edgar/data/1647251/000164725126000011/) | 49 583 884 496 $US hors options | Relu · court 222/280 | Portrait prêt | Disponible |
| Baker Bros. Advisors | [BAKER BROS. ADVISORS LP · T3 2026](https://www.sec.gov/Archives/edgar/data/1263508/000110465926128308/) | 21 044 442 318 $US hors options | Relu · court 237/280 | Symbole | Disponible |
| Carl Icahn | [ICAHN CARL C · T3 2026](https://www.sec.gov/Archives/edgar/data/921669/000153949726002964/) | 9 428 081 917 $US hors options | Relu · court 248/280 | Portrait prêt | Disponible |
| Philippe Laffont | [COATUE MANAGEMENT LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1135730/000091957426007862/) | 54 495 247 703 $US hors options | Relu · court 246/280 | Symbole | Disponible |
| Renaissance Technologies | [RENAISSANCE TECHNOLOGIES LLC · T3 2026](https://www.sec.gov/Archives/edgar/data/1037389/000103738926000062/) | 73 424 247 652 $US hors options | Relu · court 251/280 | Portrait prêt | Disponible |

## Cinq textes longs prêts à copier

### Bill Ackman

👀 Il y a un chiffre qui saute aux yeux dans le relevé de Pershing Square Inc. signé par Bill Ackman : une seule ligne pèse 33,5 %.

Au 3ᵉ trimestre 2026, les positions déclarées représentaient 30,8 milliards de dollars hors options, dont 10,3 milliards de dollars en actions ordinaires de Pershing Square Inc. 🤑

Ces actions sont détenues directement par Pershing Square Partner Group, LLC. Pershing Square Inc. est la société cotée qui englobe Pershing Square Capital Management, la société qui gère les fonds. Le relevé rassemble les positions déclarées par Pershing Square Inc. pour son groupe et les gérants inclus.

Pour te donner une idée, Uber, Amazon, Microsoft et Meta pèsent 27,9 % à elles quatre. Même en les additionnant, on reste en dessous de la première ligne 😅

Ce que je trouve intéressant, c’est qu’à côté de ces grands noms, on retrouve aussi de l’immobilier avec Howard Hughes (6,7 %) et de la restauration rapide avec Restaurant Brands (5,1 %). Il y a plusieurs secteurs, mais quand une seule action pèse un tiers du relevé, la moindre grosse baisse sur cette ligne se ressent sur l’ensemble.

Perso, même avec une grosse conviction, je me demande comment je réagirais si une action qui pèse aussi lourd dans mon portefeuille perdait 30 %.

Pas un conseil financier.

Portrait détouré · Senate Democrats · CC BY 2.0
https://commons.wikimedia.org/wiki/File%3ABill_Ackman_%2826410186110%29_%28cropped%29.jpg

Et vous, avec un portefeuille comme celui-là, vous dormiriez bien ? 👇

### Brad Gerstner

💻 Nvidia, Cerebras et TSMC ont toutes les trois un pied dans les puces. Elles n’y gagnent pas leur argent de la même manière.

Au T3 2026, ces trois lignes pèsent 40,3 % des 9,8 milliards de dollars déclarés hors options par Altimeter. Nvidia (23,3 %) conçoit notamment les GPU des centres de données. Cerebras (10,3 %) fabrique des systèmes autour d’une puce de la taille d’une galette de silicium. Et TSMC (6,7 %) fabrique des puces pour ses clients.

Meta pèse 12,6 % à côté. Là, on passe du côté d’une entreprise qui achète du calcul pour ses propres services. C’est ce qui m’intéresse ici : un même thème peut se retrouver chez le fabricant, chez le fournisseur et chez le client.

Les poids viennent des lignes SEC. Leur somme, options incluses, est inférieure de 344 388 $ à la page de garde.

Pas un conseil financier.

Dans cette chaîne, quel métier vous paraît le plus difficile à remplacer ? 👇

### Pat Dorsey

💊 On peut investir dans la pharma sans chercher à deviner quel labo sortira le prochain médicament vedette.

Chez Dorsey Asset Management, Veeva (14,1 %) vend des logiciels dont les laboratoires se servent notamment pour suivre leurs essais. Royalty Pharma (8,2 %) achète des droits sur une partie des ventes de médicaments. L’une facture des outils, l’autre touche des redevances.

Ces deux lignes pèsent 22,3 % du relevé de 1,7 milliard de dollars hors options au T3 2026. AppLovin et Meta, qui gagnent notamment de l’argent avec la publicité, pèsent 19,5 % ensemble. Deux paires qu’on ne remarquerait pas forcément en lisant la liste dans l’ordre.

Pas un conseil financier.

Vous trouveriez plus facile d’évaluer les logiciels des labos ou les droits sur leurs médicaments ?

### Tom Gayner

À première vue, Alphabet est en tête chez Markel. Additionne deux lignes et le classement par entreprise change.

Les actions A de Berkshire pèsent 6,5 %, et les B 5,9 %. Les deux classes ont des caractéristiques différentes, dont les droits de vote, mais restent des actions du même groupe. Ensemble, elles atteignent 12,4 %, devant Alphabet (7,3 %).

C’est sur 12,8 milliards de dollars de positions déclarées hors options au T3 2026. Les deux classes ont leur place dans le détail, surtout si on veut savoir quel titre est détenu. Pour mesurer le poids économique de Berkshire, je trouve plus parlant de refaire l’addition à côté.

Pas un conseil financier.

Quand vous regardez un relevé, vous faites ce regroupement dès le début ? 👇

### Renaissance Technologies

💾 La plus grosse ligne du relevé de Renaissance pèse à peine 2,2 %. C’est Micron.

Il y a 73,4 milliards de dollars de positions déclarées hors options au T3 2026. Les trois premières lignes n’en représentent que 5,1 %. Et si on prend Micron, AMD et Intel, qui touchent toutes trois aux semi-conducteurs, ces lignes pèsent 5,0 % ensemble. Le nom de la première ligne ne résume donc pas à lui seul la place des puces.

Je regarderais d’abord quelles activités reviennent en additionnant des lignes plus petites. C’est aussi ce qui donne du sens à la grosse part « Autres » du visuel : il reste beaucoup de titres hors du cercle des plus gros, et cette part n’est pas une seule position.

Pas un conseil financier.

Portrait détouré · Gleuschk · CC BY-SA 3.0
https://commons.wikimedia.org/wiki/File:Jim_Simons_at_MSRI.jpg

Face à un relevé aussi fourni, vous classeriez d’abord les titres par métier ou vous iriez lire les premières lignes une par une ?
