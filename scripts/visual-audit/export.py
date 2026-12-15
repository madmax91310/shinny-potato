from check import *
from PIL import Image
sem=asyncio.Semaphore(int(os.getenv("WORKERS","3")))
async def test(b,i,w,tag='',acts=[],query='',nth=0):
 async with sem:
  k=f'{i}-{tag or "base"}-{w}'
  p=await b.new_page(viewport=dict(width=w,height=900),permissions=['clipboard-write','clipboard-read'])
  await freeze(p)
  if i==9:await p.add_init_script("window.fixedLexique=true")
  p.set_default_timeout(18000)
  if i==21 and tag.startswith('page'):await p.add_init_script("localStorage.setItem('el-public-portfolios-v1',"+json.dumps(open('fixture.json').read())+")")
  p.on('response',lambda r:print(k,r.status,r.url[:125]) if r.status>=400 else None)
  await p.add_init_script("""window.clip='';navigator.clipboard.writeText=async t=>{window.clip=t};window.metrics=[];let c=CanvasRenderingContext2D.prototype,o=c.fillText;c.fillText=function(t,x,y,m){let a=this.getTransform(),w=Math.min(this.measureText(t).width,m||1e6);window.metrics.push([String(t),Math.round(x*a.a+a.e),Math.round(y*a.d+a.f),Math.round(w*a.a),this.textAlign,this.font,this.canvas.width,this.canvas.height]);return o.apply(this,arguments)}""")
  try:
   if base.startswith('https'):
    await p.goto(base,timeout=60000)
    await p.evaluate("r=>{history.pushState({},'',r);window.dispatchEvent(new PopStateEvent('popstate'))}",base+routes[i]+query)
   else:await p.goto(base+routes[i]+query,timeout=60000)
   await p.wait_for_function("document.querySelectorAll('button').length>3 && !document.body.innerText.includes('Chargement de l’outil')",timeout=30000)
   await p.wait_for_load_state('networkidle',timeout=20000)
   async def act(x):
    if x.startswith('js:'):await p.evaluate(x[3:])
    else:await p.locator('button:visible,summary:visible,a[download]:visible').filter(has_text=re.compile(x,re.I)).first.evaluate('e=>e.click()')
    await p.wait_for_timeout(220)
   for x in acts:
    if "Préparer une archive" in x:await p.get_by_text("Préparer une archive",exact=False).first.wait_for()
    await act(x)
   await p.wait_for_timeout(220)
   if w<700 and await p.locator('button:visible').filter(has_text=re.compile('^Aperçu$')).count():await act('^Aperçu$')
   await p.wait_for_timeout(220)
   await info(p,k)
   copy=p.locator('button:visible:enabled').filter(has_text=re.compile('Copier (le tweet|le texte|la)',re.I))
   if await copy.count():await copy.first.evaluate('e=>e.click()')
   await p.wait_for_timeout(180)
   data=await p.evaluate("""async()=>({copy:window.clip,text:document.body.innerText.slice(-5000),fields:Array.from(document.querySelectorAll('textarea')).map(x=>x.value),preview:Array.from(document.querySelectorAll('canvas,img')).filter(e=>e.offsetWidth>150).map(e=>[e.naturalWidth||e.width,e.naturalHeight||e.height]),fonts:document.fonts.status})""")
   if await p.locator("button:visible:enabled").filter(has_text=re.compile("^Image$")).count():
    await act("^Image$")
    await p.wait_for_timeout(600)
   import base64,io
   raw=await p.evaluate("""index=>{let e=document.querySelectorAll(".pp-images canvas")[index]||document.querySelectorAll(".tb-tweet-image img")[index]||[...document.querySelectorAll('img,canvas')].find(x=>x.offsetWidth>150&&(x.naturalWidth||x.width)>=800);if(!e)return '';let c=document.createElement('canvas');c.width=e.naturalWidth||e.width;c.height=e.naturalHeight||e.height;c.getContext('2d').drawImage(e,0,0);return c.toDataURL()}""",nth)
   dl=p.locator('button:visible:enabled,a[download]:visible').filter(has_text=re.compile('Télécharger.*(image|PNG|aperçu)',re.I)).nth(nth)
   await dl.wait_for()
   await dl.evaluate("e=>e.scrollIntoView({block:'center'})")
   await p.screenshot(path='ui/'+k+'.jpg',quality=78)
   async with p.expect_download(timeout=30000) as ev:
    await dl.evaluate('e=>e.click()')
   d=await ev.value
   await d.save_as('png/'+k+'.png')
   im=Image.open('png/'+k+'.png');im.load()
   if raw:
    prev=Image.open(io.BytesIO(base64.b64decode(raw.split(',')[1])))
    data['matching']=prev.size==im.size and prev.convert('RGB').tobytes()==im.convert('RGB').tobytes()
   data.update(size=im.size,filename=d.suggested_filename,metrics=await p.evaluate('metrics.slice(-750)'))
   json.dump(data,open('traces/'+k+'.json','w'),ensure_ascii=False)
   print(k,im.size,flush=True)
  except Exception as e:
   print('FAIL',k,str(e)[:110],flush=True)
   try:await info(p,k)
   except:pass
  await p.context.close()
async def batch(cases):
 async with async_playwright() as a:
  b=await a.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  await asyncio.gather(*(test(b,*c) for c in cases))
if __name__=='__main__':asyncio.run(batch([(i,w) for w in [390,1366] for i in range(22)]+[(i,360) for i in [0,1,3,4,5,6,8,9,16,19]]))
