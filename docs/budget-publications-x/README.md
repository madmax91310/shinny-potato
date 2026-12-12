# Le budget de… · Publications X

## Deux lectures du même budget

Dans `src/pages/budget-profiles/publications-x.json`, chaque identifiant du catalogue correspond à un texte complet, de l’accroche à la signature. La question est posée par Épargnant Libre. Les 101 cas portent la mention « Cas adapté ». Les textes ne sont pas des témoignages reçus. Ils ne sont ni assemblés à partir de phrases à trous ni raccourcis à la copie.

- `buildBudgetText` fournit le texte à l’éditeur, à la restauration d’un brouillon automatique et à la réinitialisation volontaire. La copie et le ZIP prennent le texte du brouillon courant. Un brouillon personnalisé peut donc rester différent du catalogue.
- `buildBudgetLedger` conserve le détail de la PR #1500, ses ventilations, ses hypothèses et ses anciennes questions. Les tests qui exigent chaque ligne du relevé ou le libellé historique portent sur ce rendu. Les participations manuelles, les variantes de montants et les profils sans rédaction dédiée gardent ce parcours.
- La vérification interne lit la question de la publication. Le panneau des sources distingue l’écriture pour X de l’historique documentaire. Le regroupement des lignes du PNG ne change pas.

## Provenance et calculs

Aucun ajustement des 1 547 lignes ni des informations personnelles. Les données d’origine, les corrections de périmètre et les estimations de préparation restent séparées dans les couches documentaires de la PR #1500. Les comparaisons ajoutées dans les récits sont des calculs ou des simulations à hypothèses explicites. Elles ne sont jamais réinjectées dans le budget du mois.

| Décision | Origine du chiffre supplémentaire |
|---|---|
| Quentin, effort d’épargne | 750 ÷ 1 090, soit près de 69 %, dont 200 € sur livret. Ce taux ne correspond pas à ses seuls achats d’actifs risqués. |
| Alexandre, formation | 700 € à couvrir en dix-huit mois. Une réaffectation de 39 € par mois suffirait hors intérêts. |
| Lucie, crédit et réserve | 1 400 € manquants à raison de 50 ou 100 € par mois donnent 28 ou 14 mois, sans retrait ni intérêts. |
| Morgane, hors saison | Huit mois à 1 710 € de dépenses plus 500 € investis moins 720 € encaissés demandent 11 920 € de trésorerie. |
| Delphine, séparation | 4 800 € de réserve à reconstituer en 32 mois à 150 € ou 24 mois à 200 €, hors retraits et intérêts. |
| Djamila, pension irrégulière | Le mois sans pension finit à −890 €. Le scénario avec 300 € de pension laisse encore un déficit de 590 €. |
| Florent, changement de poste | 9 000 € d’écart annuel sur douze mois représentent 750 € avant comparaison des nets et prise en compte du véhicule. |

Les références chiffrées supplémentaires sont rapprochées par identifiant dans `scripts/test-budget-publications-x.mjs`. Un rapprochement par montant ne vérifie pas à lui seul la signification d’un chiffre. Relire le rôle, l’unité et la période de chaque montant lors de toute modification, en particulier les versements prévus, les avantages en nature et les hypothèses sur les prêts.

## Relecture des 101 textes

Les 28 profils initialement excellents, 39 intéressants, 30 à potentiel inexploité et 4 prioritaires ont tous été réécrits. L’ancien classement sert à retrouver les cas. Il n’évalue pas les nouveaux textes.

- De 685 à 986 caractères, médiane de 786, espaces, retours à la ligne et signature compris, en points de code Unicode. Il ne s’agit pas du compteur pondéré de X. Aucun plafond imposé.
- 101 accroches et 101 questions distinctes, même après neutralisation des nombres, de la casse, de la ponctuation et des emojis. Aucun paragraphe entier dupliqué hors signature selon cette méthode.
- Neuf paragraphes commencent par « À [âge] ans » dans la version finale. Pour les questions, le début de trois mots le plus fréquent est « Si vous avez » dans cinq cas. Aucune suite normalisée de sept mots n’est commune à deux questions.
- Des traits de série sont conservés. Une question marquée 💬 et une signature sont présentes dans chaque texte. Avant signature, 66 textes ont cinq blocs, 34 en ont six et un en a sept. Les blocs ne remplissent pas toujours la même fonction. Un comptage ne garantit ni la qualité éditoriale ni la performance sur X.
- Les budgets comparables ont été relus côte à côte. Par exemple, parmi les foyers suisses, Nadia prépare des lunettes, Karine envisage un camp et Salomé cherche à passer davantage de temps avec ses enfants sans économie de garde.

## Vérification

Exécuter `npm run test:budget` ou isoler la vérification éditoriale avec `node scripts/test-budget-publications-x.mjs`. Les scripts Chromium `playwright-budget-chantier4.mjs`, `playwright-budget-social-image.mjs` et `playwright-budget-profiles.mjs` vérifient notamment le texte réellement affiché, le presse-papiers, les PNG et la reprise de brouillons.

Pour ajouter un cas, écrire la publication complète sous son identifiant, puis justifier ses montants dérivés. En cas de changement du catalogue, revoir conjointement le texte et les calculs. Le contenu statique ne se réécrit pas automatiquement lorsqu’une donnée évolue.
