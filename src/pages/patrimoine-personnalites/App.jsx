import {useState,useEffect,useMemo} from 'react'
import PageHeader from '../../design-system/PageHeader'
import ChoicePicker from '../../design-system/ChoicePicker'
import Button from '../../design-system/Button'
import {copyPublicationText} from '../../design-system/publicationActions.js'
import {downloadImage} from '../../design-system/downloadImage.js'
import {categories,qualities,samples} from './data'
import {angles,prepare,day,euro} from './lib'
import {render} from './image'
import './style.css'

const storage='patrimoine-personnalites:v1'
function read(){
  try {
    const saved=JSON.parse(localStorage.getItem(storage))
    if(Array.isArray(saved)) return saved.filter(k=>typeof k==='string')
  }catch { /* Navigation privée */ }
  return []
}

function Select({label,values,value,onChange,all}){
  return <div className="pp-field">{label}<ChoicePicker aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
    {all && <option value="">{all}</option>}
    {values.map(v=><option key={v} value={v}>{v}</option>)}
  </ChoicePicker></div>
}

function Preview({model,used,toggle}){
  const [canvas,setCanvas]=useState()
  const [error,setError]=useState('')
  useEffect(()=>{
    let live=true
    render(model).then(c=>{if(live)setCanvas(c)}).catch(()=>{if(live)setError('Visuel indisponible. Export suspendu.')})
    return ()=>{live=false}
  },[model])
  return <section>
    <h2>Texte et visuel</h2>
    <p className="pp-tweet">{model.tweet}</p>
    <div className="pp-actions">
      <Button disabled={!canvas} onClick={()=>copyPublicationText(model.tweet).catch(()=>setError('Copie indisponible'))}>Copier le texte</Button>
      <Button disabled={!canvas} onClick={()=>downloadImage(canvas,'patrimoine-'+(model.demo?'demo-':'')+model.key.split('|')[0]+'.png')}>Télécharger le PNG</Button>
    </div>
    {error && <p role="alert">{error}</p>}
    {canvas && <img src={canvas.toDataURL()} alt={model.alt}/>}
    <details><summary>Texte alternatif</summary>{model.alt}</details>
    <Button variant="secondary" onClick={toggle}>{used?'Retirer de l’historique':model.demo?'Marquer comme relu':'Marquer comme publié'}</Button>
  </section>
}

export default function App(){
  const [demo,setDemo]=useState(true)
  const [cat,category]=useState('')
  const [quality,qualityFilter]=useState('')
  const [date,filterDate]=useState('')
  const [choice,choose]=useState({})
  const [past,save]=useState(read)
  const [notice,setNotice]=useState('')
  const catalog=demo?samples:[]
  const list=catalog.filter(d=>(!cat||cat===d.category)&&(!quality||quality===d.quality)&&(!date||d.periods.some(p=>day(p.date)===date)))
  const d=list.find(s=>s.id===choice.id)||list[0]
  const options=d?angles(d):[]
  const angle=d?.id===choice.id && options.includes(choice.angle)?choice.angle:options[0]
  const index=Math.max(0,d?.periods.findIndex(p=>day(p.date)===(date||choice.period))??0)
  const model=useMemo(()=>prepare(d,angle,index),[d,angle,index])
  const used=past.includes(model?.key)
  function suggest(){
    for(const entry of list)for(const a of angles(entry))for(const [i,p] of entry.periods.entries()){
      if(date && date!==day(p.date))continue
      const next=prepare(entry,a,i)
      if(next?.key && !past.includes(next.key) && next.key!==model?.key){
        choose({id:entry.id,angle:a,period:day(p.date)})
        setNotice('')
        return
      }
    }
    setNotice('Aucun autre angle inédit pour ces filtres.')
  }
  function toggle(){
    const next=used?past.filter(k=>k!==model.key):[model.key,...past]
    save(next)
    try {localStorage.setItem(storage,JSON.stringify(next)); setNotice('Historique local mis à jour.')}
    catch {setNotice('Historique temporaire pour cette session.')}
  }
  return <div className="pp">
    <PageHeader title="Le patrimoine des personnalités"/>
    <div className="pp-grid">
      <section>
        <h2>Catalogue</h2>
        <div className="pp-actions">{[false,true].map(v=><button key={String(v)} aria-pressed={demo===v} onClick={()=>{setDemo(v);setNotice('')}}>{v?'Démonstrations':'Publiables (0)'}</button>)}</div>
        <p className="pp-note">{demo?'Cas entièrement fictifs. Ces exemples servent à la relecture.':'Aucune pièce individuelle validée pour la republication.'}</p>
        <Select label="Catégorie" values={categories} value={cat} onChange={category} all="Toutes les catégories"/>
        <Select label="Qualité documentaire" values={qualities} value={quality} onChange={qualityFilter} all="Toutes les sources"/>
        <Select label="Date de valorisation" values={[...new Set(catalog.flatMap(x=>x.periods.map(p=>day(p.date))))]} value={date} onChange={filterDate} all="Toutes les dates"/>
        {d && <>
          <div className="pp-field">Personnalité<ChoicePicker aria-label="Personnalité" value={d.id} onChange={e=>choose({id:e.target.value})}>{list.map(x=><option key={x.id} value={x.id}>{x.name} · {x.id}</option>)}</ChoicePicker></div>
          <Select label="Angle" values={options} value={angle} onChange={a=>choose({id:d.id,angle:a,period:day(d.periods[index].date)})}/>
          <Button variant="secondary" onClick={suggest}>Suggérer un autre sujet</Button>
          <h2>{d.quality}</h2>
          <p>{d.method} · {d.organization} · {d.id} v{d.version}</p>
          {d.periods.map(p=><div key={p.date}><strong>{day(p.date)} · {p.scope}</strong>
            {p.rows.map(r=><p key={r.key}>{r.key} · {r.fraction*100} % — {r.quantity?r.quantity.toLocaleString('fr-FR')+' × '+euro(r.price):r.low!=null?euro(r.low)+' à '+euro(r.high):euro(r.amount)}</p>)}</div>)}
          <small>Publication fictive le {day(d.published)} · Collecte simulée le {day(d.collected)}</small>
        </>}
        <p role="status">{notice}</p>
        <details><summary>Historique local ({past.length})</summary>{past.map(k=><p key={k}>{k.split('|').join(' · ')}</p>)}</details>
        <details><summary>Sources et exclusions</summary>
          <p><a href="https://www.data.gouv.fr/api/1/datasets/5979b06088ee380e9896013c/">HATVP sur data.gouv.fr</a> · Métadonnées uniquement. Les déclarations à consultation restreinte sont exclues.</p>
          <p>Entrepreneurs, sportifs, artistes et créateurs de contenu — aucun dossier aux droits vérifiés. Revenus et gains de carrière ne mesurent pas la fortune.</p>
        </details>
      </section>
      {model?.key?<Preview key={model.key} model={model} used={used} toggle={toggle}/>:<section><h2>{model?.warning||'Aucun résultat exportable'}</h2><p>Seuls les dossiers vérifiés pour ce périmètre peuvent être utilisés.</p></section>}
    </div>
  </div>
}
