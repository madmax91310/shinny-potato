// Métadonnées propres au fond embarqué. Le lien immuable pointe sur le JSON
// reprojeté, disponible même après un éventuel changement de fond.
export const mapSource = {
  year: 2025,
  url: 'https://www.data.gouv.fr/datasets/contours-administratifs/',
  license: 'https://opendatacommons.org/licenses/odbl/1-0/',
  derived:
    'https://raw.githubusercontent.com/madmax91310/shinny-potato/8fdcbc083302f3310599a3ea1030febfafaf4461/src/pages/france-cartes/geo.json',
}
import { snapshots } from './indicateurs.js'
export const producers = {
  ...Object.fromEntries(Object.entries(snapshots).map(([id, s]) => [id, s.producer])),
  chomage: 'Insee, taux de chômage localisés, CVS provisoires',
  owners: 'Source : Insee, recensement de la population',
  decile: 'Source : Insee-DGFiP-Cnaf-Cnav-CCMSA, Filosofi',
  loyer:
    'Ministère de la Transition écologique, Carte des loyers, appartement de 52 m²',
  evolution: 'DGFiP, DVF',
  filosofi: 'Source : Insee-DGFiP-Cnaf-Cnav-CCMSA, Filosofi',
  insee: 'Source : Insee, populations de référence',
  dvf: 'DGFiP, DVF géolocalisées par la DINUM (data.gouv.fr)',
  ircom:
    'Ministères économiques et financiers, DGFiP, IRCOM sur les revenus de',
}
function matches(key, { year, url, quarter }) {
  if (snapshots[key]) return url === snapshots[key].url && year === snapshots[key].year
  if (key === 'chomage')
    return [1,2,3,4].includes(quarter) && url === `https://www.insee.fr/fr/statistiques/fichier/2012804/sl_etc_${year}T${quarter}.xls`
  const root = 'https://static.data.gouv.fr/resources/'
  switch (key) {
    case 'decile':
      return (
        url ===
        'https://api.insee.fr/melodi/file/DS_FILOSOFI_CC/DS_FILOSOFI_CC_' +
          year +
          '_CSV_FR'
      )
    case 'loyer':
      return (
        url.startsWith(
          root +
            'carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-' +
            year +
            '/',
        ) && url.endsWith('/pred-app-mef-dhup.csv')
      )
    case 'owners':
      return (
        url ===
        'https://api.insee.fr/melodi/file/DS_RP_TD_LOGEMENT_CARACT_PRINC/DS_RP_TD_LOGEMENT_CARACT_PRINC_' +
          year +
          '_CSV_FR'
      )
    case 'evolution':
      return (
        url.startsWith(root + 'demandes-de-valeurs-foncieres/') &&
        url.endsWith('/valeursfoncieres-' + year + '.txt.zip')
      )
    case 'dvf':
      return (
        url.startsWith(root + 'demandes-de-valeurs-foncieres-geolocalisees/') &&
        url.endsWith('/full-' + year + '.csv.gz')
      )
    case 'ircom':
      return (
        url.startsWith(
          root + 'limpot-sur-le-revenu-par-collectivite-territoriale-ircom/',
        ) &&
        /\/ircom-\d{4}-revenus-\d{4}\.zip$/.test(url) &&
        url.endsWith('-revenus-' + year + '.zip')
      )
    case 'insee':
      return (
        url ===
        'https://api.insee.fr/melodi/file/DS_POPULATIONS_REFERENCE/DS_POPULATIONS_REFERENCE_' +
          year +
          '_CSV_FR'
      )
    case 'filosofi':
      return (
        url ===
        'https://www.insee.fr/fr/statistiques/fichier/2521169/comparateur_csv.zip'
      )
    default:
      return false
  }
}
function date(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
    ? value.split('-').reverse().join('/')
    : ''
}
export function attribution(key, source, reference, id) {
  const { published, year, url, fetched } = source
  if (
    !/^[a-f0-9]{64}$/.test(source.sha256) ||
    !Number.isInteger(year) ||
    !date(published) ||
    !date(fetched) ||
    published > fetched ||
    Number(published.slice(0, 4)) < year ||
    typeof url !== 'string' ||
    !matches(key, source)
  )
    return ''
  if (key === 'loyer' && source.surface !== 52) return ''
  if (
    key === 'evolution' &&
    (source.method !== 'appartement-annexes-v2' ||
      [year, year - 5].some(
        (y) => source.series?.[y]?.method !== source.method,
      ))
  )
    return ''
  const dates = new Set(['MAJ ' + date(published)])
  if (reference) {
    if (
      key !== 'filosofi' ||
      !date(reference.published) ||
      !/^https:\/\/www\.insee\.fr\/fr\/statistiques\/\d+$/.test(reference.url)
    )
      return ''
    if (reference.published !== published)
      dates.add('médiane nationale du ' + date(reference.published))
  }
  const secondary = key === 'loyer' ? source.weight : source.series?.[year - 5]
  if (
    ['owners', 'loyer', 'decile', 'evolution'].includes(key) &&
    !/^[a-f0-9]{64}$/.test(source.fileHash)
  )
    return ''
  const entries = []
  if (key === 'loyer' || key === 'evolution') {
    if (
      !secondary ||
      !date(secondary.published) ||
      secondary.published > fetched ||
      !Number.isInteger(secondary.year) ||
      !/^[a-f0-9]{64}$/.test(secondary.sha256)
    )
      return ''
    if (key === 'loyer') {
      if (
        secondary.year < year - 4 ||
        secondary.year > year ||
        secondary.url !==
          'https://api.insee.fr/melodi/file/DS_RP_TD_LOGEMENT_CARACT_PRINC/DS_RP_TD_LOGEMENT_CARACT_PRINC_' +
            secondary.year +
            '_CSV_FR'
      )
        return ''
      entries.push(
        'Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin',
        'Source : Insee, recensement ' +
          secondary.year +
          ', MAJ ' +
          date(secondary.published),
      )
    } else {
      if (
        typeof secondary.url !== 'string' ||
        source.series[year]?.sha256 !== source.fileHash ||
        source.series[year]?.url !== url ||
        source.series[year]?.published !== published ||
        secondary.year !== year - 5 ||
        !(
          matches('evolution', secondary) ||
          secondary.url ===
            'https://data.cquest.org/dgfip_dvf/202504/valeursfoncieres-' +
              secondary.year +
              '.txt.zip'
        )
      )
        return ''
      if (id === 'evolution')
        entries.push(
          'DVF ' +
            secondary.year +
            (secondary.url.includes('cquest')
              ? ', archive CQuest du '
              : ', MAJ ') +
            date(secondary.published),
        )
    }
  }
  if (
    [
      'appartement',
      'prix',
      'owners',
      'credit',
      'decile',
      'loyer',
      'evolution',
    ].includes(id)
  )
    entries.push(
      id === 'credit'
        ? 'Simulation Épargnant Libre, taux conventionnel'
        : 'Calcul Épargnant Libre',
    )
  const map = mapSource
  return [
    '📊 ' + producers[key] + ' ' + (key === 'chomage' ? 'T' + source.quarter + ' ' : '') + year + ', ' + [...dates].join(', '),
    ...entries,
    'Fond issu des Contours administratifs ' +
      map.year +
      ' (DINUM/data.gouv.fr, IGN Admin Express) ' +
      map.url,
    'ODbL 1.0 ' + map.license,
    'Fond dérivé sous ODbL ' + map.derived,
  ].join(' · ')
}
export function composeTweet(body, credits) {
  return body?.trim() && credits ? body + '\n\n' + credits : ''
}
