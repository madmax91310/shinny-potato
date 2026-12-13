import profiles from './profiles.json' with { type: 'json' }
import securities from './securities.json' with { type: 'json' }
import issuerMarks from './issuer-marks.json' with { type: 'json' }
import marks from './brands.json' with { type: 'json' }
import evidence from './proof.json' with { type: 'json' }
import { portfolioOwner } from '../publication.js'
import { publicationIssue } from '../eligibility.js'
import { normalizeModel } from '../models.js'
export const descending = (a, b) => b.value - a.value || (a.cusip < b.cusip ? -1 : a.cusip > b.cusip ? 1 : 0)
export const alphabetSource =
  'https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm'
export function alphabetPair(rows, date) {
  if (date !== '2026-09-30') return []
  const pair = rows.filter(
    (r) =>
      !r.putCall &&
      /^alphabet inc$/i.test(r.issuerName) &&
      ((r.cusip === '02079K107' && ['CAP STK CL C', 'Common Stock'].includes(r.shareClass)) ||
        (r.cusip === '02079K305' && ['CAP STK CL A', 'Common Stock'].includes(r.shareClass))),
  )
  return pair.length === 2 && new Set(pair.map((r) => r.cusip)).size === 2 ? pair.map((r) => r.cusip) : []
}
// Some older portrait manifests include the exact licence but omit its URL.
function attribution(photo) {
  if (photo?.status !== 'ready' || !photo.source || !photo.author || !photo.sourceDigest) return {}
  if (!['CC0', 'Domaine public'].includes(photo.license) && !/^CC BY(?:-SA)? [234]\.0$/.test(photo.license))
    return {}
  const cc = /^CC (BY(?:-SA)?) (\d+\.\d+)$/.exec(photo.license)
  if (photo.licenseUrl || !cc) return photo
  return { ...photo, licenseUrl: `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/` }
}

export function adapt(p, byTitle = false) {
  const issue = publicationIssue(p)
  if (issue) throw Error(issue)
  const k = p.identity.slug,
    profile = profiles[k],
    period = p.snapshot.periodEnd
  if (p.kind === 'model') {
    const { model, holdings } = normalizeModel(p.model)
    const rows = holdings
      .map((h) => {
        const value = model.rows.find((r) => r.classId === h.classId).units
        return {
          name: h.issuerName,
          tk: profile.labels[h.classId] || h.issuerName,
          ids: [h.classId],
          cusip: h.classId,
          value,
          w: value / model.denominator,
        }
      })
      .sort(descending)
    return {
      ...profile,
      model: true,
      k,
      rows,
      original: rows,
      t: model.denominator,
      photo: {},
      sources: model.sourceUrls,
      period: model.checkedAt,
      entity: model.author,
      view: 'modele',
    }
  }
  const t = p.total,
    entity = p.identity.entityName,
    name = portfolioOwner(p),
    periodKey = period.split('-')
  const known = profile?.cik === p.identity.declaringCik && profile.entity === entity
  const original = p.holdings
    .map((h) => {
      const { cusip, value, issuerName: issuer, shareClass: cls } = h
      const [label, candidate = '', mark] = securities[[period, cusip, cls, issuer].join('|')] || []
      const tk = evidence[candidate] && !/BOND|CONVERTIBLE|NOTE|W EXP|WARRANT/.test(cls) ? candidate : ''
      const tag = /CONVERTIBLE/.test(cls)
        ? 'obl. conv.'
        : /WARRANT|W EXP/.test(cls)
          ? 'warrant'
          : /NOTE/.test(cls)
            ? 'obligation'
            : ''
      const title = label || issuer
      const entry = issuerMarks[cusip]
      const issuerArt = entry && (entry.issuer === issuer || entry.aliases?.includes(issuer))
        ? marks[entry.id] : null
      return {
        issuer,
        cusip,
        cls,
        quantity: h.sourceRows.map((x) => x.shares + ' ' + x.amountType).join(' + '),
        name: title,
        full: tag ? title + ' · ' + tag : title,
        ids: [cusip],
        tk,
        proof: evidence[tk],
        value,
        w: value / t,
        issuerArt,
        art: /BOND|CONVERTIBLE|NOTE|W EXP|WARRANT/.test(cls) ? null : marks[mark] || issuerArt,
      }
    })
    .sort(descending)
  const pair = alphabetPair(p.holdings, period)
  const grouped = !byTitle && pair.length === 2
  let rows = original
  if (grouped) {
    const members = original.filter((h) => pair.includes(h.cusip)),
      value = members.reduce((v, h) => v + h.value, 0)
    rows = [
      ...original.filter((h) => !pair.includes(h.cusip)),
      {
        name: 'Alphabet',
        group: true,
        tk: 'GOOG + GOOGL',
        cusip: 'alphabet-ac',
        ids: pair,
        value,
        w: value / t,
        art: marks.alphabet,
      },
    ].sort(descending)
  }
  const historical = ['gates-trust', 'renaissance'].includes(k)
  const photo =
    known &&
    (historical ||
      (name === p.identity.displayName && p.identity.personVerified && p.identity.personPeriod === period))
      ? p.media?.portrait
      : null
  return {
    k,
    entity,
    name,
    period,
    sub: known ? profile.sub : entity,
    quarter: 'T' + Number(periodKey[1]) / 3 + ' ' + periodKey[0],
    logo: known ? marks[profile.logo] : null,
    sources: p.snapshot.sourceDocuments,
    photo: k === 'berkshire' ? {} : attribution(photo),
    issuerLabels: new Set(original.map((h) => h.issuer)).size,
    identity: p.identity,
    original,
    rows,
    t,
    grouped,
    canGroup: pair.length === 2,
    view: grouped ? 'consolide' : 'titres',
  }
}
// Group members are accounted for once. Their breakdown belongs to the registry and CSV.
export function pagination(d, n) {
  const ids = new Set(d.rows.slice(0, n).flatMap((r) => r.ids))
  const rest = d.original.filter((h) => !ids.has(h.cusip))
  const pages = Math.ceil(rest.length / 16)
  return Array.from({ length: pages }, (_, i) =>
    rest.slice(Math.floor((i * rest.length) / pages), Math.floor(((i + 1) * rest.length) / pages)),
  )
}
