import {useEffect, useState} from 'react'
import {anniversaryPriceComparisonIssue} from '../../data/anniversary-price-quality.js'
import {resolveAnniversaryLevel} from '../../data/anniversary-levels.js'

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
