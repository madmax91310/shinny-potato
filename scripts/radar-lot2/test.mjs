import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {frozenDocument,reconstructedLicence} from './reconstruction.mjs'
import {emptyState,qualify} from './qualifier.mjs'
import {fromDetection} from './history.mjs'
import {document,examples} from './examples.mjs'

const run = (c,s=emptyState()) => qualify(s,c)
const expect = (c,want,s) => {
  const r=run(c,s)
  assert.equal(r.decision,want,r.reason+' / '+JSON.stringify(c))
  assert.equal(Boolean(r.message),want==='Alerte théorique')
  return r
}
const alert='Alerte théorique', verify='Vérifier', quiet='Veille', archive='Archiver'
for (const c of examples) {
  const state=emptyState()
  const first=expect(c,alert,state)
  assert.ok(first.message.includes(c.url) && first.message.includes(c.impact))
  const restart=JSON.parse(JSON.stringify(state))
  expect({...c,url:c.url+'?utm_source=reprint',change:'Autre titre'},archive,restart)
  assert.equal(expect({...c,url:c.url+'/confirmation'},archive,restart).links.length,2)
  assert.equal(first.links.length,1)
  assert.throws(()=>run({...c,detected:'2020-01-01'},restart),/chronologie/)
}
for (const [changes,want] of [
  [{effective:'2026-10-13'},verify],[{stage:'project'},quiet],[{stage:'vote'},quiet],[{stage:'rumor'},verify],
  [{stage:'effective',effective:'2027-01-01'},verify],[{stage:'enacted'},alert],
  [{block:'backfill'},archive],[{block:'migration'},archive],[{block:'wording-only'},archive],
  [{block:'pending',maintenance:true},archive],[{promotion:true},archive],
  [{maintenance:true,change:'VL expirée'},archive],[{maintenance:true,change:'Pondération'},archive],
  [{block:'coverage'},archive],[{conflict:true},verify],[{published:null},verify],
  [{published:'2026-02-31'},verify],[{published:'2026-10-12T12:00Z'},verify],
  [{published:'2026-10-12'},quiet],[{published:'2024-01-01T10:00Z'},quiet],
  [{france:null},verify],[{france:false},archive],[{etf:true,different:false},verify],
  [{substantial:false},quiet],[{impact:''},verify],[{primary:false},verify],
  [{url:'https://demo@other.invalid/pea'},verify],[{url:'javascript:void(0)'},verify],[{costOfWaiting:''},quiet],[{deadline:'2026-10-12T08:01Z'},quiet]
]) expect(document(changes),want)

const issue=emptyState()
const outage=document({fact:'Banque démo / cartes / incident 12 octobre',stage:'active',material:'bloqué',
  change:'Les paiements par carte sont indisponibles.',impact:'Des achats sont refusés.',
  costOfWaiting:'Prévenir les clients avant leur prochain passage en caisse.'})
expect(outage,alert,issue)
const later={published:'2026-10-12T10:00Z',detected:'2026-10-12T10:02Z'}
expect({...outage,...later,stage:'resolved',material:'rétabli',change:'Paiements rétablis.'},quiet,issue)
expect({...outage,...later,material:'interrompu'},archive,issue)
const stages=emptyState()
const rumor=document({stage:'rumor',primary:false,press:true})
expect(rumor,verify,stages)
expect(document({...later,stage:'denial',material:'démenti',change:'La banque dément l’ouverture du PEA.'}),alert,stages)
expect(document({...later}),archive,stages)
const correction=emptyState()
expect(examples[1],alert,correction)
const rectified=document({...later,fact:examples[1].fact,material:'0.10 → 0.20',stage:'correction',
  change:'Rectificatif officiel du tarif, 0,20 %.',impact:'Surcoût rectifié à 10 € pour 10 000 €.',
  costOfWaiting:'Éviter la diffusion du tarif erroné.'})
