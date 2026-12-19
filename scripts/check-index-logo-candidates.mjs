import { readFileSync } from 'node:fs'
import { checkFactsheetLogos } from './check-factsheet-logos.mjs'
import { SHEETS } from '../src/pages/factsheet-tweets/data.js'
import { sortedRows } from '../src/pages/factsheet-tweets/editorial.js'
import { holdingSecurities } from '../src/pages/factsheet-tweets/holdingSecurities.js'
import { companyLogoIdentity } from '../src/pages/factsheet-tweets/companyLogos.js'

function ranks(sheet) {
  return new Map(sortedRows(sheet.holdings).slice(0, 10).map((row, i) => {
    const ids = holdingSecurities(sheet, row)
    return [companyLogoIdentity(sheet, row[0], ids)?.id ?? row[0], i + 1]
  }))
}

// Stdin contains candidate observations, not the live register. With no
// candidates the same command validates the actual catalogue after rebase.
const observations = process.argv.includes('--stdin') ? JSON.parse(readFileSync(0, 'utf8')) : []
const rejected = {}
for (const sheet of SHEETS) {
  const update = observations.find(o => o.id === sheet.id)
  for (const field of ['facts', 'quarterlyFacts']) {
    const facts = update?.[field]
    if (!facts?.holdings || facts.asOf < sheet.indexFacts.asOf) continue
    const candidate = { id: sheet.id, holdings: facts.holdings, indexFacts: facts }
    const before = ranks(sheet), after = ranks(candidate)
    for (const key of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(key) !== after.get(key))
        console.error(sheet.id, key, before.get(key) ?? 'entrée', '→', after.get(key) ?? 'sortie')
    }
    try {
      checkFactsheetLogos([candidate], 'public', console.warn)
    } catch (error) {
      const date = sheet.indexFacts.asOf
      const age = Math.floor((Date.now() - Date.parse(date)) / 86400000)
      ;(rejected[sheet.id] ??= {})[field] =
        `${error.message} · candidat ${facts.asOf} refusé, fiche du ${date} (${age} j) conservée`
    }
  }
}
if (process.argv.includes('--stdin')) console.log(JSON.stringify(rejected))
else checkFactsheetLogos(SHEETS, 'public', console.warn)
