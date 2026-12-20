import { AUTOMATED_ETF } from '../../data/automated-etf.js'
import { getInstrumentName, getInstrumentPeaStatus } from '../../data/instruments.js'
import { PEA_REVIEWS_BY_ISIN } from '../../data/instrument-pea.js'
import { getInstrumentFacts } from '../../data/instrument-facts.js'
import { resolveGuideFees } from '../../data/reusable-data-contracts.js'

const isin = 'IE0002XZSHO1'
// Fiche BlackRock du 04/12/2026 : part EUR Acc, swap, PEA.
// L’AMF documente l’accès au comptant en CTO, sous réserve du courtier.
export function worldShare(guide, records = AUTOMATED_ETF, reviews = PEA_REVIEWS_BY_ISIN) {
  const record = records[isin], pea = reviews[isin], fee = record?.characteristicChecks?.terPct
  const facts = getInstrumentFacts(isin)
  const name = getInstrumentName(isin)
  const qualified = proof => proof?.checkedAt && /^https:\/\/www\.blackrock\.com\//.test(proof.sourceUrl)
  if (!qualified(pea) || !qualified(fee) || pea.eligible !== true || getInstrumentPeaStatus(isin) !== true ||
      !Number.isFinite(record?.characteristics?.terPct) || facts?.incomePolicy !== 'accumulating' ||
      name !== 'iShares MSCI World Swap PEA UCITS ETF (Acc)') {
    return {...guide, text:guide.text.replace('{WPEA}', 'Fiche en attente de vérification.'), missingShareProof:true}
  }
  const card = `• ${name.replace('(Acc)', 'EUR (Acc)')}

🆔 ${isin}
💸 Frais annuels : 0,00 %
📈 ${facts.distribution}
✅ PEA | ✅ CTO`
  const resolved = resolveGuideFees({...guide, liveGuideFees:true, text:guide.text.replace('{WPEA}', card)}, records)
  resolved.dataContract.fields.push({isin, field:'pea', checkedAt:pea.checkedAt, sourceUrl:pea.sourceUrl})
  resolved.sources = [...guide.sources,
    {label:'BlackRock · part EUR, revenus, frais et réplication', url:fee.sourceUrl, checkedAt:fee.checkedAt},
    {label:'BlackRock · PEA', url:pea.sourceUrl, checkedAt:pea.checkedAt}]
  delete resolved.liveGuideFees
  return resolved
}
