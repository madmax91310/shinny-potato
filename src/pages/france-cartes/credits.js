// Métadonnées propres au fond embarqué. Le lien immuable pointe sur le JSON
// reprojeté, disponible même après un éventuel changement de fond.
export const mapSource = {
  year: 2025,
  url: 'https://www.data.gouv.fr/datasets/contours-administratifs/',
  license: 'https://opendatacommons.org/licenses/odbl/1-0/',
  derived:
    'https://raw.githubusercontent.com/madmax91310/shinny-potato/8fdcbc083302f3310599a3ea1030febfafaf4461/src/pages/france-cartes/geo.json',
}
export const producers = {
  filosofi: 'Source : Insee-DGFiP-Cnaf-Cnav-CCMSA, Filosofi',
  insee: 'Source : Insee, populations de référence',
  dvf: 'DGFiP, DVF géolocalisées par la DINUM (data.gouv.fr)',
  ircom:
    'Ministères économiques et financiers, DGFiP, IRCOM sur les revenus de',
}
function matches(key, { year, url }) {
  const root = 'https://static.data.gouv.fr/resources/'
  switch (key) {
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
export function attribution(key, source, reference) {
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
  const map = mapSource
  return [
    '📊 ' + producers[key] + ' ' + year + ', ' + [...dates].join(', '),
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
