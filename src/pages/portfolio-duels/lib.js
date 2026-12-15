import { duelEditorial } from './editorial.js';
import { SIMULATION_PROXIES } from '../../data/simulation-proxies.js';
import { latestCommonYears } from '../../data/annual-window.js'
import { ITEM_BY_ID, CATALOG, FX_SOURCE, ROLES, euroReturn } from './catalog.js'
import { weightedAnnualReturn } from '../../lib/weighted-annual-return.js'

export { CATALOG, ROLES }
const INITIAL = 10_000

export function formatPercent(value) {
  return `${value > 0 ? '+' : ''}${value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
}
export function formatCapital(value, currency = 'EUR') {
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(value))} ${currency === 'USD' ? '$' : '€'}`
}

export function validateAllocation(lines, side) {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 6) throw new Error(`Le portefeuille ${side} doit avoir 1 à 6 actifs.`)
  if (lines.some((line) => !ITEM_BY_ID.has(line.id) || !Number.isInteger(line.pct) || line.pct < 1 || line.pct > 100)) {
    throw new Error(`Choix ou pondération invalide dans le portefeuille ${side}.`)
  }
  if (new Set(lines.map(line => line.id)).size !== lines.length) throw new Error(`Un actif ne peut apparaître qu’une fois dans le portefeuille ${side}.`)
  if (lines.reduce((total, line) => total + line.pct, 0) !== 100) throw new Error(`Le portefeuille ${side} doit totaliser 100 %.`)
}

