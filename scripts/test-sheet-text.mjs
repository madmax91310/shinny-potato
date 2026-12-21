import assert from 'node:assert/strict'
import frozen from './etf-text-26ab487e.json' with {type:'json'}
import copy from '../src/pages/etf-sheets/angles.json' with {type:'json'}
import { ETFS, ETF_PUBLICATION_DATA } from '../src/pages/etf-sheets/records.js'
import { getPresentationCopy } from '../src/pages/etf-sheets/editorial.js'
import { formatSheetText } from '../src/pages/etf-sheets/lib.js'
import { publication } from '../src/pages/etf-sheets/publication.js'
import { annualPerformanceCurrencies } from '../src/data/annual-performance-currency.js'

// Sorties de buildText dans 26ab487e, sur des objets déjà rédigés
// (presentationCompleted), avec séries injectées et ventilation figée.
for (const {etf,annual,commodities,expected} of frozen) {
  assert.equal(formatSheetText(etf,annual,commodities,new Date('2026-12-14')),expected)
}

// Un métal physique ne produit pas les revenus évoqués par la méthode NAV générique.
const nav = { values: [5], calendarYears: [2025], currency: 'USD', method: 'NAV, income reinvested' }
const example = frozen[0].etf
const renderNav = distribution => formatSheetText({ ...example, distribution }, nav, [], new Date('2026-12-14'))
assert.match(renderNav('Aucun revenu distribué'), /2025 : \+5 %\nFrais inclus\./)
assert.match(renderNav('Capitalisant'), /2025 : \+5 %\nRevenus réinvestis, frais inclus\./)

const metal = formatSheetText({ ...example, distribution: 'Aucun revenu distribué' }, { ...nav, method: 'share total return' }, [], new Date('2026-12-14'))
assert.match(metal, /2025 : \+5 %\nFrais inclus\./)
assert.doesNotMatch(metal, /revenus réinvestis/i)

const icons={'Multi-actifs':'⚖️','Matières premières':'🛢️','Cœur de portefeuille':'🔵',
  'Sectoriels classiques':'🟢','Thématiques émergentes':'🟠',Spatial:'🚀',Stratégiques:'🟣',
  'Matières premières & Crypto':'🟡',Obligataires:'⚪'}
