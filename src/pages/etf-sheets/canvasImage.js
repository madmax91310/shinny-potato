import { imageDate } from '../../lib/imageDate.js'
import { loadArtImage, loadEditorialFont } from '../../lib/art-resources.js'

const ink='#041831'
let ready
function outfit() {
  ready ??= new FontFace('SheetOutfit','url("'+import.meta.env.BASE_URL+'asset-art/coulisses/outfit.woff2")',{weight:'100 900'})
    .load().then(face=>document.fonts.add(face)).catch(error=>{ready=null;throw error})
  return ready
}
function object(ctx,image,family) {
  const globe=['world','asia','europe'].includes(family)
  function shadow(x,y,w,h,opacity) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(-0.15)
    ctx.scale(w,h)
    const light=ctx.createRadialGradient(0,0,0,0,0,1)
    light.addColorStop(0,'rgba(3,36,128,'+opacity+')')
    light.addColorStop(.55,'rgba(11,83,234,'+opacity*.58+')')
    light.addColorStop(1,'rgba(24,83,245,0)')
    ctx.fillStyle=light
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  shadow(707,714,561,89,.54)
  shadow(855,707,243,40,.72)
  ctx.save()
  ctx.filter='saturate(132%) contrast(115%)'
  if(globe) ctx.drawImage(image,503,-101,941,941)
  else ctx.drawImage(image,532,9,758,758)
  ctx.restore()
}
const currencies={EUR:'euros',USD:'dollars américains',JPY:'yens japonais'}
export async function renderETFImage(model) {
  if(model.blocked) throw new Error(model.blocked)
  const {family,title,e,issuer,period,place}=model
  if(!family || !title || !period || !issuer) throw new Error('Données de présentation incomplètes. Vérifiez la famille et la part.')
  const [image]=await Promise.all([loadArtImage('etf-ivoire/'+family+'.webp'),outfit(),loadEditorialFont()])
  await document.fonts.ready
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=1350
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#f9f1e8'
  ctx.fillRect(0,0,1080,1350)
  object(ctx,image,family)
  function text(value,x,y,width,size,weight=400,color=ink,align='left',font='SheetOutfit') {
    ctx.textAlign=align
    ctx.fillStyle=color
    while(size>=29) {
      ctx.font=weight+' '+size+'px '+font
      if(ctx.measureText(value).width<=width) {
        ctx.fillText(value,x,y)
        return
      }
      size--
    }
    throw new Error('Largeur insuffisante pour '+value)
  }
  function fit(value,width,height,max,weight,leading) {
    for(let size=max;size>=29;size--) {
      ctx.font=weight+' '+size+'px SheetOutfit'
      const lines=[]
      for(const word of value.split(' ')) {
        const last=lines.at(-1)
        if(!last || ctx.measureText(last+' '+word).width>width) lines.push(word)
        else lines[lines.length-1]+=' '+word
      }
      const metrics=lines.map(line=>ctx.measureText(line))
      const step=Math.max(Math.round(size*leading),...metrics.slice(1).map((m,i)=>
        Math.ceil(metrics[i].actualBoundingBoxDescent+m.actualBoundingBoxAscent+size*.055)))
      if(lines.length*step<=height && lines.every(line=>ctx.measureText(line).width<=width))
        return {lines,step,size,height:lines.length*step}
    }
    throw new Error('Nom trop long pour la fiche.')
  }
  ctx.letterSpacing='6px'
  text(issuer.toUpperCase()+'   /   '+place.ticker,50,86,604,34,740)
  ctx.letterSpacing='0px'
  const name=e.name.replace(' ('+title+')','')
  const sub=fit(name,488,212,53,450,1.08)
  const hero=fit(title,487,Math.min(352,493-sub.height),198,790,.94)
  const top=149+(508-hero.height-sub.height)/2
  hero.lines.forEach((s,i)=>text(s,39,top+hero.step*(i+.79),488,hero.size,790))
  sub.lines.forEach((s,i)=>text(s,47,top+hero.height+24+sub.step*(i+.74),490,sub.size,450))
  text('ISIN',51,848,615,36)
  text(e.isin,51,910,615,54,760)
  text('Frais annuels',709,848,337,36)
  text(model.fee.replace(' ','\u00a0'),709,910,337,58,760,'#0929ad')
  ctx.fillStyle=ink
  ctx.fillRect(41,955,998,1.5)
  text('Performances en '+(currencies[period.currency] || period.currency),43,1036,624,46,700)
  text('Au '+imageDate(period.asOf),1040,1036,347,39,600,ink,'right')
  const data=period.values.flatMap((v,i)=>Number.isFinite(v)?[{label:['1 mois','3 mois','1 an'][i],v:Number(v.toFixed(2))}]:[])
  data.forEach(({label,v},i)=>{
    const x=44+i*(1044/data.length)
    text(label,x,1110,311,38)
    const value=(v>0?'+':v<0?'−':'')+Math.abs(v).toLocaleString('fr-FR',{minimumFractionDigits:2})+'\u00a0%'
    text(value,x,1194,319,73,680,v<0?'#be202b':v>0?'#005443':ink)
  })
  text('Épargnant Libre',540,1304,945,57,500,ink,'center','ExportEditorial')
  return canvas
}
