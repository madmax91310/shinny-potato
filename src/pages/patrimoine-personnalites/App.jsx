import {useState,useEffect,useMemo} from 'react'
import PageHeader from '../../design-system/PageHeader'
import ChoicePicker from '../../design-system/ChoicePicker'
import Button from '../../design-system/Button'
import {copyPublicationText} from '../../design-system/publicationActions.js'
import {downloadImage} from '../../design-system/downloadImage.js'
import {categories,qualities,catalog,policy} from './data'
import {angles,prepare,day} from './lib'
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
      <Button disabled={!canvas} onClick={()=>downloadImage(canvas,'patrimoine-'+model.key.split('|')[0]+'.png')}>Télécharger le PNG</Button>
    </div>
    {error && <p role="alert">{error}</p>}
    {canvas && <img src={canvas.toDataURL()} alt={model.alt}/>}
    <details><summary>Texte alternatif</summary>{model.alt}</details>
    <Button variant="secondary" onClick={toggle}>{used?'Retirer de l’historique':'Marquer comme publié'}</Button>
  </section>
}

export default function App(){
  const [cat,category]=useState('')
  const [quality,qualityFilter]=useState('')
  const [date,filterDate]=useState('')
  const [choice,choose]=useState({})
  const [past,save]=useState(read)
  const [notice,setNotice]=useState('')
  const list=catalog.filter(d=>(!cat||cat===d.category)&&(!quality||quality===d.quality)&&(!date||d.periods.some(p=>day(p.date)===date)))
  const d=list.find(s=>s.id===choice.id)||list[0]
  const options=d?angles(d):[]
  const angle=options[0]
  const model=useMemo(()=>prepare(d,angle),[d,angle])
  const used=past.includes(model?.key)
  function suggest(){
    const start=list.indexOf(d)+1
    for(const entry of [...list.slice(start),...list.slice(0,start)]){
      const next=prepare(entry,angles(entry)[0])
      if(next?.key && !past.includes(next.key) && next.key!==model?.key){
        choose({id:entry.id})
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
        <h2>Catalogue · {list.length} sur {catalog.length}</h2>
        <p className="pp-note">France · Parts des familles et holdings dans les sociétés cotées. Retrouvez aussi les blocs d’actions américains et les biens bruts déclarés au Brésil.</p>
        <Select label="Catégorie" values={categories} value={cat} onChange={category} all="Toutes les catégories"/>
        <Select label="Qualité documentaire" values={qualities.filter(q=>catalog.some(x=>x.quality===q))} value={quality} onChange={qualityFilter} all="Toutes les sources"/>
        <Select label="Date de référence" values={[...new Set(catalog.flatMap(x=>x.periods.map(p=>day(p.date))))]} value={date} onChange={filterDate} all="Toutes les dates"/>
        {d && <>
          <div className="pp-field">Personnalité<ChoicePicker aria-label="Personnalité" value={d.id} onChange={e=>choose({id:e.target.value})}>{list.map(x=><option key={x.id} value={x.id}>{x.name} · {x.ballot?x.date.slice(0,4):x.company}</option>)}</ChoicePicker></div>
          <Button variant="secondary" onClick={suggest}>Suggérer un autre sujet</Button>
          {model?.key && <div className="pp-evidence">
            {angle==='Actionnariat'?<>
            <h2>{d.name} · {d.company}</h2>
            <strong>{model.value} des actions ordinaires</strong>
            <p>{model.cards[0][0]} · {model.count} actions sur {model.total}. Pourcentage arrondi au centième.</p>
            <p>{d.detail}</p>
            <p>Aucune valorisation en euros ni déduction de dettes. {model.limit}</p>
            <h3>Pièce consultée le {day(d.collected)}</h3>
            <p><a href={d.url}>{d.section}</a> · Dépôt du {day(d.published)}.</p>
            <a href={policy}>Réutilisation des dépôts SEC</a>
            </>:d.ballot?<><h2>Présidentielle brésilienne de {d.date.slice(0,4)}</h2>
            <p>{model.title} · {d.lineCount} lignes en réaux brésiliens</p>
            <strong>{model.value}</strong>
            <p>{model.limit} Le {day(d.date)} correspond au premier tour. La date de valorisation de chaque bien est inconnue.</p>
            <h3>Pièces consultées le {day(d.collected)}</h3>
            <p><a href={d.url}>Tribunal Superior Eleitoral · CC BY</a><br/>
              Candidatos et Bens de candidatos, fichiers BR. Candidature {d.ballot} ({d.id.slice(2)}). Somme des valeurs déclarées, sans réévaluation.</p>
            <p><a href={'https://cdn.tse.jus.br/estatistica/sead/odsele/bem_candidato/bem_candidato_'+d.date.slice(0,4)+'.zip'}>Fichier des biens (ZIP)</a> · Extrait du {day(d.generated)}.</p>
            </>:<><h2>{d.company} · {day(d.date)}</h2>
            <p>{model.scope} · {model.count} actions × {model.price}</p>
            <strong>{model.value}</strong>
            <p>{model.limit} Aucun autre actif ou passif n’est évalué.</p>
            <h3>Pièces consultées le {day(d.collected)}</h3>
            <p><a href={d.form.url}>SEC · Form 4 du {day(d.form.published)}</a><br/>
              Tableau I, actions ordinaires. {d.form.holding?'Première ligne de détention indirecte après les opérations.':'Solde de l’opération '+d.form.row+', colonnes 5 et 6.'}
              {d.form.note && ' Note '+d.form.note.slice(1)+'.'} {d.id==='CRM' && 'Le dépôt ne ventile pas les actions détenues en nom propre ou via le trust révocable.'}
              {d.id==='NFLX' && ' Le trust est familial.'} {d.id==='NVDA' && ' Le trust est coadministré.'}
              {d.form.holding && ' Le solde direct de '+d.form.balance.toLocaleString('fr-FR')+' actions est exclu.'}
              {' '}Le volume de la dernière opération ({d.form.volume.toLocaleString('fr-FR')} actions) et les options ne sont pas ajoutés.</p>
            <p><a href={d.quote.url}>Morgan Stanley · 424B2 du {day(d.quote.published)}</a><br/>
              Historique {d.id}, clôture du {day(d.date)} en USD, sans conversion.</p></>}
          </div>}
        </>}
        <p role="status">{notice}</p>
        <details><summary>Historique local ({past.length})</summary>{past.map(k=><p key={k}>{k.split('|').filter((_,i)=>i!==1).join(' · ')}</p>)}</details>
        <details><summary>Sources et exclusions</summary>
          <p><a href="https://www.data.gouv.fr/api/1/datasets/5979b06088ee380e9896013c/">HATVP sur data.gouv.fr</a> · Contrôle du 20/12/2026, index et XML indisponibles. Les déclarations à consultation restreinte sont exclues.</p>
          <p><a href={policy}>Réutilisation des dépôts publics EDGAR</a>. Les estimations de fortune restent en attente de sources indépendantes réutilisables.</p>
        </details>
      </section>
      {model?.key?<Preview key={model.key} model={model} used={used} toggle={toggle}/>:<section><h2>{model?.warning||'Aucune fiche pour ces filtres'}</h2><p>Seuls les dossiers vérifiés pour ce périmètre peuvent être utilisés.</p></section>}
    </div>
  </div>
}
