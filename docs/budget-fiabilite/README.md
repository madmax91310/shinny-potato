# Le budget de… · Contrôle financier

Les chiffres ci-dessous décrivent les adaptations documentaires du catalogue. Ce ne sont pas des témoignages reçus d’abonnés. Les noms et les compléments éditoriaux ne doivent pas être attribués aux auteurs des publications publiques. Base de comparaison `f5b8c772`, 101 profils, 1 547 lignes.

## Pourquoi les tests passaient

Dans `src/pages/budget-profiles/`, les étapes de préparation puis de publication peuvent remplacer une ligne financière, un paragraphe ou une question indépendamment. La dernière revue de périmètre avait rétabli deux montants sans remplacer les questions. Les tests rapprochaient les lignes et les totaux, la présence, le nombre et la provenance des questions. Ils ne reliaient pas le montant cité au versement correspondant.

| Profil et publication d’origine | Trace dans les préparations | Règle retenue |
|---|---|---|
| [B004 · Mathieu](https://community.finary.com/t/optimisation-des-charges-fixes-50-30-20/32236) | `completeness-2026-11-03.json` réduisait le PEA à 300 € après ajout de l’entretien. `editorial-copy-2026-11-14.json` proposait alors de passer de 300 à 150 €. | Le budget source affecte 408 € au PEA. Aucune seconde fréquence n’est établie. La question part désormais des 408 € prévus. |
| [B007 · Hugo](https://community.finary.com/t/alternant-19-conseil-strat-dinvestissement/30020) | `reliability-2026-11-06.json` retenait 70 € sur le CTO et 50 € sur livret après ajout des trajets. `publication-closure-2026-11-19.json` a conservé 120 €. | Le plan totalise 100 € + 50 €. Les 150 € du bonus sont un revenu distinct dont la fréquence est inconnue. |
| [B011 · Adrien](https://community.finary.com/t/debutant-en-investissement-besoin-de-conseils/39359) | Le budget préparé ventile les frais au-delà des quelque 550 € de loyer et 350 € d’autres dépenses déclarées. | Aucun paiement actuel de prêt. Les 450 € sont une provision de l’adaptation. Les frais réels des trajets sont inconnus. |
| [B063 · Axel](https://community.finary.com/t/34498) | `editorial-lives-2026-11-06.json` avait introduit une location. La revue corrigeait déjà le filtre et masquait le loyer dans le texte, mais la recherche utilisait encore la situation antérieure. | Le logement est acheté. Rechercher et dupliquer le profil doit conserver le statut de propriétaire. |

## Rapprochements

- **Mathieu.** Salaire avant impôt de 3 050 €, impôt de 260 € déjà en dépenses. Les 2 642 € de départ augmentent de 40 € pour l’entretien automobile. Il reste 368 € avant PEA et −40 € après. Le poste de 60 € ne détaille pas l’énergie. La réserve de 4 500 €, le PEA de 6 000 € et la cuisine sont des éléments de l’adaptation. À partir de zéro, 2 500 ÷ 18 donnent environ 138,89 € par mois hors intérêts, soit 17 fois 138,89 € puis 138,87 €. Ce besoin futur n’est pas débité aujourd’hui.
- **Hugo.** Les 1 020,99 € déclarés sont complétés par 15 € d’assurance, 15 € de soins et 25 € de déplacements. L’APL de 301 € est comptée une seule fois en ressources, le loyer de 600 € reste brut. Le solde source de 50,01 € devient −4,99 € après les 55 € ajoutés. Sans le bonus, le salaire et l’APL seuls ne couvrent déjà plus les dépenses.
- **Adrien.** Le témoignage indique un différé d’environ trois ans puis cinq ans de remboursement, sans échéancier chiffré. Le capital de 15 000 € ne suffit pas à déduire une échéance. Le revenu personnel après impôt de 2 800 € laisse 1 580 € après les 1 220 € de l’adaptation. Les deux virements de 500 € laissent 580 €, puis la provision laisse 130 €. Les 40 € de mobilité constituent une hypothèse mensuelle. Si le coût mensuel réel vaut T et remplace cette enveloppe, le solde du plan devient 130 + 40 − T. Aucune projection de remboursement sans échéancier.
- **Axel.** L’auteur prévoit 1 350 € de charges, prêts et alimentation, puis 150 € de loisirs. Les 600 € de logement ventilent ce total. Aucun montant de prêt immobilier ne peut en être déduit. Le crédit d’équipement de 600 € est une hypothèse distincte de l’adaptation, déjà comptée à hauteur de 50 € par mois sur douze mois. Les 1 000 € prévus couvrent le PEA (500 €), le fonds euros pour projets (300 €) et le LDDS pour dépenses annuelles (200 €). Les 40 % mesurent une capacité avant virements. La part durable finale reste inconnue.

| Scénario en euros | Ressources | Dépenses | Avant virements | Virements | Solde |
|---|---:|---:|---:|---:|---:|
| Mathieu | 3 050 | 2 682 | 368 | 408 | −40 |
| Hugo en septembre 2025 | 1 221 | 1 075,99 | 145,01 | 150 | −4,99 |
| Hugo sans bonus à dépenses identiques | 1 071 | 1 075,99 | −4,99 | 150 | −154,99 |
| Adrien sans provision de prêt | 2 800 | 1 220 | 1 580 | 1 000 | 580 |
| Adrien avec provision | 2 800 | 1 220 | 1 580 | 1 450 | 130 |
| Axel après installation, prévision | 2 500 | 1 500 | 1 000 | 1 000 | 0 |

## Contrôles et limites

Lancer `npm run test:budget` ou isoler `node scripts/test-budget-financial-coherence.mjs`. Le nouveau test confronte les sommes en centimes aux sorties texte et au plan PNG. Il vérifie les questions effectivement rendues, les déficits, les taux, les situations projetées et les filtres. Un montant de question peut provenir du récit, d’un objectif documenté ou d’une différence comme les 75 000 € moins 50 000 € d’apport d’Aude et Rémy. Une référence nouvelle nécessite de documenter sa signification. Une égalité numérique seule ne prouve pas que deux montants ont le même rôle. Deux cas négatifs couvrent ce piège.

Les contrôles ne certifient ni les déclarations, ni l’exhaustivité des dépenses, ni toutes les formulations possibles. Les quatre sources prioritaires ont été relues. Le reste du catalogue a été rapproché des données et revues du dépôt. Les versions antérieures sont conservées pour la traçabilité. Les brouillons personnalisés restent prioritaires et peuvent conserver un ancien chiffre. Vérifier le texte personnalisé avant publication.

## Préparer la PR rédactionnelle

1. **Rédaction par identifiant stable.** Dans `lib.js`, `buildBudgetText` impose le titre, le détail des postes et l’ordre des blocs. Le champ `hook` ne pilote pas cette ouverture. Prévoir un texte rédigé individuellement par profil avec accroche, histoire et une ou deux questions. Garder la version chiffrée détaillée comme référence de contrôle et préserver le parcours manuel.
2. **Longueur indicative.** Viser généralement 600 à 1 100 caractères, sans couper les récits ni imposer 280 caractères. Tester les informations indispensables et leur provenance indépendamment de leur position. Les tests actuels exigent notamment chaque ligne dans le texte. Les conserver sur la version détaillée.
3. **Références.** Distinguer période, flux, encours, objectif, hypothèse et solde. Relier les montants du récit aux lignes ou calculs par profil. Conserver les sources séparées et l’identification des adaptations documentaires. Aucun témoignage privé implicite.
4. **Image et état local.** Le regroupement des petites lignes dans `socialImage.js` dépend encore des termes de la question historique. Prévoir des priorités de lignes explicites avant de réécrire les questions. Comparer les PNG, la copie, les brouillons modifiés, les statuts, la file et la restauration. Aucun moteur commun aux autres outils.
