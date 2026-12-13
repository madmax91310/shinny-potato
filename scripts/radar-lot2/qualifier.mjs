// Pure offline reducer. Its only output is a decision, never a delivery or receipt.
import {documentKey} from '../lib/radar-decisions.mjs'

const day = 86400000
const useful = text => typeof text === 'string' && text.trim().length > 0
const instant = text => {
  if (!/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/.test(text)) return NaN
  const date = Date.parse(text.slice(0,10))
  return Number.isFinite(date) && new Date(date).toISOString().startsWith(text.slice(0,10)) ? Date.parse(text) : NaN
}

function isDirect(link) {
  try {
    const url = new URL(link)
    return url.protocol === 'https:' && !url.username && !url.password && url.pathname.length>1
  } catch { return false }
}

export const stages = {
  rumor:'Rumeur', project:'Projet', vote:'Vote', enacted:'Promulgation', effective:'Entrée en vigueur',
  announcement:'Annonce', available:'Ouverture effective', active:'Incident en cours', resolved:'Incident résolu',
  correction:'Rectification', denial:'Démenti', study:'Publication', change:'Modification'
}
const alertStages = new Set(['enacted','effective','available','active','correction','denial','change','announcement'])
const archive = {
  coverage:'Nouvelle couverture, sans preuve de lancement.',
  'routine-measure':'Mesure courante, sans modification de contrat.',
  'source-conflict':'Incident de validation, aucune modification établie.',
  'filing-revision':'Révision technique du dépôt.',
  duplicate:'Reprise du même fait.',
  'source-revision':'Révision de source sans nouvelle conséquence.',
  'old-publication':'Document antérieur retrouvé tardivement.',
  migration:'Reprise de données, sans nouveau fait daté.',
  'wording-only':'Présentation modifiée, fond inchangé.',
  backfill:'Historique découvert à l’initialisation.',
  'listing-without-fr-impact':'Cotation sans changement démontré pour les particuliers français.',
  promotion:'Avantage commercial récurrent.'
}

