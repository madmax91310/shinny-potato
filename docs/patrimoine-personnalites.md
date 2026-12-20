# Le patrimoine des personnalités

Route `/patrimoine-personnalites`, rubrique Pédagogie. Catalogue publiable vide. [Galerie locale](patrimoine-galerie/index.html) de trois scénarios entièrement inventés. Leurs dates de collecte font partie du scénario. Aucun poste de fonds 13F. Police Inter locale, actions de publication et en-tête communs.

## Décisions documentaires du 20 décembre 2026

- Responsables politiques. [Fiche HATVP certifiée](https://www.data.gouv.fr/api/1/datasets/5979b06088ee380e9896013c/) sous licence fr-lo. [Ressource](https://www.data.gouv.fr/api/1/datasets/r/247995fb-3b98-48fd-95a4-2607c8a1de74) redirigée vers le XML HATVP qui répond 503, comme la page de consultation. [Légifrance](https://www.legifrance.gouv.fr/contenu/pied-de-page/open-data-et-api) répond 403. Aucune consultation restreinte ni copie du XML.
- Entrepreneurs. [Mentions de LVMH](https://www.lvmh.com/fr/mentions-legales) limitant la reproduction à l’information personnelle et privée. Les adresses de mentions testées sur amf-france.org renvoient 404. Aucun document d’émetteur autorisé et rapproché d’un cours dans ce lot.
- Sportifs, artistes et créateurs de contenu. Aucun dossier qualifié ici. Recherche documentaire à poursuivre pour chacune de ces catégories.

La veille surveille uniquement les métadonnées publiques et la disponibilité du XML par HEAD. Elle ne permet jamais d’exporter une déclaration. Restent à faire l’extraction sélective, la validation de chaque pièce avec ses droits et son empreinte, le rapprochement des identités et la révocation en ligne des exports. Ne jamais archiver une déclaration brute ou ses champs privés.

## Vérification locale

Depuis la racine avec Node 24, Python 3.11+, curl et Chromium sous Linux.

```sh
npm ci
npm run build
npm run lint
node scripts/test-patrimoine.mjs
python3 scripts/test_patrimoine_watch.py
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node scripts/playwright-cobalt-home.mjs
python3 scripts/patrimoine_watch.py
# Dans deux terminaux
node_modules/.bin/vite preview --port 5181
GALLERY=/tmp/patrimoine node scripts/playwright-patrimoine.mjs
```

Ouvrir /tmp/patrimoine/index.html. Les aperçus 360 et 390 donnent accès aux captures de l’outil. Le navigateur vérifie la copie et compare les octets téléchargés à l’aperçu. La relecture est une action explicite conservée dans le navigateur.

A. 365 000 − 105 000 = 260 000 € puis 425 000 − 55 000 = 370 000 €. B. 25 millions de titres sur 200 millions, cours de 49,38 € et change unitaire, soit 1 234 500 000 €. C. Fourchette familiale fournie par le scénario, sans attribution individuelle. SCI en test isolé, (500 000 − 200 000) × 20 % = 60 000 €. Capital nominal et actif sous-jacent exclus du bilan des parts.

## Veille et coût

Exemple de crontab locale non installée, chaque lundi à 8 h, chemin à adapter.

```cron
0 8 * * 1 cd /chemin/du/depot && python3 scripts/patrimoine_watch.py
```

Deux essais isolés avec PATRIMOINE_CACHE distincts en 2,117 et 2,069 secondes sur la machine Linux existante. Même version du 02/12/2026, empreinte SHA-256 des métadonnées sélectionnées 232fa8fc681c95802835286c3abd56b61e09ee60d3f6e2a4259afb9016603a74. Les deux commandes signalent XML indisponible et sortent avec le code 1. Une requête de métadonnées avec une relance au maximum et un HEAD par semaine. Quotas exacts non confirmés. Pas de clé ni de service payant. Dépôt public, aucun runner planifié ajouté. Coût marginal logiciel local nul sur équipement existant, coût cloud et énergie non vérifiés.

Un seul état de 466 octets sous ~/.cache/ep-libre/patrimoine, verrou local, remplacement atomique, aucune archive. Rejouer la commande après panne. Une restriction efface les métadonnées. En cas de retour arrière du code, réexécuter la veille sans restaurer de contenu retiré. Pour annuler la fonctionnalité, révoquer le commit dédié et retirer uniquement l’éventuelle entrée cron locale.
