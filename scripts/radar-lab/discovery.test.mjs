import assert from 'node:assert/strict'
import {listing,discover,incidents,queue,enqueue,batch,trace,stats} from './discovery.mjs'
// Métadonnées publiques minimales du 13 décembre, sans corps d'article
const direct='https://groupe.boursedirect.fr/actualites/actualites/pret-de-titres-bourse-direct-etend-son-service-aux-pea-20261012'
const item=(link,date)=>'<rss><item><link>'+link+'</link><pubDate>'+date+'</pubDate></item></rss>'
const page=listing('direct',item(direct,'Mon, 12 Oct 2026 09:00:00 +0000'))
assert.equal(page[0].published,'2026-10-12T09:00:00.000Z')
assert.equal(discover([page,page]).length,1)
assert.equal(discover([page],[direct+'?utm_source=abc']).length,0)
assert.equal(listing('ecb',item('https://www.ecb.europa.eu//press/inter/date/2026/html/ecb.in261209~58445ec832.en.html','Thu, 10 Dec 2026 08:00:00 +0100'))[0].published,'2026-12-10T07:00:00.000Z')
assert.throws(()=>listing('direct',''))
const status=countries=>'<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{widgetData:{
  'system-status-widget':[{key:'CARD_PAYMENTS',events:[{type:'Incident',status:'RESOLVED',identifiedAt:1793200325379,affectedCountries:countries}]}]
}}}})+'</script>'
assert.equal(incidents(status(['FR']))[0].stage,'resolved')
assert.equal(incidents(status(['FR']))[0].resolvedAt,null)
assert.deepEqual(incidents(status(['GB'])),[])
assert.throws(()=>incidents(''))
assert.equal(trace({published:null,discovered:'2026-10-25T05:55:01Z'}).delays.discovered,null)

// Même trafic artificiel dans les deux files. Un document par hôte et par tour.
const rows=Array.from({length:60},(_,i)=>({url:'https://s'+(i%12)+'.invalid/'+i,sensitive:i>=48}))
function simulate(priority) {
  const q=queue(),times=[[],[]]
  const at=i=>new Date(Date.UTC(2026,9,12,8,i*15)).toISOString()
  enqueue(q,[...rows,...rows].map(r=>({...r,sensitive:priority&&r.sensitive})),at(0))
  assert.equal(q.pending.length,60)
  for(let i=0;i<20;i++) {
    const picked=batch(q,at(i),{capacity:6})
    assert.equal(new Set(picked.map(r=>new URL(r.url).host)).size,picked.length)
    for(const r of picked) times[Number(+new URL(r.url).pathname.slice(1)>=48)].push(i*15)
  }
  assert.equal(q.pending.length,0)
  return times.map(stats)
}
const fifo=simulate(false),priority=simulate(true)
assert.ok(priority[1].p95<fifo[1].p95)
console.log({fifo,priority})
const q=queue()
enqueue(q,rows,'2026-10-12T00:00Z')
q.backoff['s0.invalid']='2026-10-12T01:00Z'
const resumed=batch(structuredClone(q),'2026-10-12T00:15Z',{recovering:true})
assert.equal(resumed.length,3)
assert.ok(resumed.every(r=>!r.url.includes('s0.')))
import {boursoDay,evidenceIdentity} from './discovery.mjs'
const html='<h1>Résultats</h1><div class="news-detail__metas"><div class="item__date"><i></i>29 oct. 2026</div>'
assert.equal(boursoDay(html).published,'2026-10-29')
assert.equal(boursoDay(html,'2026-09-29').published,null)
assert.equal(boursoDay('fin septembre 2026').published,null)
const identity=(slug,scope)=>evidenceIdentity('https://www.moneyvox.fr/banque-en-ligne/actualites/111114/'+slug,scope,'incident')
assert.deepEqual(identity('a','groupe'),identity('b','groupe'))
assert.notEqual(identity('a','groupe').version,identity('b','Fortuneo').version)
import {newsroom,articleTime,cycle} from './discovery.mjs'
const link='/fr-FR/news/revolut_receives_french_banking_licence/'
assert.equal(newsroom('<a href="'+link+'">')[0].url,'https://www.revolut.com'+link)
assert.equal(articleTime('{"datePublished":"2026-08-10T08:00:00.000Z"}'),'2026-08-10T08:00:00.000Z')
assert.equal(articleTime(''),null)
const initial=queue()
assert.throws(()=>cycle(initial,page,'2026-10-12T10:00Z',()=>null))
assert.deepEqual(initial,queue())
const first=cycle(initial,page,'2026-10-12T10:00Z',()=>({ok:false,retryAfter:3600}))
const pause=cycle(first.next,page,'2026-10-12T10:15Z',()=>assert.fail())
const done=cycle(pause.next,page,'2026-10-12T11:00Z',()=>({ok:true}))
assert.equal(done.results.length,1)
assert.equal(done.next.pending.length,0)
assert.equal(cycle(done.next,page,'2026-10-12T12:00Z',()=>assert.fail()).results.length,0)
