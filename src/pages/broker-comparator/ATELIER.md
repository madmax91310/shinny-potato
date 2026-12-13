# Comparatif courtiers • revue du 13 décembre 2026

En développement avec npm run dev, ouvrir /shinny-potato/comparatif-courtiers?atelier. Seules quatre simulations sont proposées. Le paramètre est inactif en production. La seule correction du parcours habituel empêche de copier un message d’aide ou du vide.

Le test node src/pages/broker-comparator/simulation.mjs vérifie les bornes et émet les montants en centimes. Les indices 0 à 3 désignent Fortuneo Starter, Saxo Classic, BoursoBank Découverte et BoursoBank Classic. USD désigne un CTO alimenté en euros à parité hypothétique. Un achat par mois actif sur douze mois civils, action entière éligible exécutée électroniquement en une journée, hors offres, taxes, spread, options et frais du produit. Le change porte sur le nominal. Les arrondis sont faits au centime par composante. Une valeur nulle JSON exclut le cas.

## Sources des simulations

- [Fortuneo, conditions au 6 août](https://www.fortuneo.fr/datas/files/tarifs_fortuneo.pdf), p. 10 et 13. Premier ordre mensuel à 500 € ou moins, sinon 0,35 %. Nasdaq Starter au minimum de 20 € plus 30 € et commission de change de 0,12 % à J+1.
- [Saxo, 5 mai](https://www.home.saxo/-/media/documents/regional/fr-fr/manuals/brochure-tarifaire-generale-2026.pdf?revision=2996f32d-c87a-4efc-9596-658f98c61848), p. 5, 6 et 16. Classic 0,08 %, minimum de 2 € à Paris et 1 USD au Nasdaq, conversion 0,25 %.
- [BoursoBank, 18 novembre](https://www.boursobank.com/content/brochure_tarifaire/boursorama_bt.pdf), p. 35 et conditions p. 47–48, rubriques Abonnement mensuel et Actions Euronext. Découverte 1,99 € puis 0,60 % au-delà de 500 €. Classic réservé au CTO avec facturation de 5,95 € par mois sans ordre.
- [AMF, exécution dématérialisée](https://www.amf-france.org/fr/le-mediateur/journal-de-bord-du-mediateur/dossiers-du-mois/plafonnement-des-frais-de-transaction-sur-un-pea-le-canal-de-transmission-dun-ordre-ne-suffit-pas). Plafond de 0,5 % sur les opérations PEA retenues.

La simulation utilise le relevé commun en lecture seule et des conditions complémentaires propres à cette revue. Elle doit être rejouée sur ce commit. Les exemples et explications fixes doivent être réexaminés avant toute réutilisation après actualisation. Aucun classement global, aucun branchement au calendrier. Ne pas étendre sans revue des conditions par compte, de la fraîcheur, des promotions et validation graphique.
