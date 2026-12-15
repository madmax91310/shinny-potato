import registry from '../factsheet-tweets/companyLogoRegistry.json' with { type: 'json' }
import aliases from '../factsheet-tweets/companyLogoAliases.json' with { type: 'json' }
import investorLogos from '../../../public/asset-art/investor-logos/sources.json' with { type: 'json' }
import official from '../../../public/asset-art/official-logos/sources.json' with { type: 'json' }
import additional from '../../../public/asset-art/index-logos/sources.json' with { type: 'json' }

const investorMarksByCusip = new Map(Object.entries(investorLogos).flatMap(([id, mark]) =>
  mark.cusips.map(cusip => [cusip, { id, ...mark }])
))

// Exact reviewed aliases only. No fuzzy names or globally ambiguous tickers.
export function logoIdentity(row) {
  const exact = investorMarksByCusip.get(row.cusip)
  if (exact) return exact
  const local = Object.entries(investorLogos).find(([, mark]) => mark.aliases.includes(row.issuerName))
  if (local) return { id: local[0], ...local[1] }
  const reviewed = {
    '19260Q107': 'coinbase',
    '88025U109': '10x-genomics',
  }[row.cusip]
  if (reviewed) return { id: reviewed, ...(additional[reviewed] || official[reviewed]) }
  const matches = Object.entries(aliases).filter(([,v]) => v.aliases.includes(row.issuerName) || (row.isin && v.securities?.includes(row.isin)) || (row.cusip && v.securities?.some(isin => /^(US|CA)/.test(isin) && isin.slice(2,11) === row.cusip)))
  if (matches.length !== 1) return null
  const id = matches[0][0], source = additional[id] || official[id], logo = registry.companies[id]?.file ? registry.companies[id] : source
  return logo?.file && source ? { id, ...logo, ...source } : null
}
