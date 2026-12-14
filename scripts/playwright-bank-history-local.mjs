import assert from 'node:assert/strict'
import {staticBrowser,staticBase} from './static-browser.mjs'
import { LAST_PUBLICATION_KEY } from '../src/pages/tweet-bank/storage.js'

const row = {status:'100000000000000001',date:'2025-03-31',time:'12:00:00',likes:0,reposts:0,
  category:'Engagement & débat',topic:'Budget',subtopic:'Courses',format:'Débat',text:'Fiction A\n\nUne question ?',reason:'Relecture',targets:[],action:'add'}
const file = {name:'fiction.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
  schema:'local-x-1',items:[row,{...row,status:'100000000000000002',likes:10,text:'Fiction B'}]
}))}
for (const width of [375,390,1366]) {
  const {browser,page,context}=await staticBrowser(width)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try {
    await context.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.exact=t}}}))
    await page.goto(staticBase+'banque-tweets')
    const cards=page.locator('[data-tweet-id]')
    await cards.first().waitFor()
    const ids=()=>cards.evaluateAll(els=>els.map(e=>e.dataset.tweetId))
    const initial=await ids()
    await page.getByText('Prêts hors dimanche',{exact:true}).click()
    const ready=await ids()
    assert(ready.length>0)
    const first=cards.first()
    await first.getByRole('button',{name:'Copier pour publication',exact:true}).click()
    assert.equal(await page.evaluate(()=>window.exact),await first.getByLabel('Texte de la publication').inputValue())
    await first.getByLabel('Favori local').check()
    await page.reload()
    await cards.first().waitFor()
    await page.getByLabel('Favoris locaux').check()
    assert.equal(await cards.count(),1)
    await page.getByLabel('Favoris locaux').uncheck()
    const panel=page.locator('details').filter({has:page.locator('input[type=file]:not([name=file])')}).first()
    await panel.locator('summary').first().click()
    await panel.locator('input[type=file]:not([name=file])').setInputFiles(file)
    await panel.getByLabel(/Tout sélectionner/).check()
    const save=page.waitForEvent('download')
    await panel.getByText('Sauvegarder et charger (2)').click()
    const backup=await save
    assert.equal(await backup.failure(),null)
    await page.locator('summary').filter({hasText:/^Origine ·/}).click()
    await page.getByRole('group',{name:'Origine',exact:true}).locator('[data-option][data-value="recovered"]').click()
    await page.getByLabel('Meilleures performances').check()
    assert.deepEqual(await ids(),['recovered:100000000000000002','recovered:100000000000000001'])
    await cards.last().getByRole('button',{name:/Copier le brouillon/}).click()
    assert.equal(await page.evaluate(()=>window.exact),row.text)
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),LAST_PUBLICATION_KEY),null)
    assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('Fiction A')),false)
    await panel.locator('input[type=file]:not([name=file])').setInputFiles(file)
    await panel.getByText('Ignorés (2)').waitFor()
    await panel.getByText('Annuler le dernier chargement').click()
    assert.deepEqual(await ids(),initial)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
    console.log(width,'px · local selection, score, clipboard, persistence, duplicate and undo OK')
  } finally {await browser.close()}
}
