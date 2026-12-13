import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { SHEETS } from '../src/pages/factsheet-tweets/data.js'
import { getIndexConcentration } from '../src/data/index-company-compositions.js'
import { factsheetVariants, factsheetInVariant, factsheetCurrencies, factsheetInCurrency, factsheetCurrency } from '../src/pages/factsheet-tweets/performanceCurrency.js'
import { buildFactsheetTweet } from '../src/pages/factsheet-tweets/lib.js'
import assert from 'node:assert/strict'

// Run after check-coulisses. Only read actual downloads and clipboard captures.
const dir = 'test-artifacts/coulisses'
const images = {}, records = [], comparisons = []
const html = (title, body) => `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
*{box-sizing:border-box}body{color:#30152b;background:#fffbf2;font:16px/1.5 system-ui;margin:auto;max-width:1250px;padding:2vw}h1{font-size:clamp(28px,4vw,48px);letter-spacing:-.04em;margin:0}header{font-weight:bold;letter-spacing:.11em;color:#774263}nav{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0}
select,button,a{font:inherit;font-weight:600;cursor:pointer;color:inherit}select,button,nav a{border:0;border-radius:12px;padding:11px 15px;max-width:100%;background:#e8ddfb;text-decoration:none}button,nav a{background:#31162e;color:white}
main,section{display:grid;grid-template-columns:1fr 1fr;gap:18px}article,figure{min-width:0;margin:0}img{width:100%;height:auto;display:block}figure{background:white;border:1px solid #ebe4de;border-radius:12px;overflow:hidden}figcaption{text-align:center;background:#ffdbc3;font-weight:bold;padding:10px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;background:white;margin:0;padding:24px;border-radius:16px;max-height:80vh;overflow:auto}summary{cursor:pointer}details a{display:block;overflow-wrap:anywhere}small{font-size:14px}section{margin-bottom:40px}@media(max-width:750px){main,section{grid-template-columns:100%}pre{max-height:none;padding:15px}select{width:100%}}
</style><header>ÉPARGNANT LIBRE</header><h1>${title}</h1>${body}</html>`
for (const base of SHEETS.filter(s => !s.compositionOnly)) {
  const concentration = getIndexConcentration(base.id)
  for (const variant of ['native',...factsheetVariants(base)]) {
    const original = factsheetInVariant(base,variant)
    for (const currency of ['native',...factsheetCurrencies(original)]) {
      const s = factsheetInCurrency(original,currency)
      const key = [s.id,variant,currency].join('_')
      const bytes = readFileSync(`${dir}/${key}.png`)
      const digest = createHash('sha256').update(bytes).digest('hex')
      images[digest] ??= bytes.toString('base64')
      const text = readFileSync(`${dir}/${key}.txt`,'utf8')
      assert.equal(text, buildFactsheetTweet(s,concentration),key)
      const sources = [...s.source]
      if (text.includes('toutes catégories d’actions regroupées')) sources.push({label:concentration.sourceLabel,url:concentration.sourceUrl})
      records.push({key,id:s.id,name:s.index,variant,currency,unit:factsheetCurrency(s),date:s.performance.date,snapshot:s.snapshot,digest,text,sources})
      const before = `${process.argv[2]}/${base.id}.png`
      if (variant === 'native' && currency === 'native' && existsSync(before)) {
        comparisons.push(`<h2>${s.index} · ${factsheetCurrency(s)}</h2><section><figure><figcaption>Avant · master</figcaption><img loading="lazy" src="data:image/png;base64,${readFileSync(before,'base64')}"></figure><figure><figcaption>Après · version A</figcaption><img loading="lazy" src="data:image/png;base64,${images[digest]}"></figure></section>`)
      }
    }
  }
}
const previousWorld = `${process.argv[2]}/world-EUR.png`
if (comparisons.length) {
  comparisons.sort((a,b) => Number(b.includes('MSCI World ·')) - Number(a.includes('MSCI World ·')))
  if (existsSync(previousWorld)) {
    const world = records.find(r => r.key === 'world_native_EUR')
    comparisons.unshift(`<h2>MSCI World · EUR</h2><section>
      <figure><figcaption>Première proposition</figcaption><img src="data:image/png;base64,${readFileSync(previousWorld, 'base64')}"></figure>
      <figure><figcaption>Après réception de la maquette A</figcaption><img src="data:image/png;base64,${images[world.digest]}"></figure>
      </section>`)
  }
  writeFileSync(dir+'/comparatif.html',html('Avant et après',`<p>Chaque paire présente les exports réels à données et options identiques. La version révisée suit la maquette A fournie pour le MSCI World.</p>${comparisons.join('')}`))
}
const count = new Set(records.map(r=>r.id)).size
writeFileSync(dir+'/galerie.html',html('Coulisses des indices',`
<p>${count} fiches · ${records.length} combinaisons testées · ${Object.keys(images).length} PNG distincts. Certaines options reprennent la devise ou les dividendes d’origine.</p>
<nav><select id="subject" aria-label="Indice"></select><select id="choice" aria-label="Variante"></select></nav>
<main><article><img id="picture" alt="Fiche de l’indice"><nav><a id="save">Télécharger le PNG</a><button id="copy">Copier le tweet</button></nav>
<small id="dates"></small><details><summary>Sources et empreinte SHA-256</summary><div id="sources"></div></details></article>
<article><pre id="tweet"></pre></article></main>
<script>
const rows=${JSON.stringify(records).replaceAll('<','\\u003c')}, images=${JSON.stringify(images)}
const el=id=>document.getElementById(id), subject=el('subject'), choice=el('choice')
for(const [id,name] of [...new Map(rows.map(r=>[r.id,r.name]))].sort((a,b)=>a[1].localeCompare(b[1],'fr')))subject.add(new Option(name,id))
function show(){
  const r=rows.find(x=>x.key===choice.value)
  el('save').href=el('picture').src='data:image/png;base64,'+images[r.digest]
  el('save').download=r.key+'.png'
  el('picture').alt=r.name+' · '+r.unit
  el('tweet').textContent=r.text
  el('tweet').scrollTop=0
  el('copy').textContent='Copier le tweet'
  el('dates').textContent='Composition au '+r.snapshot+' · Performances au '+r.date
  el('sources').textContent=''
  for(const s of r.sources){const a=document.createElement('a');a.textContent=s.label;a.href=s.url;a.target='_blank';a.rel='noopener';el('sources').append(a)}
  el('sources').append(r.digest)
}
function select(){
  choice.replaceChildren()
  for(const r of rows.filter(x=>x.id===subject.value))choice.add(new Option((r.currency==='native'?'Origine ('+r.unit+')':r.unit)+' · '+({native:'Convention d’origine',NETR:'Dividendes nets',GRTR:'Dividendes bruts'})[r.variant],r.key))
  if(subject.value==='world')choice.value='world_native_EUR'
  show()
}
subject.onchange=select;choice.onchange=show;subject.value='world';select()
el('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('tweet').textContent);el('copy').textContent='Copié'}
  catch{getSelection().selectAllChildren(el('tweet'));el('copy').textContent=document.execCommand('copy')?'Copié':'Texte sélectionné'}
}
</script>`))
console.log(count,records.length,Object.keys(images).length,comparisons.length)
