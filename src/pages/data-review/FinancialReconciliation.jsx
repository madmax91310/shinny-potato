import {lazy,Suspense,useEffect,useState} from 'react'
const FinancialCases=lazy(()=>import('./FinancialCases.jsx'))
export default function FinancialReconciliation(){
 const [report,setReport]=useState(null),[error,setError]=useState(false),[opened,setOpened]=useState(false)
 useEffect(()=>{const controller=new AbortController();fetch(`${import.meta.env.BASE_URL}data/financial-reconciliation.json`,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(r=>{if(r.schemaVersion!==1||!Array.isArray(r.rows)||r.summary.total!==r.rows.length)throw Error();setReport(r)}).catch(e=>{if(e.name!=='AbortError')setError(true)});return()=>controller.abort()},[])
 if(error)return <p role="status">Le suivi des écarts financiers n’a pas pu être chargé.</p>
 if(!report)return null
 return <section className="dr-reminders" aria-label="Écarts financiers à expliquer">
  <h2>{report.summary.open} écarts financiers encore inexpliqués</h2>
  <p>Document source : ces cas sont déjà classés dans le centre de suivi selon leur impact actuel. Ils ne s’ajoutent pas à son total.</p><p>{report.summary.total} comparaisons initiales conservées : {report.summary.corrected} erreurs corrigées sur preuve, {report.summary.correctedWithResidual} erreur{report.summary.correctedWithResidual>1?'s':''} corrigée{report.summary.correctedWithResidual>1?'s':''} avec un résidu marché/NAV encore à attribuer et {report.summary.nonComparable} comparaison non pertinente. Une nouvelle collecte ne clôture pas une différence entre une cotation et une valeur liquidative.</p>
  <details onToggle={e=>{if(e.currentTarget.open)setOpened(true)}}><summary>Consulter les cas et les pièces manquantes</summary>
   {opened&&<Suspense fallback={<p role="status">Chargement…</p>}><FinancialCases report={report}/></Suspense>}
  </details>
  <p><a href={`${import.meta.env.BASE_URL}data/financial-reconciliation.json`} download>Télécharger les {report.summary.total} comparaisons (JSON)</a></p>
 </section>
}
