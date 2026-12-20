import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {REGULATORY as R, regulatoryNumber as n, regulatoryMoney as money} from '../src/data/regulatory-data.js'
import {TERMES} from '../src/data/financial-lexicon.js'
import {getFicheLexiqueText} from '../src/pages/tweet-midi/data/ficheLexique.js'
import {BROKERS} from '../src/pages/broker-comparator/data.js'
import {buildBrokerTweet} from '../src/pages/broker-comparator/lib.js'
import {BROKER_EVIDENCE} from '../src/pages/broker-comparator/evidence.js'
import {brokerTariffCopy, BROKER_TARIFFS} from '../src/data/broker-tariffs.js'
import {DATA_CATALOG} from '../src/data/catalog.js'
const terms=Object.fromEntries(TERMES.map(t=>[t.id,t]))
// Le détail fiscal reste dans le registre commun, hors du texte d’initiation.
const tax = terms['assurance-vie'].fraisContenu
for (const key of ['avBeforeEightIncome', 'avSocial', 'avLowerIncome', 'avHigherIncome']) {
 assert(tax.includes(n(key) + '%'), key)
}
for (const key of ['avSingleAllowance', 'avCoupleAllowance', 'avPremiumThreshold']) {
 assert(tax.includes(n(key) + '€'), key)
}
const withdrawal = 3000
const gains = withdrawal * ((12000 - 10000) / 12000)
assert.equal(gains, 500)
assert.equal(withdrawal - gains, 2500)
// Estimation pour des gains soumis au taux courant, hors fractions déjà prélevées.
const socialDue = (gain, alreadyPaid) => gain * R.avSocial / 100 - alreadyPaid
assert.equal(socialDue(gains, 20), 5 * R.avSocial - 20)
assert(terms.pea.mecanismeContenu.includes(n('peaCeiling')))
assert(terms.cto.fraisContenu.includes(n('ctoTotal')) && terms.cto.fraisContenu.includes(n('dividendTotal')))
assert(getFicheLexiqueText('pea').includes(money(15000-5000*R.peaSocial/100)))
assert(getFicheLexiqueText('cto').includes(money(1300-300*R.ctoTotal/100)))
assert(getFicheLexiqueText('flat-tax').includes(money(1000-1000*R.ctoTotal/100)))
assert(getFicheLexiqueText('prelevements-sociaux').includes(money(5000*R.avSocial/100)))
assert(getFicheLexiqueText('ldds').includes(money(R.lddsCeiling*R.lddsRate/100)))
assert(getFicheLexiqueText('per').includes(n('perMinimum')))
assert(getFicheLexiqueText('per').includes(n('perMaximum')))
assert(getFicheLexiqueText('per').includes(n('perTotal')))
assert(getFicheLexiqueText('pee-perco').includes(n('peeCeiling')))
assert(getFicheLexiqueText('lmnp').includes(n('lmnpCeiling')))
assert(getFicheLexiqueText('plus-value-immobiliere').includes(n('propertySocial')))
assert(getFicheLexiqueText('rendement-locatif').includes(n('rentCeiling')))
for (const id of Object.keys(BROKER_TARIFFS)) {
 const broker=BROKERS.find(b=>b.id===id), copy=brokerTariffCopy(id)
 assert.equal(broker.frais.resume,copy.resume);assert.equal(broker.post.frais[0],copy.full)
 assert.equal(BROKER_EVIDENCE[id].frais.summary,copy.full)
 const post=buildBrokerTweet([broker,BROKERS.find(b=>b.id===(id==='tr'?'xtb':'tr'))])
 const first=post.split('🇫🇷 ')[1].split('\n\n')[2]
 const key={tr:'minimum',xtb:'threshold',fortuneo:'threshold',saxo:'minimum',caidf:'small',bd:'fee0',ibkr:'fixedMinimum',bourso:'minimum'}[id]
 assert(first.includes(BROKER_TARIFFS[id].values[key].toLocaleString('fr-FR').replaceAll('\u202f',' ')))
 if(id==='fortuneo') {
  const values=BROKER_TARIFFS[id].values;
  assert(post.includes(`jusqu’à ${values.threshold} € inclus`));
  assert(post.includes(`${String(values.rate).replace('.',',')} %`));
 }
 if(id==='tr') assert(post.includes(`${BROKER_TARIFFS[id].fields.directPrice.values.fee} € avec Direct Price`));
 const record=DATA_CATALOG.find(r=>r.id===`broker:${id}`)
 assert.equal(record.fields[0].value.description,copy.full)
}
for (const id of ['pea','cto','livret-a','ldds','assurance-vie','per','pee-perco','lmnp','rendement-locatif','plus-value-immobiliere']) {
 assert(DATA_CATALOG.find(r=>r.id===`lexicon:${id}`).fields.some(f=>f.registry==='src/data/regulatory-data.js'))
 assert(!/undefined|NaN/.test(getFicheLexiqueText(id)))
}
if (!process.argv.includes('--child')) {
 const paths=['src/data/automated-regulatory.json','src/data/automated-broker-tariffs.json']
 const originals=paths.map(p=>readFileSync(p,'utf8'))
 try {
  const regulatory=JSON.parse(originals[0]), tariffs=JSON.parse(originals[1])
  Object.assign(regulatory.sources.cto.values,{ctoIncome:15,ctoSocial:21,ctoTotal:36})
  Object.assign(regulatory.sources.social.values,{peaSocial:20})
  Object.assign(regulatory.sources.av.values,{avSocial:19})
  Object.assign(regulatory.sources.ldds.values,{lddsCeiling:13000,lddsRate:4})
  Object.assign(regulatory.sources.per.values,{perMinimum:5000,perMaximum:40000,perTotal:33})
  Object.assign(regulatory.sources.pee.values,{peeCeiling:4200,peeMultiplier:4})
  Object.assign(regulatory.sources.lmnp.values,{lmnpCeiling:85000,lmnpAllowance:45})
  Object.assign(regulatory.sources.property.values,{propertySocial:19})
  Object.assign(regulatory.sources.rent.values,{rentCeiling:16000})
  Object.assign(tariffs.brokers.fortuneo.values,{threshold:700,rate:.45})
  Object.assign(tariffs.brokers.tr.fields.directPrice.values,{fee:3,venueFee:2})
  paths.forEach((p,i)=>writeFileSync(p,JSON.stringify(i?tariffs:regulatory)))
  const test=spawnSync(process.execPath,[process.argv[1],'--child'],{encoding:'utf8'})
  assert.equal(test.status,0,test.stdout+test.stderr)
 } finally {paths.forEach((p,i)=>writeFileSync(p,originals[i]))}
}
console.log('Regulatory consumers: exact scopes, recalculated examples, changed rates/fees and shared catalogue OK')

const {pelRateFor,PEL_CHECKED_AT,PEL_GENERATIONS}=await import('../src/data/pel-rates.js')
assert.equal(pelRateFor('2027-01-01','2026-10-18'),null,'An unknown future generation cannot inherit today’s rate')
assert.equal(pelRateFor('2026-02-30','2026-10-18'),null)
assert.equal(pelRateFor('2016-07-31','2026-10-18'),1.5)
assert.equal(pelRateFor('2016-08-01','2026-10-18'),1)
assert.equal(PEL_CHECKED_AT,JSON.parse(readFileSync(new URL('../src/data/automated-regulatory.json',import.meta.url))).sources.pel.checkedAt)
