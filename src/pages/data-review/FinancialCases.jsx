import {useState} from 'react'
import {financialImpact} from './review-summary.js'
import {Link} from 'react-router-dom'

export default function FinancialCases({report}){
 const [query,setQuery]=useState('')
 const rows=report.rows.filter(r=>(r.open||r.residualOpen)&&`${r.isin} ${r.name} ${r.year} ${r.original.marketSymbol}`.toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr')))
 return <>
   <label>Rechercher un écart financier<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ISIN, cotation, année…"/></label>
   <p>{rows.length} cas correspondants</p>
   {rows.map(r=><article className="dr-item" key={r.id}>
    <h3>{r.isin} · {r.year} · {r.original.marketSymbol}</h3><p>{r.status} : {r.reason}</p><p>{financialImpact(r).description}</p>
    {r.currentConsumer&&<p>Usage actuel : {r.currentConsumer.secured}. Ce raccordement conserve l’enquête sur la divergence historique.</p>}
    {r.currentCashRepair&&<p>Distributions corrigées : {r.currentCashRepair.events.map(e=>`${e.amount.toLocaleString('fr-FR')} ${e.currency} le ${e.exDate}`).join(' ; ')}. Série ajustée après correction : {r.currentCashRepair.correctedMarketReturn?.toLocaleString('fr-FR',{maximumFractionDigits:4})} % en {r.currentCashRepair.currency}. Le résidu reste ouvert et la fenêtre de cotation reste indisponible.</p>}
    {r.missingPiece&&<p>Pièces manquantes : {r.missingPiece}</p>}
    {r.latestCheck&&<p>Dernière tentative : {r.latestCheck.attemptedAt}. Calendrier officiel : {r.latestCheck.officialStatus==='validated'?'validé':'non qualifié'}. Historique de cotation : {r.latestCheck.marketStatus==='provider-validated'?'contrôlé auprès du fournisseur':'non qualifié'}. {r.open?'La cause initiale reste à expliquer.':'La correction documentée conserve le suivi du résidu.'}</p>}
    {r.resolutionEvidence&&<p><a href={r.resolutionEvidence} target="_blank" rel="noreferrer">Preuve de correction et reliquat ↗</a></p>}
    {r.latestCheck?.runUrl&&<p><a href={r.latestCheck.runUrl} target="_blank" rel="noreferrer">Dernier contrôle GitHub ↗</a></p>}
    <Link to={`/bibliotheque-donnees?id=${r.isin}`}>Ouvrir les données de la part</Link>
    <p><a href={r.proof} target="_blank" rel="noreferrer">Comparaison initiale et preuves ↗</a></p>
   </article>)}
 </>
}
