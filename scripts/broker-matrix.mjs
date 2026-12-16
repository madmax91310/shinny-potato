// X has 11 sections different from the legacy comparison card. Never infer a
// complete section merely because one of its tariff components was collected.
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {brokerIdentities} from '../src/pages/broker-comparator/identities.js'
import {brokerDuel} from '../src/pages/broker-comparator/duelText.js'

const [input='src/data/automated-broker-tariffs.json',output='broker-matrix.json',
  today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris'}).format(new Date())] = process.argv.slice(2)
const report = JSON.parse(readFileSync(input))
const registry = report.observations ?? report
const brokers = registry.brokers
const failures = {...registry.profileCollection?.failures,...report.failures}
const ids = Object.keys(brokerIdentities)
assert.deepEqual(Object.keys(brokers).sort(),[...ids].sort())
const day = d => Date.parse(d+'T00:00:00Z')
const date = ms => new Date(ms).toISOString().slice(0,10)
const count = list => list.reduce((o,v)=>({...o,[v]:(o[v]??0)+1}),{})
const cells = [], proofs = {}, alerts = new Set(Object.keys(registry.duelFailures??{}))
for (const id of ids) {
  const b = brokers[id]
  const profile = name => 'profile.'+name
  const grid = 'grid'
  const isBd = id==='bd'
  const cto = {xtb:'duel.inactivity',bourso:'facts.opening',fortuneo:'facts.venues',tr:'fields.gardeCto',ibkr:'duel.fractions',caidf:'facts.cto',saxo:'facts.transfer',bd:'facts.plan'}[id]
  const only = (names,path) => names.split(' ').includes(id) ? path : null
  const dca = profile('dca')
  const etf = {bourso:'profile.boursomarkets',fortuneo:'fields.offerAmundi',saxo:'fields.offerAmundi',bd:dca,tr:dca}[id]
  const eu = 'facts.europe', us = isBd?'facts.us':'duel.us', fx = 'fields.change'
  const fee = id==='tr' ? 'fields.gardeCto' : id==='bourso' ? 'profile.garde' : 'fields.garde'
  const transfer = id==='tr' ? 'fields.sortantCto' : 'facts.transfer'
  const plan = {bourso:'facts.plan',bd:'facts.plan',saxo:dca}[id]
  const sections = {
    enveloppes:{CTO:cto,
      PEA:profile('pea'),PME:profile('pme'),Jeune:profile('jeune'),ouvertureCTO:only('bourso fortuneo',cto),ouverturePEA:only('ibkr tr',profile('pea')),anciensContrats:only('fortuneo',grid)},
    france:{actions:grid,places:only('bourso fortuneo saxo bd caidf',grid),canal:only('bourso fortuneo caidf bd',grid),
      PEA:grid,CTO:id==='caidf'?'facts.cto':only('bourso fortuneo tr ibkr saxo bd',grid),formule:only('bourso fortuneo ibkr saxo caidf',grid),seuils:only('bourso fortuneo caidf xtb bd',grid),
      alternatives:only('fortuneo','facts.parisPlans'),minimumCourtage:only('saxo ibkr',grid),plafond:'duel.cap',
      premierOrdre:only('fortuneo',grid),fraisAnnexes:only('tr','fields.directPrice'),spread:only('tr','facts.thirdParty')},
    europe:{pays:only('fortuneo saxo ibkr bd',eu),places:only('fortuneo saxo bd',eu),enLigne:only('fortuneo','facts.venues'),
      forfait:only('bourso',eu),taux:eu,minimum:only('fortuneo saxo ibkr bd',eu),supplément:only('fortuneo bd',eu)},
    usa:{places:only('fortuneo saxo bd',us),actionsEntières:only('ibkr',us),formule:us,alternatives:only('fortuneo','facts.usPlans'),
      minimumAchat:only('bourso',us),minimumCourtage:only('fortuneo saxo ibkr',us),fraisÉtrangers:only('fortuneo bd',us),devise:us},
    ETF:{sélection:id==='fortuneo'?'facts.selection':etf,enveloppe:only('fortuneo bd tr',etf),achat:etf,
      vente:only('bourso saxo',etf),bornes:only('fortuneo',etf),fréquence:isBd?plan:only('fortuneo',etf),
      exécution:etf,mécanisme:etf,dates:only('fortuneo saxo',etf),exclusions:only('fortuneo saxo',etf)},
    minimums:{actionsPEA:id==='bd' && b.values.buyMinimumPea!=null?grid:'duel.minimum',actionsCTO:isBd && b.values.buyMinimumCto!=null?grid:'duel.minimum',
      ETFPEA:isBd && b.values.etfMinimumPea!=null?grid:'fields.minimumOrder',ETFCTO:isBd && b.values.etfMinimumCto!=null?grid:'fields.minimumOrder',places:isBd && b.values.etfMinimumPea!=null?grid:'fields.minimumOrder',canal:isBd && b.values.etfMinimumPea!=null?grid:null},
    DCA:{service:dca,ETF:only('ibkr tr bd xtb saxo',dca),fonds:only('caidf bourso saxo',dca),virement:null,
      ordreManuel:null,fréquence:id==='bd'?plan:only('caidf bourso saxo',dca),minimum:id==='bd'?plan:only('caidf bourso',dca),
      univers:only('bourso caidf saxo tr bd',dca),enveloppe:id==='bourso'?plan:only('saxo tr bd ibkr xtb',dca),négociation:only('saxo bourso bd tr',dca),
      fraisAnnuels:'facts.planFaq',définition:only('bourso','facts.plan')},
    change:{référence:id==='caidf'?'profile.change':fx,calendrier:only('bourso fortuneo',fx),sens:only('caidf','profile.change'),
      unité:fx,commission:fx,minimum:only('ibkr',fx)},
    compte:{garde:fee,tenue:id==='fortuneo'?'duel.account':id==='ibkr'?fee:'facts.account',
      abonnement:id==='caidf'?grid:'facts.subscription',inactivité:id==='xtb'?'duel.inactivity':'facts.inactivity',
      conditions:only('caidf',grid)??only('xtb','duel.inactivity')??only('fortuneo','facts.activity')},
    transfert:{PEA:'fields.sortant',CTO:transfer,lignePEA:only('bourso fortuneo bd caidf xtb saxo','fields.sortant'),
      ligneCTO:only('bourso fortuneo saxo xtb bd',transfer),dépôt:only('bourso',transfer),cotés:only('fortuneo bd','fields.sortant'),
      nonCotés:only('fortuneo bd','fields.sortant'),nominatif:only('fortuneo','fields.sortant'),forfait:only('ibkr','fields.sortant'),
      plafondPEA:only('bourso fortuneo bd caidf xtb saxo','fields.sortant'),plafondCTO:null},
    IFU:{document:profile('ifu'),bénéficiaires:only('bd ibkr',profile('ifu')),conditions:only('tr',profile('ifu'))},
  }
  // The inventory is fixed. A reviewed clause can fill an existing gap only.
  const scoped = {}
  for(const [key,fact] of Object.entries(b.facts??{})) {
    if(!fact.covers || !fact.statement || !fact.scope || !/^[a-f0-9]{64}$/.test(fact.clauseSha256)) continue
    for(const target of fact.covers) {
      const [group,field] = target.split('.')
      assert(Object.hasOwn(sections[group],field),target)
      assert(!scoped[target],target)
      scoped[target]='facts.'+key
    }
  }
  for(const [section,schema] of Object.entries(sections)) {
    const details={}
    for(const [field,original] of Object.entries(schema)) {
      const path = scoped[section+'.'+field] ?? original
      const record = path===grid ? b : path?.split('.').reduce((obj,k)=>obj?.[k],b)
      const key = id+'.'+path
      const err = path===grid ? failures[id] : path?.startsWith('profile.') ? failures[key.replaceAll('.',':')]
        : path?.startsWith('fields.') ? failures[key.replaceAll('.',':')] ?? failures[Object.keys(failures).find(k=>k===id+':extras' && ['fields.change','fields.sortant','fields.garde'].includes(path) ||
          k===id+'_amundi' && path==='fields.offerAmundi')]
        : registry.duelFailures?.[id+'.'+path?.split('.')[1]] ?? (path==='duel.cap' && registry.duelFailures?.['*.cap'])
      const until = record?.until
      const expired = record && (day(today)-day(record.checkedAt)>7*86400000 || (until && until<today))
      let status = 'inconnu'
      if(record?.suspended) status = /conflit|concurrent/i.test(record.suspended)?'contradiction':'suspendu'
      else if(expired) status = 'expiré'
      else if(record?.checkedAt>today || record?.asOf>today || record?.start>today) status='futur'
      else if(record?.sourceUrl && Number.isFinite(day(record.checkedAt)) && record.sha256 && record.status!=='non établi') {
        status = record.status==='partiel'?'partiel':record.available===false?'non':record.available===true?'oui':'confirmé'
      }
      if(record) {
        const {fields,profile,duel,facts,...proof} = record
        const checked = day(record.checkedAt)
        proofs[key]={...proof,reviewBy:Number.isFinite(checked)?date(checked+5*86400000):null,
          expiryExclusive:Number.isFinite(checked)?date(Math.min(checked+8*86400000,until?day(until)+86400000:Infinity)):null}
        if(err || record.suspended || (day(today)-day(record.checkedAt)>=5*86400000 && !(until<today))) alerts.add(key)
      }
      const notApplicable=section==='DCA' && ['ibkr','xtb'].includes(id) && ['fréquence','minimum','négociation','fraisAnnuels','définition'].includes(field)
        && details.service.status==='non'
      details[field]={status:notApplicable?'sans objet sur PEA':status,proof:notApplicable?id+'.profile.dca':record?key:null,
        mode:notApplicable?'automatique':record?.reviewed?'manuel':record && (record.covers || path?.startsWith('duel.'))?'automatique, clause revue':record?'automatique':'sans source qualifiée',
        incident:err||undefined,reason:notApplicable?'Service exclu du PEA par la source':record?.suspended ??
          (status==='inconnu' ? record?.copy?.full ?? 'Aucune preuve qualifiée pour ce périmètre' : undefined)}
    }
    const statuses=Object.values(details).map(d=>d.status)
    const n=statuses.filter(s=>['oui','non','confirmé','sans objet sur PEA'].includes(s)).length
    cells.push({id,section,status:n===statuses.length?'complète':n?'partielle':'non établie',n,total:statuses.length,details})
  }
}
assert.equal(cells.length,88)
for (const id of ids) assert.equal(cells.filter(c=>c.id===id).reduce((s,c)=>s+c.total,0),88)
const duels=ids.flatMap(a=>ids.filter(b=>a!==b).map(b=>{
  const {text,blocks,omitted,coverage,checks}=brokerDuel([a,b],brokers,today,registry.profileCollection?.failures)
  const displayed=coverage.filter(c=>c.missing.length<2).length
  const bilateral=coverage.filter(c=>!c.missing.length).length
  const limited=bilateral<11 || cells.some(c=>[a,b].includes(c.id)&&c.status!=='complète')
  const status=blocks.length?'bloqué':limited?'partiel':'complet'
  assert.equal(coverage.length,11)
  assert.equal(displayed,coverage.filter(c=>text.split('\n').includes(c.label)).length)
  return {a,b,blocks,omitted,coverage,displayed,bilateral,status,checks,characters:text.length,copyable:!blocks.length,limited,text}
}))
assert.equal(duels.length,56)
const summary={modes:count(cells.flatMap(c=>Object.values(c.details).map(d=>d.mode))),
  incidents:cells.flatMap(c=>Object.values(c.details)).filter(d=>d.incident).length,cells:count(cells.map(c=>c.status)),fields:count(cells.flatMap(c=>Object.values(c.details).map(d=>d.status))),
  tested:duels.length,copyable:duels.filter(d=>d.copyable).length,limitedCopyable:duels.filter(d=>d.copyable&&d.limited).length,blocked:duels.filter(d=>!d.copyable).length}
const lines=['| Courtier | '+Object.keys(Object.fromEntries(cells.map(c=>[c.section,true]))).join(' | ')+' |','|---|'+ '---|'.repeat(11)]
for(const id of ids)lines.push('| '+brokerIdentities[id].nom+' | '+cells.filter(c=>c.id===id).map(c=>c.n+'/'+c.total).join(' | ')+' |')
const markdown=lines.join('\n')
writeFileSync(output,JSON.stringify({today,summary,markdown,cells,proofs,alerts:[...alerts],failures,additionalProofs:Object.fromEntries(ids.map(id=>[id,brokers[id].facts??{}])),duelFailures:registry.duelFailures,duels},null,2)+'\n')
console.log(markdown,summary)
if(process.env.GITHUB_STEP_SUMMARY) {
  writeFileSync(process.env.GITHUB_STEP_SUMMARY,'\n### Courtiers · sous-champs qualifiés ou sans objet sur PEA\n\n'+markdown+
    '\n\n'+summary.copyable+'/56 copiables. Contrôles à reprendre : '+([...alerts].join(', ')||'aucun')+'\n',{flag:'a'})
}
