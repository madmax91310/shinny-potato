from playwright.async_api import async_playwright
import asyncio,sys,os,json,re
# Stable scenario IDs used by the screenshot matrix.
routes={0: 'fiches-etf', 3: 'classements-performances', 4: 'performance-depuis', 5: 'il-y-a-x-ans', 6: 'le-budget-de', 7: 'le-dca-de', 8: 'pouvoir-achat', 9: 'fiche-lexique', 10: 'presentations', 11: 'presentations?famille=scpi', 12: 'tweets-factsheets', 13: 'calculateur-investissement', 14: 'generateur-portefeuilles', 16: 'portefeuilles-investisseurs', 17: 'france-100-menages', 18: 'fiches-pratiques', 19: 'comparatif-courtiers', 20: 'flux-etf', 22: 'dilemme', 23: 'banque-tweets', 24: 'radar-editorial', 27: 'idees-classements', 28: 'tweet-midi'}
base=os.getenv('BASE','http://127.0.0.1:8765/shinny-potato/')
async def freeze(p):
 await p.clock.set_fixed_time('2026-12-15T11:00:00Z')
 await p.add_init_script('let auditSeed=7351;Math.random=()=>window.fixedLexique?0.364:((auditSeed=Math.imul(1664525,auditSeed)+1013904223>>>0)/4294967296)')
async def info(p,k):
 d=await p.evaluate("""()=>[document.documentElement.scrollWidth,Array.from(document.querySelectorAll('button,a[download],summary')).filter(e=>e.offsetWidth).map(e=>(e.disabled?'!':'')+(e.innerText||e.ariaLabel||e.title||'').trim().slice(0,55)),Array.from(document.querySelectorAll('input,select,textarea')).filter(e=>e.offsetWidth).map(e=>[e.type,e.value.slice(0,45)]),document.body.innerText.slice(-2500)]""")
 open('info/'+k,'w').write(json.dumps(d,ensure_ascii=False))
async def run(i,w,b):
 async with sem:
  p=await b.new_page(viewport=dict(width=w,height=900))
  k=str(i)+'-'+str(w)
  try:
   await p.goto(base+routes[i],timeout=60000)
   await p.wait_for_load_state('networkidle',timeout=45000)
   await info(p,k)
  except Exception as e: print(k,str(e)[:100])
  await p.context.close()
async def main():
 global sem
 sem=asyncio.Semaphore(5)
 async with async_playwright() as a:
  b=await a.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  await asyncio.gather(*(run(i,int(w),b) for w in sys.argv[1:] for i in routes))
if __name__=='__main__':asyncio.run(main())
