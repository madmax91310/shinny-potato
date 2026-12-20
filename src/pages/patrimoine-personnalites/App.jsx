import {useState,useEffect,useMemo} from 'react'
import PageHeader from '../../design-system/PageHeader'
import ChoicePicker from '../../design-system/ChoicePicker'
import Button from '../../design-system/Button'
import {copyPublicationText} from '../../design-system/publicationActions.js'
import {downloadImage} from '../../design-system/downloadImage.js'
import {categories,qualities,rotation,policy,groups,archives,openData} from './data'
import {angles,prepare,day} from './lib'
import {ecb} from './stories.js'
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
    {model.blocks?.length>1&&<details><summary>Post long ou fil de {model.blocks.length} messages</summary>
      {model.blocks.map((part,i)=><div key={part}><p className="pp-part">{part}</p>
        <Button disabled={!canvas} onClick={()=>copyPublicationText(part).catch(()=>setError('Copie indisponible'))}>Copier le message {i+1}</Button></div>)}
    </details>}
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

function Proof({d,model}){
  const sec=d.security
  const jo=d.id.startsWith('JO-')
  const table=d.table==='derivativeTransaction'?'II':'I'
  const source=sec?policy:jo?'https://echanges.dila.gouv.fr/OPENDATA/JORF/':openData
  return <>
    <h2>{d.name} · {model.title}</h2>
    {model.cards.map(([stamp,value,label,...details])=><div key={stamp}>
      <p>{stamp}</p><strong>{value} · {label}</strong><p>{details.join(" · ")}</p>
    </div>)}
    <p>{d.detail}</p>
    <p>{model.limit} {sec?'Seuls les titres en direct sont comptés.':'Le patrimoine net reste hors périmètre.'}</p>
    {!!model.rates.length&&<div><a href={ecb}>Taux de référence BCE (ZIP)</a>
      <p>Prix déclarés en dollars divisés par le nombre de dollars pour un euro. Arrondi à l’euro après addition des montants convertis. Aucun calcul de gain net.</p>
      {model.rates.map(line=><p key={line}>{line}</p>)}</div>}
    <h3>Pièces consultées le {day(d.collected)}</h3>
    {d.schedule&&<a href={d.schedule}>SEC · 13G/A du 17/06/2026 · rubrique 4</a>}
    {sec?<p><a href={d.url}>SEC · Form {d.document} · {d.company}</a><br/>
      {d.owner} · Tableau {table}, {d.table==='nonDerivativeHolding'?'détention':'opération'} nº {d.row}, solde D.
      {' '}{d.security}. Dépôt public du {day(d.published)}.</p>:
      d.reports.map(r=><div key={r.ref}>
        <a href={r.url}>{r.archive?'Journal officiel · JORFTEXT':jo?'Journal officiel via Pappers · JORFTEXT':'HATVP · Copie XML archivée · '}{r.ref}</a>
        {r.archive?<p>Fin de mandat · II, V, XII et XIV. SCI et assurance-vie au {day(r.date)}, signature du {day(r.signed)}, publication du {day(r.published)}.</p>:
        <p>Déclaration de situation patrimoniale · {jo?(r.surrenderCents?'Rubriques I, II, V et XII. Signature du ':'Rubrique XII. Signature du ')+day(r.date)+', publication du '+day(r.published)+'.':
          r.section+' / '+r.field+', ligne(s) '+r.lines.join(', ')+'. Dépôt du '+day(r.filed)+', archive du '+day(r.captured)+'. Date de publication inconnue.'}</p>}
        {!jo&&r.date===r.filed&&<p>Le dépôt date la déclaration. La date de valorisation précise reste inconnue.</p>}
        {r.values.length>1&&<p>{r.values.map(n=>(n/100).toLocaleString('fr-FR')+' €').join(' + ')}</p>}
      </div>)}
    <a href={source}>{sec?'Réutilisation des dépôts SEC':jo?'Fonds du Journal officiel':'Données ouvertes HATVP'}</a>
  </>
}

export default function App(){
  const [archive,setArchive]=useState(false)
  const entries=archive?archives:rotation
  const [cat,category]=useState('')
  const [quality,qualityFilter]=useState('')
  const [date,filterDate]=useState('')
  const [choice,choose]=useState({})
  const [past,save]=useState(read)
  const [notice,setNotice]=useState('')
  function filter(set){
    return value=>{ set(value); choose({}); setNotice('') }
  }
  const list=entries.filter(d=>(!cat||cat===d.category)&&(!quality||quality===d.quality)&&(!date||d.periods.some(p=>day(p.date)===date)))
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
        <h2>{archive?'Archives':'Catalogue'} · {list.length} sur {entries.length}</h2>
        <p className="pp-note">{archive?'Anciens blocs américains, participations familiales et biens bruts déclarés au Brésil.':'Déclarations françaises et actions en direct. Chaque solde se lit à la date indiquée.'}</p>
        <Button variant="secondary" onClick={()=>{
          setArchive(!archive)
          category('')
          qualityFilter('')
          filterDate('')
          choose({})
          setNotice('')
        }}>{archive?'Retour au catalogue':'Voir les archives'}</Button>
        <Select label="Catégorie" values={archive?categories:groups} value={cat} onChange={filter(category)} all="Toutes les catégories"/>
        <Select label="Qualité documentaire" values={qualities.filter(q=>entries.some(x=>x.quality===q))} value={quality} onChange={filter(qualityFilter)} all="Toutes les sources"/>
        <Select label="Date de référence" values={[...new Set(entries.flatMap(x=>x.periods.map(p=>day(p.date))))]} value={date} onChange={filter(filterDate)} all="Toutes les dates"/>
        {d && <>
          <div className="pp-field">Personnalité<ChoicePicker key={String(archive)} aria-label="Personnalité" value={d.id} onChange={e=>choose({id:e.target.value})}>{list.map(x=><option key={x.id} value={x.id}>{x.name} · {x.company||x.date.slice(0,4)}</option>)}</ChoicePicker></div>
          {!archive&&<Button variant="secondary" onClick={suggest}>Suggérer un autre sujet</Button>}
          {model?.key && <div className="pp-evidence">
            {!archive?<Proof d={d} model={model}/>:angle==='Actionnariat'?<>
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
          <p><a href="https://www.data.gouv.fr/api/1/datasets/5979b06088ee380e9896013c/">HATVP sur data.gouv.fr</a> · Flux indisponible le 20/12/2026. Les copies historiques sont datées et vérifiées séparément. Les déclarations à consultation restreinte sont exclues.</p>
          <p><a href={policy}>Réutilisation des dépôts publics EDGAR</a>. Les estimations de fortune restent en attente de sources indépendantes réutilisables.</p>
        </details>
      </section>
      {model?.key?<Preview key={model.key} model={model} used={used} toggle={toggle}/>:<section><h2>{model?.warning||'Aucune fiche pour ces filtres'}</h2><p>Seuls les dossiers vérifiés pour ce périmètre peuvent être utilisés.</p></section>}
    </div>
  </div>
}