function exposureReading(portfolio, includeBase = true) {
  const equities = portfolio.assets.filter(asset => asset.instrumentType === 'EQUITY')
  const bases = portfolio.assets.filter(asset => asset.role === 'base')
  const uniqueRoles = new Set(portfolio.assets.map(asset => asset.role)).size === portfolio.assets.length
  if (bases.length !== 1 || !uniqueRoles || portfolio.assets.length > 3) {
    if (equities.length === portfolio.assets.length) return equities.length === 1
      ? `Tout le capital est investi dans ${equities[0].label}, une seule entreprise.`
      : `Le portefeuille repose sur ${equities.length} entreprises choisies individuellement. Leurs poids sont rétablis au début de chaque année.`
    const equityWeight = equities.reduce((sum, asset) => sum + asset.pct, 0)
    return equities.length ? `${equityWeight} % sont investis directement dans ${equities.length} entreprise${equities.length > 1 ? 's' : ''}, le reste dans les autres supports sélectionnés. Certaines peuvent aussi être présentes dans les ETF.` : `Le capital est réparti entre ${portfolio.assets.length} supports. Leurs expositions peuvent se recouper.`
  }
  const base = portfolio.assets.find((asset) => asset.role === 'base')
  const complement = portfolio.assets.find((asset) => asset.role === 'complement')
  const theme = portfolio.assets.find((asset) => asset.role === 'theme')
  const parts = []
  if (base.exposure.startsWith('lifestrategy')) parts.push(`${base.label} réunit des actions mondiales et des obligations. Vanguard gère le rééquilibrage interne ; la poche obligataire vise une couverture du change en euros.`)
  else if (base.exposure === 'world-hedged') parts.push('Le World couvert en euros suit les actions des pays développés et vise une couverture du change vers l’euro. La couverture ne protège pas des baisses des actions.')
  else if (base.exposure === 'world') parts.push('Le MSCI World suit les grandes et moyennes entreprises des pays développés.')
  else if (['acwi', 'acwi-pea', 'allworld'].includes(base.exposure)) parts.push(`Le ${base.exposure.startsWith('acwi') ? 'MSCI ACWI' : 'FTSE All-World'} inclut les pays développés et émergents.`)
  else if (base.exposure === 'acwi-imi') parts.push('Le MSCI ACWI IMI inclut les pays développés et émergents, avec leurs grandes, moyennes et petites entreprises.')
  else if (base.exposure === 'equalweight') parts.push('Les entreprises du S&P 500 partent du même poids à chaque rééquilibrage trimestriel.');
  else parts.push('Le S&P 500 constitue une base d’actions américaines.')
  if (!includeBase) parts.length = 0
  if (complement?.exposure === 'em') {
    parts.push(['acwi', 'acwi-pea', 'acwi-imi', 'allworld'].includes(base.exposure)
      ? `Les ${complement.pct} % d’émergents IMI renforcent une zone déjà présente dans la base et incluent aussi des petites capitalisations.`
      : `Les ${complement.pct} % d’émergents IMI ajoutent ces marchés, avec leurs grandes, moyennes et petites capitalisations.`)
  }
  if (complement?.exposure === 'em-ex-china') parts.push(`Les ${complement.pct} % d’émergents hors Chine excluent la Chine de cette poche.${['acwi','acwi-pea','acwi-imi','allworld'].includes(base.exposure) ? ' La base mondiale peut toujours en détenir : le portefeuille entier n’est pas sans Chine.' : ' Tu ne retrouves donc pas tous les pays d’un indice émergent classique.'}`)
  if (complement?.exposure === 'em-smallcap') parts.push(`Les ${complement.pct} % de petites capitalisations émergentes ciblent la taille des entreprises autant que leur zone géographique.`)
  if (complement?.exposure === 'europe') parts.push(['sp500','equalweight'].includes(base.exposure)
    ? `Les ${complement.pct} % d’Europe ajoutent une autre zone géographique.`
    : `Les ${complement.pct} % d’Europe renforcent une zone déjà présente dans la base.`)
  if (complement?.exposure === 'smallcap') parts.push(base.exposure === 'acwi-imi' ? `Les ${complement.pct} % de petites capitalisations renforcent des entreprises déjà présentes dans l’ACWI IMI.` : `Les ${complement.pct} % de petites capitalisations des pays développés donnent une place dédiée aux petites entreprises.`)
  if (complement?.exposure === 'nasdaq') parts.push(`Les ${complement.pct} % de Nasdaq-100 renforcent les grandes entreprises non financières cotées au Nasdaq, avec un poids important de la technologie. Plusieurs figurent déjà dans la base.`)
  if (complement?.exposure === 'japan') parts.push(['sp500','equalweight'].includes(base.exposure)
    ? `Les ${complement.pct} % de Japon IMI ajoutent les actions japonaises, y compris des petites capitalisations.`
    : `Les ${complement.pct} % de Japon IMI renforcent un pays déjà présent dans la base et incluent aussi des petites capitalisations.`)
  if (complement?.exposure === 'india') parts.push(['acwi', 'acwi-pea', 'acwi-imi', 'allworld'].includes(base.exposure)
    ? `Les ${complement.pct} % d’Inde renforcent un pays déjà présent dans la base.`
    : `Les ${complement.pct} % d’Inde ajoutent une exposition à ce marché émergent.`)
  const factorReadings = {
    multifactor: 'combinent plusieurs critères de sélection sur les actions des pays développés. Le fonds a changé d’indice pendant son histoire : les rendements ne représentent pas uniquement la stratégie actuelle',
    value: 'privilégient les actions des pays développés jugées peu chères par rapport à leurs fondamentaux',
    quality: 'privilégient les actions des pays développés sélectionnées selon leur rentabilité, leur endettement et la stabilité de leurs bénéfices',
    momentum: 'privilégient les actions des pays développés dont les cours ont récemment le plus progressé',
    minvol: 'visent une volatilité plus faible dans les actions des pays développés, sans garantir une protection contre les baisses',
  }
  if (factorReadings[complement?.exposure]) parts.push(`Les ${complement.pct} % de ${complement.label} ${factorReadings[complement.exposure]}. Ce filtre peut retenir des entreprises déjà présentes dans la base.${complement.exposure === 'value' ? ' Une action peu chère peut le rester longtemps.' : complement.exposure === 'quality' ? ' Ces critères ne garantissent ni un bon prix d’achat ni de meilleures performances.' : ''}`)
  const complements = {
    copper: 'suivent le cuivre via un ETC sur contrats à terme et swap ; le renouvellement des contrats et les coûts comptent, ce rendement diffère du prix spot',
    platinum: 'suivent un ETC adossé à du platine physique, sans revenu distribué ; il ne garantit aucune protection contre les baisses',
    palladium: 'suivent un ETC adossé à du palladium physique, sans revenu distribué ; il ne garantit aucune protection contre les baisses',
    gold: 'exposent au prix de l’or physique via un ETC. Cet instrument ne verse pas de revenu et sa valeur peut baisser ; il ne constitue pas une protection garantie',
    exusa: 'renforcent les pays développés hors États-Unis ; ce choix réduit le poids américain sans ajouter les émergents',
    'us-small': 'ajoutent les petites entreprises américaines, plus sensibles aux conditions économiques et de financement',
    'em-bond': 'ajoutent des obligations émergentes émises en dollars, avec un risque de non-remboursement, des cours sensibles aux taux et une exposition aux variations des monnaies',
    'em-local-bond': 'ajoutent des obligations émergentes émises dans les monnaies des pays emprunteurs, avec un risque de non-remboursement, des cours sensibles aux taux et une exposition aux variations des monnaies',
    longbond: 'ajoutent des obligations d’État longues en euros, dont les cours peuvent beaucoup baisser lorsque les taux montent',
    cash: 'suivent le taux monétaire en euros via swap. Le capital n’est pas garanti et le rendement varie avec les taux',
    intermediatebond: 'ajoutent des obligations d’État euro de cinq à sept ans. Le fonds renouvelle ses titres et reste sensible aux variations des taux',
    shortbond: 'ajoutent des emprunts d’État en euros à très courte échéance. Leur valeur peut baisser',
    short13bond: 'ajoutent des emprunts d’État en euros dont l’échéance est comprise entre un et trois ans. Leur valeur reste sensible aux taux',
    governmentbond: 'ajoutent des obligations d’État en euros de différentes échéances. Leur prix peut baisser lorsque les taux montent',
    corporatebond: 'ajoutent des obligations d’entreprises en euros de catégorie investment grade. Elles restent exposées au risque de taux et de non-remboursement',
    highyieldbond: 'ajoutent des obligations d’entreprises en euros de qualité de crédit plus faible. Le rendement recherché s’accompagne d’un risque de non-remboursement plus élevé',
    inflationbond: 'ajoutent des obligations d’État en euros indexées sur l’inflation. Cette indexation ne garantit pas la valeur du fonds, qui reste sensible aux taux',
    globalbond: 'ajoutent des obligations mondiales avec une couverture qui cherche à limiter les variations des devises face à l’euro. Les cours peuvent baisser lorsque les taux montent ou que les emprunteurs rencontrent des difficultés',
    dividend: 'renforcent les actions sélectionnées selon une stratégie de dividendes. Les revenus sont réinvestis dans cette comparaison ; ces actions peuvent déjà être présentes dans la base',
  }
  if (complements[complement?.exposure]) parts.push(`Les ${complement.pct} % de ${complement.label} ${complements[complement.exposure]}.`)
  if (theme) {
    const directAsset = ['water','timber','agribusiness'].includes(theme.exposure)
      ? ' Tu achètes des actions d’entreprises, pas directement de l’eau, des forêts ou des récoltes.' : ''
    parts.push(`Les ${theme.pct} % consacrés à ${theme.label.toLowerCase()} concentrent cette poche sur une activité.${directAsset} Ces entreprises peuvent aussi figurer dans la base : le poids du thème dans le portefeuille peut donc dépasser ${theme.pct} %.`)
  }
  if (complement?.instrumentType === 'EQUITY') parts.push(`Les ${complement.pct} % de ${complement.label} sont investis dans une seule entreprise. Si elle figure déjà dans la base ETF, son poids total est supérieur à cette poche.`)
  if (complement && complement.instrumentType !== 'EQUITY' && !['em','em-ex-china','em-smallcap','europe','smallcap','nasdaq','japan','india',...Object.keys(factorReadings),...Object.keys(complements)].includes(complement.exposure)) {
    parts.push(`Les ${complement.pct} % de ${complement.label} ajoutent une sélection dédiée. ${complement.note ?? ''}`)
  }
  return parts.join(' ')
}

