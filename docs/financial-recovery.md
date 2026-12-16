# Rattrapage des collectes

Le contrôle indépendant de 17 h 17 UTC relit les certificats acceptés de master. Il ne modifie ni la surveillance ni les observations. Pour les métadonnées PEA, encours du périmètre des 35 fonds, compositions dérivées LifeStrategy et séries mensuelles ETF identifiées ainsi que pour la clôture Nasdaq XNDX Total Return USD, il anticipe de la moitié de la durée disponible, avec un maximum de 72 h. Une date absente ne donne jamais lieu à une écriture. Les données en attente de bulletin SCPI ont une date de fin de validité de l’attente, sans prévision de publication.

Le journal liste la dernière preuve et l’échéance UTC, en commençant les demandes par les échéances les plus proches. La surveillance calcule les créneaux quotidiens et les jours de mois supplémentaires. Elle signale les départs qui laissent moins de deux heures ou exactement deux heures pour publier. Le résumé précise le producteur, le champ, la part et l’échéance. Contrôler le reçu de publication puis le registre de la part et son empreinte sur Pages.

Une exécution active interdit toute demande concurrente. Le délai normal après la fin d’un passage est de 24 h et celui après un déclenchement manuel est de 72 h. Si le prochain créneau est trop tardif ou si la preuve expire dans les 24 h, seules les cibles urgentes peuvent déroger à ces délais après six heures. Un rattrapage du robot ou d’origine inconnue conserve le délai de 72 h. Trois échecs consécutifs suspendent les demandes. Une preuve urgente encore bloquée rend le rattrapage rouge avec son motif. Une demande acceptée reste à vérifier, même après un succès partiel du producteur. Une panne simultanée des calendriers empêche le rattrapage de démarrer.

Les demandes passent par workflow_dispatch sur master, avec le jeton éphémère du workflow. L’acteur GitHub Actions et le résumé du rattrapage permettent de les rapprocher. Une intervention humaine reste distincte. Deux lectures de l’historique et du SHA encadrent la décision. Une seule nouvelle tentative de lecture est autorisée après une coupure ou un délai réseau dépassé. Une demande d’écriture ambiguë ne se répète jamais automatiquement. Un historique inaccessible, une modification de master ou un échec API arrêtent la demande concernée. Le contrôle des exécutions et la demande GitHub ne sont pas atomiques. Une intervention extérieure simultanée peut encore mettre deux demandes en file. Les producteurs conservent leurs verrous, contrôles et politiques de publication. Les tentatives HTTP restent à leur charge.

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
