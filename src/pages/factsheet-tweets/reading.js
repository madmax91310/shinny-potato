import { companyLabel, countryName, sectorLabel, sumRows } from './editorial.js'

// Only the rows printed in the publication enter these comparisons.
export function reading(sheet, holdings, countries, sectors, weight) {
  const { id } = sheet
  const first = holdings[0]
  const line = first && companyLabel(first[0])
  const total = (rows, n) => weight(sumRows(rows.slice(0, n)))
  const pair = total(holdings, 2)
  const trio = total(holdings, 3)
  const markets = total(countries, 2)
  const activities = total(sectors, 2)
  const points = gap => gap.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + (gap < 2 ? ' point' : ' points')
  const named = name => countries.find(([label]) => countryName(label) === name)?.[1]
  const clean = rows => rows.every(([, value]) => value > 0) && sumRows(rows) <= 100.15
  if (!clean(holdings) || !clean(countries) || !clean(sectors)) return {}

  if (id === 'em-esg') {
    // A country weight covers the full market only in the country table,
    // including the residual. Never reconstruct India from the largest lines.
    const facts = sheet.indexFacts
    if (!facts?.asOf || !sheet.snapshot || sheet.snapshot !== facts.snapshot ||
        sheet.holdings !== facts.holdings || sheet.countries !== facts.countries ||
        Math.abs(sumRows(sheet.countries) - 100) > .1 ||
        sheet.countries.filter(([name]) => countryName(name) === 'Inde').length !== 1 ||
        sheet.holdings.filter(([name]) => name === 'TAIWAN SEMICONDUCTOR MFG').length !== 1) return {}
    const india = named('Inde')
    const taiwan = named('Taïwan')
    if (first?.[0] !== 'TAIWAN SEMICONDUCTOR MFG' || !india || !taiwan || taiwan < first[1] ||
        first[1] - india < .25 || !holdings[1] || first[1] - holdings[1][1] < .25) return {}
    const euros = value => Math.round(value * 10)
    const four = sumRows(countries.slice(0, 4))
    return {
      hook: `Saviez-vous que ${line} pèse à elle seule plus lourd que toutes les entreprises indiennes de cet indice réunies ?\n\nEt ce n’est pas la seule particularité de cet indice au nom à rallonge.\n\nJe vous propose de regarder ensemble ce qu’il contient`,
      geography: countries.length >= 4 ? `Les quatre premiers pays représentent ${weight(four)} de l’indice.` : '',
      detail: `Sur 1 000 € répartis comme l’indice, ça donne environ ${euros(first[1])} € pour ${line}, contre ${euros(india)} € pour toutes les entreprises indiennes réunies.`,
      closing: first[1] > taiwan / 2 + .25 ? `En revenant à la ligne Taïwan, je me suis aperçu que ${line} représentait plus de la moitié du poids du pays dans cet indice.` : `Voilà pourquoi je regarde les premières lignes en plus de la répartition par pays.`,
    }
  }

  if (id === 'world' && first && holdings[1] && first[1] - holdings[1][1] > .2) {
    const japan = named('Japon')
    const amount = `Sur 100 € répartis comme le World, la part de la première ligne (${line}) s’élève à ${first[1].toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €.`
    if (japan && first[1] > japan + .2 && first[0] === 'APPLE') return {
      hook: `En comparant les premières lignes du MSCI World au poids des pays, j’ai remarqué que ${line} pèse plus que toutes les valeurs japonaises réunies.`,
      detail: amount, closing: `Et si vous voulez savoir quelle part des ventes de ces entreprises se fait au Japon, il faudra ouvrir leurs comptes. Le drapeau indique où MSCI les classe.`,
    }
    return { detail: amount }
  }
  if (id === 'world-ex-usa' && countries.length >= 3) {
    const next = sumRows(countries.slice(1, 3))
    if (Math.abs(countries[0][1] - next) > .25 && countries[0][1] - countries[1][1] > .25) return {
      hook: 'Une fois les États-Unis retirés du World, j’ai voulu savoir si le premier pays pesait autant que les deux suivants réunis.',
      geography: `En additionnant les deuxième et troisième pays, j’arrive à ${weight(next)}, ${next > countries[0][1] ? 'davantage' : 'moins'} que le premier.`,
    }
  }
  if (id === 'msci-world-communication-services') {
    const classes = holdings.filter(([name]) => /^Alphabet \(classe [AC]\)$/.test(companyLabel(name)))
    if (new Set(classes.map(([n]) => companyLabel(n))).size === 2 && classes.length === 2)
      return { detail: `J’ai additionné les actions A et C d’Alphabet. À elles deux, elles représentent ${weight(sumRows(classes))} de l’indice.` }
  }
  const industry = label => sectors.find(([name]) => sectorLabel(name) === label)?.[1]
  const tech = industry('Technologie')
  const finance = industry('Finance')
  if (id === 'nasdaq-pea' && tech && tech < 100)
    return { split: `Si vous mettez la technologie de côté, il reste encore ${weight(100 - tech)} du Nasdaq-100 dans d’autres activités.` }
  if (id === 'msci-em-asia-screened' && tech && Math.abs(50 - tech) < 1)
    return { split: 'La technologie pèse ici presque autant que tous les autres secteurs réunis. La composition seule ne dit pas quelle part de ce résultat vient des exclusions.' }
  if (id === 'msci-em-emea-esg' && finance && finance > 45 && finance < 49)
    return { split: `On traverse trois régions et on reste très souvent dans la finance. Il lui manque ${points(50 - finance)} pour atteindre la moitié de l’indice.` }
  if (id === 'msci-china-a' && finance && tech && tech > finance + .25)
    return { split: `Sur le marché intérieur, la technologie devance la finance de ${points(tech - finance)}.` }
  if (id === 'msci-world-momentum' && sumRows(sectors.slice(0, 2)) > 50.2)
    return { split: 'Pour cette révision, deux secteurs suffisent à franchir la moitié de l’indice. Rien ne leur réserve cette place au prochain classement.' }
  if (id === 'mscieurope' && finance && industry('Industrie'))
    return { split: `Si vous renforcez l’Europe, la finance et l’industrie se partagent ici ${weight(finance + industry('Industrie'))} de chaque versement.` }
  if (id === 'msci-em-ex-china' && first && first[1] > 19 && first[1] < 21)
    return { detail: `Hors Chine, près d’un cinquième de la sélection tient sur une ligne, celle de ${line}.` }
  if (id === 'eurostoxx50' && named('France') && named('Allemagne'))
    return { geography: `La monnaie est commune, les poids le sont beaucoup moins. La France et l’Allemagne réunissent ${weight(named('France') + named('Allemagne'))} de l’indice.` }
  if (countries.length >= 2) {
    const geography = {
      'msci-em-latin-america': `Les deux premiers pays occupent à eux seuls ${markets} de cette carte.`,
      'stoxx600': named('Royaume-Uni') && named('Suisse') && `Le Royaume-Uni et la Suisse réunis pèsent ${weight(named('Royaume-Uni') + named('Suisse'))}. Ces drapeaux vous disent où les sociétés sont classées, pas dans quelles devises elles encaissent leurs ventes.`,
      'world-small-cap': named('États-Unis') && `Sur le seul segment des petites valeurs, les États-Unis représentent ${weight(named('États-Unis'))} de l’indice.`,
      'msci-world-energy': `Ces deux premiers pays pèsent ${markets}. Impossible d’en déduire où le pétrole et le gaz sont extraits.`,
    }[id]
    if (geography) return { geography }
  }
  if (sectors.length >= 2) {
    const split = {
      'msci-india': `Sur 100 roupies réparties comme cet indice, environ ${Math.round(sumRows(sectors.slice(0, 2)))} vont aux deux premiers secteurs.`,
      'msci-world-sector-neutral-quality': `Les deux premiers secteurs totalisent ${activities}. Comparer les entreprises à leurs concurrentes ne donne donc pas des parts égales à chaque métier.`,
      'ftse-global-core-infrastructure': `Les deux premiers secteurs pèsent ${activities}. Attention à ne pas confondre cette part de l’indice avec la part des recettes exigée de chaque entreprise.`,
      'msci-em-latin-america-selection': `Les deux premiers secteurs atteignent ensemble ${activities}. Les plafonds du nom s’appliquent à une tout autre échelle.`,
    }[id]
    if (split) return { split }
  }
  if (holdings.length < 3) return {}
  if (id === 'sp500-equal-weight' && first[1] > .21)
    return { detail: `La première ligne pèse ${weight(first[1])}. On est déjà au-dessus des 0,2 % attribués à une société lors du rééquilibrage.` }
  if (id === 'russell-2000' && first[1] < .99)
    return { detail: 'Même la plus grosse ligne pèse moins de 1 % de ce marché des petites valeurs.' }
  if (id === 'msci-world-minimum-volatility-usd' && first[1] < 1.99)
    return { detail: 'Ici, aucune ligne ne pèse 2 %. Ce qui compte aussi, c’est la façon dont ces titres évoluent ensemble.' }
  if (id === 'msci-world-enhanced-value' && first[1] > sumRows(holdings.slice(1, 3)) + .2)
    return { detail: `La première ligne, ${line}, pèse plus que les deux suivantes réunies (${total(holdings.slice(1), 2)}). Chercher des valeurs décotées laisse donc de la place à de gros écarts de poids.` }
  if (id === 'msci-world-consumer-staples' && sumRows(holdings) > 50.2)
    return { detail: 'Il suffit de ces quelques lignes pour dépasser la moitié de la sélection de biens de consommation courante.' }
  if (id === 'nikkei225' && sumRows(holdings.slice(0, 2)) > 20.25)
    return { detail: `Les deux premières lignes dépassent à elles seules un cinquième du Nikkei (${pair}). Voilà qui donne envie de comprendre le rôle du prix de l’action.` }
  if (id === 'msci-world-consumer-discretionary' && first[1] > 2 * holdings[1][1] + .25)
    return { detail: `La ligne ${line} pèse plus du double de la suivante, ${companyLabel(holdings[1][0])}. Ces deux titres représentent ${pair} du secteur.` }
  const detail = {
    'msci-usa': `Une fois les trois premières lignes mises de côté, il reste ${weight(100 - sumRows(holdings.slice(0, 3)))} pour toutes les autres.`,
    'acwi-imi': `Même en allant jusqu’aux petites capitalisations, je retrouve ${trio} de l’ensemble sur seulement trois lignes.`,
    'em-standard': `Les trois lignes de tête représentent ${trio} de l’indice. Pour comprendre ce qui les fait bouger, les frontières ne suffisent pas.`,
    'topix': `Les trois premières lignes pèsent ${trio} du TOPIX. Pour refaire ce calcul, il faudrait connaître bien plus que le cours de ces actions.`,
  }[id]
  return { detail }
}
