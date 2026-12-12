# Le budget de… · Publications X

## Deux lectures du même budget

Dans `src/pages/budget-profiles/publications-x.json`, chaque identifiant du catalogue correspond à un texte complet, de l’accroche à la signature. La question est posée par Épargnant Libre. Les 101 cas portent la mention « Cas adapté ». Les textes ne sont pas des témoignages reçus. Ils ne sont ni assemblés à partir de phrases à trous ni raccourcis à la copie.

- `buildBudgetText` fournit le texte à l’éditeur, à la restauration d’un brouillon automatique et à la réinitialisation volontaire. La copie et le ZIP prennent le texte du brouillon courant. Un brouillon personnalisé peut donc rester différent du catalogue.
- `buildBudgetLedger` conserve le détail de la PR #1500, ses ventilations, ses hypothèses et ses anciennes questions. Les tests qui exigent chaque ligne du relevé ou le libellé historique portent sur ce rendu. Les participations saisies à partir d’une fiche vide et les profils sans rédaction dédiée gardent ce parcours.
- La vérification interne lit la question de la publication. Le panneau des sources distingue l’écriture pour X de l’historique documentaire. Le regroupement des lignes du PNG ne change pas.

## Adapter sans perdre le récit

Avant cette passe, « Adapter ce budget » créait une fiche manuelle avec un nouvel identifiant. Le texte passait au récapitulatif avant même la première saisie. Le changement de parcours se fait dans `adaptBudget`. La fonction de calcul reste indépendante du brouillon.

- Une adaptation reprend le texte affiché, y compris les retouches personnelles. Elle garde son propre identifiant et ne reprend aucun statut de publication. Les participations privées continuent d’utiliser leur parcours de duplication.
- Le brouillon conserve le dernier état relu des champs de présentation, des notes et des deux soldes dans `story`, avec la référence chiffrée existante `textFinance`. Ces données facultatives suivent le brouillon dans la sauvegarde locale et le transfert. Aucun brouillon existant n’est converti automatiquement.
- La saisie actualise le PNG, les totaux et le détail financier. Une différence sur une ligne ou sur la présentation déclenche « Brouillon à relire ». L’alerte indique les champs ou postes, les soldes avant et après versements et la part des versements dans les revenus. Ce ratio peut inclure des provisions. Le contexte est un champ libre pour la réserve et les objectifs. Son contenu ne devient jamais un flux mensuel.
- Copier et télécharger le ZIP demandent une relecture explicite en cas de différence. Le PNG seul reste disponible si la fiche est valide. Revenir aux valeurs relues lève l’alerte, sauf si le texte a lui-même été modifié pendant la relecture. Dupliquer ou restaurer ne valide rien. Le bouton de remplacement par le détail financier quitte volontairement le mode récit.
- Limite volontaire : même un réordonnancement de lignes peut demander une relecture. Aucune substitution globale, aucune déduction automatique de l’intention du rédacteur. Une confirmation humaine reste nécessaire pour juger la pertinence d’une question ou d’une comparaison. Les anciens brouillons personnels gardent leur alerte et la possibilité de copier leur propre texte.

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

## Passe précédente par rapport à `3b5acef`

32 textes conservés et 69 retouchés. Comptage par comparaison exacte du premier bloc (24 accroches), des paragraphes intermédiaires (49 corps) et du bloc 💬 (46 questions). La signature reste sobre, le titre et la marque étant déjà sur le PNG.

Dix repères chiffrés mis en avant ou ajoutés, sans toucher aux comptes mensuels. Ces calculs sont éditoriaux. Toute projection suppose que les flux restent identiques, sans retrait ni rendement.

| Cas | Comparaison ou simulation |
|---|---|
| B003 Thomas | 700 + 300 = 1 000 € de virements prévus, distincts des 1 050 € disponibles. |
| B015 Antoine | 23 500 + 24 × 500 = 35 500 € sur livrets. |
| B017 Sébastien | 2 000 ÷ 200 = dix mois du budget commun aux cadeaux et aux vacances. |
| B031 Inès | 6 000 ÷ 1 755 ≈ 3,42 mois de dépenses si elle restait sans revenu. |
| B039 Anaïs | 170 − 150 = 20 € de marge hors primes. |
| B051 Élise et Karim | 922,03 ÷ 246,90 ≈ 3,73 fois le loyer. |
| B053 Nadia | 400 ÷ 40 = dix mois de l’enveloppe lunettes et dents. |
| B070 Mélina et Loïc | 450 − 200 = 250 € pour les vacances et la rentrée. |
| B073 Solène | 10 000 ÷ 14 000 ≈ 71,4 % du plan d’épargne entreprise. |
| B095 Séverine | 1 301 − 1 300 = 1 € de marge sur le mois, hors solde antérieur. |

