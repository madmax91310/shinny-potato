import {loadPortfolioFont,posterFont} from '../investor-portfolio/type.js'

export async function render(model){
  await loadPortfolioFont()
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=1350
  const ctx=canvas.getContext('2d')
  const white='#f5fbff'
  if(model.editorial){
    const gold='#f5cb79'
    const [stamp,value,label,one,two]=model.cards[0]
    ctx.fillStyle='#081b30'
    ctx.fillRect(0,0,1080,1350)
    ctx.fillStyle=gold
    ctx.fillRect(72,81,62,7)
    line(model.suspended?'SUSPENDU • APERÇU PRIVÉ':model.banner,158,98,850,38,gold)
    line(model.name,72,232,936,84)
    line(model.title,72,322,936,55,gold,550)
    ctx.fillStyle='#112f4c'
    ctx.beginPath()
    ctx.roundRect(68,396,944,644,36)
    ctx.fill()
    line(stamp,110,487,860,48,'#d7e5f7',550)
    line(value,110,655,860,128,gold,800)
    line(label,110,741,860,54)
    ctx.fillStyle='#567087'
    ctx.fillRect(110,798,860,3)
    line(one,110,890,860,48,white,550)
    line(two,110,968,860,48,white,550)
    line(model.limit,72,1132,936,44,'#d7e5f7',500)
    line('Épargnant Libre',72,1270,510,52)
    line(model.credit,610,1270,405,41,gold)
    return canvas
  }
  const mint='#87f0c4', soft='#bdd5db'
  function line(text,x,y,width,size,color=white,weight=700){
    do {ctx.font=posterFont(size--,weight)} while(ctx.measureText(text).width>width && size>=(model.editorial?39:32))
    if(ctx.measureText(text).width>width) throw Error('Libellé trop long')
    ctx.fillStyle=color
    ctx.fillText(text,x,y)
  }
  ctx.fillStyle='#092537'
  ctx.fillRect(0,0,1080,1350)
  ctx.fillStyle=mint
  ctx.fillRect(72,77,64,10)
  line(model.demo?'DÉMONSTRATION':model.banner||'ACTIONS · USD',160,96,540,36,mint)
  line(model.scope.toUpperCase(),715,96,305,34,soft)
  line(model.name,72,223,936,76)
  line(model.title,72,314,936,54,mint,600)
  const pair=model.cards.length===2
  model.cards.forEach(([date,value,...items],i)=>{
    const x=72+i*480,w=pair?456:936
    ctx.fillStyle='#123d50'
    ctx.beginPath()
    ctx.roundRect(x,403,w,578,32)
    ctx.fill()
    line(date,x+30,498,w-60,45,soft)
    line(value,x+30,646,w-60,pair?72:102,mint,800)
    ctx.fillStyle='#376177'
    ctx.fillRect(x+30,702,w-60,3)
    items.forEach((s,j)=>line(s,x+30,780+j*72,w-60,pair?40:48,white,550))
  })
  line(model.limit,72,1085,936,41,soft,500)
  line('Épargnant Libre',72,1260,480,48)
  line(model.credit,610,1260,398,35,mint)
  return canvas
}
