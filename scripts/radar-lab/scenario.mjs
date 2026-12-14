// Documents minimaux reconstitués. Seules les métadonnées des publications
// sont historiques. Tous les instants de passage sont synthétiques.
import feeds from './feeds.json' with {type:'json'}
export const rss=items=>'<rss>'+items.map(x=>'<item><link>'+x.url+'</link><pubDate>'+x.date+'</pubDate></item>').join('')+'</rss>'
export const statusPage=events=>'<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{widgetData:{
  'system-status-widget':[{key:'CARD_PAYMENTS',events}]
}}}})+'</script>'
const direct=feeds[0].find(x=>x.url.includes('pret-de-titres'))
const bourso='https://www.boursobank-group.com/fr/espace-presse/communiques-de-presse/forte-croissance-et-rentabilite-record-pour-boursobank-au-troisieme-trimestre-2026'
const arkea='https://www.cm-arkea.com/arkea/banque/assurances/'
const dated=(date,text)=>'<script>{"datePublished":"'+date+'"}</script><p>'+text+'</p>'
export function pass(now,source,body,documents={}){
  const at=s=>new Date(Date.parse(now)+s*1000).toISOString()
  return {command:'simulation',now,clock:{queued:at(1),started:at(5),finished:at(10),qualified:at(12)},
    roster:[source],feeds:[{source,body,checked:now}],documents}
}
const article=(now,url,stamp,text)=>pass(now,'arkea','<main><a href="'+url+'"></a></main>',{[url]:{body:dated(stamp,text)}})
export const cases=[
  pass('2026-10-12T09:05:00Z','direct',rss([direct,direct]),{
    [direct.url]:{body:dated('2026-10-12T09:00:00+00:00','Prêt de titres étendu aux PEA, PEA-PME et PEA Jeunes')}}),
  pass('2026-10-28T16:00:00Z','status',statusPage([{type:'Incident',status:'RESOLVED',identifiedAt:1793200325379,affectedCountries:['FR']}])),
  pass('2026-10-29T17:10:00Z','bourso','<main><a href="'+bourso+'"></a></main>',{
    [bourso]:{previous:'2026-09-29',body:'<h1>BoursoBank · troisième trimestre 2026</h1><div class="news-detail__metas"><div class="item__date">29 oct. 2026</div></div>'}}),
  article('2026-11-04T12:05:00Z',arkea+'pa_38367/fr/credit-mutuel-arkea-annonce-avoir-ete-victime-d-une-attaque','2026-11-04T13:00:00+01:00','Arkéa · attaque maîtrisée, avoirs clients non impactés.'),
  article('2026-11-04T16:35:00Z',arkea+'pa_38386/fr/informations-complementaires-suite-a-l-attaque-dont-le-credit-mutuel-arkea-a-ete-victime','2026-11-04T17:30:00+01:00','Arkéa · attaque sur son compte propre, aucune entrée par Fortuneo.'),
  pass('2026-11-05T12:00:00Z','status',statusPage([]))
]
// Un seul contrôle synthétique de statut par jour pour la recette de durée.
// Cette série ne représente pas la couverture des quatre dossiers.
export function tick(day){
  const now=new Date(Date.UTC(2026,9,12+day,10)).toISOString()
  const input=pass(now,'status',statusPage([]))
  if(day===1)Object.assign(input.feeds[0],{status:429,retryAfter:7200})
  if(day===5)input.feeds[0].status=503
  return input
}