expect(rectified,alert,correction)
expect(rectified,archive,correction)
expect({...rectified,published:'2026-10-11',material:'0.11'},verify,correction)
const evidence=emptyState()
expect(document({primary:false,press:true,url:'https://presse.example.invalid/actu'}),verify,evidence)
const official=expect(document({...later,confirmation:true}),alert,evidence)
assert.equal(official.links.length,2)
assert.equal(official.firstPublication,examples[0].published)
expect(document({...later,confirmation:true}),archive,evidence)
const stagesLaw=emptyState()
for (const [stage,want] of [['project',quiet],['vote',quiet],['enacted',alert],['effective',alert]]) {
  expect(document({stage,change:'Réforme fiscale fictive',fact:'Fiscalité / article 1'}),want,stagesLaw)
}

// Run a positive and a forged assertion through the same detection adapter as the corpus.
for (const c of examples) {
  const host=new URL(c.url).hostname
  const e={title:c.change,sourceUrl:c.url,field:'announcement',detectedAt:c.detected,evidenceLevel:'official',
    evidence:{excerpt:c.extract,sourceHash:c.hash,confirmedFact:{...c,digest:c.hash,issuerHost:host}}}
  const d={subjectId:c.fact,version:c.material,sourceId:host,publishedAt:c.published,effectiveAt:c.effective}
  const authorized=new Map([[host,new Set([c.fact])]])
  expect(fromDetection(e,d,authorized),alert)
  assert.notEqual(run(fromDetection(e,d)).decision,alert)
  expect(fromDetection(e,{...d,category:'incident',exclusion:'pending'},authorized),archive)
  e.evidence.confirmedFact.digest='wrong'
  assert.notEqual(run(fromDetection(e,d,authorized)).decision,alert)
}

// Existing public document extracts, offline. Discovery timestamps are not publication dates.
assert.equal(reconstructedLicence().decision,alert)
for (const name of ['pea','revolut','bourso']) {
  const {item,result,row}=frozenDocument(name)
  assert.equal(result.publishedAt,item.publishedAt)
  if (item.case==='revolut' || item.case==='bourso') {
    const normalized = fromDetection({...result,title:row.title,sourceUrl:row.url,detectedAt:item.publishedAt+'T10:00Z'},
      {publishedAt:item.publishedAt,sourceId:new URL(row.url).hostname,subjectId:item.source,version:'1'})
    expect(normalized,item.case==='revolut'?alert:quiet)
    expect({...normalized,detected:'2026-10-25T18:17Z'},quiet)
    if (item.case==='revolut') expect({...normalized,detected:'2026-08-10T22:01Z'},quiet)
  }
  if (item.case==='pea') {
    // Counterfactual timing, not a historical detection or simulated approval.
    const normalized = fromDetection({...result,title:row.title,sourceUrl:row.url,detectedAt:'2026-10-12T17:00Z'},
      {publishedAt:item.publishedAt,sourceId:new URL(row.url).hostname,subjectId:'loan',version:'pea'})
    expect(normalized,quiet)
    expect({...normalized,block:'backfill'},archive)
  }
  expect(document({published:result.publishedAt,block:'backfill',url:row.url}),archive)
}
const {gunzipSync}=await import('node:zlib')
const {createHash}=await import('node:crypto')
const path='../fixtures/broker-tariffs/fortuneo-amundi-page-data-20261029'
const receipt=JSON.parse(readFileSync(new URL(path+'-receipt.json',import.meta.url)))
const body=gunzipSync(readFileSync(new URL(path+'.json.gz',import.meta.url)))
assert.equal(createHash('sha256').update(body).digest('hex'),receipt.sha256)
assert.match(body.toString(),/amundi/i)
expect(document({url:receipt.url,hash:receipt.sha256,extract:body.toString().slice(0,160),
  change:'Page de courtage',published:null,block:'coverage'}),archive)
console.log('Lot 2 hors ligne — décisions, versions, reprises, documents et preuves vérifiés.')
