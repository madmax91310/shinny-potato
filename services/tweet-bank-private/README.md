# Mes tweets synchronisés

Espace privé Sites relié depuis `/banque-tweets`. L'archive publique et ses brouillons locaux restent distincts. Les nouveaux tweets sont stockés côté serveur dans D1 ; connexion au même compte ChatGPT sur chaque appareil. Aucun token dans le client, aucun secret GitHub requis.

- `worker/index.js` : UI et API, autorisation sur chaque requête, propriétaire issu de l'identité Sites, contrôles d'origine et versions optimistes.
- `drizzle/` : migration initiale du stockage ; ne jamais modifier une migration déjà appliquée.
- `node tests/api.mjs` : contrat serveur sur SQLite (Node 22+).
- `npm run build` : sortie Worker ESM pour Sites.
- `npm run dev -- --port 4173` : prévisualisation locale uniquement, données en mémoire et identité de test. Ce serveur n'est jamais inclus dans l'artefact publié.

Les URLs privées et l'identité du projet sont publiques ; seules les sessions authentifiées autorisées accèdent aux textes. Ne pas publier ce Site en accès public. Les exports JSON sont téléchargés par le propriétaire.

Le déploiement GitHub Pages publie le lien ; le serveur privé se déploie séparément via Sites, avec la source synchronisée et la migration D1. Copier les changements de ce dossier dans le dépôt source Sites du projet indiqué par `.openai/hosting.json`, valider, puis utiliser le workflow Sites de sauvegarde/publication. Ne pas supposer qu'un push GitHub met le serveur privé à jour.

## Recherche commune et archives

La vue synchronisée regroupe les archives canoniques et les textes personnels, avec recherche par mots, thèmes, origine, catégorie, format, favoris, publication et tri. Les cartes sont compactes ; le texte intégral reste dans Lire la suite. Les favoris et dates sont des métadonnées privées séparées, versionnées par tweet : une modification de texte ne les écrase pas. Le contrôle de validité des archives reste indépendant des 45 jours de repos.

`src/lib/tweet-discovery.js` est la source des règles de recherche. `node scripts/build-tweet-bank-catalog.mjs --snapshot` régénère sa projection Worker et le catalogue de secours depuis TWEETS et reviewPolicy, sans réécrire les textes. Le build principal actualise `public/data/tweet-bank-catalog.json`. Le Worker lit ce catalogue publié et affiche explicitement la date du secours si la lecture échoue. Les anciens brouillons locaux restent dans la vue d’origine ; ils ne sont pas automatiquement transférés au domaine privé.

Le build Worker assemble ses modules en un seul artefact sans dépendance. Toute nouvelle modification du générateur/catalogue requiert le test `node scripts/test-tweet-discovery.mjs` et les tests serveur. Le contenu des archives n'est jamais supprimé par les actions personnelles.

## Classement et versions

`curateTweet` et `groupTweetVariants` dans le module commun de découverte appliquent les reclassements et les familles explicitement revus lors de l'audit du 29 octobre 2026. Les guides portent des titres courts. Les textes, identifiants, dates de revue et lignes D1 ne sont ni réécrits ni supprimés. Les DCA de mois différents et les cas pédagogiques distincts restent séparés.

Une carte peut réunir plusieurs versions ; le sélecteur conserve l'accès à chaque original et à ses actions. Recherche et origine retrouvent toutes les versions. Le filtre favoris retrouve le groupe si une version est favorite ; le repos utilise la publication la plus récente du groupe, y compris lorsqu'elle concerne une autre origine. Les modifications, suppressions et préférences visent toujours l'identifiant de la version sélectionnée. Les exports conservent tous les originaux et toutes les préférences.

`node scripts/test-tweet-bank-curation.mjs` (à la racine) vérifie ces invariants sans recopier de contenu privé dans le dépôt. Aucune date de contrôle financier n'est renouvelée par un simple reclassement.

