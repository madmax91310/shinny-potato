# Vite dev. The source modules and images must come from the same checkout.
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64, json, os
from PIL import Image
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':360,'height':800})
 p.goto(os.getenv('DEV_URL','http://127.0.0.1:8805/shinny-potato/'),timeout=90000)
 result=p.evaluate("""async()=>{
  const {renderETFImage}=await import('/shinny-potato/src/pages/etf-sheets/canvasImage.js')
  const {renderCompositionImage}=await import('/shinny-potato/src/pages/factsheet-tweets/canvasImage.js')
  const model={family:'city',title:'Indice',e:{name:'Part fictive',isin:'TEST'},issuer:'Test',place:{ticker:'TEST'},fee:'0,10 %'}
  const comp={available:true,top:Array.from({length:10},(_,i)=>({name:'Exemple '+i,weightPct:2})),topWeight:20,otherWeight:80}
  const out=[],ctx=CanvasRenderingContext2D.prototype,draw=ctx.fillText
  let trace=[]
  ctx.fillText=function(t,x,y){trace.push([t,x,y,this.measureText(t).width,this.textAlign]);return draw.apply(this,arguments)}
  for(const [currency,asOf] of [['USD','2025-02-28'],['EUR','2025-04-30'],['JPY','2025-05-30'],['USD',null],['USD','2025-02-29']]){
   const period={currency,asOf,checkedAt:'2025-06-02',values:[1.2,-4.5,2.1]}
   for(const kind of ['part','composition']){
    trace=[]
    try {
     const canvas=await(kind==='part'?renderETFImage({...model,period}):renderCompositionImage({index:'Exemple',id:'test'},{...comp,asOf}))
     out.push({kind,currency,asOf,trace,png:canvas.toDataURL()})
    } catch(e){out.push({kind,asOf,error:e.message})}
   }
  }
  for(const fn of [()=>renderETFImage({...model,blocked:'Période périmée'}),()=>renderCompositionImage({},{available:false,status:'stale'})]){
   try{await fn();throw Error('Admis')}catch(e){if(e.message==='Admis')throw e;out.push({blocked:e.message})}
  }
  return out
 }""")
 for v in result:
  if v.get('blocked'):continue
  if v['asOf'] in [None,'2025-02-29']:
   assert 'Date de référence indisponible' in v['error'];continue
  assert 'error' not in v,v.get('error')
  date='/'.join(v['asOf'].split('-')[::-1])
  f=Path(v['kind']+'-'+v['currency']+'.png')
  f.write_bytes(base64.b64decode(v.pop('png').split(',')[1]));im=Image.open(f);im.load()
  t=v['trace']
  assert any(date in r[0] for r in t)
  if v['kind']=='part':
   name=next(r for r in t if r[0].startswith('Performances en'))
   day=next(r for r in t if r[0].endswith(date))
   assert name[1]+name[3]+20 < day[1]-day[3]
   assert name[0].endswith(dict(EUR='euros',USD='dollars américains',JPY='yens japonais')[v['currency']])
  else:assert any(r[0]=='Composition au' for r in t)
 assert len(result)==12
 Path('contrats.json').write_text(json.dumps(result,ensure_ascii=False))
 print('6 PNG et 6 refus contrôlés')
