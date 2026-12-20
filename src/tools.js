import TOOL_SUMMARIES from './data/tool-summaries.json' with {type: 'json'}
import ETF_FLOW_TOOL from './data/etf-flows-tool.json' with {type: 'json'}
import PUBLICATION_LABELS from './data/editorial-publication-labels.json' with {type:'json'}
const publicationLabel=path=>Object.hasOwn(PUBLICATION_LABELS,path)?PUBLICATION_LABELS[path]:''
import { INVESTORS } from './data/investor-roster.js'
// Registre central des outils : source unique pour le dashboard, la nav et les routes.
// status: 'disponible' une fois l'outil migré et branché, 'bientot' tant qu'il affiche un écran d'attente.
// Les couleurs historiques servent aux contenus exportés ; l’accueil emploie des icônes sobres.
export const TOOLS = [
  { to: '/portefeuilles-publics', title: 'Portefeuilles publics', icon: '🔎', accent: '#65d5b0', description: 'Réserve de portefeuilles publics, relevés vérifiés, tweets et images du portefeuille de la semaine.', status: 'disponible' },
  ETF_FLOW_TOOL,
  { to: '/patrimoine-personnalites', title: 'Le patrimoine des personnalités', icon: '🏛️', accent: '#65d5b0',
    publicationDay: 'Publication ponctuelle', description: 'Comparer des déclarations et distinguer participation et patrimoine personnel.', status: 'disponible' },
  { to: '/comparateur-indices', title: 'Comparateur d’indices',
    icon: '📐', accent: '#38bdf8',
    description: 'Compare deux indices : expositions, règles de sélection, performances et ETF associés.', status: 'disponible' },
  { to: '/idees-classements', title: 'Idées de publications',
    icon: '📝', accent: '#2458d3',
    description: 'Tes classements et des sujets d’argent au quotidien, avec leurs angles. Recherche, catégories et copie pour écrire toi-même.', status: 'disponible' },
  { to: '/hey-grok', title: 'Hey @Grok',
    icon: '💬', accent: '#2458d3',
    description: 'Des questions concrètes à copier ou adapter pour @grok. Nouvelle sélection, favoris, historique et questions personnelles.', status: 'disponible' },
  { to: '/classements-performances', title: 'Qui a vraiment gagné ?',
    publicationDay: 'Publication ponctuelle', icon: '🏆', accent: '#76cdb7',
    description: 'Classe les actifs sur une année, année par année ou sur une période choisie. Quinze catégories, sélection manuelle, régularité historique, texte et image.', status: 'disponible' },
  { to: '/le-dca-de', title: 'Portefeuille & DCA',
    publicationDay: 'Publication ponctuelle', icon: '👥', accent: '#65d5b0',
    description: 'Analyse les expositions, les titres communs et la concentration de ton portefeuille. Prépare un DCA ou une image à publier.', status: 'disponible' },
  { to: '/le-budget-de', title: 'Le budget de…',
    publicationDay: 'Publication ponctuelle', icon: '🧾', accent: '#65d5b0',
    description: 'Budgets publics sourcés et participations : revenus, dépenses, épargne et reste disponible, avec texte et image à publier.', status: 'disponible' },
  {to:'/fiches-pratiques',title:'Fiches pratiques',publicationDay:'Publication ponctuelle',icon:'📑',accent:'#267863',description:'Enveloppes, ETF, indices et démarches : une question, un texte et une image à garder.',status:'disponible'},
  { to: '/radar-editorial', title: 'Radar éditorial',
    publicationDay: 'Veille en journée', icon: '📡', accent: '#65d5b0',
    description: 'Repère les changements sourcés et prépare des idées pour tes prochains posts.', status: 'disponible' },
  { to: '/presentations', title: 'Présentations',
    publicationDay: 'Publication ponctuelle', icon: '🛡️', accent: '#65d5b0',
    description: 'Assurance-vie, SCPI et acteurs du non coté ou des actifs réels : texte et visuel personnalisés.', status: 'disponible' },
  {
    to: '/portefeuilles-investisseurs', title: 'Présentation d’un investisseur connu',
    publicationDay: 'Publication ponctuelle', icon: '👤', accent: '#d5ad65',
    description: `${INVESTORS.length} profils 13F : tweet, répartition et export PNG issus des déclarations SEC, via FolioFact et Tracefour.`, status: 'disponible',
  },
  {
    to: '/france-en-cartes', title: 'La France en cartes', icon: '🗺️', accent: '#23664e', description: 'Comparer les départements et préparer une carte pour X.', status: 'disponible',
  },
  {
    to: '/france-100-menages', title: 'La France en chiffres',
    publicationDay: 'Publication ponctuelle',
    icon: '🇫🇷', accent: '#e7c97c', description: 'Salaires, patrimoine, placements et crédit. Repères documentés, tweets prêts à copier et export PNG.', status: 'disponible',
  },
  {
    to: '/donnees-a-revoir', title: 'Données à revoir',
    icon: '🗓️', accent: '#fbbf24', description: 'Réserves ouvertes, échéances des offres et contrôles de sources à prévoir.', status: 'disponible',
  },
  {
    to: '/bibliotheque-donnees', title: 'Bibliothèque de données',
    icon: '🔎', accent: '#2dd4bf', description: 'Recherche par ISIN, ticker, nom ou indice. Sources, historiques, outils consommateurs et export JSON.', status: 'disponible',
  },
  {
    to: '/calculateur-investissement',
    title: 'Et si tu avais investi ?',
    publicationDay: 'Publication ponctuelle',
    icon: '💰',
    accent: '#2dd4bf',
    description: "Simule la valeur d'un investissement passé, comparé au Livret A et à l'inflation.",
    status: 'disponible',
  },
  {
    to: '/generateur-portefeuilles',
    title: 'Générateur de portefeuilles',
    publicationDay: 'Publication ponctuelle',
    icon: '🧭',
    accent: '#818cf8',
    description: "Portefeuilles illustratifs par profil d'investisseur et niveau de risque.",
    status: 'disponible',
  },
  {
    to: '/duels-portefeuilles',
    title: 'Duel de portefeuilles',
    publicationDay: 'Publication ponctuelle',
    icon: '⚔️',
    description: 'Compare deux constructions : une base ETF, un complément et une thématique facultatifs. Duels préparés, génération, texte et image.',
    status: 'disponible',
  },
  {
    to: '/fiches-etf',
    title: "Présentation d'ETF",
    publicationDay: 'Publication ponctuelle',
    icon: '📋',
    accent: '#fb923c',
    description: 'Fiches détaillées par ETF, texte prêt à publier + image téléchargeable.',
    status: 'disponible',
  },
  {
    to: '/comparatif-courtiers',
    title: 'Comparatif courtiers',
    publicationDay: 'Publication ponctuelle',
    icon: '⚖️',
    accent: '#f472b6',
    description: 'Duels de courtiers en bourse (frais, PEA, DCA) prêts à publier.',
    status: 'disponible',
  },
  {
    to: '/fiche-lexique', title: 'Fiche lexique',
    format: 'fiche-lexique', bundle: '/tweet-midi/formats/lexique', publicationDay: 'Publication ponctuelle',
    icon: '🕐', accent: '#a78bfa',
    description: 'Un terme financier expliqué avec un texte prêt à publier.', status: 'disponible',
  },
  {
    to: '/comparatif-etf', title: 'Comparatif ETF',
    format: 'comparatif-etf', bundle: '/tweet-midi/formats/comparatif', publicationDay: 'Publication ponctuelle',
    icon: '🕐', accent: '#a78bfa',
    description: 'Compare les expositions, frais et performances de deux ETF.', status: 'disponible',
  },
  {
    to: '/il-y-a-x-ans', title: 'Il y a X ans',
    format: 'anniversaire', bundle: '/tweet-midi/formats/anniversaire', publicationDay: 'Publication ponctuelle',
    icon: '🕐', accent: '#a78bfa',
    description: 'Compare un prix historique au dernier niveau automatique disponible, avec saisie manuelle facultative.', status: 'disponible',
  },
  {
    to: '/performance-depuis', title: 'Performance depuis',
    format: 'performance-depuis', bundle: '/tweet-midi/formats/performance', publicationDay: 'Publication ponctuelle',
    icon: '🕐', accent: '#a78bfa',
    description: 'Les performances annuelles d’un actif sur la période choisie.', status: 'disponible',
  },
  {
    to: '/pouvoir-achat', title: 'La France d’hier à aujourd’hui',
    format: 'pouvoir-achat', bundle: '/tweet-midi/formats/pouvoir', publicationDay: 'Publication ponctuelle',
    icon: '🕐', accent: '#a78bfa',
    description: 'Compare deux années de prix, de salaires et de vie quotidienne en France.', status: 'disponible',
  },
  {
    to: '/dilemme', title: 'Dilemme',
    hidden: true, format: 'dilemme', bundle: '/tweet-midi/formats/dilemme', publicationDay: 'Publication ponctuelle',
    icon: '🕐', accent: '#a78bfa',
    description: 'Deux choix de placement pour ouvrir la discussion.', status: 'disponible',
  },
  {
    to: '/faits-marquants-marches',
    title: 'Histoires de marchés',
    publicationDay: 'Publication ponctuelle',
    icon: '📚',
    accent: '#34d399',
    description: 'Des récits historiques documentés sur les entreprises, les crises, les fraudes et les surprises des marchés, prêts à publier sur X. Sources et réserves consultables séparément.',
    status: 'disponible',
  },
  {
    to: '/humour-boursier', title: 'Humour boursier', icon: '🎭', accent: '#e7c97c',
    description: 'Les statistiques absurdes de la finance. Des scènes fictives en un tweet et une image.', status: 'disponible',
  },
  {
    to: '/banque-tweets',
    title: 'Banque de tweets',
    icon: '🗄️',
    accent: '#22d3ee',
    description: "Recycle tes meilleurs tweets déjà écrits : filtre par mois/catégorie/format, recherche libre, et repos de 45 jours après chaque publication pour épuiser le stock avant de répéter.",
    status: 'disponible',
  },
  {
    to: '/tweets-factsheets',
    title: 'Coulisses des indices',
    publicationDay: 'Publication ponctuelle',
    icon: '🔎',
    description: 'Des indices et ETF décortiqués à partir de leurs fiches officielles, avec un texte modifiable avant publication.',
    status: 'disponible',
  },
].map(tool => ({ ...tool, navLabel: tool.title, publicationDay: publicationLabel(tool.to) || tool.publicationDay }))


