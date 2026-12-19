import {execFileSync} from 'node:child_process'
import {recoveryDates,checkBook} from './index-book.mjs'

export function recoverBooks(config,holdings,funds,qualified) {
  const plan = new Map()
  for (const [id,proxy] of Object.entries(config.physicalProxies)) {
    const {isin,observedBenchmark} = proxy
    const book = holdings[isin], fund = funds[isin]
    if (config.nativeReferences?.[id] || fund?.provider !== 'iShares' || !book) continue
    const dates = recoveryDates(book,fund,qualified[id]?.companies?.asOf)
    if (!dates.length) continue
    try { checkBook(book,isin,fund) } catch { continue } // reported by local qualification
    plan.set(isin,{isin,dates,benchmark:observedBenchmark,currency:fund.currency,
      external:fund.countries?.asOf === fund.sectors?.asOf ? fund.countries?.asOf ?? null : null})
  }
  if (!plan.size) return {}
  return JSON.parse(execFileSync('python',['scripts/recover_index_books.py'],{
    input:JSON.stringify([...plan.values()]),stdio:['pipe','pipe','inherit'],maxBuffer:32*1024*1024,timeout:90000
  }))
}
