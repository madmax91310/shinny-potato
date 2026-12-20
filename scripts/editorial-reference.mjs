// Grille validée, indépendante des données et du résolveur de l’application.
const routes = {
  'Performance depuis': '/performance-depuis',
  'Où te situes-tu ?': '/france-100-menages?mode=position',
  'Combien faut-il gagner ?': '/france-100-menages?sujet=P64&mode=revenu',
  'La France d’hier à aujourd’hui': '/pouvoir-achat',
  'Humour boursier': '/humour-boursier',
  'Patrimoine des personnalités': '/patrimoine-personnalites',
  'Et si tu avais investi ?': '/calculateur-investissement',
  'Coulisses des indices': '/tweets-factsheets',
  'Il y a X ans': '/il-y-a-x-ans',
  'Fiche lexique': '/fiche-lexique',
  'Portefeuille & DCA': '/le-dca-de',
  'La France en cartes': '/france-en-cartes',
  'Idées de classements': '/idees-classements',
  'Présentation ETF': '/fiches-etf',
  'Fiches pratiques': '/fiches-pratiques',
  'Classement de performances': '/classements-performances',
  'Présentations': '/presentations',
  'Le budget de…': '/le-budget-de',
  'Investisseur connu': '/portefeuilles-investisseurs',
  'Générateur de portefeuilles': '/generateur-portefeuilles'
}

export const times = ['Matin', '10 h 30', '12 h 30', '16 h 30', '19 h 30']
const rows = `Lundi | Récap marchés | Performance depuis | Où te situes-tu ? | Et si tu avais investi ? | Coulisses des indices
Mardi | Récap marchés | Il y a X ans | Fiche lexique | Actus finance | Portefeuille & DCA
Mercredi | Récap marchés | La France en cartes | Idées de classements | Actus finance | Présentation ETF
Jeudi | Récap marchés | Fiches pratiques | Classement de performances | Présentations | Patrimoine des personnalités
Vendredi | Récap marchés | La France d’hier à aujourd’hui | Présentation ETF | Actus finance | Tweet du vendredi soir
Samedi | Récap marchés | Et si tu avais investi ? | Bilan de la semaine | Humour boursier | Le budget de…
Dimanche | Question du dimanche | La France en cartes | Investisseur connu | Combien faut-il gagner ? | Fiches pratiques
Lundi | Récap marchés | Classement de performances | Combien faut-il gagner ? | Il y a X ans | Générateur de portefeuilles
Mardi | Récap marchés | Et si tu avais investi ? | Fiche lexique | Actus finance | Le budget de…
Mercredi | Récap marchés | La France en cartes | Idées de classements | Actus finance | Présentation ETF
Jeudi | Récap marchés | Coulisses des indices | Performance depuis | Présentations | Patrimoine des personnalités
Vendredi | Récap marchés | Fiches pratiques | Classement de performances | Actus finance | Tweet du vendredi soir
Samedi | Récap marchés | La France d’hier à aujourd’hui | Bilan de la semaine | Humour boursier | Portefeuille & DCA
Dimanche | Question du dimanche | La France en cartes | Investisseur connu | Où te situes-tu ? | Il y a X ans`.split('\n')

export function reference(cycle) {
  const offset = cycle === 'A' ? 0 : 7
  return rows.slice(offset, offset + 7).map(row => {
    const [day, ...titles] = row.split(' | ')
    const slots = titles.map(title => {
      return routes[title] ? { title, path: routes[title] } : { title }
    })
    return { day, slots }
  })
}
