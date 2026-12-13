// Orthographe et abréviations d'affichage. Aucune valeur financière ici.
const short = new Map(
  Object.entries({
    'Part du crédit de l’appartement': 'Crédit appartement (part)',
    'Part du crédit de la maison de campagne': 'Part du prêt maison de campagne',
    'Sa part de l’énergie et de l’eau': 'Part eau et énergie',
    'Sa part de l’école et des dépenses des enfants': 'Part école et frais des enfants',
    'Provision entretien des deux logements': 'Provision entretien des 2 biens',
    'Provision personnelle de taxe foncière': 'Provision taxe foncière (part)',
    'Part des vacances mensualisées': 'Part vacances par mois',
    'Livret · apport immobilier prévu': 'Livret pour apport',
    'Livret · vacances prévues': 'Livret pour vacances',
    'Épargne de précaution prévue': 'Épargne de précaution',
    'Participation du conjoint': 'Part du conjoint',
    'Primes de nuit moyennes d’Océane': 'Nuits d’Océane (prime moyenne)',
    'Entretien et équipement du logement': 'Entretien et équipement du foyer',
    'Assurances habitation et automobile': 'Assurances logement et auto',
    'Provision entretien automobile': 'Provision entretien auto',
    'Charges du relevé': 'Charges',
    'Assurance scolaire et prévoyance': 'Ass. scolaire et prévoyance',
    'Bonus, fréquence non précisée': 'Bonus (fréquence inconnue)',
    'Versement sur le CTO': 'Compte-titres',
    'Versement sur le livret': 'Livret',
    'Versement sur le PEA': 'PEA',
    'Versement mensuel prévu sur le PEA': 'PEA',
    'Versement mensuel sur Livret A': 'Livret A',
    'Revenu mensuel · net d’impôt': 'Revenu net après impôt',
    'Téléphone, internet, télévision et redevance': 'Téléphone, internet, TV et redevance',
    'Assurance maladie LAMal sans réduction de primes': 'LAMal sans réduction',
    'Assurance habitation et responsabilité civile': 'Assurance logement et responsabilité civile',
    'Entretien du ménage et hygiène': 'Entretien et hygiène',
    'Provision soins dentaires et optiques': 'Provision dentaire et optique',
    'Provision franchise et frais de santé': 'Provision santé et franchise',
    'Provision remplacement des appareils': 'Provision appareils à remplacer',
    'Alimentation et boissons sans alcool': 'Repas et boissons sans alcool',
    'Coiffeur, loisirs et argent de poche · adulte 1': 'Coiffeur, loisirs et argent de poche (1)',
    'Coiffeur, loisirs et argent de poche · adulte 2': 'Coiffeur, loisirs et argent de poche (2)',
    'Crédit immobilier, assurance comprise': 'Crédit immo et assurance',
    'Entretien et impôt foncier provisionnés': 'Provision entretien et taxe foncière',
    'Provision entretien et contrôle technique': 'Provision entretien et contrôle auto',
    'Provision entretien des deux voitures': 'Provision entretien des 2 voitures',
    'Assurance première voiture': 'Assurance auto 1',
    'Assurance seconde voiture': 'Assurance auto 2',
    'Carburant première voiture': 'Carburant auto 1',
    'Carburant seconde voiture': 'Carburant auto 2',
    'Provision soins non remboursés': 'Provision soins non couverts',
    'Provision soins vétérinaires': 'Provision vétérinaire',
    'Vêtements et fournitures du foyer': 'Vêtements et fournitures',
    'Crédit à la consommation': 'Crédit conso',
    'Crédit automobile': 'Crédit auto',
    'Assurance automobile': 'Assurance auto',
    'Enveloppe rentrée scolaire prévue': 'Rentrée scolaire',
    'Enveloppe vacances prévue': 'Vacances',
    'Livret A · précaution prévue': 'Livret A de précaution',
    'Produits ménagers et hygiène': 'Entretien et hygiène',
    'Cantine des deux enfants': 'Cantine des 2 enfants',
    'Restaurants et sorties du couple': 'Restaurants et sorties à deux',
    'Internet et deux mobiles': 'Internet et 2 mobiles',
    'Centre de loisirs du mercredi': 'Centre de loisirs le mercredi',
    'Crédit étudiant devenu crédit conso': 'Prêt étudiant converti en crédit conso',
    'Provision de régularisation de l’impôt': 'Provision pour régularisation fiscale',
    'Énergie, eau, assurance logement': 'Énergie, eau et assurance habitation',
    'CTO · compte-titres': 'Compte-titres',
  }),
)
const join = (a) => a.filter(Boolean).join(' · ')
const display = (l) => short.get(l) || l
function period(p) {
  const months = 'Janvier Février Mars Avril Mai Juin Juillet Août Septembre Octobre Novembre Décembre'.split(' ')
  let date = (p.period || '')
    .replace(/^Référence /, '')
    .replace(/^Moyenne mensuelle /, '')
    .replace(/^(\d\d)\/(\d{4})$/, (match, m, y) => (months[+m - 1] ? months[+m - 1] + ' ' + y : match))
    .replace(/^(\d{4})-(\d\d)$/, (match, y, m) => (months[+m - 1] ? months[+m - 1] + ' ' + y : match))
  const avg = /^Moyenne mensuelle/.test(p.period) || p.basis === 'Moyenne sur l’année'
  return join([
    p.kind || p.projected ? 'Budget prévisionnel' : avg ? 'Budget mensuel moyen' : 'Budget mensuel',
    date.charAt(0).toUpperCase() + date.slice(1),
  ])
}
function identity(p) {
  const job = p.job
  const house = p.house
    ?.replace(/^Couple de (\d+ et \d+ ans)/, '$1')
    .replace('deux enfants de 7 et 10 ans', '2 enfants de 7 et 10 ans')
  const age =
    p.age && !((job || '') + ' ' + (house || '')).match(new RegExp('(?:^|\\D)' + p.age + '(?: et [0-9]+)? ans'))
      ? p.age + ' ans'
      : ''
  return join([age, job, house, p.location === 'France' ? '' : p.location?.replace('France · ', ''), p.context])
}

export { display, join, identity, period }
