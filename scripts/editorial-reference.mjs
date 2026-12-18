// Grille validée, indépendante des données et du résolveur de l’application.
const routes = {
  'Performance depuis': '/performance-depuis',
  'La France en chiffres': '/france-100-menages',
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
const rows = `Lundi | Récap marchés | Performance depuis | La France en chiffres | Et si tu avais investi ? | Coulisses des indices
Mardi | Récap marchés | Il y a X ans | Fiche lexique | Libre | Portefeuille & DCA
Mercredi | Récap marchés | La France en cartes | Idées de classements | Libre | Présentation ETF
Jeudi | Récap marchés | Fiches pratiques | Classement de performances | Présentations | Libre
Vendredi | Récap marchés | Il y a X ans | Présentation ETF | Libre | Tweet du vendredi soir
Samedi | Récap marchés | Et si tu avais investi ? | Bilan de la semaine | Libre | Le budget de…
Dimanche | Question du dimanche | La France en cartes | Investisseur connu | Libre | Fiches pratiques
Lundi | Récap marchés | Classement de performances | La France en chiffres | Il y a X ans | Générateur de portefeuilles
Mardi | Récap marchés | Et si tu avais investi ? | Fiche lexique | Libre | Le budget de…
Mercredi | Récap marchés | La France en cartes | Idées de classements | Libre | Présentation ETF
Jeudi | Récap marchés | Coulisses des indices | Performance depuis | Présentations | Libre
Vendredi | Récap marchés | Fiches pratiques | Classement de performances | Libre | Tweet du vendredi soir
Samedi | Récap marchés | Et si tu avais investi ? | Bilan de la semaine | Libre | Portefeuille & DCA
Dimanche | Question du dimanche | La France en cartes | Investisseur connu | Libre | Il y a X ans`.split('\n')

export function reference(cycle) {
  const offset = cycle === 'A' ? 0 : 7
  return rows.slice(offset, offset + 7).map(row => {
    const [day, ...titles] = row.split(' | ')
    const slots = titles.map(title => {
      if (title === 'Libre') return null
      return routes[title] ? { title, path: routes[title] } : { title }
    })
    return { day, slots }
  })
}
