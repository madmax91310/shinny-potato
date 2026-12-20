"""Galerie HTML autonome à partir des fichiers réellement téléchargés."""
import base64
import html
from pathlib import Path
import sys

folder = Path(sys.argv[1])
def image(name, alt):
    src = base64.b64encode((folder/(name+'.png')).read_bytes()).decode()
    return f'<img src="data:image/png;base64,{src}" alt="{html.escape(alt)}">'
page = """<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Où te situes-tu ? • Épargnant Libre</title>
<style>body{margin:auto;padding:3vw;max-width:1080px;background:#faf6eb;color:#073d35;font:18px/1.5 system-ui}
article,section{display:flex;flex-wrap:wrap;gap:24px;padding:24px 0;border-top:1px solid #073d35}
article>img{max-width:min(100%,440px)}div{flex:1;min-width:min(300px,100%)}p{white-space:pre-wrap;overflow-wrap:anywhere}
img{max-width:100%;height:auto;align-self:start}summary{cursor:pointer;font-weight:bold}</style>
<h1>Où te situes-tu ?</h1><p>Épargnant Libre • Cas fictifs et repères publics de l’Insee</p>"""
for name,title in [('salaire','Salaire net'),('couple','Patrimoine net'),('age','Patrimoine brut par âge'),('niveau','Niveau de vie')]:
    tweet = (folder/(name+'.txt')).read_text()
    alt = (folder/(name+'-alt.txt')).read_text()
    page += f'<article>{image(name,alt)}<div><h2>{title}</h2><p>{html.escape(tweet)}</p>'
    page += f'<details><summary>Texte alternatif</summary><p>{html.escape(alt)}</p></details></div></article>'
    page += '<details><summary>Interface sur ordinateur, à 360 et 390 px</summary><section>'
    page += ''.join(image(name+'-'+w,w+' px') for w in ['1366','360','390'])+'</section></details>'
(folder/'index.html').write_text(page+'</html>')