// Claims carry an occurrence key (actor, product, fact and reference period),
// a stage and a material signature. No titles or media names as identity keys.
export function qualify(state, claim) {
  const c = claim
  const now = instant(c.detected)
  if (!Number.isFinite(now) || now < state.clock) throw Error('Détections hors chronologie')
  state.clock = now
  const published = instant(c.published)
  const key = JSON.stringify([c.fact,c.stage,c.material,c.effective ?? null])
  const prior = state.versions[key]
  const link = documentKey(c.url)
  const primary = c.primary === true && !c.press && isDirect(link) &&
    useful(c.extract) && /^[a-f0-9]{64}$/.test(c.hash)
  const dated = Number.isFinite(published) && published <= now
  const first = prior?.published ?? (dated ? c.published : null)
  const out = (decision, reason, extra={}) => ({
    ...c, decision, reason, firstPublication:first, firstDetection:prior?.detected ?? c.detected,
    proof:primary ? 'Extrait primaire avec empreinte' : c.press ? 'Presse seule' : 'Preuve à compléter',
    urgency:'aucune', message:'', ...extra
  })
  if (!c.maintenance && (c.block === 'older-version' || c.block === 'pending'))
    return out('Vérifier','Chronologie ou preuve de changement à confirmer.')
  if (c.promotion) return out('Archiver',archive.promotion)
  if (c.block || c.maintenance || c.irrelevant)
    return out('Archiver',archive[c.block] ?? c.irrelevant ?? 'Suivi technique sans actualité client.')
  if (!useful(c.fact) || !useful(c.material) || !Object.hasOwn(stages,c.stage))
    return out('Vérifier','Identité, étape ou nature du changement incertaine.')
  if (c.related) {
    const group = state.related[JSON.stringify(c.related)] ??= []
    if (link && !group.includes(link)) group.push(link)
  }
  const record = state.versions[key] ??= {detected:c.detected, published:first, links:[]}
  if (dated && (!record.published || published < instant(record.published))) record.published = c.published
  if (link && !record.links.includes(link)) record.links.push(link)
  const result = (decision,reason,extra) => out(decision,reason,{
    firstPublication:record.published, links:[...record.links], relatedLinks:[...(state.related[JSON.stringify(c.related)] ?? [])], ...extra
  })
  if (c.conflict) record.disputed = true
  if (record.disputed) return result('Vérifier','Sources contradictoires. Attendre une rectification explicite.')
  if (c.stage === 'rumor') return result('Vérifier','Rumeur. Aucune confirmation officielle.')
  if (!dated || (c.effective && !Number.isFinite(instant(c.effective))))
    return result('Vérifier','Date absente, invalide ou postérieure à la détection. La collecte ne la remplace pas.')
  if (record.qualified) return result('Archiver','Même fait et même étape déjà qualifiés. Preuve conservée.')
  if (primary && !record.primaryDate) record.primaryDate = c.published
  if (!primary)
    return result('Vérifier', c.press ? 'Article isolé. Retrouver la preuve primaire et sa portée.' : 'Justificatif primaire ou confirmation insuffisante.')
  if (c.stage === 'available' && c.effective && instant(c.effective) > now)
    return result('Vérifier','Ouverture annoncée dans le futur. Accès actuel non confirmé.')
  if (c.france === false) return result('Archiver','Offre hors de portée des particuliers français.')
  if (c.france !== true || (c.etf && c.different !== true))
    return result('Vérifier','Accès français ou avantage distinctif du produit non établi.')
  if (![c.impact,c.audience,c.change].every(useful))
    return result('Vérifier','Conséquence concrète ou public concerné à préciser.')
  if (c.stage === 'effective' && !(instant(c.effective) <= now))
    return result('Vérifier','Application non encore démontrée.')
  const timeline = state.timeline[JSON.stringify(c.fact)]
  if (timeline && published < timeline.date)
    return result('Vérifier','Document antérieur à la dernière étape confirmée.')
  if (timeline && published === timeline.date && c.stage === timeline.stage && timeline.key !== key)
    return result('Vérifier','Deux valeurs différentes sans ordre chronologique fiable.')
  if (record.primaryDate && published < instant(record.primaryDate))
    return result('Vérifier','Preuve antérieure à la confirmation connue.')
  if (c.stage === 'resolved' || c.stage === 'denial') state.closed[JSON.stringify(c.fact)] = c.stage
  if (state.closed[JSON.stringify(c.fact)] && ['active','announcement','available'].includes(c.stage))
    return result('Archiver','Fait déjà résolu ou démenti pour cette occurrence.')
  state.timeline[JSON.stringify(c.fact)] = {date:published,key,stage:c.stage}
  record.qualified = true
  if (['project','vote'].includes(c.stage))
    return result('Veille','Étape documentée, sans preuve que la mesure soit applicable.')
  if (c.stage === 'resolved') return result('Veille','Incident terminé. Actualiser le dossier, sans relancer l’alerte.')
  if (!alertStages.has(c.stage) || c.substantial !== true || !useful(c.costOfWaiting))
    return result('Veille','Information exploitable, aucune perte concrète à attendre le prochain créneau.')
  // Only an independently dated first official confirmation can start a new window.
  const start = c.confirmation === true ? record.primaryDate : record.published
  const precise = start.includes('T')
  const sameDay = c.publicationDayOnly === true && !precise && start ===
    new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(now)
  const inWindow = precise && now - instant(start) < day && instant(c.deadline) > now &&
    instant(c.deadline) <= instant(start)+day
  if (!(inWindow || sameDay) || c.newFact !== true)
    return result('Veille','Nouveauté ou fenêtre éditoriale immédiate non établie.')
  const message = [stages[c.stage]+' — '+c.change, c.audience+' · '+c.impact,
    'Publié le '+c.published+(c.effective ? ' · Effet le '+c.effective : ''),
    'Pourquoi maintenant ? '+c.costOfWaiting, c.url].join('\n')
  return result('Alerte théorique',c.costOfWaiting,{message,urgency:'éditoriale'})
}

export function emptyState() {
  return {versions:{},closed:{},timeline:{},related:{},clock:null}
}
