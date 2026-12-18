import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { companyLogoIdentity as logo, validateLogoRegistries } from '../src/pages/factsheet-tweets/companyLogos.js'
import { holdingSecurities } from '../src/pages/factsheet-tweets/holdingSecurities.js'
import { checkFactsheetLogos } from './check-factsheet-logos.mjs'

const russell = { id: 'russell-2000' }
const praxis = 'PRAXIS PRECISION MEDICINES I'
const allianz = 'ALLIANZ SE-REG'
const next = { id: 'new', ticker: 'PRAX' }
const equity = 'US74006W2070'
const originalFetch = globalThis.fetch
globalThis.fetch = () => assert.fail('Unexpected network request')
try {
  assert.equal(logo(next, praxis), null)
  assert.equal(logo(russell, 'ALKERMES PLC').id, 'alkermes')
  assert.equal(logo(next, 'ALKERMES PLC'), null)
  assert.equal(logo(russell, 'ALKERMES PLC', [equity]), null)
  assert.equal(logo(next, 'PRAX'), null)
  assert.equal(logo(next, 'Renamed', ['us 74006W-2070']).id, 'praxis')
  for (const ids of [[], null, [null], [''], ['US74006W2071'], ['US0000000002'],
    [equity, 'US0000000002'], ['DE0008404005'], [equity, 'DE0008404005']])
    assert.equal(logo(russell, praxis, ids), null)
  const alphabet = ['US02079K3059', 'US02079K1079']
  assert.equal(logo(next, '', alphabet).id, 'alphabet')
  assert.notEqual(logo(next, '', alphabet).file, logo(next, '', alphabet, 'mint').file)
  for (const id of ['dax', 'eurostoxx50'])
    assert.equal(logo({ id }, allianz, ['DE0008404005']).file, 'official-logos/allianz.svg')
  const evidence = { name: praxis, weightPct: 0.363157, isin: equity }
  const dated = { ...russell, indexFacts: { asOf: '2026-12-15', holdingSecurities: [evidence] } }
  assert.deepEqual(holdingSecurities(dated, [praxis, evidence.weightPct]), [equity])
  assert.deepEqual(holdingSecurities(dated, [praxis, 99]), [])
  for (const [code, id] of Object.entries({
    US74006W2070:'praxis', US5011471027:'krystal-bio', US14174T1079:'caretrust',
    IE00B56GVS15:'alkermes', US88322Q1085:'tg-therapeutics', US78377T1079:'ryman',
  })) assert.equal(logo(russell, '', [code]).id, id)
  const fixture = { id: next.id, holdings: [equity, 'US5011471027', 'US14174T1079', 'US88322Q1085', 'US78377T1079'].map((code, i) => ['Row ' + i, 5-i, [code]]) }
  assert.equal(checkFactsheetLogos([fixture]), 4)
  const rotated = { ...fixture, holdings: fixture.holdings.filter((_, i) => i !== 3) }
  assert.equal(checkFactsheetLogos([rotated]), 4)
  const empty = { bySheet: {}, companies: {}, bySecurity: {} }
  for (const field of Object.keys(empty)) {
    const fixture = value => ({ ...empty, [field]: { key: field === 'bySheet' ? { label: value } : value } })
    assert.throws(() => validateLogoRegistries(fixture('a'), fixture('b')), /Conflit/)
  }
  const dir = mkdtempSync(join(tmpdir(), 'logos-'))
  try {
    mkdirSync(join(dir, 'asset-art/coulisses'), { recursive: true })
    const file = 'asset-art/coulisses/praxis.jpg'
    const sample = [{ id: 'russell-2000', holdings: [4,3,2,1].map(n => [praxis,n]) }]
    assert.throws(() => checkFactsheetLogos(sample, dir), /ENOENT/)
    writeFileSync(join(dir,file), '')
    assert.throws(() => checkFactsheetLogos(sample, dir), /fichier vide/)
    writeFileSync(join(dir,file), 'wrong')
    assert.throws(() => checkFactsheetLogos(sample, dir), /empreinte incorrecte/)
    copyFileSync('public/'+file, join(dir,file))
    assert.equal(checkFactsheetLogos(sample, dir), 4)
  } finally { rmSync(dir, {recursive:true, force:true}) }
} finally { globalThis.fetch = originalFetch }
console.log('Identités, rangs, conflits, empreintes et reprise validés sans collecte.')

const equalWeight = { id: 'sp500-equal-weight' }
for (const [label, code, issuer, wrong] of [
  ['APPLOVIN CORP-CLASS A', 'US03831W1080', 'applovin', 'US09062X1037'],
  ['BIOGEN INC', 'US09062X1037', 'biogen', 'US03831W1080'],
]) {
  assert.equal(logo(equalWeight, label, [code]).id, issuer)
  assert.equal(logo(next, 'New label', [code]).id, issuer)
  assert.equal(logo(equalWeight, label, [wrong]), null)
}
