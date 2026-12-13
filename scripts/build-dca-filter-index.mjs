// Keep the full editorial sheets and performance data out of the DCA browser bundle.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ETFS } from '../src/data/etf-cards.js'
import { INSTRUMENTS_BY_ISIN } from '../src/data/instruments.js'
import { ASSETS } from '../src/data/portfolio-assets.js'
import catalog from '../src/pages/dca-profiles/catalog.json' with {type:'json'}

export function buildFilterIndex(){
  const themes = new Set(['Sectoriels classiques','Thématiques émergentes','Spatial'])
  const property = new Set(ASSETS.filter(a=>a.cat==='immobilier').map(a=>a.isin))
  const sheets = new Map(ETFS.map(e=>[e.isin,e]))
  const index = {}
  for(const {isin,kind} of Object.values(catalog)){
    if(kind==='equity') continue
    const sheet = sheets.get(isin)
    const type = INSTRUMENTS_BY_ISIN[isin]?.instrumentType ?? sheet?.instrumentType
    if(!sheet && !type) throw Error(`Instrument à qualifier pour les filtres DCA : ${isin}`)
    if(['ETC','ETP','ETN'].includes(type)) index[isin]='etc'
    else if(kind==='etf' && (themes.has(sheet?.category)||property.has(isin))) index[isin]='thematic'
  }
  return Object.fromEntries(Object.entries(index).sort(([a],[b])=>a.localeCompare(b)))
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  writeFileSync(new URL('../src/pages/dca-profiles/filter-index.json',import.meta.url),JSON.stringify(buildFilterIndex(),null,2)+'\n')
}
