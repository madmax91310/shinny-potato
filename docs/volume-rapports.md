# Croissance de reports

Les captures temporaires des récits de marché et de la comparaison des logos
vont dans `test-artifacts/market-stories` et `test-artifacts/index-logo-completion`.
Les anciens fichiers restent à leur place. Les programmes de rapprochement et
de collecte qui relisent des justificatifs conservent leurs chemins.

Le workflow « Volume des rapports » compare deux arbres via les métadonnées
GitHub. Sur une PR touchant les rapports, il compare la base au résultat de
fusion proposé. Sur master, il compare les deux extrémités du push. Chaque
contenu est compté une seule fois comme référence, de préférence hors de
`reports/`. Une hausse nette ou de nouvelles copies identiques déclenchent
un avertissement sans bloquer la collecte. Un arbre tronqué rend la mesure
indisponible. Les chemins et les contenus ne sont pas imprimés.

Documenter les exceptions dans la PR ou le registre de collecte existant.
Une preuve datée, une pièce de publication, un contrat de reprise ou une
fixture consommée peuvent nécessiter plusieurs chemins identiques. Indiquer
le producteur, le consommateur et la durée de conservation. Ne jamais retirer
une pièce pour faire disparaître un avertissement.

Test local avec `python3 scripts/test_report_growth.py`. Pour comparer deux
réponses complètes de l’API Git Trees récursive, utiliser
`python3 scripts/report_growth.py base.json tete.json`.

La comparaison historique des logos nécessite le registre du commit `93affb1`
et la projection créée par `node scripts/build-index-company-compositions.mjs`.
Sur `8f3644a`, elle s'arrête sur le contrôle de disposition de CAC 40
(initiales TS dans l'ancien rendu). Les onze PNG créés avant cet arrêt sont
identiques avec les deux destinations. Ne pas traiter une exécution incomplète
comme une nouvelle preuve de validation.
