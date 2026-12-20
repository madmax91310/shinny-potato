const labels = {
  salary: 'de salaire net par mois',
  gross: 'de patrimoine brut',
  net: 'de patrimoine net',
  living: 'de niveau de vie annuel par personne',
}

function groupLabel({ id, group, population }) {
  if (!population) return ''
  if (id === 'salary') return population === 'Femmes' ? 'Salariées du privé' : 'Hommes salariés du privé'
  if (id === 'living') return population
  if (group.startsWith('Âge'))
    return 'Âge du principal apporteur de revenus : ' + population.toLowerCase()
  return 'Principal apporteur de revenus : ' + population.toLowerCase().replaceAll("'", '’')
}

// Only the lower bound on the cited side is guaranteed. Grey cells are not a second statistic.
function comparison({ id, interval, median, group }) {
  const salary = id === 'salary'
  const living = id === 'living'
  const people = salary
    ? {
        Ensemble: 'salariés du privé',
        Femmes: 'salariées du privé',
        Hommes: 'hommes salariés du privé',
      }[group]
    : living
      ? 'personnes'
      : 'ménages'
  if (interval.near) {
    const reference = salary ? 'Salaire médian du privé' : living ? 'Médiane' : 'Médiane des ménages'
    return {
      count: 50,
      first: reference + ' : ' + median,
      gold: 'Au moins 50 sur 100',
      rest: 'ne la dépassent pas.',
    }
  }
  const below = interval.low >= 50
  const count = below ? interval.low : 100 - interval.high
  const verb = salary ? 'gagnent' : living ? 'ont un niveau de vie' : 'possèdent'
  const rest = living
    ? verb + (below ? ' inférieur.' : ' supérieur.')
    : verb + (below ? ' moins.' : ' plus.')
  return { count, first: 'Sur 100 ' + people + ',', gold: 'au moins ' + count, rest }
}

function salaryTweet(r, raw, euro) {
  const { period, amountText, median, values, ranks, interval, group } = r
  if (
    group === 'Ensemble' &&
    period === '2025' &&
    raw === 2500 &&
    !interval.near &&
    interval.low > 50 &&
    interval.high < 100
  ) {
    const points = [50, interval.low, interval.high]
      .map((p) => `• ${p} % gagnent moins de ${euro(values[ranks.indexOf(p)])}`)
      .join('\n')
    return `🇫🇷 Vous gagnez ${amountText} nets par mois ?

Vous gagnez déjà plus que ${interval.low} % des salariés du privé en France.

Personnellement, je trouve ça assez fou quand on voit le coût de la vie aujourd’hui.

💰 Salaire net mensuel en France en ${period}

${points}

Et vous, à partir de quel salaire estimez-vous qu’on gagne bien sa vie aujourd’hui ? 👀

📊 Insee, salariés du privé en équivalent temps plein, avant impôt.`
  }
  const who = {
    Ensemble: 'des salariés du privé',
    Femmes: 'des salariées du privé',
    Hommes: 'des hommes salariés du privé',
  }[group]
  return `🇫🇷 Vous gagnez ${amountText} nets par mois ?

En ${period}, le salaire net médian ${who} en France était de ${median} par mois.

${r.sentence}

📊 Insee, secteur privé en équivalent temps plein, avant impôt.`
}

