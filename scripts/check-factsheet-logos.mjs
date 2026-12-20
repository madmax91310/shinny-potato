import { holdingSecurities } from '../src/pages/factsheet-tweets/holdingSecurities.js'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { companyLogoIdentity } from '../src/pages/factsheet-tweets/companyLogos.js'
import { sortedRows } from '../src/pages/factsheet-tweets/editorial.js'

import official from '../public/asset-art/official-logos/sources.json' with { type: 'json' }
import added from '../public/asset-art/index-logos/sources.json' with { type: 'json' }
import extra from '../src/pages/factsheet-tweets/additionalLogos.json' with { type: 'json' }

const digests = new Map()
for (const record of [...Object.values(official), ...Object.values(added), ...Object.values(extra.companies)]) {
  if (!record.sha256) continue
  if (digests.has(record.file) && digests.get(record.file) !== record.sha256)
    throw new Error('Empreintes contradictoires ' + record.file)
  digests.set(record.file, record.sha256)
}

// Match the four ordered rows drawn in canvasImage.brand. Report all failures
// together so a rotation does not require one Actions run per missing asset.
export function checkFactsheetLogos(sheets, root = 'public', warn = () => {}) {
  const failures = []
  let positions = 0
  for (const sheet of sheets) {
    const rows = sortedRows(sheet.holdings)
    if (rows.length < 4) failures.push(sheet.id + ' · moins de quatre positions')
    for (const [index, row] of rows.slice(0, 10).entries()) {
      if (index < 4) positions++
      const report = index < 4 ? message => failures.push(message) : warn
      const [name] = row
      const identity = companyLogoIdentity(sheet, name, holdingSecurities(sheet, row), 'mint')
      const prefix = `${sheet.id} · rang ${index + 1} · ${name}`
      if (!identity?.file) {
        report(prefix + (identity ? ' · fichier non référencé' : ' · identité inconnue'))
        continue
      }
      const path = 'asset-art/' + identity.file
      try {
        const bytes = readFileSync(root + '/' + path)
        if (!bytes.length) report(prefix + ' · fichier vide ' + path)
        const expected = identity.sha256 ?? digests.get(identity.file) ?? extra.mintSha256[identity.file]
        if (!expected || createHash('sha256').update(bytes).digest('hex') !== expected)
          report(prefix + ' · empreinte incorrecte ' + path)
        if (root === 'dist' && !bytes.equals(readFileSync('public/' + path)))
          report(prefix + ' · octets modifiés dans le build ' + path)
      } catch (error) {
        report(prefix + ' · ' + error.code + ' ' + path)
      }
    }
  }
  if (failures.length) throw new Error(failures.join('\n'))
  return positions
}
