# Vérifications du 12 décembre 2026

## Vanguard E161

[La fiche officielle du 31 octobre](https://fund-docs.vanguard.com/FTSE_Global_All-Cap_UCITS_ETF_USD_Acc_E161_EU_INT_UK_EN.pdf) identifie uniquement IE000VAHT5T0, USD capitalisante. Les deux lignes SIX distinguent VALL(CHF), SEDOL BSKQ8K9 et RIC VALLCHF.S, de VALL en USD, BW9MHM1 et VALL.S. Le libellé imprimé est conservé tel quel. Les sept lignes sont documentées, sans extrapolation de symbole de marché. Le contrat de présentation préexistant retient VGLA Xetra EUR, BW9L7S4 et VGLA.DE. La sélection conserve cette ligne précise lorsqu’elle est documentée. Le test de présentation initial demeure inchangé.

## Enerfip

[Convention en vigueur au 30 novembre](https://www.enerfip.eu/fr/legal/convention-investisseur). Le minimum de dix euros et les deux exceptions d’un euro relatives aux virements entrants de moins de cent euros et aux souscriptions non libérées d’au moins 2 500 euros figurent dans le texte source. Les assertions sur les frais directs et indirects demeurent obligatoires. La date d’effet est lue dans l’en-tête du contrat. Le contrôle de régression compare aussi cette date au dernier état accepté.

## WisdomTree

Le fonds IE00BDVPNG13 présente au 10 décembre un encours de 1 154 682 973 USD sur la page du fonds et de 1 154 683 008 USD dans le répertoire. Les deux observations portent sur le fonds en dollars. Le jeu de test wtai-aum-conflict-20261212.json conserve les deux sources, leur empreinte et le refus. L’état antérieur dans cette capture reproduit le défaut et ne constitue pas une preuve validée d’encours.

Le commit e41a478 avait réintroduit le montant du répertoire lors d’un accès partiel. Le registre de production reprend intégralement la dernière observation non contestée de 41430e8, au 4 décembre, vérifiée le 8. Aucun nouveau contrôle de ce montant n’est revendiqué. Les deux routes du 10 décembre sont mises en quarantaine comme pour IE00BKLF1R75. Seule une observation postérieure qualifiée peut prendre le relais automatiquement.

La fiche officielle de performance, les frais, les pays, les secteurs et les positions sont contrôlés séparément. La composition WTAI au 10 décembre reste celle du répertoire détaillé lorsque les noms et l’ordre coïncident et que les poids de la page sont identiques ou correspondent à l’arrondi à deux décimales. Le rapport conserve les lignes de comparaison. Le collecteur ne lit aucune nouvelle dépendance lors de ce rapprochement. L’empreinte de contrôle de concurrence a été renouvelée, sans modifier les chemins indépendants autorisés.

### Ventilations des indices

Le [rapport BNP FR0011550185](https://docfinder.bnpparibas-am.com/api/files/82f289ca-02b1-440c-bd34-f89cacbaa2eb/512) du 30 novembre présente deux lignes Cash dans des tableaux distincts. La lecture sectorielle s’arrête au titre des capitalisations. Les dix positions et les douze secteurs de l’indice totalisent respectivement 36,90 % et 100,01 % après arrondis.

La [fiche Invesco IE00BD6FTQ80](https://www.invesco.com/content/dam/invesco/emea/en/product-documents/etf/share-class/factsheet/IE00BD6FTQ80_factsheet_en.pdf) du 31 octobre affiche explicitement Others à −0,11 % pour BCOMTR, total 99,99 %. Le lecteur conserve cette valeur signée uniquement pour les sept lignes exactes, la date, l’URL et le SHA-256 9ba79402a1dee1d139140b53eba94b36df2fd75dd57c2f5ccc5f360614288e71 vérifiés le 12 décembre. Tout nouveau document conserve la limite ordinaire de −0,10 %. La ventilation concerne uniquement l’indice commun confirmé pour IE00BD6FTQ80 et IE00BDFL4P12. Les données propres aux deux parts restent distinctes.

### Cotations iShares MSCI EM Small Cap

Le 12 décembre, l’API officielle de la part IE00B3F81G20 ne renvoie que Londres. La [fiche émetteur](https://www.ishares.com/gls-download/literature/fact-sheet/iems-ishares-msci-em-small-cap-ucits-etf-fund-fact-sheet-en-gb.pdf) vérifiée le 12 décembre (SHA-256 99d74d484bae032dce4c81715b77ef614836c1c693c761c172f2187fe1752e4a) confirme les références de cotation au 3 décembre, distinctes des chiffres de portefeuille au 30 novembre. Le lecteur exige la matrice complète avec les trois RIC, SEDOL, devises et places. Une matrice modifiée nécessite une revue. La fiche ne renouvelle aucune autre caractéristique.
