# Combien faut-il gagner ?

Dans La France en chiffres, sélectionner P64 puis « Calculer par objectif ». Le lien `/france-100-menages?sujet=P64` ouvre toujours le mode classique. Les champs restent en mémoire, seuls les 50 derniers choix suggérés (objectif, mois, facteur, paramètres) restent dans le stockage local el-p64-suggestions-v1. Aucun envoi de ces valeurs. Copier et télécharger ne publient rien.

## Calculs

- Achat. Le capital est le prix augmenté des frais financés, moins l’apport. Les frais payés séparément sont exclus. Mensualité hors assurance C × i / (1 − (1+i)⁻ⁿ), i = taux nominal / 12, ou C / n à zéro. Assurance annuelle divisée par douze, sur capital initial ou solde avant échéance. Le plus haut paiement mensuel avec assurance, augmenté des échéances existantes, divisé par le ratio personnel, donne le minimum net avant impôt. Ce filtre prudent simplifie l’analyse bancaire. Les règles HCSF incluent flexibilités et cas particuliers. Le reste à vivre nécessiterait les impôts et dépenses du foyer.
- Auto. Même prêt amortissable, plus dépenses d’usage pendant le prêt, divisés ensemble par le plafond personnel. L’apport sort à l’achat.
- Dépenses en espèces après impôt, plus charges annuelles divisées par douze, marge et épargne, moins autres ressources. Pour la location, ajouter le loyer et les charges une fois. Le multiplicateur de dossier est indicatif et distinct. Aucun lieu, surface ou ménage représentatif n’est imposé, donc aucune moyenne locale n’est utilisée.
- Capital. Taux équivalent i = (1 + rendement annuel net)^(1/12) − 1. Facteur F(n) = ((1+i)^n − 1) / i ou n à taux nul. Versement de fin de mois = max(0, (objectif − capital initial capitalisé) / F(n)). Retraite à durée fixe, objectif = −complément × F(−nombre de retraits), au taux de retrait. Montants nominaux, rendements nets de frais et impôts supposés constants, sans garantie. Arrondi supérieur du versement puis du revenu. À part d’épargne nulle, seul l’effort est estimé.
- Chaque comparaison change un seul paramètre. Les trois variantes restent consultables à côté du scénario illustré. Les exemples sont fictifs. Aucun taux observé ne modifie les hypothèses.

## Repères et maintenance

