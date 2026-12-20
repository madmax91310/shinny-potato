// UI validates producer-proposed destinations rather than trusting arbitrary
// URLs or inventing inputs for tools which have no matching entry contract.
export function validatedRadarActions(event) {
  return (event.toolActions??[]).filter(action=>
    action.kind==='etf-sheet'&&/^\/fiches-etf\?isin=[A-Z]{2}[A-Z0-9]{10}$/.test(action.to)&&action.stage==='qualified-catalogue'
  ).slice(0,2)
}
