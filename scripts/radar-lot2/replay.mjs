import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {unpackRadarState} from '../lib/radar-state-codec.mjs'
import audit from '../fixtures/radar-lot1/audit.json' with {type:'json'}
import labels from './audit-labels.json' with {type:'json'}
import {qualify,emptyState,stages} from './qualifier.mjs'
import {fromDetection} from './history.mjs'
import {examples} from './examples.mjs'
import {reconstructedLicence} from './reconstruction.mjs'
import {report} from './report.mjs'

const [input,baseline,dir] = process.argv.slice(2)
function read(path,sha) {
  const b = readFileSync(path)
  assert.equal(createHash('sha256').update(b).digest('hex'),sha,'Instantané inattendu')
  return JSON.parse(b)
}
const {summary,journal} = read(baseline,'8517fe83dcd77a367173c653a08962e5787d57e5da1ee0184b163918dee5a5f1')
const events = unpackRadarState(read(input,audit.sha256)).events.sort((a,b)=>a.detectedAt.localeCompare(b.detectedAt))
assert.equal(events.length,journal.length)
const state = emptyState()
const results = events.map((e,i)=>{
  const d = journal[i]
  assert.equal(d.signalId,e.id)
  return qualify(state,fromDetection(e,d))
})

// Retrospective joins only, after all decisions. These labels never enter the reducer.
const group = (plan,id) => plan.flatMap((g,i)=>g.signals.includes(id)?[i+1]:[]).join(', ')
const watch = Object.entries(audit.watch)
const rows = results.map((r,i)=>{
  const e=events[i], d=journal[i]
  const [comparison,review]=labels[e.id]??[]
  const lag = r.published ? (Date.parse(e.detectedAt.slice(0,10))-Date.parse(r.published.slice(0,10)))/86400000 : ''
  return {
    signal:e.id,sujet:d.subjectId,version:d.version,fait:r.fact,famille:e.family,champ:e.field,
    rapprochement_prudent:r.related,preuves_connues:r.links?.join(' | '),liens_associes:r.relatedLinks?.join(' | '),
    changement:r.change,etape:r.maintenance?'Suivi technique':stages[r.stage],public:r.audience||'Public non établi',
    impact:r.impact||'Incidence non démontrée',decision:r.decision,motif:r.reason,
    origine:e.publisher||d.sourceId,preuve:r.proof,lien:r.url,empreinte:r.hash,extrait:r.extract,
    publication_document:r.published,premiere_publication_connue:r.firstPublication,
    publication_initiale_lot1:d.originalPublishedAt,premiere_observation_lot1:d.firstSeenAt,
    detection:e.detectedAt,premiere_detection:r.firstDetection,effet:r.effective,retard_jours_civils:lag,
    lot1:d.exclusion||'candidat',actif:!d.silent,ancien_groupe:group(summary.previous,e.id),
    groupe_lot1:group(summary.filtered,e.id),ancien_envoi_rapproche:[...audit.sentTechnical,...audit.sentOther].includes(e.id),
    dossier_audit:watch.find(([,ids])=>ids.includes(e.id))?.[0],rapprochement:comparison,revue:review,
    acces_FR:r.france===true?'établi':r.france===false?'non':'inconnu',
    urgence_editoriale:r.urgency,maintenance:r.maintenance,alerte:r.message,livraison:false
  }
})
const active=rows.filter(r=>r.actif)
const counts = list=>Object.fromEntries(['Archiver','Vérifier','Veille','Alerte théorique'].map(k=>[k,list.filter(r=>r.decision===k).length]))
const totals={ancien:summary.previous.length,lot1:summary.filtered.length,total:counts(rows),actifs:counts(active),
  candidats:active.length,sansDate:active.filter(r=>!r.publication_document).length,
  moneyvox:active.filter(r=>r.lien?.includes('www.moneyvox.fr/')).length,
  rapprochements:active.filter(r=>r.rapprochement).length,horsLigne:active.filter(r=>r.revue==='hors ligne').length,
  dossiers:new Set(rows.map(r=>r.dossier_audit).filter(Boolean)).size}
assert.deepEqual([totals.candidats,totals.sansDate,totals.moneyvox,totals.rapprochements,totals.horsLigne,totals.dossiers],[140,25,73,35,8,20])
assert.ok(rows.filter(r=>audit.sentTechnical.includes(r.signal)).every(r=>r.decision==='Archiver'))
const quote=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"'
const save=(name,body)=>writeFileSync(join(dir,name),body)
const csv=(name,list)=>save(name,'\uFEFF'+[Object.keys(list[0]),...list.map(row=>Object.values(row))].map(record=>record.map(quote).join(';')).join('\r\n')+'\r\n')
mkdirSync(dir,{recursive:true})
csv('decisions.csv',rows)
csv('candidats.csv',active)
csv('audit.csv',rows.filter(r=>r.dossier_audit))
csv('rapprochements.csv',active.filter(r=>r.rapprochement))
save('bilan.json',JSON.stringify(totals,null,2))
save('mobile.html',report(rows,totals,examples.map(c=>qualify(emptyState(),c)),reconstructedLicence()))
console.log(totals)
