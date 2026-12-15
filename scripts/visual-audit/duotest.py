from export import *
from pathlib import Path
async def duo(b,url,w):
 p=await b.new_page(viewport=dict(width=w,height=900))
 if not url.startswith('https'):await freeze(p)
 p.set_default_timeout(30000)
 k=f'4-or-colgate-{w}'
 try:
  await p.goto(url,wait_until='networkidle',timeout=60000)
  if url.startswith('https'):
   await p.evaluate("r=>{history.pushState({},'',r);window.dispatchEvent(new PopStateEvent('popstate'))}",url+routes[4])
   await p.wait_for_load_state('networkidle')
  else:await p.goto(url+routes[4],wait_until='networkidle')
  await p.get_by_role('button',name=re.compile('^Comparatif')).first.click()
  for a,id in [('a','etfIE00B4ND3602'),('b','cl')]:
   picker=p.locator('#subject-select-'+a)
   area=picker.locator('xpath=ancestor-or-self::div[contains(concat(" ",normalize-space(@class)," ")," asset-picker ")][1]')
   more=area.get_by_role('button',name=re.compile('^Afficher davantage'))
   target=picker.locator('[data-option][data-value="'+id+'"]')
   mod=area.get_by_role('button',name='Modifier',exact=True)
   if await mod.count() and await mod.get_attribute('aria-expanded')=='false':await mod.click()
   for _ in range(55):
    if await target.count() or not await more.count():break
    await more.evaluate('e=>e.click()')
   await target.evaluate('e=>e.click()')
  await p.locator('#secondary-select [data-option][data-value="2023"]').evaluate("e=>e.click()")
  await p.wait_for_timeout(500)
  await p.get_by_role('button',name=re.compile('Générer')).first.click()
  await p.wait_for_timeout(800)
  for n in ['Aperçu','Image']:
   btn=p.get_by_role('button',name=n,exact=True)
   if await btn.count() and await btn.first.is_visible():await btn.first.click()
   await p.wait_for_timeout(600)
  d=p.get_by_role('button',name=re.compile('Télécharger.*image')).first
  async with p.expect_download() as ev:await d.evaluate('e=>e.click()')
  await (await ev.value).save_as('png/'+k+'.png')
  print(k,Image.open('png/'+k+'.png').size,flush=True)
 finally:await p.context.close()
async def main():
 Path("png").mkdir(exist_ok=True)
 async with async_playwright() as a:
  b=await a.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for w in [390,360,1366]:await duo(b,base,w)
  await b.close()
asyncio.run(main())