## Limites des requêtes (audit technique du 1 novembre 2026)

Les écritures authentifiées et de même origine lisent au maximum 100 000 octets
pour un tweet, 4 000 pour une préférence et pendant 10 secondes. La limite est
appliquée pendant la lecture, même sans Content-Length ; une entrée refusée
annule le flux et ne touche pas D1. Avant correction, un flux de dix blocs de
65 536 octets était intégralement consommé avant le 413. Les tests API couvrent
les flux sans fin, les octets UTF-8, le JSON incomplet et la lecture bloquée.

La confiance dans `oai-authenticated-user-id` suppose le passage par le dispatch
Sites authentifié ; ne pas exposer directement le Worker. La politique du Site
existant a été relue (accès personnalisé, propriétaire seul, aucun visiteur
externe). Aucun accès, compte ou secret n'a été modifié pendant l'audit.

## Reprise des lectures et sauvegardes

Le client borne les requêtes à 15 secondes. Une interruption conserve le texte
édité et rend la sauvegarde réessayable ; avant de répéter une écriture dont la
réponse a été perdue, vérifier par actualisation si elle a été enregistrée.
Les trois réponses de synchronisation sont validées avant de remplacer ensemble
la photographie affichée/exportable. Une préférence de schéma invalide ne peut
plus vider silencieusement la liste des tweets reçue en parallèle.

`node tests/browser.mjs` lance uniquement la prévisualisation locale avec SQLite
en mémoire et une identité de test. Chromium vérifie à 390/1440 px : texte spécial
littéral, sauvegarde bloquée, conservation/reprise du brouillon, synchronisation
invalide et JSON téléchargé avec les dernières lignes valides. Le workflow privé
installe Playwright depuis le lock racine et exécute cette recette.

## Sauvegarde manuelle et restauration

Une écriture atomique ou un export n'est pas une sauvegarde automatique.
« Exporter mes données » conserve l'export v2 de la dernière photographie affichée,
utile même après une actualisation échouée. « Créer une sauvegarde » télécharge un
JSON v3 lu dans une transaction serveur cohérente : textes personnels, favoris,
dates de publication, identifiants et versions, y compris les préférences des
anciennes versions supprimées. Les archives publiques ne sont pas recopiées.
Aucune sauvegarde automatique n'est configurée ou vérifiée par ce dépôt.

Procédure :

1. Cliquer sur « Créer une sauvegarde », vérifier le téléchargement du JSON et
   conserver le fichier dans un emplacement privé. Un refus réseau ou de taille
   n'est pas annoncé comme un téléchargement réussi.
2. Depuis le **même compte**, choisir « Restaurer une sauvegarde », sélectionner
   le fichier et confirmer l'ajout des éléments absents. Les exports v2 existants
   sont reconnus ; les versions inconnues et les données incomplètes sont refusées.
3. Vérifier le message puis actualiser : les textes, favoris et dates doivent être
   retrouvés. Une interruption peut perdre la réponse après enregistrement :
   actualiser avant de réessayer. Une répétition du même fichier est idempotente.

La restauration n'efface aucune ligne et n'écrase aucun contenu différent déjà
présent. Un conflit, même sur une préférence après insertion d'un texte, annule
toute la transaction. Conserver les deux fichiers pour comparer les versions en
cas de conflit. Le propriétaire authentifié borne toutes les écritures ; un
fichier d'un autre compte ou mêlant des propriétaires est refusé.

La limite est de 1 Mio UTF-8 et 10 000 lignes cumulées, avec lecture bornée à 10 s.
Un instantané trop volumineux pour être restauré est refusé dès sa création ;
l'export v2 complet reste disponible. Aucun schéma D1 n'est modifié.

