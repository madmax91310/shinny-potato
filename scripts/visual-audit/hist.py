from check import *
from PIL import Image
async def history(b,w):
 p=await b.new_page(viewport=dict(width=w,height=900));p.set_default_timeout(10000)
 await freeze(p)
 db=json.load(open('fixture.json'));q=db['profiles'][0]
 q['publications']=[dict(id=str(v),date="2026-11-16",url="",episode=v,text='Test fictif',profile=dict(q),snapshot=q['snapshots'][0],image=dict(version=v,episode=v)) for v in [1,2]]
 await p.add_init_script("localStorage.setItem('el-public-portfolios-v1',"+json.dumps(json.dumps(db))+")")
 await p.goto(base+routes[21])
 await p.get_by_text("Ouvrir / modifier",exact=True).first.click()
 for v in [1,2]:
  await p.get_by_text(re.compile('Épisode #'+str(v))).click()
  await p.wait_for_timeout(1200)
  for j,d in enumerate(await p.get_by_text(re.compile('^Télécharger image ')).all()):
   k=f'21-v{v}p{j}-{w}'
   async with p.expect_download() as ev:await d.evaluate('e=>e.click()')
   await (await ev.value).save_as('png/'+k+'.png')
   Image.open('png/'+k+'.png').load()
   print(k,flush=True)
 await p.context.close()
async def main():
 async with async_playwright() as a:
  b=await a.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  await asyncio.gather(*(history(b,w) for w in [390,1366]))
if __name__=='__main__':asyncio.run(main())