const verdict=b=>b?'✅':'❌'
const percent=x=>x.toLocaleString('fr-FR',{maximumFractionDigits:2})+' %'
const spacing=s=>s.replace(/(\d)\s*%/g,'$1 %')
const now=new Date()
const fresh=(day,days)=>Date.parse(day)<=now && now-Date.parse(day)<(days+1)*86400000
function check(text,e,l,d,m) {
  const item=copy[e.isin]
  const blocks=text.split('\n\n')
  const hook=blocks.shift()
  assert(hook.length>20 && !hook.includes('\n'))
  assert.equal(blocks.shift(),(icons[e.category]||'⚫')+' '+e.name+' ('+l.ticker+')')
  const basket=fresh(d.commodityAllocation?.asOf,62) && d.commodityAllocation.rows.length
  const pea=d.pea
  const known=pea?.issuer && !pea.conflict && fresh(pea.checkedAt,93) && typeof pea.eligible==='boolean'
  const extra=item.swapReview
  const swap=e.swapFee || (extra?.sha256 && extra.source.startsWith('https://') &&
    fresh(extra.checkedAt,93) && fresh(extra.asOf,93) && Number.isFinite(extra.annualPct) && percent(extra.annualPct)+' par an')
  const facts=['🆔 ISIN : '+e.isin,'💸 '+e.feeLabel+' : '+spacing(e.ter)]
  if(swap) facts.push('💸 Frais de swap : '+spacing(swap))
  const noIncome=d.incomePolicy==='No Income' || (e.category.includes('premières') && !e.name.includes('ETF'))
  const income=e.distribution==='Capitalisation et/ou distribution'?'Distribution possible, sans garantie':e.distribution
  if(!basket) facts.push('🔄 '+(noIncome?'Aucun revenu distribué':income))
  facts.push('🏦 '+(known?'PEA : '+verdict(pea.eligible)+' | ':'')+'CTO : '+verdict(e.cto))
  if(e.currencyHedge==='Couverture de change' || (e.currencyHedge==null && d.currencyHedge===true)) facts.push('💱 Couverture de change')
  assert.equal(blocks.shift(),facts.join('\n'))
  if(basket) assert.equal(blocks.shift(),['🟡 Matières premières de l’indice suivi',
    ...d.commodityAllocation.rows.map(r=>r.label+' : '+percent(r.weightPct))].join('\n'))
  const what=blocks.shift()
  const details=[]
  while(blocks.length>5 && !blocks[0].startsWith('📈 Performances annuelles')) details.push(blocks.shift())
  assert(details.every(part=>part.trim().length>0))
  assert.match(what,/^[^\n]{20,}/)
  const rows=m.entries.filter(r=>/^\d{4}$/.test(r.label))
  if(rows.length){
    const series=d.performance
    const adjusted=series.sourceKind==='adjusted-market-price'
    const title='📈 Performances annuelles'+(adjusted?' · cours ajustés, distributions réinvesties':'')
    const lines=[title+' ('+m.period.currency+')']
    for(const {label,value} of rows) lines.push((value<0?'🔴':'🟢')+' '+label+' : '+(value>0?'+':'')+percent(value))
    if(!adjusted && /NAV/i.test(series.method)) lines.push(!noIncome && /income|revenus/i.test(series.method)?'Revenus réinvestis, frais inclus.':'Frais inclus.')
    else if(!adjusted && /share total return/i.test(series.method)) lines.push(noIncome?'Frais inclus.':'Performance de la part, revenus réinvestis, frais du fonds inclus.')
    assert.equal(blocks.shift(),lines.join('\n'))
  }
  const [why,risk,closing,question,notice]=blocks
  assert.equal(blocks.length,5)
  assert.match(why,/^[^\n]{20,}$/)
  assert.match(risk,/^⚠️ [^\n]{20,}$/)
  assert.match(closing,/^[^\n]{30,}\.$/)
  assert.match(question,/^💬 [^\n]{15,}\?$/)
  assert.equal(notice,'Pas un conseil financier.')
  for(const [key,body] of [['why',why],['what',what],['risk',risk.slice('⚠️ '.length)],['closing',closing]]){
    const expected=item[key].replaceAll('{ticker}',l.ticker)
    if(!expected.includes('PEA') || (known && pea.eligible)) assert.equal(body,expected)
  }
  if(!known || !pea.eligible) assert.doesNotMatch([hook,what,...details,why,risk,closing,question].join(' '),/\bPEA\b/)
  assert.doesNotMatch(text,/(?<![\p{L}0-9])(tu|ton|ta|tes|toi|te|ramène|undefined|NaN)(?![\p{L}0-9])|\{ticker\}|📍|sur le visuel|📊 Performances|\r| +\n/iu)
}
assert.equal(new Set(ETFS.map(e=>e.isin)).size,282)
assert.equal(new Set(Object.values(copy).map(v=>v.closing)).size,282)
let total=0
for(const source of ETFS){
  const d=ETF_PUBLICATION_DATA[source.isin]
  for(const performanceCurrency of ['native',...annualPerformanceCurrencies(d.performance)]){
    const e=getPresentationCopy({...source,performanceCurrency})
    for(const l of d.listings){
      const m=publication(e,l,now)
      assert(!m.blocked,e.isin+' '+m.blocked)
      check(m.long,e,l,d,m)
      if (['JE00BN7KB557', 'JE00BN7KB664'].includes(e.isin)) {
        assert.match(m.long, /le renouvellement peut réduire le rendement/)
        assert.doesNotMatch(m.long, /un contrat suivant plus cher réduit le résultat/)
      }
      if(!total++){
        const parts=m.long.split('\n\n')
        const moved=parts.slice()
        ;[moved[1],moved[2]]=[moved[2],moved[1]]
        for(const bad of [m.long.replace(parts[3],''),moved.join('\n\n'),
          m.long.replace('🏦','Autre ligne\n🏦'),m.long.replace(copy[e.isin].closing,'')])
          assert.throws(()=>check(bad,e,l,d,m),assert.AssertionError)
      }
    }
  }
}
console.log(frozen.length,'témoins historiques, 4 mutations rejetées,',total,'textes vérifiés')

import { sheetChecks } from '../src/pages/etf-sheets/checks.js'
const sampleSheet = getPresentationCopy(ETFS[0])
const sampleData = ETF_PUBLICATION_DATA[sampleSheet.isin]
const sampleDay = new Date(sampleData.checkedAt)
function inspectSheet(data) {
  const model = publication(sampleSheet,sampleSheet.listing,sampleDay,data)
  return sheetChecks(sampleSheet,sampleSheet.listing,model,sampleDay,data)
}
assert(inspectSheet({...sampleData,fee:sampleData.fee+1}).some(c=>c.blocked && c.field==='Frais'))
assert(inspectSheet({...sampleData,listings:[]}).some(c=>c.blocked && !c.date))
assert(inspectSheet({...sampleData,checkedAt:'2000-01-01'}).some(c=>c.blocked && c.date==='2000-01-01'))
assert(!inspectSheet({...sampleData,pea:undefined}).some(c=>c.field==='PEA'))
assert(!inspectSheet(sampleData).some(c=>c.blocked))
