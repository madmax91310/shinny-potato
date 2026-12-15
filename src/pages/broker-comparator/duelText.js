import { BROKER_TARIFFS } from '../../data/broker-tariffs.js'

import snapshot from '../../data/automated-broker-tariffs.json' with {type:'json'}

const names = {
  fortuneo: ['Fortuneo', 'FORTUNEO', 'Starter'],
  saxo: ['Saxo', 'SAXO BANQUE', 'Classic'],
  bourso: ['BoursoBank', 'BOURSOBANK', 'Découverte'],
  caidf: ['Crédit Agricole Île-de-France', 'CRÉDIT AGRICOLE ÎLE-DE-FRANCE', 'Invest Store Intégral'],
  ibkr: ['Interactive Brokers', 'INTERACTIVE BROKERS', 'Fixe SmartRouting'],
  tr: ['Trade Republic', 'TRADE REPUBLIC'],
  bd: ['Bourse Direct', 'BOURSE DIRECT'],
  xtb: ['XTB', 'XTB'],
}
const headings = {
  accounts: '📁 Enveloppes disponibles',
  paris: '🇫🇷 Actions sur Euronext Paris',
  us: '🇺🇸 Actions américaines sur CTO',
  fx: '💱 Frais de change sur CTO',
  plan: '📅 Investissement programmé sur ETF',
  fractions: '🧩 Actions fractionnées',
  custody: '🏦 Droits de garde',
  tax: '📝 Imprimé fiscal unique (IFU)',
}
const number = value => value.toLocaleString('fr-FR', { maximumFractionDigits: 5 }).replaceAll('\u202f', ' ')
const euro = n => number(n) + ' €'
const pct = n => number(n) + ' %'
const valid = (values, ...keys) => keys.every(key => Number.isFinite(values?.[key]) && values[key] >= 0)
const recent = (day, today) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today && Date.parse(today) - Date.parse(day) <= 7 * 86400000
const fresh = (record, today) => !!record?.sourceUrl && recent(record.checkedAt, today)
const rateKeys = {
  fortuneo: ['freeFee','threshold','rate'], saxo: ['rate','minimum'],
  bourso: ['minimum','threshold','rate'], tr: ['minimum'], xtb: ['threshold','rate'],
  caidf: ['small','middle','large','threshold','upperThreshold','annual','orders','ageStart','ageEnd'],
  ibkr: ['fixedRate','fixedMinimum'], bd: ['fee0','fee1','fee2','fee3','rate'],
}

function frenchFee(id, v, fields) {
  switch (id) {
    case 'fortuneo': return `${euro(v.freeFee)} pour le premier ordre du mois s’il ne dépasse pas ${euro(v.threshold)}, sinon ${pct(v.rate)}.`
    case 'saxo': return `${pct(v.rate)} par ordre, minimum ${euro(v.minimum)} avant plafonnement du PEA.`
    case 'bourso': return `${euro(v.minimum)} jusqu’à ${euro(v.threshold)}, puis ${pct(v.rate)} sur tout l’ordre. Achat minimum de 100 € sur PEA et 20 € sur CTO.`
    case 'caidf': return `${pct(v.small)} jusqu’à ${euro(v.threshold)}, puis ${pct(v.middle)} jusqu’à ${euro(v.upperThreshold)}, puis ${pct(v.large)}. Abonnement de ${euro(v.annual)}/an, offert dès ${v.orders} ordres exécutés par an ou de ${v.ageStart} à ${v.ageEnd} ans inclus.`
    case 'ibkr': return `${pct(v.fixedRate)} par ordre, minimum ${euro(v.fixedMinimum)} avant plafonnement du PEA.`
    case 'tr': return `${euro(v.minimum)} de frais de règlement par ordre ponctuel ou ${euro(fields.directPrice.values.fee)} avec Direct Price, frais de place inclus.`
    case 'xtb': return `0 % jusqu’à ${euro(v.threshold)} de transactions par mois civil, tous comptes cumulés. Au-delà, ${pct(v.rate)} sans minimum sur PEA.`
    case 'bd': return `${euro(v.fee0)} jusqu’à 500 €, ${euro(v.fee1)} jusqu’à 1 000 €, ${euro(v.fee2)} jusqu’à 2 000 €, ${euro(v.fee3)} jusqu’à 4 400 €, puis ${pct(v.rate)} sur tout l’ordre.` + (valid(v,'buyMinimumPea') ? ` Achat minimum de ${euro(v.buyMinimumPea)} sur PEA.` : '')
  }
}