## Clôture par rapport à `40a26eb`

74 textes intacts, 27 retouchés. Les 18 ouvertures, 20 corps et 19 questions modifiés se recoupent. Les montants des comptes, les hypothèses du relevé et les données de l’image restent inchangés.

| Cas | Repère éditorial ajouté ou précisé |
|---|---|
| B003 Thomas | 24 × 1 000 € = 24 000 € de nouveaux versements si le rythme tient. Ni les 8 000 € déjà détenus ni un rendement ne sont ajoutés. Les 7 200 € pour partir font partie de ce total. |
| B004 Mathieu | 368 € disponibles moins 2 500 € ÷ 18 donnent environ 229,11 € par mois pour le PEA en finançant la cuisine sur salaire. Ce scénario remplace les 408 € prévus et ne modifie pas le déficit initial de 40 €. Arrondir à 138,89 € pendant 18 mois donne 2 centimes de plus que le coût du chantier. |
| B011 Adrien | 500 € sur le PEA et 500 € sur livret donnent 1 000 €. Les 450 € sont une provision distincte. |
| B041 Zoé | 600 € ÷ 219,03 € ≈ 2,74 mois si sa marge de stage se maintient. |
| B052 Lina | 1 200 CHF − 9 × 130 CHF = 30 CHF avant de payer la formation si le déficit est financé par la réserve. |
| B087 Françoise | 47 000 € ÷ 60 000 € ≈ 78,3 % en espèces sur le seul PEA, d’où « près de 80 % ». |
| B090 Florent | Le salaire annuel actuel est approximatif. L’écart d’environ 750 € par mois ne représente pas un gain net. |

Un texte personnel lié à une fiche du catalogue peut être comparé à la rédaction courante dans le volet de comparaison. Ce volet apparaît si le texte diffère, quelle que soit l’ancienneté du brouillon. Il ne date pas la retouche et ne remplace jamais le texte à l’ouverture. Aucun rapprochement par prénom pour les participations privées. Après confirmation d’une adaptation, tout nouvel écart financier réactive l’alerte et bloque à nouveau le ZIP et la copie.

## Relecture des 101 textes

Les 28 profils initialement excellents, 39 intéressants, 30 à potentiel inexploité et 4 prioritaires ont tous été réécrits. L’ancien classement sert à retrouver les cas. Il n’évalue pas les nouveaux textes.

- De 638 à 1 105 caractères, médiane de 785, espaces, retours à la ligne et signature compris, en points de code Unicode. Il ne s’agit pas du compteur pondéré de X. Aucun plafond imposé.
- 101 accroches et 101 questions distinctes, même après neutralisation des nombres, de la casse, de la ponctuation et des emojis. Aucun paragraphe entier dupliqué hors signature selon cette méthode.
- Dix accroches commencent par « À [âge] ans » après retrait des emojis. Aucune suite normalisée de sept mots n’est commune à deux questions.
- Des traits de série sont conservés. Une question marquée 💬 et une signature sont présentes dans chaque texte. Avant signature, 65 textes ont cinq blocs, 32 en ont six, deux en ont sept et deux en ont huit. Les blocs ne remplissent pas toujours la même fonction. Un comptage ne garantit ni la qualité éditoriale ni la performance sur X.
- Les budgets comparables ont été relus côte à côte. Par exemple, parmi les foyers suisses, Nadia prépare des lunettes, Karine envisage un camp et Salomé cherche à passer davantage de temps avec ses enfants sans économie de garde.

## Vérification

Exécuter `npm run test:budget` ou isoler la vérification éditoriale avec `node scripts/test-budget-publications-x.mjs`. Les scripts Chromium `playwright-budget-chantier4.mjs`, `playwright-budget-social-image.mjs` et `playwright-budget-profiles.mjs` vérifient notamment le texte réellement affiché, le presse-papiers, les PNG et la reprise de brouillons.

Pour ajouter un cas, écrire la publication complète sous son identifiant, puis justifier ses montants dérivés. En cas de changement du catalogue, revoir conjointement le texte et les calculs. Le contenu statique ne se réécrit pas automatiquement lorsqu’une donnée évolue.
