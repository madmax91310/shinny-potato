import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'

const port = 4312
const base = `http://127.0.0.1:${port}/shinny-potato/`
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port)], { stdio: 'ignore' })
let browser
try {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if ((await fetch(base)).ok) break } catch {}
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) })
  const page = await browser.newPage()
  await page.goto(base)
  await mkdir('test-artifacts/export-copy', { recursive: true })
  // Stream each result instead of returning hundreds of full PNGs in one
  // Playwright message (which can exceed Node's maximum string size).
  await page.exposeFunction('saveExportCopy', async result => {
    await writeFile(`test-artifacts/export-copy/${result.name}.txt`, result.text)
    if (result.png) await writeFile(`test-artifacts/export-copy/${result.name}.png`, Buffer.from(result.png.split(',')[1], 'base64'))
  })
  const results = await page.evaluate(async () => {
    const module = path => import(`/shinny-potato/src/${path}`)
    const records = []
    let words = []
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function(value, ...args) {
      words.push(String(value)); return original.call(this, value, ...args)
    }
    const check = async (name, render, validate = () => true) => {
      words = []
      const result = await render()
      if(name.startsWith('lexique-') && (result.width!==1080 || result.height!==1350)) throw new Error(name)
      const png = typeof result === 'string' ? result : result.toDataURL('image/png')
      const text = words.join('\n')
      if (!validate(words, text)) throw new Error(`${name}: unexpected export copy\n${text}`)
      const branded = words.filter(word => /[ée]pargnant.?libre/i.test(word))
      if (name.startsWith('investment-')) {
        // The approved obsidian export keeps exactly one brand signature.
        if (branded.length !== 1 || words.includes('ÉPARGNANT LIBRE')
          || words.filter(word => word === 'Épargnant Libre').length !== 1) throw new Error(`${name}: expected no masthead and one signature`)
      } else if (branded.length !== 1) throw new Error(`${name}: signature must appear once`)
      await window.saveExportCopy({ name, text, png: !name.startsWith('etf-') || records.length === 0 ? png : null })
      records.push(name)
    }
    const { ETFS, loadSheetRecord } = await module('pages/etf-sheets/records.js')
    const { publication } = await module('pages/etf-sheets/publication.js')
    const { getPresentationCopy } = await module('pages/etf-sheets/editorial.js')
    const { renderETFImage } = await module('pages/etf-sheets/canvasImage.js')
    const { buildText } = await module('pages/etf-sheets/lib.js')
    for (const {id} of ETFS) {
      const etf=getPresentationCopy((await loadSheetRecord(id)).etf)
      const model=publication(etf)
      if(!model.family || !model.long?.endsWith('Pas un conseil financier.') || /🆕|Nouveau/.test(model.long)) throw new Error('Invalid publication '+id)
      if (/🆕|Nouveau/.test(buildText(etf))) throw new Error(`New label in tweet: ${etf.id}`)
      const cutoff = 'Au ' + model.period.asOf.split('-').reverse().join('/')
      await check(`etf-${etf.id}`, () => renderETFImage(model), (labels, text) =>
        labels.includes(cutoff) && !/PRÉSENTATION|Nouveau|\d{2}\/\d{2}\/\d{4}/.test(text.replace(cutoff, ''))
        && labels.includes(etf.isin) && labels.includes('Épargnant Libre'))

    }
    const { SHEETS } = await module('data/index-factsheets.js')
    const { renderFactsheetImage } = await module('pages/factsheet-tweets/canvasImage.js')
    for (const sheet of SHEETS) await check(`facts-${sheet.id}`, () => renderFactsheetImage(sheet))
    const { FAMILIES } = await module('data/index-comparisons.js')
    const { getIndexComparisonPairs } = await module('data/index-comparison-pairs.js')
    const { renderIndexImage } = await module('pages/index-comparator/imageExport.js')
    for (const family of FAMILIES.flatMap(getIndexComparisonPairs)) await check(`indices-${family.pairId}`, () => renderIndexImage(family), (words) => {
      const dates = family.indices.map(index => index.indexFacts?.asOf)
      return !dates.every(date => date && date === dates[0]) || words.some(word => word.includes(dates[0].split('-').reverse().join('/')))
    })
    const { DEFAULT_THEMES: THEMES } = await module('data/etf-themes.js')
    const { renderComparatifEtfImage } = await module('pages/tweet-midi/comparatifEtfImage.js')
    const { notions: TERMES } = await module('pages/tweet-midi/data/ficheLexiqueCatalogue.js')
    const { renderFicheLexiqueImage, getLexiqueVisual, LEXIQUE_VISUALS } = await module('pages/tweet-midi/ficheLexiqueImage.js')
    if (Object.keys(LEXIQUE_VISUALS).length !== TERMES.length) throw new Error('Incomplete lexicon artwork')
    for (const terme of TERMES) {
      const visual = getLexiqueVisual(terme.id)
      await check(`lexique-${terme.id}`, () => renderFicheLexiqueImage({ termeId: terme.id }), (words, text) =>
        words.at(-1) === 'Épargnant Libre' && words.slice(0,-1).join(' ') === visual.title)
    }
    for (const theme of THEMES) await check(`compare-${theme.id}`, () => renderComparatifEtfImage(theme), (words, text) => !text.includes('COMPARATIF') && !/, CTO/.test(text) )
    const { DUELS } = await module('pages/portfolio-duels/data.js')
    const { buildDuel } = await module('pages/portfolio-duels/lib.js')
    const { renderDuelImage } = await module('pages/portfolio-duels/canvasImage.js')
    for (const definition of DUELS) await check(`duel-${definition.id}`, () => renderDuelImage(buildDuel(definition)), (_, text) => !/DUEL DE PORTEFEUILLES|PIRE ANNÉE|ÉDITION LIBRE/.test(text))
    const { generatePortfolio } = await module('pages/portfolio-generator/engine.js')
    const { renderPortfolioImage } = await module('pages/portfolio-generator/canvasImage.js')
    await check('generator', () => renderPortfolioImage(generatePortfolio([], 'equilibre', 'generaliste')), (words, text) => !words.some(word => /100\s*%/.test(word)) && !/NON PRÉDICTIF|Répartition de|portefeuille|COMPOSITION|…/.test(text))
    const { renderPerformanceImage } = await module('pages/tweet-midi/performanceImage.js')
    await check('performance', () => renderPerformanceImage({mode:'simple', assetId:'msciWorld',year:2016}), (words,text) => !/SÉRIE|Hausse|Baisse|PERFORMANCE DEPUIS|PERFORMANCE CUMULÉE|clôtures annuelles|SANS CONVERSION/.test(text) && words.includes('MSCI World') && words.some(word => /^2016 à \d{4} · EN USD$/.test(word))
      // The period ends with the latest complete year: its length follows the data.
      && words.includes(`Cumul sur ${Number(words.map(word => word.match(/^2016 à (\d{4}) · EN USD$/)).find(Boolean)[1]) - 2016 + 1} ans`) && !/Source\s*:|Les performances passées/.test(text))
    const { renderAnniversaryImage } = await module('pages/tweet-midi/anniversaryImage.js')
    await check('anniversary', () => renderAnniversaryImage({mode:'simple',assetId:'bitcoin',yearsBack:5}, '123456'), (words,text) => !text.includes('ÉVOLUTION DU COURS') && words.filter(word => word.includes('123')).length === 1)
    const { renderInvestmentImage } = await module('pages/investment-calculator/imageExport.js')
    const { derive } = await module('pages/investment-calculator/lib.js')
    const {ensureCalculatorAsset}=await module('data/calculator-history.js')
    for (const assetId of ['bitcoin', 'cac40']) {
      await ensureCalculatorAsset(assetId)
      const state = {assetId, mode:'lump', amountRaw:'1000', startYear:2020,startMonth:1,overridePriceRaw:''}
      await check(`investment-${assetId}`, () => renderInvestmentImage(state,derive(state)), (_,text) => !/ET SI TU AVAIS INVESTI|Clôture de décembre à clôture de décembre|Évolution historique ·/.test(text) && text.includes('Épargnant Libre') && !/moyenne mensuelle|Pas un conseil financier|Source\s*:|https?:/.test(text))
    }
    const { renderPurchasingPowerImage } = await module('pages/tweet-midi/purchasingPowerImage.js')
    await check('purchasing-power', () => renderPurchasingPowerImage({mode:'salaire',amount:2000,startYear:2020}), (_, text) => !text.includes('/  POUVOIR'))
    const { drawBrokerVersus } = await module('pages/broker-comparator/versus-image.js')
    await check('brokers', async () => { const canvas=document.createElement('canvas'); await drawBrokerVersus(canvas, 'tr', 'bourso'); return canvas }, (_,text) => !text.includes('DUEL DE COURTIERS'))
    const { normalizePortfolio } = await module('pages/investor-portfolio/data.js')
    const { renderPortfolioImage: renderInvestor } = await module('pages/investor-portfolio/image.js')
    const payload=await fetch('/shinny-potato/data/investors/ackman.json').then(response=>response.json())
    await check('investor', () => renderInvestor(normalizePortfolio(payload)), (_,text) => !text.includes('/  INVESTISSEURS'))
    const { HOUSEHOLD_STATISTICS } = await module('data/household-statistics.js')
    const { renderHouseholdImage, HOUSEHOLD_DESIGNS } = await module('pages/france-100-menages/image.js')
    for (const design of HOUSEHOLD_DESIGNS) for (const record of HOUSEHOLD_STATISTICS) await check(`household-${design.id}-${record.id}`, () => renderHouseholdImage(record,design.id), (_,text) => !text.includes('Chaque point représente'))
    return records
  })
  console.log(`${results.length} PNG exports: copy, signatures and duplicate removal verified.`)
} finally {
  await browser?.close()
  server.kill('SIGTERM')
}
