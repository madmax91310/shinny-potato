from export import *
async def cold(b,w):
 p=await b.new_page(viewport=dict(width=w,height=900));p.set_default_timeout(12000)
 await freeze(p)
 await p.route('**/asset-art/etf-ivoire/*',lambda r:r.abort())
 await p.goto(base+routes[0])
 if w<700:await p.get_by_text('Aperçu',exact=True).first.click()
 d=p.get_by_text('Télécharger l’image',exact=True).first
 downloads=[]
 p.on('download',lambda dl:downloads.append(dl))
 await d.click()
 await p.wait_for_timeout(1200)
 await info(p,'0-rupture-'+str(w))
 await p.screenshot(path=f'ui/0-rupture-{w}.jpg')
 print(w,'téléchargements sans art',len(downloads),flush=True)
 await p.unroute('**/asset-art/etf-ivoire/*')
 async with p.expect_download() as ev:await d.click()
 await (await ev.value).save_as(f'png/0-reprise-{w}.png')
 await p.context.close()
async def main():
 async with async_playwright() as a:
  b=await a.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  await asyncio.gather(*(cold(b,w) for w in [390,1366]))
