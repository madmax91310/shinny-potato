import { dataURLBytes, zipStore } from '../../../lib/zip-store.js'
import { downloadPublicationBlob } from '../../../design-system/downloadBlob.js'
import { detail } from './pages.js'
import { publicationIssue } from '../eligibility.js'
import { detailedExport } from '../exports.js'
function cell(x) {
  const s = String(x ?? '')
  return '"' + (/^[=+@\-\t\r]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
}
export function csv(p, d) {
  const groups = new Map(d.rows.flatMap((r, i) => r.ids.map((id) => [id, [i + 1, r.name]])))
  const map = new Map(d.original.map((h) => [h.cusip, h]))
  const lines = [
    [
      'Profil',
      'Période',
      'Émetteur',
      'CUSIP',
      'Classe',
      'Ticker source',
      'Symbole enrichi',
      'Type',
      'Quantités déclarées',
      'Unités',
      'Valeur USD',
      'Poids brut',
      'Poids hors options',
      'Rang couverture avant Autres',
      'Groupe',
      'Source',
      'Justificatif du symbole',
      'Déclarant',
      'Pièces SEC',
      'Titres hors options',
      'Libellés émetteurs distincts',
      'Vue',
      'Règle de consolidation',
      'Logo source',
      'Crédit et adaptation photo',
      'Source photo',
      'Licence photo',
    ],
  ]
  for (const h of p.snapshot.holdings) {
    const a = !h.putCall && map.get(h.cusip)
    const [rank, label] = a ? groups.get(h.cusip) : []
    lines.push([
      d.k,
      d.period,
      h.issuerName,
      h.cusip,
      h.shareClass,
      h.ticker,
      a ? a.tk : '',
      h.putCall || 'DIRECT',
      h.sourceRows.map((x) => x.shares).join(' + '),
      h.sourceRows.map((x) => x.amountType).join(' + '),
      h.value,
      h.weight,
      a ? a.w : '',
      rank,
      label,
      p.sourceUrl,
      a ? a.proof : '',
      d.entity,
      d.sources.join(' '),
      d.original.length,
      d.issuerLabels,
      d.view,
      d.grouped ? 'Alphabet A + C uniquement au ' + d.period : 'Par titre',
      a?.art?.source,
      d.photo.author ? d.photo.author + ' · détourage et recadrage' : '',
      d.photo.source,
      d.photo.licenseUrl || d.photo.license,
    ])
  }
  return '\uFEFF' + lines.map((line) => line.map(cell).join(';')).join('\r\n')
}
export async function transfer(p, result, kind, file, signal, index = 0) {
  const issue = publicationIssue(p)
  if (issue) throw Error(issue)
  const { d, png, pages } = result
  if (result.snapshot !== p.snapshot || p.identity.slug !== d.k || p.snapshot.periodEnd !== d.period)
    throw Error('Le relevé a changé.')
  const send = (b, name) => {
    signal.throwIfAborted()
    downloadPublicationBlob(b, name, 60000)
  }
  if (kind === 'csv') return send(new Blob([csv(p, d)], { type: 'text/csv;charset=utf-8' }), file + '.csv')
  const page = (i) => detail(d, pages[i], i + 1, pages.length, signal)
  const name = (i) => file + '-' + String(i + 1).padStart(3, '0') + '.png'
  if (kind === 'page')
    return send(new Blob([dataURLBytes(await page(index))], { type: 'image/png' }), name(index + 1))
  const files = [{ name: name(0), bytes: dataURLBytes(png) }]
  for (let i = 0; i < Math.min(3, pages.length); i++) {
    signal.throwIfAborted()
    files.push({ name: name(i + 1), bytes: dataURLBytes(await page(i)) })
  }
  const encode = (v) => new TextEncoder().encode(v)
  files.push(
    { name: file + '.csv', bytes: encode(csv(p, d)) },
    {
      name: file + '.json',
      bytes: encode(
        JSON.stringify({
          ...detailedExport(p),
          view: d.view,
          groups: d.rows.map((r) => r.ids),
          brands: d.original.filter((r) => r.art).map((r) => [r.cusip, r.art.source]),
        }),
      ),
    },
  )
  if (d.photo.author)
    files.push({
      name: 'CREDIT.txt',
      bytes: encode(
        [
          d.photo.author,
          d.photo.source,
          d.photo.license,
          d.photo.licenseUrl,
          'Photographie détourée et recadrée. Joindre le crédit à la diffusion.',
        ].join('\n'),
      ),
    })
  send(zipStore(files), file + '-X.zip')
}
