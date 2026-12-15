import {exposureView,publicationIssue} from './exposure.js'
import { useId, useState } from 'react'
import Button from '../../design-system/Button'
export default function ImageExport({ analysis, image, reason, filename, alt, children }) {
  const [feedback, setFeedback] = useState(null)
  const [selection,setSelection]=useState(null)
  const index=selection?.key===image.url?selection.index:0
  const pages=image.images||[]
  const url=pages[index]?.url||image.url
  const statusId = useId()
  const message = feedback?.url === image.url ? feedback.message : ''
  function download() {
    try { image.download(filename,index); setFeedback({url:image.url,message:'Téléchargement lancé. Si rien ne se passe, ouvre l’image pour l’enregistrer.'}) }
    catch { setFeedback({url:image.url,message:'Téléchargement impossible. Ouvre l’image pour l’enregistrer.'}) }
  }
  return <section className="dca-simple-card dca-simple-preview" aria-label="Image des expositions" aria-busy={image.busy}>
    <h2>Mon aperçu</h2>
    {pages.length>1&&<nav aria-label="Images à exporter"><p>Image {index+1} / {pages.length} · {pages[index]?.label}</p>{pages.map((page,i)=><Button key={page.id} variant="secondary" aria-pressed={i===index} onClick={()=>setSelection({key:image.url,index:i})}>{page.label}</Button>)}</nav>}
    {url ? <img src={url} alt={`${alt}${pages.length>1&&!['complete','both'].includes(pages[index].id)?` · ${pages[index].label}`:''}`} /> : <p>L’aperçu apparaîtra ici.</p>}
    <div className="dca-export-actions">
      <Button onClick={download} disabled={!image.url} aria-describedby={statusId}>Télécharger le PNG</Button>
      {image.url && <a href={url} target="_blank" rel="noreferrer">Ouvrir l’image</a>}
      {image.error && <Button variant="secondary" onClick={image.retry}>Réessayer l’image</Button>}
    </div>
    <p id={statusId} role="status" aria-live="polite">{reason || image.error || (image.busy ? 'Préparation de l’image…' : message)}</p>
    {analysis&&!analysis.errors.length&&['countries','sectors'].map(axis=><Coverage key={axis} axis={axis} exposure={analysis[axis]}/>)}
    {children}
  </section>
}

function Coverage({axis,exposure}){
 const v=exposureView(exposure),issue=publicationIssue(exposure)
 const pct=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:8})+' %'
 const title=axis==='countries'?'Pays':'Secteurs'
 return <div>
  {issue&&<p role="status">{title} · PNG indisponible · {issue}</p>}
  <details><summary>{title} · {pct(v.coverage)} ventilés sur {pct(v.eligible)} éligibles</summary>
   <p>Portefeuille {pct(exposure.total)} · hors périmètre {pct(exposure.neutralWeight)} · écart {pct(v.portfolioMissing)}</p>
   {!issue&&<p>Le graphique rapporte les poids à la part identifiée ({pct(v.coverage)} du portefeuille). Après regroupement, les pourcentages entiers sont répartis selon les plus forts restes. À reste égal, la première catégorie affichée passe en priorité.</p>}
   {v.group?.observations.some(x=>x.sourceUrl?.startsWith('https://etf.dws.com/'))&&axis==='countries'&&<p>Pour DWS, le pays est celui du tableau « Country » de l’émetteur. Son équivalence avec le pays de risque ou d’immatriculation reste à confirmer.</p>}
   {v.excludedAssets.map((x,i)=><p key={i}>{x.name} · {pct(x.weight)} hors périmètre {x.asOf}</p>)}
   {v.omitted.map((x,i)=><p key={i}>{x.label||x.asset} · {x.asOf} · {pct(x.weight)} · {x.reason}</p>)}
   {v.group?.observations.map(x=><p key={x.asset}>
    <a href={x.sourceUrl} target="_blank" rel="noreferrer">{x.label||x.asset} · {x.asOf}</a> · {pct(x.weight)} · {x.method?.startsWith('Full physical securities portfolio; registration country')?'Portefeuille physique DWS · pays et industrie publiés, solde net conservé':x.method}
    {x.adjustment!=null&&<> · titres positifs {pct(x.gross)} · trésorerie et dérivés {pct(x.adjustment)} · <a href={x.proof.sourceUrl} target="_blank" rel="noreferrer">Positions datées</a></>}
    {' · total source '}{pct(x.net)} {x.issue}
   </p>)}
  </details>
 </div>
}
