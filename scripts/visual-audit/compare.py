"""Decode the complete matrix. Never rewrite a baseline."""
import csv, json, sys, hashlib
from pathlib import Path
from PIL import Image, ImageChops
root=Path(__file__).parent
db=json.loads((root/'matrix.json').read_text())
targets=set('0-controle 3-sixplus 4-paire 7-bandeau 10-controle 12-equal 16-modele 18-trois 20-echelles 23-archive 23-banque'.split())
assert len(db)==280 and len({v[0] for v in db.values()}-targets)==63
out=csv.writer(sys.stdout,delimiter=';')
out.writerow(['scenario','modele','largeur','hauteur','pixels_modifies','zone','avant_RGBA','apres_RGBA'])
changed=set()
errors=[]
for k,(model,args) in db.items():
 def read(path):
  with Image.open(Path(path)/'png'/(k+'.png')) as im:
   assert im.format=='PNG' and im.convert('L').getextrema()[1]-im.convert('L').getextrema()[0]>30,k
   return im.convert('RGBA')
 a,b=map(read,sys.argv[1:3])
 assert a.size==b.size,(k,a.size,b.size)
 channels=ImageChops.difference(a,b).split()
 mask=ImageChops.lighter(*[ImageChops.lighter(*p) for p in (channels[:2],channels[2:])])
 pixels=a.width*a.height-mask.histogram()[0]
 if pixels:
  changed.add(model)
  if model not in targets:errors.append(k)
 out.writerow([k,model,*a.size,pixels,mask.getbbox(),*[hashlib.sha256(im.tobytes()).hexdigest() for im in [a,b]]])
assert not errors,errors
assert changed==targets,targets-changed
