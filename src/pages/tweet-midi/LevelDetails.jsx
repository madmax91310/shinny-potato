import {ANNIVERSAIRE_ELIGIBLE_ASSETS, ANNIVERSAIRE_EXCLUDED_ASSETS} from './data/anniversaryHistory.js'
import {levelIssue} from './anniversaryClock.js'

export function LevelDetails() {
  return <details className="text-xs text-slate-400">
    <summary>{ANNIVERSAIRE_ELIGIBLE_ASSETS.length} actifs disponibles · pourquoi certaines absences ?</summary>
    <p className="mt-2">Prix, unités ou périodes non qualifiés : {ANNIVERSAIRE_EXCLUDED_ASSETS.map(a => a.label).join(', ')}.</p>
    {ANNIVERSAIRE_EXCLUDED_ASSETS.filter(a=>a.anniversaryCorporateActions?.length||a.anniversaryExclusionReason).map(a=><p key={a.id} className="mt-2">{levelIssue(a)}</p>)}
  </details>
}
