import {readFileSync} from 'node:fs'
import {CONSUMER_SOURCES,parseConsumer} from '../lib/radar-consumer.mjs'
import {emptyState,qualify} from './qualifier.mjs'
import {fromDetection} from './history.mjs'

const read = file=>readFileSync(new URL('../fixtures/radar-consumer/'+file,import.meta.url),'utf8')
export function frozenDocument(name) {
  const item=JSON.parse(read('manifest.json')).find(x=>x.case===name)
  const listing=JSON.parse(read(name+'-listing.json'))
  const source=CONSUMER_SOURCES.find(s=>s.id===listing.source)
  const row=listing.rows.find(r=>r.url===item.url)
  const result=parseConsumer(read(name+'.html'),source,row.url,new Date(item.checkedAt+'T18:17Z'),row)
  return {item,result,row}
}
export function reconstructedLicence() {
  const {item,result,row}=frozenDocument('revolut')
  return qualify(emptyState(),fromDetection({
    ...result,title:row.title,sourceUrl:row.url,detectedAt:item.publishedAt+'T10:00Z'
  },{publishedAt:result.publishedAt,sourceId:new URL(row.url).hostname,subjectId:item.source,version:'1'}))
}
