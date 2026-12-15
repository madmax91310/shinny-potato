import './finance.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {staticBrowser,staticBase} from '../static-browser.mjs'
import matrix from './matrix.json' with {type:'json'}
import manifest from '../../src/pages/dca-profiles/holdings-manifest.json' with {type:'json'}
const holdings=JSON.parse(await readFile(`src/pages/dca-profiles/holdings-${manifest.equalweight}.json`))
const paths={0:'fiches-etf',3:'classements-performances',4:'performance-depuis',7:'le-dca-de',10:'presentations',12:'tweets-factsheets',16:'portefeuilles-investisseurs',18:'fiches-pratiques',20:'flux-etf',23:'banque-tweets'}
const {browser,context}=await staticBrowser(360)
try {
 for(const key of ['0-base','3-sixplus','4-paire','7-bandeau','10-assurance','12-equal','16-court','18-trois','20-echelles','23-archive','23-banque']){
  console.log(key)
  const [, [id,,,actions=[],query='',index=0]]=matrix[key+'-360']
  const page=await context.newPage()
  if(id===7)await page.clock.setFixedTime(new Date(Date.parse(holdings.equalweight.asOf)+4*86400000))
  await page.addInitScript(()=>{
    window.draws=[]
    const proto=CanvasRenderingContext2D.prototype, draw=proto.fillText, rect=proto.fillRect
    window.bars=[]
    proto.fillRect=function(x,y,w,h){if(h===26 && this.canvas.width===1200)window.bars.push(w);return rect.apply(this,arguments)}
    proto.fillText=function(t,x,y){
      window.draws.push([String(t),x,y,parseFloat(this.font.match(/[\d.]+px/)[0]),this.measureText(t).width])
      return draw.apply(this,arguments)
    }
  })
  await page.goto(staticBase+paths[id]+query,{waitUntil:'networkidle'})
  const click=async pattern=>page.locator('button:visible,summary:visible').filter({hasText:new RegExp(pattern,'i')}).first().evaluate(e=>e.click())
  for(const a of actions){
    if(a.includes('Préparer une archive')) await page.getByText('Préparer une archive',{exact:false}).first().waitFor()
    if(a.startsWith('js:'))await page.evaluate('('+a.slice(3)+')()')
    else await click(a)
    await page.waitForTimeout(300)
  }
  let source=''
  for(const name of ['^Aperçu$','^Image$']){
    source+=await page.locator('body').innerText()
    if(await page.locator('button:visible:enabled').filter({hasText:new RegExp(name)}).count())await click(name)
    await page.waitForTimeout(450)
  }
  const link=page.locator('button:visible:enabled,a[download]:visible').filter({hasText:/Télécharger.*(image|PNG|aperçu)/i}).nth(index)
  await link.waitFor()
  await link.scrollIntoViewIfNeeded()
  const [file]=await Promise.all([page.waitForEvent('download'),link.evaluate(e=>e.click())])
  const bytes=await readFile(await file.path())
  assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a')
  const {draws,bars,w,h,corner}=await page.evaluate(async ([src,index])=>{
    const img=new Image()
    img.src=src
    await img.decode()
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=img.width;c.height=img.height
    ctx.drawImage(img,0,0)
    const preview=document.querySelectorAll('.tb-tweet-image img')[index] || [...document.querySelectorAll('img,canvas')].find(e=>e.offsetWidth>150&&(e.naturalWidth||e.width)===img.width)
    if(preview){
      const encoded=c.toDataURL()
      ctx.clearRect(0,0,c.width,c.height)
      ctx.drawImage(preview,0,0)
      if(encoded!==c.toDataURL())throw Error('Écart aperçu/PNG')
    }
    return {draws,bars,w:c.width,h:c.height,corner:[...ctx.getImageData(80,90,1,1).data]}
  },['data:image/png;base64,'+bytes.toString('base64'),index])
  const last=re=>draws.findLast(([s])=>re.test(s))
  const text=source+await page.locator('body').innerText()
  assert(w>=1000 && h>=300)
  if(id===0){
    const date=last(/^Au \d{2}\/\d{2}\/\d{4}$/)
    assert(date[3]>=35 && date[2]===last(/^Performances en /)[2] && text.includes(date[0].slice(3)))
    assert.equal(w/h,.8)
  }
  if(id===3){
    const start=draws.findLastIndex(([s])=>s.startsWith('Première place sur'))
    assert(start>=0 && draws[start][3]>=28)
    const wins=draws.slice(start+1).filter(([s])=>s.endsWith(' %'))
    assert.equal(new Set(wins.map(r=>r[2])).size,2)
    assert(wins.length===6 && wins.every(r=>r[3]>=30 && r[2]<h-39))
  }
  if(id===4){
    assert.deepEqual(corner,[255,255,255,255])
    assert(last(/· EN [A-Z]{3}/)[3]>=36)
  }
  if(id===7){
    const sub=last(/Supports analysés : 100 % du portefeuille · Somme des expositions :/)
    const full=last(/^Les 10 premières entreprises$/)
    assert(h===300 && (sub ? sub[4]<w-80 : full))
    if(holdings.equalweight.rows.reduce((sum,r)=>sum+r.weightPct,0)>100.00001)assert(sub)
    assert(!last(/100,0[1-9] % du portefeuille identifié/))
  }
  if(id===10){
    const first=last(/^Fonds euros/),next=last(/^Gestion des UC :/)
    assert(first[3]>=36 && next[2]-first[2]>first[3] && next[2]+next[3]<940)
  }
  if(id===12){
    const date=last(/^\d{2}\/\d{2}\/\d{4}$/)
    assert(last(/^Composition au$/) && date[3]>=38 && text.includes(date[0]) && date[2]<h-100)
  }
  if(id===16){
    const a=last(/^Trésor américain$/),b=last(/^à court terme$/)
    assert(a && b && a[1]===b[1] && b[2]-a[2]>=a[3] && !last(/^Trésor.*…/))
    assert(last(/^10,0\s%$/) && last(/^90,0\s%$/) && last(/^S&P 500$/))
    assert.deepEqual([w,h],[1080,1350])
  }
  if(id===18){
    const codes=draws.filter(([s])=>/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s)).slice(-3)
    assert.equal(new Set(codes.map(r=>r[0])).size,3)
    assert(codes.every(r=>r[3]>=42 && r[4]<410))
  }
  if(id===20)assert.deepEqual(bars.slice(-2),[530,.53])
  if(id===23){
    assert.match(file.suggestedFilename(),index?/archive-non-validee-20-etf/:/archive-non-validee-8-etf/)
    assert(last(/^ARCHIVE · FRAIS NON VALIDÉS$/)[3]>=32)
    assert.deepEqual([w,h],[1024,1536])
  }
  await page.close()
 }
} finally {await browser.close()}