Les liens, identifiants, dates et empreintes des passages figurent dans [references.json](../src/pages/france-100-menages/revenu/references.json). [HCSF](https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers), [licence ouverte Etalab 2.0 sauf tiers](https://www.economie.gouv.fr/mentions-legales). [Banque de France](https://www.banque-france.fr/fr/statistiques/credit/credits-aux-particuliers-2026-10), tableau Taux des crédits nouveaux, TESE habitat hors renégociations. [Réutilisation des seules données BdF avec attribution](https://www.banque-france.fr/fr/infos-legales). Aucun logo repris. Aucun quota garanti. Deux pages HTML publiques, deux tentatives maximum par page, délai réseau 20 s, 5 Mo par réponse, verrou exclusif Linux, sans clé.

### Mise à jour manuelle du 15

Aucune tâche installée. Le workflow économique valide et publie deux fichiers spécifiques. Ajouter ce flux distinct imposerait de modifier son périmètre et sa validation. Le contrôle utilise deux pages gratuites, sans secret ni service supplémentaire.

1. Partir de master à jour sur une branche dédiée et lancer `python3 scripts/collect_income.py --force`.
2. Examiner `git diff -- src/pages/france-100-menages/revenu/references.json`. Vérifier sur les liens officiels le mois M−2, le dernier taux provisoire hors renégociations, les plafonds HCSF et les dates. Les dates de collecte restent celles de la première observation de chaque version identique.
3. En cas de succès, lancer la recette ci-dessous, y compris le contrôle en ligne. Sans différence, aucune publication. Sinon, proposer uniquement le JSON par PR et suivre les validations habituelles puis Pages après fusion. Vérifier le taux et les dates dans P64 sur le site publié. La commande seule ne modifie pas le site.
4. Si la collecte échoue, ne pas présenter les données comme actualisées. Vérifier les sources et réessayer. En cas de panne persistante, transmettre le seul changement de warning par le même circuit après contrôle hors ligne. Le test en ligne reste alors en échec tant que la source est indisponible. Dès le 15, si la période attendue manque, le site signale les repères historiques et suspend les exports logement même sans nouvelle publication.

Le 15 du mois M, contrôler la publication M−2 et les critères HCSF. Cache mensuel, empreintes des extraits normalisés, écriture temporaire relue puis remplacement atomique. Si le format ou les seuils changent, l’ancienne paire reste datée avec warning et code de sortie 1. Le prochain build suspend les exports du nouveau mode logement. Vérifier les pages, adapter les tests si besoin et relancer avec --force. Pour restaurer un cache local endommagé, sauvegarder le fichier puis utiliser `git restore --source=<commit-validé> -- src/pages/france-100-menages/revenu/references.json`. Aucun commit ni déploiement automatique.

Dépôt public. Exécution de référence sur Linux existant, deux collectes isolées le 20 décembre 2026 en 2,14 et 1,67 s. 1 113 octets pour le dernier état, aucune archive brute, temporaires supprimés, rétention Git selon les commits. Douze passages annuels proposés, aucun runner distant ajouté. Pas d’achat ni d’API payante. Électricité et coût cloud non mesurés. Les [runners standard GitHub hébergés sont gratuits pour les dépôts publics](https://docs.github.com/en/billing/concepts/product-billing/github-actions), sans hypothèse sur les autres ressources du compte.

## Recette reproductible

```sh
npm ci
node scripts/test-income.mjs
python3 scripts/test_income.py
python3 scripts/test_income.py --live
node scripts/test-france-editions.mjs
npm run lint
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
# Dans un autre terminal
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/test-france-week.mjs
CHROMIUM=/usr/bin/chromium node scripts/playwright-income.mjs /tmp/galerie
```

Ouvrir index.html dans le répertoire de galerie. Le contrôle --live compare au cache versionné, donc le réactualiser d’abord au changement de mois.

## Visuels des sept objectifs

Photos téléchargées le 20 décembre 2026 depuis Pexels, recadrées et compressées en WebP pour le montage Canvas. La [licence Pexels](https://www.pexels.com/license/) permet leur modification et leur utilisation commerciale gratuite dans ces compositions. Ne pas redistribuer les photos sur une banque d’images ni suggérer que les personnes ou marques représentées recommandent le service. Scènes illustratives sans lien avec les situations financières fictives.

| Fichier dans public/asset-art/revenu | Original Pexels |
| --- | --- |
| home.webp | [Maison en pierre au crépuscule, 259588](https://www.pexels.com/photo/259588/) |
| save.webp | [Billets en euros, 259249](https://www.pexels.com/photo/259249/) |
| car.webp | [Voiture bleue, 170811](https://www.pexels.com/photo/170811/) |
| rent.webp | [Séjour lumineux, 1571460](https://www.pexels.com/photo/1571460/) |
| family.webp | [Promenade familiale, 2253879](https://www.pexels.com/photo/2253879/) |
| capital.webp | [Pièces de monnaie, 1006060](https://www.pexels.com/photo/1006060/) |
| retire.webp | [Promenade en bord de mer, 19014607](https://www.pexels.com/photo/19014607/) |

Les originaux proviennent de https://images.pexels.com/photos/NUMERO/pexels-photo-NUMERO.jpeg (largeur 1 280). Le site ne contacte pas Pexels. Outfit et DM Serif Display sont les polices locales du projet sous licence SIL OFL.

Pour un nouvel achat, la durée initiale est de 25 ans. À deux, chaque part représente la moitié du revenu requis arrondie à l’euro supérieur. Les sept niveaux de dépenses du tableau d’épargne sont espacés de 300 €, avec deux niveaux sous la saisie lorsque les bornes le permettent. Chacun utilise le même calcul que la fiche.
