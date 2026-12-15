from export import *
import zipfile,io
async def packs(b,w,old):
 p=await b.new_page(viewport=dict(width=w,height=950))
 await freeze(p)
 p.set_default_timeout(12000)
 try:
  await p.goto(base+routes[16]+('?investorRender=legacy' if old else ''))
  await p.wait_for_load_state('networkidle')
  if old and w<700:await p.get_by_text('Aperçu',exact=True).first.click()
  if not old:await p.locator('.ip-pack summary').click()
  d=p.get_by_text(re.compile('Télécharger les PNG détaillés' if old else 'Télécharger le ZIP pour X')).first
  await d.scroll_into_view_if_needed()
  k='16-'+('ancien' if old else 'suite')
  await p.screenshot(path=f'ui/{k}-{w}.jpg')
  async with p.expect_download(timeout=32000) as ev:await d.evaluate('e=>e.click()')
  z=zipfile.ZipFile(await (await ev.value).path())
  for j,name in enumerate(n for n in z.namelist() if n.lower().endswith('.png')):
   f=f'png/{k}{j}-{w}.png';open(f,'wb').write(z.read(name));im=Image.open(f);im.load();print(f,im.size,flush=True)
 except Exception as e:print(str(e)[:165],flush=True)
 await p.context.close()
async def mainpacks():
 async with async_playwright() as a:
  b=await a.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  await asyncio.gather(*(packs(b,w,o) for o in [True,False] for w in [390,1366]))