export function buildCustomDuel(definition) {
  validateAllocation(definition.left, 'A')
  validateAllocation(definition.right, 'B')
  const selection = [...definition.left, ...definition.right]
  const maps = selection.map(line => {
    const item = ITEM_BY_ID.get(line.id)
    return Object.fromEntries(Object.keys(item.calendarReturns).map(Number).map(year => [year, euroReturn(item, year)]))
  })
  const years = latestCommonYears(maps, { length: 6, minimum: 3 })
  if (years.length < 3 || years.some((year, i) => i && year !== years[i - 1] + 1)) {
    throw new Error('Il faut au moins trois années complètes consécutives communes, avec un change vérifié pour les séries en dollars.')
  }
  const makePortfolio = (lines, name) => {
    const assets = lines.map((line) => ({ ...ITEM_BY_ID.get(line.id), pct: line.pct }))
      .sort((a, b) => ['base', 'complement', 'theme'].indexOf(a.role) - ['base', 'complement', 'theme'].indexOf(b.role))
    const annual = Object.fromEntries(years.map((year) => [year, weightedAnnualReturn(assets.map(asset => ({ value: euroReturn(asset, year), weight: asset.pct })))]))
    const final = years.reduce((capital, year) => capital * (1 + annual[year] / 100), INITIAL)
    const worstYear = years.reduce((worst, year) => annual[year] < annual[worst] ? year : worst)
    return { name, assets, annual, final, worstYear, worst: annual[worstYear] }
  }
  const a = makePortfolio(definition.left, definition.labels?.[0] ?? 'Portefeuille A')
  const b = makePortfolio(definition.right, definition.labels?.[1] ?? 'Portefeuille B')
  const baseA = a.assets[0].label
  const baseB = b.assets[0].label
  const unique = [...new Set(selection.map((line) => line.id))].map((id) => ITEM_BY_ID.get(id))
  const duel = {
    id: definition.id ?? 'composition-personnalisee', title: definition.title ?? 'Deux façons de construire ton portefeuille',
    hook: definition.hook ?? (a.assets[0].exposure !== b.assets[0].exposure
      ? `${baseA} ou ${baseB} : quelle base choisirais-tu pour ton portefeuille ?`
      : `Tu pars d’un ${baseA}. Qu’est-ce que tu ajoutes autour ?`),
    question: definition.question ?? 'Tu aurais construit le portefeuille A ou le B ?',
    closingQuestion: definition.question,
    hookQuestion: definition.hookQuestion ?? (definition.hook?.trim().endsWith('?') && !definition.hook.startsWith('Tu gardes 100 % de World') ? definition.hook : undefined),
    currency: 'EUR', years, a, b,
    readings: [exposureReading(a), exposureReading(b)],
    sources: [...unique.map((asset) => ({ name: asset.name, isin: asset.isin, url: asset.source, note: asset.performanceNote ?? asset.note })),
      ...(unique.some((asset) => asset.currency !== 'EUR') ? [{ name: 'Taux de change de fin d’année (BCE)', url: FX_SOURCE, note: 'Conversion des rendements en euros, sans couverture de change.' }] : [])],
  }
  // Avoid explaining the same base twice; make a changed weight explicit.
  if (a.assets.length > 1 && b.assets.length > 1 && a.assets[0].role === 'base' && b.assets[0].role === 'base' && a.assets[0].id === b.assets[0].id && new Set(b.assets.map(asset => asset.role)).size === b.assets.length) {
    const baseChange = a.assets[0].pct === b.assets[0].pct
      ? `Même base ${baseB} à ${b.assets[0].pct} %.`
      : `La même base ${baseB} passe de ${a.assets[0].pct} % dans A à ${b.assets[0].pct} % dans B.`
    duel.readings[1] = baseChange + ' ' + exposureReading(b, false)
  }
  const editorial = duelEditorial(duel)
  return { ...duel, hook: editorial.hook, question: editorial.question }
}
export function buildDuel(definition) { return buildCustomDuel(definition) }

