import { useState, useRef, useEffect } from 'react'
import { copyPublicationText } from '../../design-system/publicationActions.js'
import { downloadPublicationBlob } from '../../design-system/downloadBlob.js'
import { drawBrokerVersus } from './versus-image'
import { examples } from './scenarios'

async function paint(canvas, id) {
  const d = examples[id]
  const duel = id === 'a'
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  const ink = duel ? '#ffffff' : '#102d34'
  const green = duel ? '#ffda82' : '#006755'
  function block(x,y,w,h,color,r=0) {
    c.fillStyle=color
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    c.fill()
  }
  function line(text,x,y,size,weight=500,color=ink,align='left',max=964) {
    c.font=weight+' '+size+'px Arial, sans-serif'
    c.textAlign=align
    c.fillStyle=color
    if (c.measureText(text).width>max) throw Error('Texte trop long : '+text)
    c.fillText(text,x,y)
  }
  block(0,0,1080,1350,duel?'#090f26':'#faf8f1')
  line(d.tag,60,93,37,700,green)
  line(d.title,55,209,94,800)
  line(d.subtitle,60,286,48)
  if (duel) {
    const source=document.createElement('canvas')
    await drawBrokerVersus(source,'fortuneo','saxo')
    c.drawImage(source,0,140,1600,575,0,320,1080,388)
    for (let i=0;i<2;i++) {
      const x=270+i*540
      block(x-230,720,460,180,'#090f26',26)
      line(d.rows[i][2],x,813,92,800,green,'center')
      line(i?'Classic · 0,50 € / ordre':'Starter · 1er ordre',x,870,37,700,ink,'center')
    }
  } else {
    d.rows.forEach(([name,detail,value],i)=>{
      const y=352+i*236
      block(52,y,976,212,i?'#e1ece7':'#074f46',32)
      const color=i?ink:'#ffffff'
      line(name,92,y+89,55,700,color,'left',410)
      line(detail,92,y+159,40,500,color,'left',890)
      line(value,985,y+94,id==='seuil'?67:84,800,color,'right',475)
    })
    line(d.key,60,924,56,700,green)
  }
  d.lines.forEach((s,i)=>line(s,60,990+i*57,44))
  line('Actions en ligne hors promo · 13/12/2026',540,1198,38,500,ink,'center')
  line('Pas un conseil financier',540,1249,36,500,ink,'center')
  line('Épargnant Libre',540,1320,44,800,green,'center')
}

function Preview({ id }) {
  const canvas=useRef(null)
  const [status,setStatus]=useState('')
  useEffect(()=>{
    let active=true
    paint(canvas.current,id).then(()=>active && setStatus('ok')).catch(e=>active && setStatus(e.message))
    return ()=>{active=false}
  },[id])
  const tweet=examples[id].tweet
  return <div style={{display:'grid',gap:12}}>
    <canvas ref={canvas} style={{width:'100%',height:'auto'}} aria-label={examples[id].title}/>
    {status && status!=='ok' && <p role="alert">{status}</p>}
    <textarea readOnly aria-label="Tweet" value={tweet} rows={10} style={{padding:12,width:'100%'}}/>
    <button disabled={status!=='ok'} onClick={()=>copyPublicationText(tweet)}>Copier le tweet</button>
    <button disabled={status!=='ok'} onClick={()=>canvas.current.toBlob(blob=>blob ? downloadPublicationBlob(blob,'courtiers-'+id+'.png') : setStatus('Échec du PNG'))}>Télécharger le PNG</button>
  </div>
}

export default function Atelier() {
  const [id,select]=useState('b')
  return <section id="atelier" style={{maxWidth:550,margin:'auto',padding:12}}>
    <style>{'#atelier button{padding:12px;background:#075948;color:white;border-radius:12px;cursor:pointer}#atelier button[aria-pressed=true]{background:#102839;outline:3px solid #e8ad51}'}</style>
    <h2>Courtiers · simulations du 13 décembre 2026</h2>
    <p>Atelier hors publication. Actions entières, hors taxes et spread.</p>
    <div style={{display:'flex',flexWrap:'wrap',gap:10,margin:'18px 0'}}>
      {Object.keys(examples).map((key,i)=><button id={'ex-'+key} key={key} aria-pressed={id===key} onClick={()=>select(key)}>{['100 € · A','100 € · B','Achat','Change','Seuil'][i]}</button>)}
    </div>
    <Preview key={id} id={id}/>
  </section>
}
