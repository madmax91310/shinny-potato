// Isolated end-to-end replay, no network calls or writes to the shared registry.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {BROKER_TARIFFS} from '../src/data/broker-tariffs.js'
import {brokerDuel} from '../src/pages/broker-comparator/duelText.js'

const samples = JSON.parse(execFileSync('python3',['-c',`
import copy, json
from test_broker_tariff_facts import sample,DAY
from broker_document_sources import SourceDocument
from broker_tariff_facts import digest,renew_facts
doc,grid=sample('saxo','transfer')
other,_=sample('saxo','inactivity')
records={'saxo':grid}
snapshots=[]
for text in [doc,doc,doc.replace('50 € par ligne','55 € par ligne'),'Clause retirée',doc]:
    raw=SourceDocument(text+'\\n'+other,doc.source_url)
    grid['sha256']=digest(raw)
    renew_facts(records,DAY,lambda url:raw,{'saxo':doc.source_url},['saxo'])
    snapshots.append(copy.deepcopy(grid['facts']))
print(json.dumps(snapshots))
`],{cwd:'scripts',encoding:'utf8'}))
assert.deepEqual(samples[0],samples[1])
const grid=structuredClone(BROKER_TARIFFS)
const date='2026-12-16'
for(const id of ['saxo','bourso']) {
  const b=grid[id]
  for(const entry of [b,...Object.values(b.fields),...Object.values(b.duel),...Object.values(b.profile)]) {
    entry.checkedAt=date
    if(entry.asOf>date) entry.asOf=null
  }
  b.fields.sortant.values={perLine:15,maximum:150}
}
const posts=samples.map(facts=>{
  grid.saxo.facts=facts
  return brokerDuel(['saxo','bourso'],grid,date).text
})
assert.match(posts[0],/CTO : 50 € par ligne/)
assert.equal(posts[0],posts[1])
assert.equal(posts[2],posts[0].replace('CTO : 50 € par ligne','CTO : 55 € par ligne'))
assert.doesNotMatch(posts[3],/CTO : (50|55) € par ligne/)
assert.equal(posts[4],posts[0])
assert.equal(samples[2].inactivity.values.fee,samples[0].inactivity.values.fee)
console.log('Saxo : source → preuve → texte, deux passages identiques, tarif modifié, retrait et rétablissement vérifiés.')