function details(id, o, today, blocks, checks) {
  const name = names[id][0]
  const p = o?.profile ?? {}, fields = o?.fields ?? {}, v = o?.values
  function block(source, reason) {
    blocks.push(name + " — " + reason)
    checks.push({blocked:true, output:'Texte', field:name, reason, date:source?.checkedAt <= today ? source.checkedAt : null, url:source?.sourceUrl})
  }
  const current = r => fresh(r, today)
  const confirmed = r => current(r) && r.available === true
  // The text templates apply only to the terms explicitly confirmed for this offer.
  const proof = (key, values) => {
    const record = o?.duel?.[key]
    return current(record) && !record.suspended && record.scope && (!record.asOf || record.asOf <= today)
      && [record.sha256, record.clauseSha256].every(hash => /^[a-f0-9]{64}$/.test(hash))
      && Object.entries(values).every(([k,v]) => record.values?.[k] === v)
  }
  if (!proof('cap',{rate:.5})) block(o?.duel?.cap, 'plafond PEA et exécution dématérialisée non reconfirmés')
  if (id === 'bourso' && !proof('minimum',{pea:100,cto:20})) block(o?.duel?.minimum, 'minimums d’achat PEA et CTO non reconfirmés')
  if (id === 'xtb' && !proof('inactivity',{monthly:10,tradingDays:365,depositDays:90})) block(o?.duel?.inactivity, 'frais et exceptions d’inactivité non reconfirmés')
  const row = {}
  if (!confirmed(p.pea)) block(p.pea, 'accès au PEA non documenté à jour')
  else row.accounts = ['CTO', 'PEA', confirmed(p.pme) && 'PEA-PME', confirmed(p.jeune) && 'PEA Jeune'].filter(Boolean).join(', ') + '.'
  if (!current(o)) block(o, 'barème non vérifié depuis le ' + (o?.checkedAt ?? 'dernier contrôle'))
  const direct = fields.directPrice
  if (id === 'tr' && !current(direct)) block(direct, 'frais Direct Price non vérifiés à jour')
  if (!valid(v, ...rateKeys[id]) || (id === 'tr' && !valid(direct?.values, 'fee'))) {
    block(o, 'tarif ou frais de place incomplets')
  } else row.paris = frenchFee(id, v, fields)
  if (confirmed(p.ifu)) row.tax = ({
    tr: 'Fourni pour l’offre française après migration du compte.',
    ibkr: 'Fourni pour le PEA.',
  })[id] ?? 'Fourni si vous avez des opérations à déclarer.'

  const change = fields.change, fx = change?.values
  const guard = fields.garde, g = guard?.values
  if (current(change)) {
    if (id === 'bourso' && valid(fx,'fxPoints')) row.fx = `Cours à J+1 majoré de ${number(fx.fxPoints)} point de cours.`
    if (id === 'fortuneo' && valid(fx,'rate')) row.fx = `Cours à J+1 majoré de ${pct(fx.rate)} par l’intermédiaire.`
    if (id === 'saxo' && valid(fx,'rate')) row.fx = `${pct(fx.rate)} du montant converti.`
    if (id === 'xtb' && valid(fx,'rate')) row.fx = `Majoration de ${pct(fx.rate)} du taux XTB si la devise du titre diffère de celle du compte.`
    if (id === 'ibkr' && valid(fx,'automaticRate','manualRate','minimumUsd')) row.fx = `En général ${pct(fx.automaticRate)} en conversion automatique. En manuel, premier palier à ${pct(fx.manualRate)}, minimum ${fx.minimumUsd} USD.`
  }
  const terms = {
    fortuneo: {rate:.2, minimum:20, thirdParty:30},
    saxo: {rate:.08, minimumUsd:1},
    bourso: {fee:6.95, threshold:6000, rate:.12, buyMinimum:20},
    ibkr: {perShareUsd:.005, minimumUsd:1, cap:1},
  }[id]
  if (row.fx && terms && proof('us',terms)) row.us = ({
    fortuneo: 'Nasdaq et NYSE, 0,20 % avec un minimum de 20 €, plus 30 € de frais de courtier étranger.',
    saxo: 'Nasdaq et NYSE, 0,08 % avec un minimum de 1 USD.',
    bourso: 'Bourses américaines, 6,95 € jusqu’à 6 000 €, puis 0,12 %. Achat minimum de 20 €.',
    ibkr: 'Marché américain, 0,005 USD par action, minimum 1 USD, plafond de 1 % de l’ordre. Frais réglementaires éventuels en plus.',
  })[id]
  if (current(p.dca)) {
    if (id === 'saxo' && proof('whole',{whole:true}) && p.dca.available === false && p.dca.programmed?.salePaid && valid(p.dca.programmed,'purchaseFee'))
      row.plan = `PEPS hors PEA, achats mensuels sur une sélection d’ETF entiers. Courtage à l’achat de ${euro(p.dca.programmed.purchaseFee)}, ventes payantes.`
    if (id === 'tr' && p.dca.available === true) row.plan = 'Sur PEA, plans sans frais d’exécution sur les ETF éligibles. Les frais du fonds restent dus.'
    if (id === 'ibkr' && p.dca.available === false) row.plan = 'Sur PEA, les achats récurrents sont exclus car ils exigent les fractions.'
    if (id === 'xtb' && p.dca.available === false) row.plan = 'Sur PEA, les plans sont annoncés mais ne sont pas encore disponibles.'
    if (id === 'bd' && p.dca.available === true) row.plan = 'Sur PEA et CTO, pas de courtage sur les achats programmés d’ETF de la sélection.'
  }
  if (id === 'tr' && proof('fractions',{coOwnership:true})) row.fractions = 'Sur CTO, copropriété des titres éligibles achetés en fractions.'
  if (id === 'ibkr' && proof('fractions',{eligible:true}) && current(p.dca) && p.dca.available === false) row.fractions = 'Sur CTO, actions éligibles après activation du service. Fractions exclues du PEA.'
  if (id === 'tr' && current(fields.gardeCto) && fields.gardeCto.values?.fee === 0)
    row.custody = 'Pas de droits de garde sur CTO.'
  if (id === 'bourso' && current(p.garde) && p.garde.status === 'confirmé') row.custody = 'Pas de droits de garde sur les titres cotés.'
  if (current(guard)) {
    if (id === 'saxo' && g?.fee === 0) row.custody = 'Aucun sur les titres cotés. Le non-coté en PEA fait exception.'
    if (id === 'fortuneo' && proof('account',{fee:0}) && g?.fee === 0) row.custody = 'Pas de droits de garde ni de frais de tenue de compte.'
    if (id === 'ibkr' && g?.fee === 0) row.custody = 'Pas de droits de garde ni de frais de tenue sur PEA.'
    if (id === 'caidf' && guard.copy?.full?.includes('Integral')) row.custody = 'Exonération avec Invest Store Intégral.'
    if (id === 'xtb' && proof('custody',{monthly:true}) && valid(g,'rate','threshold')) row.custody = `${pct(g.rate)} par an sur la part du portefeuille au-dessus de ${euro(g.threshold)}, selon la valeur quotidienne moyenne du mois.`
  }
  return row
}

