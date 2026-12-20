import { renderPresentationImage } from '../src/pages/presentation-shared/imageExport.js'
import assert from 'node:assert/strict'
import { HOME_TOOLS, WEEKLY_ORDER } from '../src/tools.js'
import { CLOSED_INSURANCE, INSURANCE, ARCHIVED_INSURANCE } from '../src/data/insurance.js'
import { buildTweet } from '../src/pages/insurance-presentation/lib.js'
import { presentationImageModel, presentationCardModel, presentationReliefModel } from '../src/pages/presentation-shared/image-model.js'
import { searchData } from '../src/data/catalog.js'
assert.equal(INSURANCE.length + CLOSED_INSURANCE.length, 6)
assert.deepEqual(CLOSED_INSURANCE.map(row => row.id), ['linxea-zen'])
assert.equal(ARCHIVED_INSURANCE.length, 1)
assert(!INSURANCE.some(r => r.id === 'linxea-avenir-2'))
assert(HOME_TOOLS.some(tool => tool.to === '/presentations'))
assert(WEEKLY_ORDER.includes('/presentations'))
for (const record of INSURANCE) {
  const text = buildTweet(record)
  assert(!/undefined|NaN|Infinity/.test(text))
  assert(text.includes(record.name) && text.includes(record.insurer))
  assert(text.includes('hors bonus liés aux offres commerciales'))
  assert(text.includes('risque de perte en capital'))
  assert(text.length < 1700, record.id)
  assert(searchData(record.name, 'insurance').some(row => row.id === `insurance:${record.id}`))
  const changed = structuredClone(record)
  changed.fees.units = 0.77
  changed.euroFunds[0].years.at(-1).return = 3.88
  changed.euroFunds[0].guarantee = 96
  changed.euroFunds[0].maxAllocation = 80
  const updated = buildTweet(changed)
  assert(updated.includes('0,77 %/an') && updated.includes('3,88 %') && updated.includes('Garantie annuelle : 96 %') && updated.includes('Jusqu’à 80 %'))
}
const spirit = buildTweet(INSURANCE.find(row => row.id === 'linxea-spirit-2'))
const avenir = buildTweet(ARCHIVED_INSURANCE.find(row => row.id === 'linxea-avenir-2'))
assert(spirit.includes('0,06 % par opération') && spirit.includes('3,26 %'))
assert(avenir.includes('0,1 % par opération') && avenir.includes('Au moins 30 %'))
console.log('Insurance: shared records, changed fees/returns/conditions and contract catalogue OK.')

const vie=INSURANCE.find(row => row.id === 'linxea-vie')
assert(!buildTweet(vie).includes('2023 :'))
const eurossima=[...vie.euroFunds, ...(vie.archivedEuroFunds??[])].find(fund => fund.name === 'Eurossima')
assert.equal(eurossima.guarantee, 99.25)
if(vie.eurossimaClosure){
  const vertessima=vie.euroFunds.find(fund=>fund.name==='Vertessima')
  assert.equal(vertessima.guarantee,99.25)
  assert(buildTweet(vie).includes('Vertessima'))
  assert(!buildTweet(vie).includes('Eurossima'))
}else{
  assert(buildTweet(vie).includes('31/12/2026') && buildTweet(vie).includes('Plafond annuel fixé par l’assureur'))
}
assert(!buildTweet(vie).includes('Minimum annuel calculé'))
const missingGuarantee = structuredClone(vie)
missingGuarantee.euroFunds.find(fund => fund.name === 'Netissima').guarantee = null
// An unknown guarantee is omitted from the tweet; the UI keeps the reserve (fundGuarantee).
const guaranteeLines = text => text.split('\n').filter(line => line.startsWith('Garantie annuelle')).length
assert(!buildTweet(missingGuarantee).includes('à vérifier') && guaranteeLines(buildTweet(missingGuarantee)) === guaranteeLines(buildTweet(vie)) - 1)
// Final tweets state established facts only: no 'à confirmer' / 'à vérifier' / 'non chiffré' reserve.
for (const record of [...INSURANCE, ...ARCHIVED_INSURANCE]) assert(!/à confirmer|à vérifier|pas chiffrée|indisponible/.test(buildTweet(record)), `${record.id}: reserve wording in tweet`)
const zen=CLOSED_INSURANCE.find(row => row.id === 'linxea-zen')
const fixture = buildTweet({...INSURANCE.find(row => row.id === 'linxea-spirit-2'), euroFunds:zen.euroFunds})
assert(fixture.includes('2 % de pénalité') && fixture.includes('rachat total'))
assert(searchData(zen.name, 'insurance').some(row => row.id === 'insurance:linxea-zen' && row.name.includes('fermé')))

