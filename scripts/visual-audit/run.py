from export import *
import stress,hist,cold,packs
from pathlib import Path
import shutil
root=Path(__file__).parent
db=json.loads((root/'matrix.json').read_text())
for dr in ['info','ui','png','traces']:Path(dr).mkdir(exist_ok=True)
shutil.copyfile(root/'fixture.json','fixture.json')
if 'special' in sys.argv:
 for fn in (hist.main,stress.main,packs.mainpacks,cold.main):asyncio.run(fn())
else:
 cases=[]
 for k,(model,args) in db.items():
  if re.match('^(6-detail|13-retouche|16-(ancien|suite)|0-reprise|21-v)',k):continue
  if len(sys.argv)>1 and not re.search(sys.argv[1],k):continue
  if not Path('png/'+k+'.png').exists():cases.append(args)
 asyncio.run(batch(cases))
