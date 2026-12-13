import {useEffect, useState} from 'react'
import {anniversaryPriceComparisonIssue} from '../../data/anniversary-price-quality.js'
import {resolveAnniversaryLevel} from '../../data/anniversary-levels.js'
import {ANNIVERSAIRE_ELIGIBLE_ASSETS, ANNIVERSAIRE_EXCLUDED_ASSETS} from './data/anniversaryHistory.js'

export function useLevelClock(isAnniversaire, isComparatifCurrent, observationA, observationB) {
  // The earlier leg governs the entire comparison, including the cached preview.
  const [, refreshClock] = useState(0);
  const expires = row => row?.asOf ? Date.parse(row.asOf) + row.maxAgeDays * 86400000 : Infinity;
  const validUntil = isAnniversaire ? Math.min(expires(observationA), isComparatifCurrent ? expires(observationB) : Infinity) : Infinity;
  useEffect(() => {
    if (!Number.isFinite(validUntil)) return;
    let timer;
    function check() {
      clearTimeout(timer);
      const delay = validUntil - Date.now();
      if (delay < 0) refreshClock(n => n + 1);
      else timer = setTimeout(check, Math.min(delay + 1, 2147483647));
    }
    check();
    const events = ['focus', 'pageshow', 'visibilitychange'];
    events.forEach(event => window.addEventListener(event, check));
    return () => {
      clearTimeout(timer);
      events.forEach(event => window.removeEventListener(event, check));
    };
  }, [validUntil]);
  return validUntil
}

export function levelIssue(asset) {
  return asset.anniversaryExclusionReason ?? anniversaryPriceComparisonIssue(asset,'1900-01',resolveAnniversaryLevel(asset.id,'')?.asOf ?? new Date())
}

export function LevelDetails() {
  return <details className="text-xs text-slate-400">
    <summary>{ANNIVERSAIRE_ELIGIBLE_ASSETS.length} actifs disponibles · pourquoi certaines absences ?</summary>
    <p className="mt-2">Prix, unités ou périodes non qualifiés : {ANNIVERSAIRE_EXCLUDED_ASSETS.map(a => a.label).join(', ')}.</p>
    {ANNIVERSAIRE_EXCLUDED_ASSETS.filter(a=>a.anniversaryCorporateActions?.length||a.anniversaryExclusionReason).map(a=><p key={a.id} className="mt-2">{levelIssue(a)}</p>)}
  </details>
}
