import { ETFS, loadSheetRecord } from './records.js'
import { getPresentationCopy } from './editorial.js'
import { publication } from './publication.js'
import { renderETFImage } from './canvasImage.js'

export async function draft({ pick }) {
  const { id } = pick([...ETFS].sort((a, b) => Number(b.id === 'sp500') - Number(a.id === 'sp500')))
  const { etf } = await loadSheetRecord(id)
  const model = publication(getPresentationCopy({ ...etf, performanceCurrency: 'native' }), etf.listing, new Date())
  if (model.blocked) throw Error(model.blocked)
  return {
    expires: Date.parse(new Date().toISOString().slice(0, 10)) + 86400000,
    text: model.long,
    images: [await renderETFImage(model)],
    note: model.reservations?.join(' '),
    link: '/fiches-etf?isin=' + etf.isin,
  }
}