// Les mêmes groupes alimentent l’accueil et la navigation.
export const TOOL_GROUPS = [
  { id: 'compare', title: 'Comparer et simuler', description: 'Mettre les placements et leurs résultats en perspective.', paths: ['/comparateur-indices', '/classements-performances', '/comparatif-courtiers', '/calculateur-investissement'] },
  { id: 'portfolio', title: 'Construire un portefeuille', description: 'Explorer des allocations et les choix des investisseurs.', paths: ['/le-dca-de', '/le-budget-de', '/portefeuilles-publics', '/generateur-portefeuilles', '/duels-portefeuilles', '/portefeuilles-investisseurs'] },
  { id: 'publish', title: 'Préparer une publication', description: 'Choisir un sujet, préparer son texte et ses visuels.', paths: ['/flux-etf', '/idees-classements', '/hey-grok', '/fiches-pratiques', '/radar-editorial', '/presentations', '/patrimoine-personnalites', '/fiche-lexique', '/comparatif-etf', '/il-y-a-x-ans', '/performance-depuis', '/pouvoir-achat', '/fiches-etf', '/tweets-factsheets', '/faits-marquants-marches', '/france-en-cartes', '/france-100-menages', '/humour-boursier', '/banque-tweets'] },
  { id: 'data', title: 'Gérer les données', description: 'Retrouver les sources et les prochaines mises à jour.', paths: ['/bibliotheque-donnees', '/donnees-a-revoir'] },
].map(group => ({ ...group, tools: group.paths.map(path => ({ ...TOOLS.find(tool => tool.to === path), summary: TOOL_SUMMARIES[path] })).filter(tool => !tool.hidden) }))

