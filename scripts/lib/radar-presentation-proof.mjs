// Reuse an existing connected field only for the exact values read by Radar.
// Dates come from the share or contract, never from the inventory run.
export function presentationProof(asset, f, observations, connections, catalog, records) {
  const [,family,id,key] = asset.id.split(':')
  const insurance = family === 'assurance'
  const type = insurance ? 'insurance' : 'scpi'
  const field = insurance ? (key === 'fees' && 'fees') :
    ({price:'price',distribution:'annual',minimum:'conditions',managementFee:'conditions',subscriptionFee:'conditions'})[key]
  if (!field || !['fees','price','distribution','minimum','managementFee','subscriptionFee'].includes(key)) return null
  const reject = reason => ({...f,reason,qualificationBlock:reason,nextAction:'Comparer le champ du Radar au document de la fiche et vérifier la dernière collecte.'})
  const matches = records[type].filter(r=>r.id===id)
  const record = matches[0]
  const source = record?.[field]
  const rows = connections.filter(r=>r.type===type && r.id===id && r.field===field)
  const row = rows[0]
  if (matches.length!==1 || !source || rows.length!==1 || !row.present || row.archived || row.requiresAction ||
      row.actionState!=='current' || row.state!=='current' || !row.sourceUrl || !row.checkedAt ||
      row.checkedAt!==record.checkedAt || row.sourceUrl!==source.sourceUrl)
    return reject('Source de la fiche absente, périmée ou contradictoire.')
  const proofs = catalog.find(a=>a.id===type+':'+id)?.fields.filter(p=>p.coverageReference?.field===field &&
    p.coverageReference.id===id && p.coverageReference.state==='current' && p.state==='connected' &&
    p.coverageReference.checkedAt===row.checkedAt && p.checkedAt===row.checkedAt && p.sourceUrls.includes(row.sourceUrl) &&
    p.workflows.some(w=>w.path==='.github/workflows/update-'+type+'.yml' && w.crons.length))
  if (proofs?.length!==1) return reject('Certificat ciblé de la fiche non retrouvé.')
  const values = new Map()
  let period = row.checkedAt, scope, unit = '%'
  if (insurance) {
    scope = source.scope
    for (const member of ['subscription','arbitrage','units','etfTrade']) values.set('fees:'+member,source[member])
  } else if (field==='annual') {
    const years = source.years ?? []
    const year = Math.max(...years.map(y=>y.year))
    const last = years.filter(y=>y.year===year)
    if (last.length!==1 || row.asOf!==year+'-12-31') return reject('Exercice annuel ambigu ou discordant.')
    period = String(year)
    scope = record.name+' · taux de distribution annuel'
    values.set(key,last[0].distribution)
  } else if (field==='price') {
    scope = 'SCPI '+record.name
    unit = '€'
    period = source.asOf
    if (!period || period!==row.asOf) return reject('Date du prix de souscription non confirmée.')
    values.set(key,source.value)
  } else {
    if (key==='managementFee' && !source.managementBasis) return reject('Assiette de gestion manquante.')
    scope = record.name+' · '+(key==='managementFee'?source.managementBasis:key)
    if (key==='minimum') unit = '€'
    values.set(key,source[key])
  }
  if ((row.asOf && ['conditions','fees'].includes(field)) || !scope || f.scope!==scope || f.key!==key || f.sourceIdentity!==id || f.asOf!==period ||
      f.checkedAt!==row.checkedAt || f.unit!==unit || f.sourceUrls?.length!==1 || f.sourceUrls[0]!==row.sourceUrl ||
      f.members?.length!==values.size || observations.length!==values.size ||
      [...values].some(([member,value])=>{
        const found=observations.filter(o=>o.field===member)
        const o=found[0]
        return !Number.isFinite(value) || !f.members.includes(member) || found.length!==1 ||
          o.value!==value || o.scope!==scope || o.unit!==unit || o.period!==period ||
          o.checkedAt!==row.checkedAt || o.sourceUrl!==row.sourceUrl
      })) return reject('Périmètre, date, source ou valeur du Radar différents de la fiche.')
  return {...f,state:'connected',coverageReference:{id,field},reason:null,nextAction:'Suivre la collecte du champ de la fiche.',
    qualificationEvidence:{kind:'exact-consumer-field-binding-v1',consumer:f.consumerCode,asset:id,field,
      checkedAt:row.checkedAt,asOf:row.asOf,sourceUrl:row.sourceUrl,members:[...values.keys()],scope,method:f.method}}
}
