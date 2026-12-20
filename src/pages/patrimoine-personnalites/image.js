import {loadPortfolioFont,posterFont} from '../investor-portfolio/type.js'

export async function render(model){
  await loadPortfolioFont()
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=1350
  const ctx=canvas.getContext('2d')
  const mint='#87f0c4', white='#f5fbff', soft='#bdd5db'
  function line(text,x,y,width,size,color=white,weight=700){
    do {ctx.font=posterFont(size--,weight)} while(ctx.measureText(text).width>width && size>=32)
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
