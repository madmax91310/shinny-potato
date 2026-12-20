import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { companyLogoIdentity } from '../src/pages/factsheet-tweets/companyLogos.js'
import { sortedRows } from '../src/pages/factsheet-tweets/editorial.js'

// Match the four ordered rows drawn in canvasImage.brand. Report all failures
// together so a rotation does not require one Actions run per missing asset.
export function checkFactsheetLogos(sheets, root = 'public') {
  const failures = []
  let positions = 0
  for (const sheet of sheets) {
    for (const [index, [name]] of sortedRows(sheet.holdings).slice(0, 4).entries()) {
      positions++
      const identity = companyLogoIdentity(sheet, name)
      const prefix = `${sheet.id} · rang ${index + 1} · ${name}`
      if (!identity?.file) {
        failures.push(prefix + (identity ? ' · fichier non référencé' : ' · identité inconnue'))
        continue
      }
      const path = 'asset-art/' + identity.file
      try {
        const bytes = readFileSync(root + '/' + path)
        if (!bytes.length) failures.push(prefix + ' · fichier vide ' + path)
        if (identity.sha256 && createHash('sha256').update(bytes).digest('hex') !== identity.sha256)
          failures.push(prefix + ' · empreinte incorrecte ' + path)
        if (root === 'dist' && !bytes.equals(readFileSync('public/' + path)))
          failures.push(prefix + ' · octets modifiés dans le build ' + path)
      } catch (error) {
        failures.push(prefix + ' · ' + error.code + ' ' + path)
      }
    }
  }
  if (failures.length) throw new Error(failures.join('\n'))
  return positions
}
