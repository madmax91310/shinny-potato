# Inventaire automatique de l’application

Généré depuis les routes, le catalogue et les observations actives. Régénéré à chaque build ; copie versionnée renouvelée par la collecte ETF quotidienne. Les effectifs ne certifient ni la fraîcheur ni la disponibilité de chaque champ.

## Outils accessibles

| Outil | Route |
|---|---|
| Portefeuilles publics | /portefeuilles-publics |
| Où va l’argent des ETF ? | /flux-etf |
| Le patrimoine des personnalités | /patrimoine-personnalites |
| Comparateur d’indices | /comparateur-indices |
| Idées de publications | /idees-classements |
| Hey @Grok | /hey-grok |
| Qui a vraiment gagné ? | /classements-performances |
| Portefeuille & DCA | /le-dca-de |
| Le budget de… | /le-budget-de |
| Fiches pratiques | /fiches-pratiques |
| Radar éditorial | /radar-editorial |
| Présentations | /presentations |
| Présentation d’un investisseur connu | /portefeuilles-investisseurs |
| La France en cartes | /france-en-cartes |
| La France en chiffres | /france-100-menages |
| Données à revoir | /donnees-a-revoir |
| Bibliothèque de données | /bibliotheque-donnees |
| Et si tu avais investi ? | /calculateur-investissement |
| Générateur de portefeuilles | /generateur-portefeuilles |
| Duel de portefeuilles | /duels-portefeuilles |
| Présentation d'ETF | /fiches-etf |
| Comparatif courtiers | /comparatif-courtiers |
| Fiche lexique | /fiche-lexique |
| Comparatif ETF | /comparatif-etf |
| Il y a X ans | /il-y-a-x-ans |
| Performance depuis | /performance-depuis |
| La France d’hier à aujourd’hui | /pouvoir-achat |
| Dilemme | /dilemme |
| Histoires de marchés | /faits-marquants-marches |
| Humour boursier | /humour-boursier |
| Banque de tweets | /banque-tweets |
| Coulisses des indices | /tweets-factsheets |

## Catalogue

| Type | Nombre |
|---|---:|
| actor | 11 |
| broker | 8 |
| household | 29 |
| index | 56 |
| instrument | 696 |
| insurance | 7 |
| lexicon | 44 |
| portfolio | 8 |
| reference | 11 |
| scpi | 8 |
| series | 788 |

## Champs des instruments

| Champ | Présents / instruments |
|---|---:|
| ter | 282/285 |
| aum | 282/285 |
| performance | 261/285 |
| countries | 252/285 |
| sectors | 253/285 |
| holdings | 257/285 |

Les raisons des absences figurent dans [l’inventaire des lacunes](automation-gaps.md).

## Moteurs internes et compatibilité

- `/tweet-midi` : route de compatibilité conservée ; les formats disposent des routes dédiées ci-dessus.
- `/presentation-assurance-vie` et `/presentation-scpi` : redirections vers Présentations.
