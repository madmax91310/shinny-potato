# Où te situes-tu ?

Dans La France en chiffres, ouvrir « Où te situes-tu ? ». Le seul raccord partagé est
`src/pages/france-100-menages/App.jsx`. Aucun lien, paramètre de navigation, statut de publication
ou registre modifié. Les exemples sont fictifs. L’historique séparé conserve seulement les choix
d’exemples prédéfinis et leur période. Une saisie libre reste en mémoire de la page.

## Exports V2

Le montant, le texte long, la grille et son alternative partagent la même comparaison.
Chaque colonne contient cinq symboles. Au-dessus de la médiane, le seuil inférieur
garantit le minimum qui possède ou gagne moins. Sous la médiane, le complément du
seuil supérieur garantit le minimum qui possède ou gagne plus. Le bleu grisé ne
mesure pas la proportion inverse. À proximité d’un seuil arrondi, les 50 symboles
dorés illustrent uniquement la médiane publiée. Les codes des seuils restent dans
l’interface. La galerie montre les quatre indicateurs avec les PNG téléchargés et
les vues à 1 366, 360 et 390 px.

## Couverture statistique

Chaque groupe de position/data.json hérite des métadonnées de sa publication. SHA-256 sur les
lignes normalisées, en JSON UTF-8 Python sans échappement ASCII, dans l’ordre du tableau.
Les tableaux, unités et champs associés sont définis dans position/model.js et ci-dessous.
Les séries de onze valeurs suivent D1 à D9 puis P95 et P99. Trois valeurs donnent D1, D5, D9.
Une valeur est toujours la médiane. Les moyennes des colonnes voisines sont exclues.

| Série Insee | Champ et preuve |
|---|---|
| [S](https://www.insee.fr/fr/statistiques/9087193) et [S24](https://www.insee.fr/fr/statistiques/8657156) | Figures 4 en 2025 et 3 en 2024. Base Tous salariés, France, privé, salaire net mensuel en euros EQTP avant impôt. Alternants, stagiaires et contrats aidés inclus, agriculture et particuliers employeurs exclus. Ensemble ou sexe. En 2025, vérification obligatoire de N01 + N10. |
| [W](https://www.insee.fr/fr/statistiques/8672665) | Enquête Histoire de vie et Patrimoine, début 2024, ménages en logement ordinaire hors Mayotte. Stock total en euros brut ou net de dettes, figure 1, rapprochement P18 + fin de N12. Brut seul par âge (3a) ou profession (3c) du principal apporteur de revenus. |
| [V](https://www.insee.fr/fr/statistiques/9019316) | ERFS 2024, personnes en métropole vivant en logement ordinaire, revenu déclaré du ménage positif ou nul, référent non étudiant. Texte D1 et D9, figure 4 médianes annuelles en euros par UC, y compris les groupes d’activité. Revenu disponible après impôts directs et prestations divisé par 1 + 0,5 par autre personne de 14 ans ou plus + 0,3 par enfant plus jeune. Comparaison avant arrondi. |

L’écart d’un demi-pas (1 €, 100 €, 10 € respectivement pour les pas publiés) est une convention
de prudence. Aucun rang estimé. Exemple de contrôle indépendant avec deux adultes et deux enfants
de moins de 14 ans, 56 154 € ÷ 2,1 = 26 740 €. La lecture directe de S donne 2 497 < 2 500 < 2 850.
Pour W, 250 000 + 20 000 − 150 000 = 120 000, entre 77 900 et 148 100. Les médianes de 30–39 ans
et 40–49 ans sont deux observations transversales.

Aucune distribution validée ici pour le patrimoine financier, l’épargne ou le territoire.
La figure 2a de W donne des moyennes. Le [document sur l’épargne](https://www.insee.fr/fr/statistiques/9041404)
étudie des données bancaires. Le [rapport Banque de France](https://www.banque-france.fr/fr/publications-et-statistiques/publications/rapport-sur-lepargne-reglementee-2025)
concerne l’épargne réglementée. Aucun de ces champs ne remplace le patrimoine total.
Aucun croisement local ou entre âge et profession. Aucune série DREES intégrée.

## Exploitation Linux

Depuis la racine, avec Python 3, curl, Node 24, Chromium et les dépendances du dépôt.

```sh
python3 -m pip install -r scripts/economic-requirements.txt
python3 scripts/position/collect.py
python3 scripts/position/replay.py "$HOME/.cache/el-position"
node scripts/position/test.mjs
npm run audit:household-statistics
npm run lint
npm run build
# Dans un autre terminal pendant npm run dev
GALLERY="$HOME/galerie-position" node scripts/position/browser.mjs
python3 scripts/position/gallery.py "$HOME/galerie-position"
```

Ouvrir index.html dans ce répertoire. BASE et CHROMIUM remplacent l’adresse de développement
(avec /shinny-potato) et le chemin du navigateur. Les captures ne sont pas publiées.

Proposition crontab locale, **non installée**, à adapter au chemin local et à son Python.

```cron
17 9 2 * * cd /chemin/shinny-potato && python3 scripts/position/collect.py
```

Le flux national Insee /fr/flux/2 signale des titres à examiner. Sa fenêtre peut être plus courte
qu’un mois. La veille ne garantit pas la découverte exhaustive des éditions. Un nouveau millésime
requiert une relecture du champ, des références, des empreintes et des exemples avant inclusion.
Les pages sont relues séquentiellement, au plus deux tentatives par URL, 15 s par tentative,
35 s maximum par source, cache 24 heures. Aucun quota garanti identifié. Verrou local non bloquant.
Les tableaux validés sont préparés en mémoire puis écrits dans un fichier temporaire voisin
avant remplacement atomique. Aucune réécriture du JSON identique. Un échec conserve les observations
datées avec warning par publication et code de sortie non nul. Le flux seul ne bloque aucun export.
Pour reprendre, utiliser POSITION_CACHE avec un répertoire vide puis relancer. Pour revenir en arrière,
restaurer position/data.json depuis le dernier commit vérifié ou la sauvegarde previous.json du cache
après inspection. Ne pas supprimer un avertissement sans revalidation.

[Licence ouverte 2.0](https://www.insee.fr/fr/information/2008466), attribution Insee, millésime et lien.
Deux exécutions isolées le 20 décembre 2026 ont produit le même JSON (4,75 s et 6,83 s, cache 836 Kio
par exécution, quatre pages et un flux, un fichier par URL remplacé à expiration, une sauvegarde).
Dépôt public. Aucun runner ajouté, aucune activation distante, aucun artefact Actions supplémentaire
planifié. Sur machine Linux existante, douze passages par an, aucun service facturé. Électricité,
coût de la machine et facturation réelle des contrôles GitHub existants non vérifiés.
[Conditions GitHub Actions](https://docs.github.com/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions)
pour les runners standard des dépôts publics. Validation Pages existante sur ubuntu-26.04,
rétentions variables selon les jobs, notamment 2 et 35 jours. Déploiement exclu pour une PR.
