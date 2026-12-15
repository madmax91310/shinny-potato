"""Public verification. Run from a fresh directory, no mock data, no publishing."""
import asyncio, json, os, re, io, hashlib, sys, time
from pathlib import Path
from playwright.async_api import async_playwright
from PIL import Image
from check import routes, base
db=json.loads((Path(__file__).parent/'matrix.json').read_text())
Path('png').mkdir(exist_ok=True)
sem=asyncio.Semaphore(2)
async def test(b,w,key):
 async with sem:
  name=f'{key}-{w}'
  report=Path(name+'.json')
  if report.exists():return
  i=int(key.split('-')[0])
  route=base+routes[i]
  p=await b.new_page(viewport=dict(width=w,height=900),accept_downloads=True)
  p.set_default_timeout(45000)
  await p.set_extra_http_headers({'Cache-Control':'no-cache','Pragma':'no-cache'})
  await p.add_init_script("""window.draws=[];window.clip='';Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.clip=t}});const proto=CanvasRenderingContext2D.prototype, draw=proto.fillText;proto.fillText=function(t,x,y){window.draws.push([String(t),x,y,this.font]);return draw.apply(this,arguments)}""")
  try:
   await p.goto(base+'?recette='+str(time.time_ns()),timeout=90000)
   await p.evaluate("r=>{history.pushState({},'',r);window.dispatchEvent(new PopStateEvent('popstate'))}",route)
   await p.wait_for_load_state('networkidle',timeout=65000)
   async def act(pattern,scope=p):
    e=scope.locator('button:enabled:visible,summary:visible').filter(has_text=re.compile(pattern,re.I)).first
    await e.evaluate('e=>e.click()')
    await p.wait_for_timeout(450)
   async def optional(pattern):
    if await p.locator('button:enabled:visible').filter(has_text=re.compile(pattern,re.I)).count():await act(pattern)
   def btn(regex):return p.locator('button:enabled:visible,a[download]:visible').filter(has_text=re.compile(regex,re.I)).first
   async def save(link,tag=''):
    async with p.expect_download(timeout=45000) as ev:await link.evaluate('e=>e.click()')
    dl=await ev.value
    dest=Path('png/'+name+tag+'.png')
    await dl.save_as(dest)
    im=Image.open(dest);im.load()
    assert im.format=='PNG' and im.width>=1000 and im.convert('L').getextrema()[1]-im.convert('L').getextrema()[0]>30
    return im,dl.suggested_filename
   async def same(el,im):
    await el.wait_for()
    raw=await el.evaluate("""async e=>{if(e.decode)await e.decode();const c=document.createElement('canvas');c.width=e.naturalWidth||e.width;c.height=e.naturalHeight||e.height;c.getContext('2d').drawImage(e,0,0);return c.toDataURL().split(',')[1]}""")
    import base64
    other=Image.open(io.BytesIO(base64.b64decode(raw)))
    assert im.size==other.size and im.convert('RGBA').tobytes()==other.convert('RGBA').tobytes(),'écart aperçu'
   checks=[]
   if i==23:
    await act('Toute la banque');await act('Octobre')
    id=50 if key=='23-banque' else 49
    card=p.locator(f'[data-tweet-id="{id}"]')
    await card.locator('figure img').wait_for()
    assert await card.get_by_role('button',name='Copier pour publication').is_disabled()
    assert not await card.locator('.tb-review').count()
    await act('Copier le brouillon',card)
    assert (await p.evaluate('window.clip')).startswith('ARCHIVE · FRAIS NON VALIDÉS')
    im,file=await save(card.locator('a[download]'))
    assert file.startswith('archive-non-validee-')
    await same(card.locator('figure img'),im)
    assert await card.locator('figure a').first.get_attribute('href')==await card.locator('figure img').get_attribute('src')
    checks+=['archive marquée','copie publication bloquée','brouillon marqué','aperçu et lien pleine taille']
   else:
    if i==20:
     text=await p.locator('.flows-weekly-text').first.inner_text()
     # Use the actual signed USD observations from the current public weekly recap.
     dates=re.search(r'du (\d+) au (\d+) (\w+) (\d{4})',text)
     months='janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split()
     assert dates, text[:62]
     start,end,month,year=dates.groups()
     for idx,day in enumerate([start,end]):
      await p.locator('input[type=date]').nth(idx).fill(f'{year}-{months.index(month)+1:02d}-{int(day):02d}')
     await p.locator('input[type=url]').fill('https://madmax91310.github.io/shinny-potato/flux-etf')
     await p.locator('input[maxlength="80"]').fill('ETFIQ · ETF cotés aux États-Unis · sélection par zone')
     await p.locator('input[name=manual-currency][value=USD]').check()
     values=re.findall(r'^\d+\. (.+?) ([+−-][\d,]+) (Md?)\$',text,re.M)
     for idx,j in enumerate([0,4,5]):
      if idx:await act('Ajouter un flux')
      label,value,unit=values[j]
      await p.get_by_label(f'Nom du flux {idx+1}',exact=True).fill(label)
      await p.get_by_label(f'Montant du flux {idx+1}',exact=True).fill(value.replace('−','-'))
      await p.locator('.flows-manual-line').nth(idx).get_by_text('Millions' if unit=='M' else 'Milliards',exact=True).click()
     await p.locator('.flows-check input[type=checkbox]').first.check()
     await act('Voir le résultat')
     checks.append('3 lignes du récap ETFIQ')
    else:
     args=db[key+'-360'][1]
     for x in args[3] if len(args)>3 else []:
      if x.startswith('js:'):await p.evaluate(x[3:])
      else:await act(x)
    if i==12:
     im,file=await save(btn('Télécharger la composition'))
     await act('Prévisualiser la composition')
     await same(p.locator('.fs-image-dialog img').first,im)
     hi,_=await save(p.locator('a.fs-image-download'),'-hd')
     assert hi.convert('RGBA').tobytes()==im.convert('RGBA').tobytes()
     checks+=['aperçu composition','seconde voie HD identique']
    else:
     await optional('^Aperçu$')
     await optional('^Copier (le texte|le tweet)')
     await optional('^Image$')
     await p.wait_for_timeout(900)
     im,file=await save(btn('Télécharger.*(image|PNG|aperçu)'))
     thumb=p.locator('.publication-image-stage img:visible,.publication-image-stage canvas:visible').first
     if i==7:
      thumb=p.locator('img:visible').last
      assert await p.get_by_role('link',name='Ouvrir l’image',exact=True).get_attribute('href')==await thumb.get_attribute('src')
      checks.append('lien pleine taille')
     if await thumb.count():
      await same(thumb,im);checks.append('aperçu identique')
     if await btn('Télécharger cet aperçu').count():
      hi,_=await save(btn('Télécharger cet aperçu'),'-apercu')
      assert hi.convert('RGBA').tobytes()==im.convert('RGBA').tobytes()
      checks.append('seconde voie aperçu identique')
     if await btn('Agrandir l.image').count():
      await act('Agrandir l.image');await same(p.locator('.publication-zoom img').first,im)
      checks.append('zoom identique')
   draws=await p.evaluate('window.draws')
   labels='\n'.join(x[0] for x in draws)
   clip=await p.evaluate('window.clip')
   if i==0:assert re.search(r'Au \d\d/\d\d/\d{4}',labels) and 'PSP5' in labels
   if i==12:assert 'Composition au' in labels
   if i==3:assert any('Première place sur' in s and '30px' in f for s,x,y,f in draws)
   if i==4:assert any('· EN ' in s and '38px' in f for s,x,y,f in draws)
   if i==7:assert '100,03 % du portefeuille identifié' not in labels and ('Supports analysés' in labels or 'Les 10 premières entreprises' in labels)
   if i==10:assert any('Fonds euros' in s and '38px' in f for s,x,y,f in draws)
   if i==16:assert 'Trésor américain\nà court terme' in labels and 'Trésor a…' not in labels
   if i==18:
    codes=set(re.findall(r'^[A-Z]{2}[A-Z0-9]{9}\d$',labels,re.M)[-3:])
    assert len(codes)==3 and all(c in clip for c in codes)
   if i==20:assert all(values[j][0] in labels for j in [0,4,5])
   report.write_text(json.dumps(dict(route=route,width=w,size=im.size,filename=file,checks=checks,copyChars=len(clip),sha256=hashlib.sha256(Path('png/'+name+'.png').read_bytes()).hexdigest()),ensure_ascii=False))
   print('OK',name,checks,flush=True)
  except Exception as e:
   import traceback
   print('FAIL',name,traceback.format_exc()[-680:],flush=True)
  finally:await p.context.close()
async def main():
 async with async_playwright() as a:
  b=await a.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  keys='0-base 12-equal 3-sixplus 4-paire 7-bandeau 10-assurance 16-court 18-trois 20-echelles 23-archive 23-banque'.split()
  await asyncio.gather(*(test(b,w,k) for w in [390,1366,360] for k in keys if len(sys.argv)<2 or re.search(sys.argv[1],k+'-'+str(w))))
  await b.close()
asyncio.run(main())
