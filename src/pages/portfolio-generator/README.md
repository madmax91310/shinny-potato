# Générateur de portefeuilles

Le tirage libre conserve les sept profils historiques. Les trois profils facultatifs proposent chacun six constructions au niveau dynamique, pour lequel la pire année civile de la simulation doit rester supérieure ou égale à −30 %. Cette borne ne limite pas les pertes futures. Les recettes restent soumises aux six années complètes et aux plafonds cumulés.

* Le 100 % PEA utilise une liste restreinte de quatre parts Amundi. Les fiches de l’émetteur confirment l’éligibilité ou le panier permanent de titres éligibles à 75 %. La revue automatisée de la part exacte doit être positive, datée de moins de 31 jours et accompagnée d’une source et de son empreinte. Les remplacements restent dans cette liste.
* Le minimaliste sépare deux ou trois expositions complémentaires. Le portefeuille associe actions et obligations, ou pays développés et émergents. Un fonds tous pays ne reçoit pas de complément émergent.
* Moins dépendant des États-Unis utilise uniquement des ETF actions. La part américaine est plafonnée au poids du MSCI World moins dix points. Les répartitions des indices publiées par Amundi doivent porter sur la même date, avoir moins de 31 jours et totaliser 100 % à 0,01 point près. La borne supérieure affecte tout solde non attribué aux États-Unis et ajoute la tolérance. Ce calcul ne mesure ni les revenus des sociétés ni le lieu de cotation.

La comparaison de performance utilise la part capitalisante IE00B4L5Y983, en dollars convertis en euros en fin d’année. La fenêtre civile commune de la simulation doit être entièrement disponible pour la référence. La comparaison reste indisponible en cas de convention insuffisamment documentée.

Les favoris et brouillons sont locaux sous le préfixe el:generator:1:. L’import ajoute des copies. Conserver un export JSON avant tout changement de navigateur ou nettoyage du stockage. Une réversion du code ne supprime pas ces clés.

Exécuter npm run stress-test:portfolios pour le tirage libre et node scripts/test-generator-publication.mjs pour 300 tirages par couple explicite. Le test Chromium scripts/test-portfolio-metallic.mjs vérifie les libellés, les couleurs et les collisions.