const lucya=INSURANCE.find(row => row.id === 'lucya-cardif')
assert(buildTweet(lucya).includes('Au plus un tiers'))
assert(buildTweet(lucya).includes('Jusqu’à 100 %') && buildTweet(lucya).includes('limitation conditionnelle'))
assert.equal(lucya.euroFunds[0].allocationEvidence.status,'published')
assert(buildTweet(lucya).includes('Adhésion : 10 €'))
const placement=INSURANCE.find(row => row.id === 'placement-direct-vie')
assert(buildTweet(placement).includes('1,9 à 3,45 %'))
assert(buildTweet(placement).includes('selon la part d’unités de compte et l’encours'))
assert(buildTweet(placement).includes('0,8 %/an'))

assert(buildTweet(placement).includes('Garantie annuelle : 99,4 %'))
assert(!buildTweet(placement).includes('plancher décès'))
assert(buildTweet(placement).includes('options de gestion ont des frais supplémentaires'))
assert(!buildTweet(placement).includes('allocation opportunités'))
const { fundAllocation, fundOperations, fundCeiling } = await import('../src/pages/insurance-presentation/lib.js')
const datedAccess = vie.euroFunds.find(f => f.name === 'Netissima')
assert(fundAllocation(datedAccess, '2026-12-31').includes('100 %'))
assert(fundAllocation(datedAccess, '2027-01-01').includes('échues le 31/12/2026'))
assert.equal(fundOperations(datedAccess, '2027-01-01'), '')
assert.equal(fundCeiling(datedAccess, '2027-01-01'), '')
assert(fundCeiling({ceiling:null}).includes('reste à confirmer'))
assert.equal(fundCeiling({ceiling:5000000}), '')
assert(fundCeiling({ceiling:null,ceilingEvidence:{status:'unlimited'}}).includes('Sans limite de montant'))
assert(fundCeiling({ceiling:null,ceilingEvidence:{status:'not-published'}}).includes('reste à confirmer'))
assert(buildTweet(lucya).includes('limitation conditionnelle à 30 %'))
assert(fundOperations({...datedAccess, accessValidUntil:'2027-12-31'}, '2027-01-01').includes('sans quota'))
const waiting = structuredClone(placement)
waiting.euroFunds[0].publication = {latestPublishedYear:2025,expectedYear:2026,awaitingPublication:true}
assert(buildTweet(waiting).includes('Les chiffres 2026 restent en attente'))
assert(!buildTweet(waiting).includes('2026 :'))
const netissima=vie.euroFunds.find(f=>f.name==='Netissima')
assert(fundCeiling(netissima,'2026-12-31').includes('jusqu’au 31/12/2026'))
assert.equal(fundCeiling(netissima,'2027-01-01'),'')
assert(fundCeiling(eurossima).match(/entre 0 et 50\s*000 €/))
assert(fundCeiling(eurossima).includes('montant applicable à ton contrat reste à confirmer'))
const firstPublication=structuredClone(vie)
firstPublication.euroFunds[1]={...firstPublication.euroFunds[1],name:'Vertessima',years:[],publication:{latestPublishedYear:null,expectedYear:2026,awaitingPublication:true}}
const awaitingText=buildTweet(firstPublication)
assert(awaitingText.includes('Rendement annuel 2026 en attente de publication.'))
assert(!awaitingText.includes('2026 →')&&!awaitingText.includes('null'))
assert.equal(presentationImageModel(firstPublication,'insurance').sections.find(s=>s.title==='Vertessima').annual,undefined)
assert(!presentationCardModel(firstPublication,'insurance').cards[1].rows.some(r=>r.label.includes('Vertessima')))
assert(!presentationReliefModel(firstPublication,'insurance').highlights.some(r=>r.label.includes('Vertessima')))
const rendement=ARCHIVED_INSURANCE.find(r=>r.id==='linxea-avenir-2').euroFunds.find(f=>f.name==='Suravenir Rendement 2')
assert(fundCeiling(rendement).includes('au moins 30 % en unités de compte'))

assert(!INSURANCE.some(row => row.id === 'linxea-zen'))
for (const record of [
  {...zen},
  {...zen, id:undefined, sourceUrl:undefined, name:' LINXEA  Zen '},
  {...zen, id:'legacy', name:'Ancien libellé', sourceUrl:zen.sourceUrl+'?archive=1'},
]) {
  for (const kind of ['insurance', undefined]) {
    for (const render of [buildTweet, presentationImageModel, presentationCardModel, presentationReliefModel]) {
      assert.throws(() => render(record, kind), /souscription/)
    }
    await assert.rejects(renderPresentationImage(record, kind), /souscription/)
  }
}
