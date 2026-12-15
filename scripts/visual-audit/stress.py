from export import *
async def stress(b,w):
 p=await b.new_page(viewport=dict(width=w,height=900));p.set_default_timeout(12000)
 await freeze(p)
 async def go(i):
  await p.goto(base+routes[i]);await p.wait_for_load_state('networkidle')
 async def save(k,d):
  await d.scroll_into_view_if_needed()
  await p.screenshot(path='ui/'+k+'.jpg')
  async with p.expect_download() as ev:await d.evaluate('e=>e.click()')
  await (await ev.value).save_as('png/'+k+'.png')
  Image.open('png/'+k+'.png').load()
  print(k,flush=True)
 try:
  await go(6)
  await p.get_by_text('Adapter ce budget',exact=True).click()
  e=p.locator('fieldset.budget-lines').filter(has_text='Dépenses').first
  await e.wait_for()
  await p.locator('input[maxlength="70"]').first.fill('Éléonore-Anaïs · Test fictif')
  for j in range(await e.locator('.budget-row').count(),24):
   await e.get_by_text('Ajouter un poste',exact=True).evaluate('e=>e.click()')
   await p.get_by_label(f'Dépenses · poste {j+1}',exact=True).fill('Échéance exceptionnelle de régularisation des charges de copropriété numéro '+str(j+1))
   await p.get_by_label(f'Dépenses · montant {j+1}',exact=True).fill('65.49')
  await p.wait_for_timeout(2400)
  await info(p,'6-stress-'+str(w))
  for j,d in enumerate(await p.locator('.dca-export-actions button:enabled').all()):await save(f'6-detail{j}-{w}',d)
 except Exception as e:print('budget',str(e)[:160],flush=True)
 try:
  await go(13)
  field=p.locator('input[value="1000"]').first
  await field.fill('10000')
  d=p.locator('button').filter(has_text='Télécharger une image').first
  await save(f'13-retouche1-{w}',d)
  await p.locator('.ic-amount-wrap input').first.fill('10001')
  await save(f'13-retouche2-{w}',d)
  await p.locator('.ic-amount-wrap input').first.fill('0')
  await p.wait_for_timeout(300)
  await info(p,'13-zero-'+str(w))
  print('zéro',w,await d.is_enabled() if await d.count() else 'absent',flush=True)
 except Exception as e:print(str(e)[:160],flush=True)
 await p.context.close()
async def main():
 async with async_playwright() as a:
  b=await a.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  await asyncio.gather(*(stress(b,w) for w in [390,1366]))