// Publication order for the home screen, followed by occasional and maintenance tools.
export const WEEKLY_ORDER = [
  '/flux-etf',
  '/comparateur-indices',
  '/idees-classements',
  '/radar-editorial', '/fiches-pratiques',
  '/comparatif-etf', '/fiche-lexique', '/tweets-factsheets',
  '/france-en-cartes', '/france-100-menages', '/generateur-portefeuilles',
  '/performance-depuis', '/calculateur-investissement',
  '/classements-performances',
  '/duels-portefeuilles', '/fiches-etf',
  '/presentations', '/patrimoine-personnalites',
  '/portefeuilles-investisseurs', '/portefeuilles-publics', '/faits-marquants-marches',
  '/il-y-a-x-ans', '/pouvoir-achat',
  '/le-dca-de', '/le-budget-de', '/comparatif-courtiers',
  '/hey-grok', '/humour-boursier', '/banque-tweets', '/bibliotheque-donnees', '/donnees-a-revoir',
]
export const HOME_TOOLS = TOOL_GROUPS.flatMap(group => group.tools.map(tool => ({ ...tool, group: group.id })))
  .sort((a, b) => WEEKLY_ORDER.indexOf(a.to) - WEEKLY_ORDER.indexOf(b.to))

// Navigation éditoriale. Les familles techniques ci-dessus restent celles des exports.
export const LIBRARY = [
  ['news', 'Actualité', ['/radar-editorial', '/flux-etf', '/idees-classements', '/hey-grok', '/faits-marquants-marches']],
  ['learn', 'Pédagogie', ['/fiches-etf', '/presentations', '/patrimoine-personnalites', '/fiche-lexique', '/fiches-pratiques', '/tweets-factsheets']],
  ['chart', 'Comparaisons', ['/comparatif-etf', '/comparatif-courtiers', '/comparateur-indices', '/classements-performances', '/performance-depuis', '/il-y-a-x-ans', '/calculateur-investissement']],
  ['case', 'Portefeuilles', ['/le-dca-de', '/generateur-portefeuilles', '/duels-portefeuilles', '/portefeuilles-publics', '/portefeuilles-investisseurs']],
  ['budget', 'Budget et économie', ['/le-budget-de', '/pouvoir-achat', '/france-en-cartes', '/france-100-menages']],
  ['library', 'Bibliothèque et gestion', ['/humour-boursier', '/banque-tweets', '/bibliotheque-donnees', '/donnees-a-revoir']],
].map(([id, title, paths]) => ({
  id, title, tools: paths.map(path => HOME_TOOLS.find(tool => tool.to === path)).filter(Boolean),
}))
