import { loadEditorialFont } from '../../lib/art-resources.js'
import { pct } from './publication.js'

const ink='#092f38', green='#006e60'
const compact = label => label.replace(/Ucits ETF/ig,'ETF').replace(/Accumulating/ig,'Acc').replace(/Incorporated/ig,'Inc').replace(/Corporation/ig,'Corp')

export async function renderETFImage(model) {
  if (model.blocked) throw new Error(model.blocked)
  await loadEditorialFont()
  await document.fonts.ready
  const {e,place,pea,benchmark,entries,heading,rank,type,scope,assets}=model
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=1350
  const ctx=canvas.getContext('2d')
  function block(x,y,w,h,color,r=0) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fill()
  }
  function line(value,x,y,w,h,size,color=ink,weight=600,align='left',font='Arial, sans-serif') {
    if (!value) return
    for (let pt=size;pt>=28;pt--) {
      ctx.font=weight+' '+pt+'px '+font
      const lines=[]
      for (const word of value.split(/ +/)) {
        const last=lines.at(-1)
        if (!last || ctx.measureText(last+' '+word).width>w) lines.push(word)
        else lines[lines.length-1]+=' '+word
      }
      const step=pt*1.12
      if (step*lines.length>h || lines.some(l=>ctx.measureText(l).width>w)) continue
      ctx.fillStyle=color
      ctx.textBaseline='middle'
      ctx.textAlign=align
      lines.forEach((l,i)=>ctx.fillText(l,x,y+h/2+(i-(lines.length-1)/2)*step))
      return
    }
    throw new Error('Texte hors cadre : '+value)
  }
  block(0,0,1080,1350,'#faf9f4')
  block(0,0,1080,263,ink)
  const issuer=e.name.match(/^(State Street SPDR|BNP Paribas Easy|Global X|VanEck|Amundi|iShares|Xtrackers|WisdomTree|Vanguard|SPDR|Invesco|L&G|HSBC|CoinShares|Bitwise|21Shares|UBS|Avantis|JPM) /)?.[1] || ''
  const title=e.name.slice(issuer.length).trim().replace('UCITS ETF','').trim()
  line([issuer.toUpperCase(),e.name.includes('UCITS ETF') && 'UCITS ETF',place.ticker,pea].filter(Boolean).join('   ·   '),55,15,970,46,32,'#a0e3ca')
  line(title,52,61,976,116,69,'white',700)
  line(benchmark || e.category,55,179,970,75,35,'white',400)
  if (rank) {
    line(pct(rank.weight),50,274,498,137,121,green)
    const group=type==='fonds sous-jacents'?'3 premiers fonds sous-jacents':'3 premières '+type
    line(group,552,276,480,71,38)
    line(scope+' au '+rank.asOf.split('-').reverse().join('/'),552,349,480,50,32,ink,400)
    rank.rows.slice(0,3).forEach(({label,weightPct},i)=>{
      const y=408+68*i
      line(compact(label),53,y,560,66,35)
      const width=222*weightPct/rank.rows[0].weightPct
      block(630,y+24,222,19,'#d4dfdc',9)
      block(630,y+24,width,19,green,Math.min(9,width/2))
      line(pct(weightPct),1028,y,166,66,35,ink,600,'right')
    })
    line('Barres relatives à la première ligne · total avant arrondi',1027,615,975,34,28,ink,400,'right')
  } else {
    line(model.fee+' / an',52,285,970,116,90,green)
    line(model.angle,56,410,965,228,44)
  }
  block(50,657,980,75,'#d9eee5',16)
  line(model.insight,540,660,946,69,34,ink,600,'center')
  line(rank ? model.fee+' / an' : model.method,55,740,380,62,47,green)
  line(rank ? (e.swapFee?'Frais de gestion':'Frais annuels') : 'Structure',55,801,380,47,30,ink,400)
  line(assets?.value || place.ticker,452,740,575,62,47,green)
  line(assets?'Encours · '+assets.label:place.exchange,452,801,585,47,30,ink,400)
  line([model.structure,e.swapFee && 'Swap '+e.swapFee.split(' par')[0]].filter(Boolean).join(' · '),54,848,972,66,32)
  line([model.domicile,place.exchange+' en '+place.currency,e.shareCurrency && 'Part '+e.shareCurrency,'ISIN '+e.isin].filter(Boolean).join(' · '),54,916,972,65,30,ink,400)
  block(0,986,1080,238,'#e5eeea')
  if (entries.length) {
    line(heading,55,991,975,49,32)
    const cells=entries.slice(-6)
    cells.forEach(({label,value},i)=>{
      const cols=Math.min(3,cells.length-3*Math.floor(i/3))
      const x=540+(i%3-(cols-1)/2)*326, y=1044+(cells.length<=3?41:Math.floor(i/3)*86)
      line(label,x,y,318,37,29,ink,400,'center')
      line((value>0?'+':'')+pct(value),x,y+36,318,48,41,value<0?'#98382b':ink,600,'center')
    })
  } else {
    line(heading,53,1004,970,75,49)
    line((model.launch?'Lancement le '+model.launch.split('-').reverse().join('/')+'. ':'')+'Seul l’historique de la part est retenu. Les résultats d’un indice ne le remplacent pas.',54,1082,968,126,35,ink,400)
  }
  line('Risque de perte en capital · Pas un conseil financier',540,1234,1000,46,29,ink,400,'center')
  line('Épargnant Libre',540,1282,1000,55,41,ink,500,'center','ExportEditorial, Georgia, serif')
  return canvas
}
