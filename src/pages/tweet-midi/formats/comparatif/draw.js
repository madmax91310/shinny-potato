import { loadEditorialFont } from '../../../../lib/art-resources.js'

export async function draw(model) {
  if (model.error) throw new Error(model.error)
  await loadEditorialFont()
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  const ink = '#103c31', cream = '#faf8ef', accent = '#c5f3be'
  function box(x,y,w,h,color,radius=0) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,radius)
    ctx.fill()
  }
  // Measure at the actual export size. Never clip, ellipsize or horizontally compress.
  function block(value,x,y,width,height,max,min,options={}) {
    const { color=ink, left=false, serif=false, weight=700 } = options
    const words = value.split(/ +/)
    for (let size=max; size>=min; size--) {
      ctx.font = serif ? '500 '+size+'px ExportEditorial' : weight+' '+size+'px Arial, sans-serif'
      const fits = line => ctx.measureText(line).width <= width
      const lines = []
      for (const word of words) {
        const line = lines.at(-1)
        if (line && fits(line+' '+word)) lines[lines.length-1] += ' '+word
        else lines.push(word)
      }
      const step = size*1.14
      if (lines.length*step > height || !lines.every(fits)) continue
      ctx.textAlign = left ? 'left' : 'center'
      ctx.fillStyle = color
      ctx.textBaseline = 'middle'
      lines.forEach((s,i)=>ctx.fillText(s,x,y+(i-(lines.length-1)/2)*step))
      return
    }
    throw new Error('Libellé trop long pour le PNG — '+value)
  }
  const { funds, title, rows, note, result } = model
  const width = 1008/funds.length
  const center = i => 36 + (i+.5)*width
  box(0,0,1080,1350,cream)
  box(0,0,1080,306,ink)
  for (const x of [944,976]) {
    ctx.strokeStyle = accent
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(x,60,26,0,2*Math.PI)
    ctx.stroke()
  }
  const kind = funds.every(f=>f.kind==='ETF') ? 'ETF' : 'PLACEMENTS'
  block('COMPARATIF '+kind+'   /   '+funds.map(f=>f.ticker).join(' · '),54,61,850,66,34,28,{color:accent,left:true})
  block(title,54,191,970,202,79,38,{color:cream,left:true})
  funds.forEach((f,i)=>{
    const x = center(i)
    block(f.provider ?? f.kind,x,346,width-16,59,32,25,{weight:500})
    block(f.ticker,x,401,width-16,68,54,36)
  })
  rows.forEach(({name, short},i)=>{
    const y = 440+i*170
    if (!i) box(36,y,1008,164,accent,20)
    if (i===2) box(76,y-3,928,2,'#c9d5cb')
    block(name.toLocaleUpperCase('fr'),540,y+39,956,56,33,30)
    short.forEach((s,j)=>block(s.replace(/ %/g,'\u00a0%'),center(j),y+109,width-16,96,i?51:62,29))
  })
  box(36,958,1008,161,'#e5eee5',20)
  block(note,540,1039,955,148,43,32,{weight:500})
  const src = result ? 'Émetteurs · revenus réinvestis'+(result.fx.length?' · BCE':'') : 'Émetteurs et cotations'
  block(src+' · '+model.scope.replace('Données vérifiées le ','').replace('Au ',''),540,1160,1004,55,33,28,{weight:500})
  block(result?'Performances passées sans garantie · Risque de perte en capital':'Risque de perte en capital',540,1212,1010,56,33,28,{weight:500})
  block('Épargnant Libre',540,1296,980,85,57,51,{serif:true})
  return canvas
}