Recette isolée reproductible : Node 24+, `npm test`, `npm run build`, puis depuis
la racine `npm ci` et `npx playwright install --with-deps chromium firefox webkit`,
enfin `node services/tweet-bank-private/tests/browser.mjs`. SQLite reste en mémoire
avec une identité synthétique. Les tests interrompent réellement une transaction,
rejouent les formats v2/v3, les conflits, la corruption, le mélange de comptes et
la perte de réponse après commit. La recette JSON/restauration/presse-papiers
refusé tourne sur Chromium 390/1440 et Firefox/WebKit 390 ; les anciens scénarios
longs de délai restent uniquement sur Chromium.

## Phase 7 · coffre de la banque (préparation, non activé)

Cette section remplace la procédure de build autonome pour la nouvelle version. Le gestionnaire historique sur `/` et ses tables restent indépendants. Son export v3 n’est **pas** un export du coffre. Le nouveau parcours sur `/vault` nécessite les sources de la banque React du même commit. Le service utilise le compte ChatGPT fourni par Sites. Ne jamais exposer directement le Worker, accepter un en-tête d’identité fourni par un client ou ouvrir l’audience.

### Parcours

1. Sur Pages, ouvrir le profil local existant, attendre la sauvegarde et conserver un export chiffré. Choisir « Activer la synchronisation ». Sans profil local, ce bouton ouvre directement le coffre. Le mode local seul reste disponible.
2. Sur Sites, se connecter avec ChatGPT, puis saisir le nom et la phrase du profil. Pour le transfert initial choisir « Raccorder ma copie chiffrée ». Le transfert utilise une nouvelle fenêtre, un échange postMessage limité aux deux origines et la vérification des fenêtres. Si la connexion a rompu le lien entre fenêtres, revenir au profil Pages et réessayer après connexion. En dernier recours utiliser « Raccorder une sauvegarde chiffrée ». Le coffre conserve une sauvegarde chiffrée avant rapprochement. En cas de divergence, comparer les deux versions avant de choisir.
3. En l’absence de profil, utiliser explicitement « Créer un nouveau profil synchronisé ». Sur un autre appareil, choisir « Déverrouiller le profil » avec le même compte, le même nom et la même phrase. Le nom est sensible à la casse. Les données de deux profils distincts ne sont pas regroupées.
4. Si nécessaire, dans le coffre déverrouillé, choisir Mes archives privées, Importer une sélection privée, sélectionner le fichier original privé, vérifier l’aperçu puis Sauvegarder et importer. Attendre « À jour ». Conserver l’original hors du dépôt. Ne jamais transmettre de fichier réel aux tests.
5. Après activation, le navigateur mémorise uniquement le choix d’ouverture. L’adresse Pages de la banque ouvre automatiquement le même écran sur le domaine privé dans le même onglet. Le service Sites reste nécessaire en production. La navigation de premier niveau permet la connexion sans cookie tiers, iframe ou requête authentifiée entre domaines. Sans stockage persistant, le bouton d’activation reste nécessaire. Le lien « Banque locale » ou la [route de secours](https://madmax91310.github.io/shinny-potato/banque-tweets?local=1) efface cette préférence. La copie de départ sur GitHub Pages reste locale. Désactiver suspend les transferts pour ce profil dans ce navigateur et conserve les données des deux côtés. Une écriture déjà reçue peut aboutir. Verrouiller avant de partager un appareil et se déconnecter séparément de ChatGPT.
6. La sauvegarde chiffrée du profil peut être restaurée dans un navigateur local vierge avec le nom et la phrase d’origine. Un profil local existant n’est jamais remplacé par cette restauration. L’export du profil contient la version de travail, pas les autres branches d’un conflit. Résoudre les conflits avant de changer d’appareil. Perdre la phrase peut rendre le contenu irrécupérable même avec accès au compte. Aucun mécanisme de récupération de clé.

### Données et limites

- La table D1 `vaults` conserve une ligne par couple propriétaire/profil. Identité issue de Sites, empreinte du profil liée au compte, révision, identifiant d’opération et enveloppe opaque. Les noms courts restent devinables par dictionnaire. Le serveur connaît la taille et la fréquence des échanges. La confiance dans le code servi et la sécurité des appareils reste nécessaire.
- PBKDF2-SHA256 à 600 000 tours, sel aléatoire de 16 octets, AES-GCM 256, IV aléatoire de 12 octets. L’authentification lie les octets au profil et, à distance, au compte, à la révision et à l’opération. Ni la phrase ni les clés ne sont envoyées. Le navigateur gère la libération mémoire. Aucun chiffrement ne protège une session ouverte compromise.
- Un seul enregistrement local chiffré met à jour la version de travail, la base commune, les suppressions, conflits et opérations en attente sous Web Locks. Fusion par identifiant et champ. Les tableaux internes comme les cibles restent atomiques. Une ancienne copie sans base retrouve les marqueurs de suppression. Les réponses perdues sont rapprochées par relecture. Les erreurs ne valident pas la file. Un quota local épuisé exige de garder la page ouverte et de réessayer avant fermeture.
- Aucune mise en cache applicative des réponses privées, aucun service worker installé par ces pages. Texte rendu en JSX et champs contrôlés. Les exports et le presse-papiers sortent du coffre sur action explicite. L’export historique du lot seul reste en clair.
- Synchronisation après 500 ms de calme, au retour au premier plan et du réseau. Vérification toutes les 2,7 s tant que le profil est visible et actif. Après trois minutes sans activité locale ni changement distant, passage à 30 s. Reprise immédiate à l’interaction. Aucun sondage en arrière-plan, hors ligne, en cas de conflit ou après désactivation. Reprise sur erreur espacée jusqu’à 5 min. Deux écrans constamment actifs pendant 24 h représenteraient au maximum 64 000 sondages périodiques hors modifications, reprises et ouvertures. La lecture SQL ne renvoie le contenu chiffré que si la révision diffère. La réouverture nécessite le réseau pour charger Sites et vérifier l’identité. Aucune exécution navigateur fermé.
- Limite volontaire de 1 500 000 caractères ASCII pour l’enveloppe distante (environ 1,12 Mo avant encodage). Le quota de stockage navigateur peut limiter plus tôt. Les profils plus grands restent locaux. D1 documente 2 000 000 octets par ligne. À titre indicatif, l’offre Free générique affiche 5 millions de lignes lues et 100 000 écrites par jour et 100 000 requêtes Workers par jour. Ces plafonds ne garantissent pas la capacité disponible de Sites ni sa pérennité. Aucun abonnement requis par ce code. Conserver des sauvegardes séparées.
- Références consultées le 14 décembre 2026 · [D1](https://developers.cloudflare.com/d1/platform/limits/), [tarifs D1](https://developers.cloudflare.com/d1/platform/pricing/), [Workers](https://developers.cloudflare.com/workers/platform/limits/).

### Recette et déploiement conditionnel

Depuis la racine, Node 24, exécuter `npm ci`, `npm run build`, puis dans `services/tweet-bank-private`, `npm test`, `npm run build`, `node tests/sync-browser.mjs`. Depuis la racine, `node scripts/playwright-bank-handoff.mjs` teste les deux origines par interception locale. Utiliser Chromium Playwright ou définir CHROMIUM_PATH. SQLite en mémoire et identités synthétiques ne prouvent pas l’authentification Sites.

Avant toute fusion, disposer d’un Site de recette distinct autorisé, privé, avec D1 et une vraie session ChatGPT de test. Vérifier le source Sites courant et les migrations 0000 et 0001. Pour le build, conserver l’arborescence relative du monorepo avec les entrées React, les dépendances racine et le répertoire du service. Lancer `npm --prefix services/tweet-bank-private run build`. Préparer la source Sites à partir du service, avec le client généré du même commit, les migrations et le manifeste du **Site cible**. Ne jamais reprendre l’identifiant de production pour la recette. Le livrable Worker est `dist/server/index.js`. Vérifier l’application additive de 0002 et du journal Drizzle par Sites. Contrôler les deux appareils avec des données synthétiques, la confidentialité des requêtes, les refus entre comptes, le passage par la connexion, la reprise et les quotas effectifs. Un accès technique sans identité visiteur ne suffit pas.

Après validation et contrôles GitHub réussis uniquement, publier la version privée sur le projet existant, vérifier son audience et sa route avant de fusionner le lien Pages. Vérifier le SHA public et refaire la recette autorisée. En cas d’incident, suspendre les synchronisations, revenir au code Sites précédent et retirer le lien Pages. Ne pas supprimer la table ni rejouer de migration destructive. Une mise à jour ultérieure de la banque côté Pages requiert aussi une nouvelle construction du client privé.

### Recette privée 1546 et construction reproductible

L’instance de recette est [réservée au propriétaire](https://recette-banque-1546.vvairat.chatgpt.site/vault) avec une base D1 distincte. N’y utiliser que des données fictives. Ne jamais y déposer le fichier de phase 6. Le lien du site public continue de viser le domaine de production.

La [recette guidée](https://recette-banque-1546.vvairat.chatgpt.site/vault?recette=1) fonctionne seulement sur cette origine. Ouvrir le lien sur les deux appareils avec le même compte autorisé, démarrer sur le téléphone, reporter le code temporaire sur l’ordinateur et laisser les deux pages visibles. Ce code déverrouille le profil fictif. Ne pas le transmettre ailleurs. Les deux écrans doivent afficher « Échanges terminés ». Chaque durée est un aller-retour du brouillon mesuré avec une seule horloge locale. Elle ne représente pas un délai à sens unique. Aucun rapport n’est transmis en dehors du profil chiffré. Verrouiller ensuite les deux profils.

Depuis le répertoire du service, après `npm ci` et `npm run build` à la racine du dépôt, sur un poste avec Chromium Playwright et une session graphique disponible, utiliser les commandes suivantes.

- `node tests/sync-hosted.mjs --anonymous` vérifie les refus d’accès à la page, au client et à l’API avec deux navigateurs sans session.
- `node tests/sync-hosted.mjs` ouvre deux navigateurs indépendants. Se connecter manuellement au même compte ChatGPT autorisé dans chaque fenêtre. Laisser les deux fenêtres visibles. Le test crée un profil fictif distinct, attend le transfert automatique dans les deux sens et verrouille les deux écrans. En préproduction seul le contenu statique de Pages est fourni par le build local avec substitution de la destination de recette. Les requêtes d’identité, Sites et D1 passent par le réseau. Le test vérifie trois transferts dans chaque sens, la réouverture depuis Pages, la reprise et la concurrence. Après déploiement, `node tests/sync-hosted.mjs --production` utilise les deux sites publiés sans interception. Aucun export ni injection de cookies. Ne pas activer les traces ou les journaux Playwright lors de la connexion.

Pour produire le livrable sans copier le monorepo dans Sites, partir d’un checkout Sites distinct, propre, avec son propre manifeste et son audience validés. Examiner le diff des sources hébergées avant tout remplacement. Ne jamais écraser une migration déjà appliquée. Depuis un commit GitHub propre, lancer `node scripts/stage-site.mjs /chemin/du/checkout-sites ID_DU_SITE_CIBLE`. Le script conserve le manifeste cible, dépose le client compilé dans la source Sites, reconstruit le Worker sans dépendance de build distante et compare les deux modules octet par octet. Il ne pousse et ne publie rien. Contrôler le diff, committer dans la source Sites, reconstruire avec `npm run build` et inclure `.openai/hosting.json`, `dist/server/index.js` et `drizzle/` dans l’archive. Vérifier la révision Git de la source Sites et l’audience avant de publier. Les SHA GitHub et Sites sont distincts.