export function resultReading(duel) { return duelEditorial(duel).conclusion }

export function buildTweet(duel) {
  const { a, b, years, currency } = duel
  const difference = b.final - a.final
  const allocation = (portfolio) => portfolio.assets.map((asset) => `${asset.pct} % ${asset.name}`).join('\n')
  const gap = Math.abs(difference) < .5 ? 'Même capital final à l’euro près.'
    : `${formatCapital(Math.abs(difference), currency)} de plus pour le portefeuille ${difference > 0 ? 'B' : 'A'}.`
  return [
    `⚔️ ${duelEditorial(duel, true).hook}`, '',
    ...([...a.assets, ...b.assets].some(asset => SIMULATION_PROXIES[asset.isin] && asset.basis === 'proxy') ? ['Base historique : ' + [...new Set([...a.assets, ...b.assets].filter(asset => SIMULATION_PROXIES[asset.isin] && asset.basis === 'proxy').map(asset => SIMULATION_PROXIES[asset.isin].scope.replace('2020–2025', `${years[0]}–${years.at(-1)}`)))].join(' ; '), ''] : []),
    `🅰️ ${a.name}`, allocation(a), '', `🅱️ ${b.name}`, allocation(b), '',
    '🔎 Ce qui change :', `🅰️ ${duel.readings[0]}`, `🅱️ ${duel.readings[1]}`, '',
    `💰 Fin ${years.at(-1)} :`, `🅰️ ${formatCapital(a.final, currency)}`, `🅱️ ${formatCapital(b.final, currency)}`, gap, '',
    '📊 Chaque année (A / B) :', ...years.map((year) => `${year} : ${formatPercent(a.annual[year])} / ${formatPercent(b.annual[year])}`), '',
    `📉 Pire année : A ${formatPercent(a.worst)} en ${a.worstYear}, B ${formatPercent(b.worst)} en ${b.worstYear}.`, '',
    resultReading(duel), '', `💬 ${duel.question}`, '',
    '⚠️ Les performances passées ne préjugent pas des performances futures. Pas un conseil financier.',
  ].join('\n')
}