export function brokerDuel(ids, observations = BROKER_TARIFFS, today = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Paris'}).format(new Date()), failures = snapshot.profileCollection?.failures) {
  if (ids.length !== 2 || ids[0] === ids[1] || !ids.every(id => Object.hasOwn(names,id)))
    return {text:'', blocks:['Sélectionnez deux courtiers distincts.'], omitted:[]}
  const blocks = [], omitted = [], checks = []
  const rows = ids.map(id => details(id, observations[id], today, blocks, checks))
  // TR ne documente ici que le CTO, IBKR uniquement le PEA.
  if (ids.includes('tr') && ids.includes('ibkr')) rows.forEach(row => delete row.custody)
  const [a,b] = ids.map(id => names[id][0])
  const sections = []
  const markers = ['🟢', '🔵']
  for (const [field, label] of Object.entries(headings)) {
    const missing = ids.filter((_,i) => !rows[i][field])
    if (missing.length) {
      omitted.push({field, missing})
      continue
    }
    const heading = field === 'paris'
      ? (ids.includes('tr') || ids.includes('xtb') ? '🇫🇷 Actions françaises sur PEA' : label + ' · PEA')
      : label
    const lines = ids.map((id,i) => {
      const [name,,formula] = names[id]
      const profile = observations[id]?.profile
      const used = {plan:['dca'], tax:['ifu'], accounts:['pea','pme','jeune']}[field] ?? []
      for (const key of used) {
        const entry = profile?.[key]
        if (key === 'pme' && !rows[i].accounts.includes('PEA-PME')) continue
        if (key === 'jeune' && !rows[i].accounts.includes('PEA Jeune')) continue
        if (!failures?.[id+':profile:'+key]) continue
        const label = {dca:'plan programmé',ifu:'IFU',pea:'PEA',pme:'PEA-PME',jeune:'PEA Jeune'}[key]
        checks.push({output:'Texte', field:name+' · '+label, reason:'Dernière collecte en échec, ancienne observation conservée',
          date:entry.checkedAt, url:entry.sourceUrl, line:rows[i][field]})
      }
      const mention = formula && ['paris','us'].includes(field) ? ` (${formula})` : ''
      return `${markers[i]} ${name}${mention} — ${rows[i][field]}`
    })
    sections.push([heading,...lines].join('\n'))
  }
  const both = key => rows.every(row => row[key])
  const intro = both('us') ? 'Paris ou Wall Street, combien vous coûte un ordre chez chacun de ces courtiers ? 👇'
    : both('plan') ? 'Vous voulez investir tous les mois. Quels achats pouvez-vous automatiser chez ces deux courtiers ? 👇'
    : both('custody') && !ids.includes('tr') ? 'Une fois vos actions achetées, combien vous coûte leur conservation ? 👇'
    : 'Pour le même ordre sur votre PEA, combien paieriez-vous chez chacun ? 👇'
  const question = both('fractions') ? 'Utilisez-vous les fractions d’actions ?'
    : both('plan') ? 'Quelle place les achats programmés ont-ils dans votre choix ?'
    : both('us') && !ids.includes('fortuneo') ? 'Sur quel marché passez-vous le plus souvent vos ordres ?'
    : ids.includes('caidf') ? 'La formule d’abonnement a-t-elle compté dans votre choix ?'
    : ids.includes('tr') ? 'À quelle fréquence passez-vous vos ordres ?'
    : 'Qu’est-ce qui a fait la différence pour vous ?'
  const text = [
    '🥊 ' + ids.map(id => names[id][1]).join(' VS '), intro, ...sections,
    ids.includes('xtb') && 'Chez XTB, hors PEA et compte lié, jusqu’à 10 € par mois sans position ouverte si vous n’avez passé aucune opération d’ouverture ou de clôture depuis 365 jours et rien déposé depuis 90 jours.',
    'Tarifs en ligne hors promotions, taxes et frais de marché éventuels. Sur PEA, le courtage des actions cotées à Paris est plafonné à 0,5 % si l’exécution est entièrement dématérialisée.',
    ids.includes('xtb') && '🤝 Je suis affilié à XTB. Ce comparatif est réalisé de ma propre initiative, sans rémunération pour ce post ni lien affilié.',
    `💬 Vous êtes chez ${a} ou ${b} ? ${question}`,
  ].filter(Boolean).join('\n\n')
  return {text, blocks, omitted, checks}
}
