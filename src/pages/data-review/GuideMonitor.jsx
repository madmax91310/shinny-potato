import {useEffect, useState} from 'react'
import {Link} from 'react-router-dom'

import {rotation, thursday} from '../tweet-bank/guidePlan.js'

export default function GuideMonitor({today}) {
  const [report,setReport] = useState()
  useEffect(()=>{
    const controller = new AbortController()
    fetch(import.meta.env.BASE_URL+'data/etf-guide-review.json',{cache:'no-store',signal:controller.signal})
      .then(r=>r.ok?r.json():null).then(setReport).catch(()=>{if(!controller.signal.aborted)setReport(null)})
    return ()=>controller.abort()
  },[today])
  const entries = Object.values(report?.guides ?? {})
  const stale = !report || (Date.parse(today)-Date.parse(report.run))/86400000 >= 2
  const actions = entries.filter(row=>row.blocked || !row.expires || row.expires < today)
  const grouped = Object.groupBy(actions,row=>row.reason || 'Échéance dépassée')
  const next = thursday(today)
  const guide = id => report?.guides?.[id?.slice(10)]
  const pick = rotation(next,()=>false)
  const scheduled = guide(pick.scheduled)
  const first = (Date.parse(next)-Date.parse(pick.cycle))/604800000
  const alternative = rotation(next,(id,cycle,index)=>index >= first && !guide(id)?.blocked && guide(id)?.expires >= next)
  const recovered = entries.filter(row=>row.recovered === report.run)
  return <section>
    <h2>Guides ETF du jeudi</h2>
    {report===undefined ? 'Chargement…' : stale && <p role="alert">Collecte absente ou interrompue. Vérifier la dernière exécution quotidienne.</p>}
    {report && <><p>Contrôle du {report.run} · {entries.length-actions.length} guides à jour avant repos · {actions.length} à traiter</p>
      <p>Jeudi {next} · {scheduled?.title}. {alternative.substitute
        ? 'Le prochain guide disponible dans le calendrier est '+guide(alternative.selected).title
        : !alternative.selected && 'Jeudi découvert avant prochaine collecte.'}</p>
      {Object.entries(grouped).map(([reason,rows])=><p key={reason} role="alert">{reason} · {rows.map(t=>t.title).join(' · ')}. Vérifier les sources avant reprise.</p>)}
      {!!recovered.length && <p>Retour à la normale · {recovered.length} guides.</p>}
      <details><summary>Échéances et contrôles des sources</summary>
        {Object.entries(report.issues).map(([key,row])=><p key={key}><a href={row.url}>{key}</a> · {row.reason}</p>)}
        <ol>{entries.sort((a,b)=>String(a.expires).localeCompare(b.expires)).map(row=><li key={row.title}>{row.title} · {row.expires || 'sans validation'} {row.sources.map(k=><a key={k} href={report.proofs[k]?.url || report.issues[k]?.url}> [{k}]</a>)} {row.unavailable && '· reprise automatique attendue'}</li>)}</ol>
      </details></>}
    <Link to="/banque-tweets?category=Guide%20ETF">Voir la sélection et les remplacements du profil</Link>
  </section>
}
