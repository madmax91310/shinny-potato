import assert from 'node:assert/strict'
import {staticBrowser,staticBase} from './static-browser.mjs'
const row={status:'100000000000000015',date:'2025-08-12',time:'10:00:00',likes:1,reposts:0,
  category:'Engagement & débat',topic:'Budget',subtopic:'Courses',format:'Débat',text:'Fiction A',reason:'Fiction',targets:[],action:'add',guide:true,winner:true,tool:'brokers'}
const file={name:'fiction.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
  schema:'local-x-1',items:[row,{...row,tool:'sheet',coverage:'partial',status:'100000000000000016',likes:3,text:'Fiction B',replies:0}]
}))}
for (const width of [375,390,1366]) {
  const {browser,context,page}=await staticBrowser(width)
  try {
    async function open(p,action,name){
      await p.goto(staticBase+'banque-tweets')
      await p.getByText(/Profil privé local/).click()
      await p.getByLabel('Nom du profil').fill(name)
      await p.getByLabel('Phrase secrète locale').fill('secret fictif')
      await p.getByText(action+' le profil',{exact:true}).click()
      await p.getByText('Verrouiller le profil').waitFor()
    }
    await open(page,'Créer','Test A')
    await page.getByText(/Historique X local/).click()
    await page.getByLabel(/Prévisualiser un lot/).setInputFiles(file)
    await page.getByLabel(/Tout sélectionner/).check()
    await page.getByText('Sauvegarder et charger (2)').click()
    await page.getByText('Profil enregistré sur cet appareil',{exact:true}).waitFor()
    await page.close()
    const p=await context.newPage()
    await open(p,'Ouvrir','Test A')
    const view=async name=>p.getByRole('button',{name,exact:true}).click()
    await view('Mes meilleurs tweets')
    const cards=p.locator('[data-tweet-id]')
    await cards.first().waitFor()
    assert.equal(await cards.count(),2)
    assert((await cards.getByRole('link',{name:/Comparatif courtiers/}).getAttribute('href')).endsWith('/comparatif-courtiers'))
    await p.locator('summary').filter({hasText:/^Indicateur ·/}).click()
    await p.getByRole('group',{name:'Indicateur',exact:true}).locator('[data-option][data-value="impressions"]').click()
    assert.equal(await cards.count(),0)
    await p.locator('summary').filter({hasText:/^Indicateur ·/}).click()
    await p.getByRole('group',{name:'Indicateur',exact:true}).locator('[data-option][data-value="replies"]').click()
    assert.equal(await cards.count(),1)
    await view('Guides et classements')
    assert.equal(await cards.count(),1)
    await cards.first().getByLabel('Favori local').check()
    await p.getByText('Profil enregistré sur cet appareil',{exact:true}).waitFor()
    await view('Favoris')
    assert.equal(await cards.count(),1)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await view('Verrouiller le profil')
    await open(p,'Créer','Test B')
    await view('Mes meilleurs tweets')
    assert.equal(await cards.count(),0)
    console.log(width,'px · local profile, reopen, views, favorites, metrics and isolation OK')
  }finally{await browser.close()}
}
