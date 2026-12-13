// Adapt immutable evidence from the detection itself. Never read the final cache,
// the audit shortlist or a later document to decide what was known at this instant.
import {documentKey} from '../lib/radar-decisions.mjs'

const fold = value => String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const audiences = [
  [/pea|etf|ucits|indice boursier|cotations|fonds obligataires/, 'Investisseurs particuliers'],
  [/retraite|\bper\b|pension/, 'Épargnants préparant leur retraite'],
  [/fraud|piratage|arnaque|attaque|carte bancaire|banque|bancaire|panne/, 'Clients bancaires'],
  [/loyer|location|bail/, 'Locataires et bailleurs'],
  [/credit|immobil|emprunt|endett/, 'Emprunteurs et futurs propriétaires'],
  [/livret|assurance vie|epargne|placement|succession|fiscal|impot/, 'Épargnants français'],
  [/smic|salair|salarie/, 'Salariés'],
  [/energie|gaz|carburant|electricite|inflation|prix a la consommation|pouvoir d.achat/, 'Ménages français']
]
const background = /harcelement|class40|photography|sculpture|permis de recherches|gaz a effet de serre|stages de decouverte|infertilite|dividend announcement|prime standard|eurex|clearstream|supranational issuer|welcomes .*issuer|benefice net|rachat d.actions|millions de clients|levee de fonds|cac 40|bourse de paris|mbappe|alstom|industries? |industriels|numero vert|stocks en europe|region la moins|\bcooperative u\b/
const routine = /offerts? (chez|pour|a l|sur)|euros offerts|euros d.avantages|offres .*moins cheres|pourquoi ouvrir|les meilleurs contrats|en tete du cac/
const subject = /epargn|retraite|assurance vie|emprunt|credit|immobil|loyer|bail|livret|\bper\b|\bpea\b|inflation|prix a la consommation|endett|fraud|bancaire|panne|arnaque|piratage|attaque|succession|pret|placement|frais|plafond|taux|fiscal|impot|banque|remboursement|agences|etf|investiss|depot|prelevement/
const primaryHosts = /^(?:www\.)?(?:insee\.fr|banque-france\.fr|service-public\.gouv\.fr|economie\.gouv\.fr|observatoires-des-loyers\.org|paris\.notaires\.fr|hanetf\.com|amf-france\.org)$/
function stageOf(t,field) {
  if (/dementi|dement /.test(t)) return 'denial'
  if (/rectificatif|corrigendum/.test(t)) return 'correction'
  if (/promulgu/.test(t)) return 'enacted'
  if (/entre en vigueur|entree en vigueur/.test(t)) return 'effective'
  if (/vote par|adopte par|supprime par les deputes/.test(t)) return 'vote'
  if (/projet|piste du|proposition|intentions|envisage/.test(t)) return 'project'
  if (/rumeur/.test(t)) return 'rumor'
  return field === 'publication' ? 'study' : 'announcement'
}
export function fromDetection(e,d,authorities=new Map()) {
  const title = e.title || e.label || e.field
  const t = fold(title)
  const url = e.sourceUrl
  const extract = e.evidence?.excerpt || ''
  const hash = e.evidence?.sourceHash
  const press = e.evidenceLevel === 'journalistic' || d.sourceId === 'www.moneyvox.fr'
  const stage = stageOf(t,e.field)
  let host
  try { host = new URL(url).hostname } catch { /* an invalid link cannot confirm anything */ }
  const audience = audiences.find(([re])=>re.test(t))?.[1]
  const technical = d.category === 'technical' || d.category === 'incident'
  const c = {
    fact:d.subjectId, material:d.version, stage, detected:e.detectedAt, published:d.publishedAt,
    effective:d.effectiveAt, change:title, audience, url, hash, extract, press,
    primary:!press && primaryHosts.test(d.sourceId) && host === d.sourceId,
    block:d.exclusion || (d.silent ? 'silent' : null), maintenance:technical,
    etf:e.family==='etf', france:null, different:null, impact:null,
    // Legal status and publication time are not inferred from a price observation.
    newFact:undefined, substantial:undefined
  }
  if (technical || c.block) return c
  // Optional facts must be attached to this document at detection, never to its
  // final cached version. A publisher name alone is not a verified primary.
  const fact = e.evidence?.confirmedFact
  if (fact && authorities.get(fact.issuerHost)?.has(fact.fact) && !press && e.evidenceLevel === 'official' && fact.digest === hash &&
      fact.url === url && fact.published === c.published && extract?.includes(fact.change) &&
      fact.issuerHost === host && d.sourceId === fact.issuerHost) {
    for (const field of ['fact','material','stage','change','impact','audience','france','different',
                         'costOfWaiting','deadline','substantial','newFact','conflict','confirmation'])
      c[field] = fact[field]
    c.primary = true
    c.etf ||= fact.product === 'etf'
    c.promotion = fact.recurring === true || routine.test(t)
    return c
  }
  // A dated licence is not an account transfer, a service launch or a new guarantee.
  if (!press && host === 'www.revolut.com' && /^https:\/\/www\.revolut\.com\/fr-FR\/news\//.test(url) &&
      /receives french banking licence/.test(t) &&
      /has been granted a full banking licence/.test(extract) && /decision formally adopted by the ECB/.test(extract) &&
      !/correction|denial|denied|previously|update|withdrawn|revoked/.test(fold(title+' '+extract))) {
    return {...c, primary:true,france:true,stage:'announcement',fact:host+' / licence bancaire française',
      material:'octroi',change:'Revolut annonce avoir obtenu un agrément bancaire français.',
      audience:'Clients français de Revolut',impact:'Une nouvelle entité est agréée. Aucun transfert de compte n’est établi par cette annonce.',
      newFact:true,substantial:true,publicationDayOnly:true,
      costOfWaiting:'Expliquer le jour de l’annonce la différence entre agrément et transfert des comptes.'}
  }
  if (host === 'www.boursobank-group.com' && !press && /wero/.test(t) && /en vue d.integrer/.test(fold(extract)))
    return {...c,primary:true,france:true,stage:'project',audience:'Clients de la banque',
      impact:'Le partenariat prévoit un nouveau moyen de paiement, sans prouver sa disponibilité immédiate.'}
  if (host === 'groupe.boursedirect.fr' && !press && /pret de titres/.test(t) &&
      /s.ouvre desormais aux comptes pea/.test(fold(extract))) {
    return {...c, primary:true, france:true, stage:'available',
      audience:'Détenteurs de PEA chez ce courtier',
      impact:'Le prêt de titres devient possible sous conditions. Comparer rémunération et risques.'}
  }
  if (press) {
    const article = url?.match(/^(https:\/\/[^/]+)\/.*?\/actualites\/(\d+)\//)
    if (article) c.fact = article[1]+'/actualites/'+article[2]
  }
  if (c.published && /piratage|attaque|operations frauduleuses/.test(t) && /credit mutuel|banque|groupe/.test(t)) {
    // Tentative association by month, not an identity for delivery.
    const actor = t.match(/(?:credit mutuel|banque|groupe) [a-z]+/)?.[0]
    if (actor) c.related = actor+' · incident · '+c.published.slice(0,7)
  }
  if (/livret a/.test(t) && /plafon/.test(t) && c.published)
    c.related = 'Livret A · plafond · '+c.published.slice(0,4)
  if (/inflation|prix a la consommation/.test(t) && c.published)
    c.related = 'Prix · '+c.published.slice(0,7)
  if (routine.test(t)) c.promotion = true
  if (background.test(t) || (!subject.test(t) && e.family!=='etf'))
    c.irrelevant = 'Aucun changement de placement, de crédit ou de droits établi pour les particuliers.'
  if (/sur un mois/.test(t) && /prix a la consommation/.test(t) || /unite urbaine|conjoncture immobiliere|risques climatiques/.test(t))
    c.irrelevant = 'Repère local ou périodique sans modification des conditions de crédit ou d’épargne.'
  if (/que faire si|tout savoir sur|dans quels cas/.test(t))
    c.irrelevant = 'Guide pratique sans nouvelle disposition établie.'
  if ((e.field === 'index' && e.family==='economie') || e.field === 'filing')
    c.irrelevant = 'Point de série ou déclaration courante sans rupture démontrée.'
  if (['ter','managementFee'].includes(e.field) || e.field?.startsWith('fees:')) {
    if (!c.promotion) delete c.irrelevant
    c.stage = 'change'
    c.impact = 'Frais potentiellement modifiés. Vérifier la base de calcul et la date tarifaire.'
  }
  // Same dated release with two extraction paths. Preserve subsequent corrections.
  if (/credits aux particuliers - \d{4}-\d{2}/.test(t) && d.sourceId==='www.banque-france.fr') {
    c.fact = documentKey(url)
    c.stage = 'study'
    c.material = t.match(/credits aux particuliers - \d{4}-\d{2}/)[0]
  }
  if (c.primary && !c.etf && extract && /\d/.test(extract) &&
      /credit|immobili|loyer|prix a la consommation|endett|fraude|arnaque/.test(t)) {
    c.france = true
    c.impact = /arnaque|fraude/.test(t) ? 'Vérifier ses droits et les conditions du remboursement.' :
      /prix a la consommation/.test(t) ? 'Comparer le rendement de son épargne à la hausse des prix, en précisant la période.' :
      /loyer/.test(t) ? 'Situer un loyer dans le périmètre étudié.' :
      'Situer le coût ou le poids du crédit dans le budget des ménages concernés.'
  }
  if (c.stage === 'study' && /prix a la consommation/.test(t) && /estim|provisoire/.test(fold(extract)))
    c.change = 'Estimation provisoire. '+title
  if (press && /plafon/.test(t) && /livret a/.test(t))
    c.impact = 'Un plafond plus élevé changerait la capacité de versement. Vérifier le texte et sa date, sans présenter la hausse comme acquise.'
  if (press && /piratage|attaque|operations frauduleuses/.test(t))
    c.impact = 'Établir la banque touchée, les pertes des clients et la persistance de l’incident auprès de la banque.'
  if (press && /prelevement|fiscal|succession/.test(t))
    c.impact = 'Contrôler le stade du texte, les avoirs concernés et la date d’application.'
  if (press && /plan d.epargne retraite/.test(t))
    c.impact = 'Comparer la notice du contrat et les frais. La seule souscription en ligne ne prouve pas une économie.'
  if (press && /credit immobilier/.test(t))
    c.impact = 'Vérifier le taux, la durée et les emprunteurs éligibles. Un baromètre ne constitue pas une offre.'
  if (c.etf && !c.impact) c.impact = 'Confirmer l’accès français, le coût total et la différence avec les ETF existants.'
  return c
}
