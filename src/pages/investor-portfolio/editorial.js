import COPY from './editorial-copy.json' with { type: 'json' }
import reviewedFacts from './editorial-facts.json' with { type: 'json' }
import { portfolioOwner, weightLabel } from './publication.js'

export function dateFR(iso) {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))
}

export function quarterLabel(period) {
  return `T${Math.ceil(Number(period.slice(5, 7)) / 3)} ${period.slice(0, 4)}`
}

export function financialFacts(portfolio) {
  if (!portfolio || portfolio.problem || !portfolio.total || portfolio.kind === 'model') return null
  const { holdings, total, snapshot } = portfolio
  // Stories can mention names well beyond the largest ten positions.
  const limit = Math.max(10, reviewedFacts[portfolio.identity.slug]?.rows.length || 0)
  const top = [...holdings].sort((a, b) => b.value - a.value).slice(0, limit)
  return {
    period: snapshot.periodEnd,
    filing: snapshot.filingUrl,
    total,
    count: holdings.length,
    rows: top.map(({ cusip, shareClass, value }) => [cusip, shareClass, value]),
    leading: top.slice(0, 3),
    topThree: top.slice(0, 3).reduce((sum, row) => sum + row.value, 0) / total,
  }
}

export function draftBasis(portfolio) {
  if (!portfolio) return null
  return JSON.stringify([
    portfolio.snapshot.periodEnd, portfolio.snapshot.filingUrl, portfolio.total, portfolioOwner(portfolio),
    portfolio.holdings.map(({ cusip, shareClass, value, weight }) => [cusip, shareClass, value, weight]).sort(),
  ])
}

function totalInWords(total) {
  const scale = total >= 1e9 ? 1e9 : 1e6
  const amount = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: scale === 1e9 ? 2 : 1 }).format(total / scale)
  return `${amount} ${scale === 1e9 ? 'milliard' : 'million'}${total / scale >= 2 ? 's' : ''} de dollars`
}

const securityKey = (cusip, shareClass) => JSON.stringify([cusip, shareClass])

function resolveGroups(portfolio, copy, review) {
  const holdings = [...portfolio.holdings].sort((a, b) => b.value - a.value)
  const ranked = new Map(holdings.map((row, index) => [securityKey(row.cusip, row.shareClass), { row, rank: index + 1 }]))
  return copy.picks.map(group => {
    const positions = group.map(rank => ranked.get(securityKey(...review.rows[rank - 1])))
    if (positions.some(position => !position)) return null
    const rows = positions.map(({ row }) => row)
    return {
      rows, ranks: positions.map(({ rank }) => rank),
      weight: rows.reduce((sum, row) => sum + row.value, 0) / portfolio.total,
    }
  })
}

function matchesVariant(variant, groups, facts) {
  return (variant.count === undefined || variant.count === facts.count)
    && (variant.ranks || []).every(([group, ...ranks]) =>
      ranks.length === groups[group - 1].ranks.length && ranks.every((rank, index) => rank === groups[group - 1].ranks[index]))
    && (variant.greater || []).every(([left, right]) => groups[left - 1].weight > groups[right - 1].weight)
    && (variant.ranges || []).every(([group, min, max]) => groups[group - 1].weight > min && groups[group - 1].weight <= max)
}

function renderCopy(copy, facts, weights) {
  const render = template => template.replace(/\{(total|quarter|count|date|(?:amount)?\d+)\}/g, (_, token) => {
    if (token === 'date') return dateFR(facts.period)
    if (token === 'count') return facts.count.toLocaleString('fr-FR')
    if (token === 'total') return totalInWords(facts.total)
    if (token === 'quarter') return quarterLabel(facts.period)
    if (token.startsWith('amount')) return totalInWords(weights[Number(token.slice(6)) - 1] * facts.total)
    return weightLabel(weights[Number(token) - 1])
  })
  return { text: render(copy.text), short: render(copy.short), weights }
}

export function editorialCopy(portfolio) {
  const slug = portfolio.identity.slug
  const facts = financialFacts(portfolio)
  const review = reviewedFacts[slug]
  const copy = COPY[slug]
  if (!facts) return { status: 'blocked', text: '', short: '', review }
  if (!review || !copy) return { status: 'review', text: '', short: '', facts }

  const sameFiling = facts.period === review.period && facts.filing === review.filing
  const current = sameFiling && facts.total === review.total && facts.count === review.count
    && portfolioOwner(portfolio) === portfolio.identity.displayName
    && review.rows.every((row, index) => row.every((value, field) => facts.rows[index]?.[field] === value))
  const reviewedWeights = copy.picks.map(group => group.reduce((sum, rank) => sum + review.rows[rank - 1][2], 0) / review.total)
  if (current) return { status: 'reviewed', ...renderCopy(copy, review, reviewedWeights), review, facts, comparisons: [] }

  const groups = resolveGroups(portfolio, copy, review)
  const { snapshot, identity } = portfolio
  const compatible = facts.period >= review.period && (sameFiling || facts.filing !== review.filing)
    && snapshot.primaryVerified === true && snapshot.valueUnit === 1 && snapshot.currency === 'USD'
    && !snapshot.reconciliationWarning && identity.declaringCik === review.cik && identity.entityName === review.entity
    && portfolioOwner(portfolio) === identity.displayName
    && review.rows.every(([id, cls], i) => facts.rows[i]?.[0] === id && facts.rows[i][1] === cls)
    && groups.every(Boolean)
  const variant = compatible && copy.variants?.find(candidate => matchesVariant(candidate, groups, facts))
  if (variant) return {
    status: 'reviewed', ...renderCopy({ ...copy, ...variant }, facts, groups.map(group => group.weight)), review, facts, comparisons: [],
  }
  return {
    status: 'review', ...renderCopy(copy, review, reviewedWeights), review, facts,
    comparisons: groups.filter(group => group?.rows.length > 1).slice(0, 3),
  }
}
