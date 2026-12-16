# Rattrapage des collectes

Le contrôle indépendant de 17 h 17 UTC relit les certificats acceptés de master. Il ne modifie ni la surveillance ni les observations. Pour les métadonnées PEA, encours du périmètre des 35 fonds, compositions dérivées LifeStrategy et séries mensuelles ETF identifiées, il anticipe de la moitié de la durée disponible, avec un maximum de 72 h. Une date absente ne donne jamais lieu à une écriture. Les données en attente de bulletin SCPI ont une date de fin de validité de l’attente, sans prévision de publication.

Le journal liste la dernière preuve et l’échéance UTC. Si le producteur est actif ou a terminé depuis moins de 24 h, il garde la main. Une demande manuelle ou de récupération dans les 72 h suspend le rattrapage de ce producteur. Trois échecs consécutifs nécessitent une investigation. Une collection partielle ou un échec persistant garde ses alertes. Au prochain contrôle quotidien, le plan est recalculé. Une panne simultanée de tous les calendriers GitHub empêche ce mécanisme de démarrer.

Les demandes passent par workflow_dispatch sur master, avec le jeton éphémère du workflow. L’acteur GitHub Actions et le résumé du rattrapage permettent de les rapprocher. Une intervention humaine reste distincte. Un historique inaccessible, une modification de master ou un échec API arrêtent la demande concernée. Le contrôle des exécutions et la demande GitHub ne sont pas atomiques. Une intervention extérieure simultanée peut encore mettre deux demandes en file. Les producteurs conservent leurs verrous, contrôles et politiques de publication. Les tentatives HTTP restent à leur charge.

Pour diagnostiquer sans déclencher de collecte, exécuter depuis la racine

```sh
node scripts/financial-recovery.mjs
node scripts/test-financial-recovery.mjs
node scripts/test-financial-watch.mjs
python -m unittest discover -s scripts -p test_market_transport.py
python -m unittest discover -s scripts -p test_wisdomtree_directory_aum.py
python -m unittest discover -s scripts -p test_audit_workflows.py
```

En cas d’incident, suspendre uniquement le nouveau workflow, examiner les demandes encore actives, puis annuler le commit de code par PR depuis master à jour. Garder les preuves nouvelles qualifiées. Reconstruire les projections, vérifier les empreintes et le SHA servi après déploiement. Ne jamais restaurer globalement un instantané antérieur.

Pour un historique mensuel, le rattrapage utilise la clé du registre consommé. Il vérifie l’ISIN, le fichier et l’empreinte de la série (devise, méthode et points). Une correspondance absente ou ambiguë ne déclenche aucune demande. Par exemple, la valeur liquidative et le cours de Bourse d’une même part ne sont pas interchangeables. Les contrôles PEA les plus anciens passent en premier dans le périmètre sélectionné, sans ajout de requêtes ni remise à zéro du délai de reprise.