function wealthTweet(r, euro) {
  const { example, amountText, median, period, id, filter, sentence } = r
  const source = `📊 Insee, ${period.toLowerCase()}, France hors Mayotte.`
  if (example === 'couple')
    return `🇫🇷 Vous êtes propriétaire d’une maison à 250 000 € et vous avez 20 000 € de côté.

Vous faites forcément partie de la moitié des ménages les plus riches de France ?

Eh bien, pas forcément. 😅

Prenons un exemple concret 👇

🏠 Maison : 250 000 €
💰 Épargne : 20 000 €
🏦 Crédit restant : −150 000 €

Soit un patrimoine net de ${amountText}.

En France, la moitié des ménages possède un patrimoine net supérieur à ${median}.

Comme quoi, on peut être propriétaire et avoir un patrimoine inférieur à celui de la moitié des ménages français.

Vous imaginiez que la médiane était aussi élevée ? 👀

${source}`
  if (example === 'age')
    return `🏠 À 35 ans, à quel patrimoine comparer celui de votre ménage ?

${period}, le patrimoine brut médian était de ${median} pour les ménages dont le principal apporteur de revenus avait entre 30 et 39 ans.

Chez les 40 à 49 ans, cette médiane atteignait ${euro(r.source.groups['Âge · De 40 à 49 ans'][1])}. On compare deux groupes à la même date. On ne suit pas les mêmes ménages sur dix ans.

Les crédits en cours ne sont pas déduits.

${source}`
  const gross = id === 'gross'
  const intro = gross
    ? 'Les crédits en cours ne sont pas déduits.'
    : 'Les dettes sont déduites de la valeur des biens et des placements.'
  const field = filter ? filter + '.\n\n' : ''
  const hook =
    !gross && amountText.startsWith('-')
      ? `Votre patrimoine net est de ${amountText} ?`
      : `Votre ménage possède ${amountText} de patrimoine ${gross ? 'brut' : 'net'} ?`
  return `🏠 ${hook}

${intro}

${field}${period}, la médiane ${filter ? 'de ce groupe' : 'des ménages'} était de ${median}.

${sentence}

${source}`
}

function livingTweet(r, { raw, a, c, units }, euro) {
  const size = a + c
  const family =
    size === 1
      ? 'une personne'
      : size +
        ' personnes' +
        (c ? ', dont ' + c + (c === 1 ? ' enfant' : ' enfants') + ' de moins de 14 ans' : '')
  const unit =
    units === 10
      ? '1 unité de consommation'
      : (units / 10).toLocaleString('fr-FR') + ' unités de consommation'
  const amount = r.amountText.replace('≈ ', 'environ ')
  return `🇫🇷 Votre foyer dispose de ${euro(raw)} par an pour ${family}.

Avec ${unit}, cela donne un niveau de vie de ${amount} par an pour chaque personne du foyer.

En ${r.period}, le niveau de vie médian était de ${r.median} par an en France métropolitaine${r.filter ? ' pour le groupe « ' + r.filter + ' »' : ''}.

${r.sentence}

📊 Insee, personnes en logement ordinaire, ménage au revenu déclaré positif ou nul dont la personne de référence n’est pas étudiante.`
}

export function publication(r, input, euro) {
  const houses = r.id === 'gross' || r.id === 'net'
  const filter = groupLabel(r)
  const graphic = comparison(r)
  const { first, gold, rest, count } = graphic
  const sentence = r.interval.near
    ? r.interval.equal && r.amountText === r.median
      ? `Vous êtes au niveau de la médiane publiée. Au moins ${houses ? 'un ménage' : 'une personne'} sur deux ne la dépasse pas.`
      : 'Ce montant est trop proche d’un seuil arrondi pour le situer plus précisément.'
    : first + ' ' + gold + ' ' + rest
  const context = { ...r, filter, sentence }
  const text =
    r.id === 'salary'
      ? salaryTweet(context, input.raw, euro)
      : r.id === 'living'
        ? livingTweet(context, input, euro)
        : wealthTweet(context, euro)
  const tweet = text.replaceAll('\u202f', ' ') + ' ' + r.source.url
  const area = houses ? 'France hors Mayotte' : r.id === 'living' ? 'France métropolitaine' : 'France'
  const subtitle = labels[r.id]
  const alt = [
    r.amountText + ' ' + subtitle + '.',
    filter && filter + '.',
    first + (r.interval.near ? '. ' : ' ') + gold + ' ' + rest,
    `Sur 100 ${houses ? 'maisons' : 'silhouettes'}, ${count} en or illustrent ce minimum. Les autres sont en bleu grisé.`,
    r.note,
    r.scope,
    'Insee · ' + area + ' · ' + r.period,
  ]
    .filter(Boolean)
    .join(' ')
  return { graphic, subtitle, filter, area, tweet, alt }
}
