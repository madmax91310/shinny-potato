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
  europe: '🇪🇺 Marchés européens hors Euronext sur CTO',
  us: '🇺🇸 Actions américaines sur CTO',
  etf: '🌍 ETF sans frais de courtage',
  minimum: '💶 Montants minimums d’achat sur Euronext',
  plan: '🔄 Investissement programmé (DCA)',
  fx: '💱 Frais de change sur CTO',
  custody: '🏦 Droits de garde et frais d’inactivité',
  transfer: '📤 Frais de transfert vers un autre établissement',
  tax: '📝 Imprimé fiscal unique (IFU)',
}
const number = value => value.toLocaleString('fr-FR', { maximumFractionDigits: 5 }).replaceAll('\u202f', ' ')
const euro = n => (Number.isInteger(n) ? number(n) : n.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:5}).replaceAll('\u202f',' ')) + ' €'
const pct = n => n.toLocaleString('fr-FR', {minimumFractionDigits:2, maximumFractionDigits:5}) + ' %'
const bullets = (...items) => items.filter(Boolean).map(item => '• ' + item).join('\n')
const valid = (values, ...keys) => keys.every(key => Number.isFinite(values?.[key]) && values[key] >= 0)
const recent = (day, today) => /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today && Date.parse(today) - Date.parse(day) <= 7 * 86400000
const fresh = (record, today) => !!record?.sourceUrl && (!record.start || record.start <= today) && (!record.until || today <= record.until) && !record.suspended && (!record.asOf || record.asOf <= today) && recent(record.checkedAt, today)
const rateKeys = {
  fortuneo: ['freeFee','threshold','rate'], saxo: ['rate','minimum'],
  bourso: ['minimum','threshold','rate'], tr: ['minimum'], xtb: ['threshold','rate'],
  caidf: ['small','middle','large','threshold','upperThreshold','annual','orders','ageStart','ageEnd'],
  ibkr: ['fixedRate','fixedMinimum'], bd: ['fee0','fee1','fee2','fee3','rate'],
}

function frenchFee(id, v, fields) {
  switch (id) {
    case 'fortuneo': return bullets(
      `Premier ordre du mois : ${euro(v.freeFee)} jusqu’à ${euro(v.threshold)} inclus`,
      `${pct(v.rate)} au-delà et pour tous les ordres suivants du mois`,
      'Ce barème s’applique aussi sur Equiduct. Certains clients conservent leurs anciens tarifs.')
    case 'bourso': return bullets(`Hors BoursoMarkets : ${euro(v.minimum)} jusqu’à ${euro(v.threshold)} inclus`, `${pct(v.rate)} sur tout l’ordre au-delà`)
    case 'saxo': return bullets(`${pct(v.rate)} par ordre, minimum ${euro(v.minimum)} avant plafonnement du PEA.`)
    case 'ibkr': return bullets(`${pct(v.fixedRate)} par ordre sur actions entières, minimum ${euro(v.fixedMinimum)} avant plafonnement du PEA.`)
    case 'caidf': return bullets(`${pct(v.small)} jusqu’à ${euro(v.threshold)} inclus`,
      `${pct(v.middle)} au-delà et jusqu’à ${euro(v.upperThreshold)} inclus`, `${pct(v.large)} ensuite`,
      `Abonnement de ${euro(v.annual)}/an, offert dès ${v.orders} ordres exécutés par an ou de ${v.ageStart} à ${v.ageEnd} ans inclus.`)
    case 'tr': return bullets(`${euro(v.minimum)} de frais de règlement par ordre ponctuel hors plan`,
      `${euro(fields.directPrice.values.fee)} avec Direct Price, frais de place inclus.`)
    case 'xtb': return bullets(`0 % jusqu’à ${euro(v.threshold)} de transactions par mois civil, tous comptes cumulés.`, `Au-delà, ${pct(v.rate)} sans minimum sur PEA.`)
    case 'bd': return bullets(...[500,1000,2000,4400].map((limit,i) => `${euro(v['fee'+i])} jusqu’à ${euro(limit)} inclus`), `Puis ${pct(v.rate)} sur tout l’ordre.`)
  }
}

function etfOffer(id, offer, today) {
  if (!fresh(offer,today) || !/^\d{4}-\d{2}-\d{2}$/.test(offer.until) || !Number.isFinite(Date.parse(offer.until)) || today > offer.until || (offer.start && today < offer.start)) return
  const end = new Date(offer.until).toLocaleDateString('fr-FR',{timeZone:'UTC',dateStyle:'long'})
  const v = offer.values
  if (id === 'fortuneo' && /^\d{4}-\d{2}-\d{2}$/.test(offer.start) && v?.purchaseFee === 0 && valid(v,'minimumOrder','maximumOrder'))
    return bullets(`Jusqu’au ${end} inclus, chaque achat exécuté sur les ETF Amundi éligibles bénéficie de 0 € de courtage sur PEA et CTO.`,
      `Montant par ordre : de ${euro(v.minimumOrder)} à ${euro(v.maximumOrder)} inclus. L’offre concerne uniquement les achats.`)
  if (id === 'saxo' && valid(v,'priorAccountMonths','transferLockMonths'))
    return bullets(`Jusqu’au ${end} inclus, achat sans courtage sur une sélection d’ETF Amundi, dont certains éligibles au PEA. Vente payante.`,
      `Offre exclue si vous avez détenu un compte de même nature au cours des ${v.priorAccountMonths} derniers mois. Transfert des positions concernées bloqué pendant ${v.transferLockMonths} mois.`)
}

function transferFee(id, fields, today) {
  const {sortant,sortantCto} = fields
  const v = sortant?.values
  if (!fresh(sortant,today)) return
  if (id === 'tr' && v?.available === 1) return bullets('PEA : transfert possible, tarif non précisé dans le contrat.',
    fresh(sortantCto,today) && sortantCto.values?.fee === 0 && 'CTO : 0 € facturé par Trade Republic. Des frais de tiers peuvent s’ajouter.')
  if (id === 'ibkr' && valid(v,'fee')) return bullets(`PEA : ${euro(v.fee)} facturé par Interactive Brokers.`)
  if (!valid(v,'perLine','maximum')) return
  let line = `${euro(v.perLine)} par ligne`
  if (id === 'fortuneo') {
    if (!valid(v,'nonListed')) return
    line += ` cotée, ${euro(v.nonListed)} par ligne non cotée ou nominative hors Euroclear`
  }
  if (id === 'bd') {
    if (!valid(v,'unlistedPerLine')) return
    line += ` cotée, ${euro(v.unlistedPerLine)} par ligne non cotée`
  }
  return bullets(`PEA${id === 'caidf' ? ' hors Crédit Agricole' : ''} : ${line}, avec un plafond global de ${euro(v.maximum)}.`,
    id === 'caidf' && 'Des frais de correspondant peuvent s’ajouter sur les titres étrangers.')
}

function addFacts(row,id,o,today) {
  function fact(key,...keys) {
    const record = o?.facts?.[key]
    if (!fresh(record,today) || !record.statement || !record.scope ||
        ![record.sha256,record.clauseSha256].every(hash => /^[a-f0-9]{64}$/.test(hash))) return
    if (valid(record.values,...keys)) return record.values
  }
  const add = (field,...items) => {
    const extra = bullets(...items)
    if (extra) row[field] = [row[field],extra].filter(Boolean).join('\n')
  }
  if (id === 'xtb') {
    const promo = fact('peaMarket','threshold','fee')
    const market = fact('cashMarket','threshold','rate','minimum')
    if (promo && market && fresh(o,today) && promo.threshold===o.values.threshold &&
        market.threshold===promo.threshold && market.rate===o.values.rate && promo.fee===0) {
      row.etf = bullets(`PEA : ${euro(promo.fee)} de commission sur les ETF jusqu’à ${euro(promo.threshold)} de transactions par mois civil, tous comptes cumulés. Au-delà, ${pct(market.rate)} sans minimum.`,
        row.fx && 'Des frais de conversion peuvent s’appliquer.')
      add('custody','Tenue du PEA : 0 €. Le PEA et son compte lié sont exonérés des frais d’inactivité.')
    }
    if (market && fact('germanOrder') && fresh(o,today) && market.threshold===o.values.threshold && market.rate===o.values.rate)
      row.europe = bullets(`Actions au comptant cotées en Allemagne : 0 % jusqu’à ${euro(market.threshold)} de transactions mensuelles, tous comptes cumulés. Sur la part excédentaire, ${pct(market.rate)}, minimum ${euro(market.minimum)} hors PEA.`)
  }
  if (id === 'tr' && fact('revenueFx'))
    row.fx = bullets('Revenus en devises : conversion en euros au cours vendeur pour les crédits et au cours acheteur pour les débits, avec une marge selon la devise.')
  if (id === 'caidf') {
    const foreign = fact('foreign','rate','minimum')
    if (fact('foreignCurrency')) row.fx = bullets('Au taux pratiqué par la caisse au moment de l’opération. Le compte en euros est débité à l’achat et crédité à la vente. Des frais peuvent s’ajouter.')
    if (foreign && fact('wallStreet') && row.fx)
      row.us = bullets(`NYSE et Nasdaq, ordre étranger par Internet : ${pct(foreign.rate)}, minimum ${euro(foreign.minimum)}, hors intermédiaire et frais de marché.`)
    const transfer = fact('transferCto','perLine','limit')
    if (transfer) add('transfer',`CTO hors Crédit Agricole : ${euro(transfer.perLine)} par ligne, plafond de ${euro(transfer.limit)} par compte.`)
  }
  if (id === 'saxo') {
    if (row.plan && fact('funding')) add('plan','Un virement mensuel alimente le plan. Les versements ponctuels restent possibles.')
    if (row.etf && fact('etfScope')) add('etf','PEA et compte-titres, sans limite de montant ni de nombre d’ordres.')
  }
  if (id === 'ibkr') {
    const ntf = fact('ntf','days')
    if (ntf) row.refund = true
    if (ntf) row.etf = bullets(`Programme NTF d’IB Ireland : les commissions sont d’abord facturées, puis remboursées sur les ETF éligibles conservés au moins ${ntf.days} jours. Vérifiez l’éligibilité de votre compte et du titre avant l’ordre.`)
  }
  const europe = fact('europe','rate')
  if (europe && fresh(o,today)) {
    if (id === 'bourso' && valid(europe,'fee','threshold')) row.europe = bullets(
      `${euro(europe.fee)} jusqu’à ${euro(europe.threshold)} inclus sur les places européennes accessibles`, `${pct(europe.rate)} au-delà`)
    if (id === 'fortuneo' && valid(europe,'minimum','additional')) row.europe = bullets(
      'Allemagne (Francfort et Xetra), Royaume-Uni (London SETS et London Stock Exchange) et Suisse (Swiss Stock Exchange et Virt-x)',
      `${pct(europe.rate)} avec un minimum de ${euro(europe.minimum)}`, `${euro(europe.additional)} supplémentaires de frais de courtier étranger`)
    if (id === 'bd' && valid(europe,'minimum','southRate','southMin')) row.europe = bullets(
      `Londres (LSE) et Francfort (Xetra) : ${pct(europe.rate)}, minimum ${euro(europe.minimum)}.`,
      `Madrid et Suisse (Virt-x et SWX) : ${pct(europe.southRate)}, minimum ${euro(europe.southMin)}.`,
      'En ligne, frais de courtier étranger inclus, hors taxes locales.')
    if (['saxo','ibkr'].includes(id) && valid(europe,'minimum')) row.europe = bullets(
      `${id === 'saxo' ? 'Allemagne (Xetra)' : 'Allemagne (routage SmartRouting)'} : ${pct(europe.rate)} avec un minimum de ${euro(europe.minimum)}.`)
  }
  const t = fact('transfer')
  if (t) {
    if (id === 'bourso' && valid(t,'domestic','foreign')) add('transfer',`CTO : ${euro(t.domestic)} par ligne déposée en France et ${euro(t.foreign)} hors de France.`)
    if (id === 'fortuneo' && valid(t,'domestic','foreign','special')) add('transfer',
      `CTO : ${euro(t.domestic)} par ligne en Bourse française, ${euro(t.foreign)} en Bourse étrangère ou pour les FCP et SICAV.`,
      `CTO : ${euro(t.special)} par ligne non cotée ou nominative hors Euroclear.`)
    if (id === 'bd' && valid(t,'domestic','foreign','special')) add('transfer',
      `CTO : ${euro(t.domestic)} par ligne cotée en France, ${euro(t.foreign)} à l’étranger et ${euro(t.special)} par ligne non cotée.`)
    if (id === 'saxo' && valid(t,'fee')) add('transfer',`CTO : ${euro(t.fee)} par ligne.`)
    if (id === 'xtb' && valid(t,'spainRate','spainMinimum','other')) add('transfer',
      `Compte de trading, titres au comptant : ${pct(t.spainRate)} de la valeur par ISIN en Espagne (minimum ${euro(t.spainMinimum)}), ${euro(t.other)} par ISIN sur les autres marchés.`)
  }
  if (id === 'fortuneo') {
    const activity = fact('activity','first','threshold','rate')
    if (activity && activity.first === o.values?.freeFee && activity.threshold === o.values.threshold && activity.rate === o.values.rate)
      add('custody','Starter ne demande aucun encours minimum ni aucune activité minimale.')
    const us = fact('usPlans','fee','threshold','rate')
    if (row.us && us) row.us += `\n\nAvec Progress ou Trader Pro chez Fortuneo\n\n${bullets(
      `${euro(us.fee)} jusqu’à ${euro(us.threshold)} inclus`,`${pct(us.rate)} au-delà`)}`
    const fr = fact('parisPlans','progressFee','progressLimit','progressRate','traderFee','traderLimit','traderRate')
    if (fr && row.paris && fr.first === o.values.freeFee && fr.firstLimit === o.values.threshold && fr.starterRate === o.values.rate) add('paris',
      `Progress : ${euro(fr.progressFee)} jusqu’à ${euro(fr.progressLimit)} inclus, puis ${pct(fr.progressRate)}.`,
      `Trader Pro : ${euro(fr.traderFee)} jusqu’à ${euro(fr.traderLimit)} inclus, puis ${pct(fr.traderRate)}.`)
    if (o?.facts && (!fact('selection') || !o.facts.selection.isins?.length)) delete row.etf
  }
  if (id === 'bourso') {
    if (fact('subscription')) add('custody','Abonnement mensuel : 0 €')
    const plan = fact('plan','annual','funds'), faq = fact('planFaq','annual','commission')
    if (row.plan && plan && faq && plan.annual === faq.annual && faq.commission === 0) {
      row.plan = row.plan.split('\n')[0].replace('hors CTO Business.',`sur PEA ou CTO (hors CTO Business). Le plan propose ${plan.funds} fonds d’ETF.`)
      add('plan',`Commission : ${euro(faq.commission)}`,
        `Les frais de gestion, d’administration et d’exploitation représentent ${pct(plan.annual)} par an. Ils sont déjà intégrés à la valeur des fonds.`)
    }
  }
  if (id === 'caidf') {
    if (fact('account')) add('custody','Tenue du PEA et du PEA-PME : 0 €')
    const cto = fact('cto','fee','ctoLimit','rate')
    if (row.paris && cto) add('paris',`Sur CTO : ${euro(cto.fee)} jusqu’à ${euro(cto.ctoLimit)} inclus, puis ${pct(cto.rate)}, hors frais de marché et taxe sur les transactions financières.`)
  }
  if (id === 'saxo') {
    const account = fact('account','fee'), inactivity = fact('inactivity','fee')
    if (account) add('custody',`Tenue de compte : ${euro(account.fee)}`)
    if (inactivity) add('custody',`Inactivité : ${euro(inactivity.fee)}`)
  }
  if (id === 'bd' && fresh(o,today)) {
    const us = fact('us','fee','threshold','rate')
    if (us) row.us = bullets(
      `NYSE et Nasdaq en ligne : ${euro(us.fee)} jusqu’à ${euro(us.threshold)} inclus.`,
      `${pct(us.rate)} sur tout l’ordre au-delà. Frais de courtier étranger inclus, hors taxes locales.`)
    const v=o.values
    if (valid(v,'buyMinimumPea','buyMinimumCto','etfMinimumPea','etfMinimumCto') &&
        v.buyMinimumPea===v.etfMinimumPea && v.buyMinimumCto===v.etfMinimumCto)
      row.minimum=bullets(`Actions et ETF sur PEA : ${euro(v.buyMinimumPea)}`,`Actions et ETF sur CTO : ${euro(v.buyMinimumCto)}`)
  }
  if (id === 'bd' && row.plan && fact('plan')) add('plan','Chaque mois ou chaque trimestre, dès une action ou une part d’ETF.')
  if (id === 'tr' && row.paris && fact('thirdParty')) add('paris','Le spread et les frais de tiers peuvent s’ajouter.')
}

function details(id, o, today, blocks, checks) {
  const name = names[id][0]
  const p = o?.profile ?? {}, fields = o?.fields ?? {}, v = o?.values
  function block(source, reason) {
    blocks.push(name + " — " + reason)
    checks.push({blocked:true, output:'Texte', field:name, reason, date:source?.checkedAt <= today ? source.checkedAt : null, url:source?.sourceUrl})
  }
  const current = r => fresh(r, today)
  const confirmed = r => current(r) && r.status === 'confirmé' && r.available === true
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
  else {
    const cto = {xtb:o.duel?.inactivity,bourso:o.facts?.opening,fortuneo:o.facts?.venues,
      tr:fields.gardeCto,ibkr:o.duel?.fractions,caidf:o.facts?.cto,saxo:o.facts?.transfer,bd:o.facts?.plan}[id]
    row.accounts = bullets(current(cto) && 'CTO ✅', 'PEA ✅', ...[['pme','PEA-PME'],['jeune','PEA Jeune']].map(([key,label]) => {
    const entry = p[key]
    return current(entry) && entry.status === 'confirmé' && typeof entry.available === 'boolean' && `${label} ${entry.available ? '✅' : '❌'}`
  }))
  }
  if (!current(o)) block(o, 'barème non vérifié depuis le ' + (o?.checkedAt ?? 'dernier contrôle'))
  const direct = fields.directPrice
  if (id === 'tr' && !current(direct)) block(direct, 'frais Direct Price non vérifiés à jour')
  if (!valid(v, ...rateKeys[id]) || (id === 'tr' && !valid(direct?.values, 'fee'))) {
    block(o, 'tarif ou frais de place incomplets')
  } else if (current(o) && (id !== 'tr' || current(direct))) row.paris = frenchFee(id, v, fields)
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
    if (id === 'bd' && valid(fx,'rate') && change.copy?.full?.includes('autres marchés')) row.fx = change.copy.full.replace(' ; autres marchés', '. Autres marchés')
    if (id === 'ibkr' && valid(fx,'automaticRate','manualRate','minimumUsd')) row.fx = `En général ${pct(fx.automaticRate)} en conversion automatique. En manuel, premier palier à ${pct(fx.manualRate)}, minimum ${fx.minimumUsd} USD.`
  }
  const terms = {
    fortuneo: {rate:.2, minimum:20, thirdParty:30},
    saxo: {rate:.08, minimumUsd:1},
    bourso: {fee:6.95, threshold:6000, rate:.12, buyMinimum:20},
    ibkr: {perShareUsd:.005, minimumUsd:1, cap:1},
  }[id]
  if (row.fx && terms && proof('us',terms)) {
    const us = o.duel.us.values
    if (id === 'fortuneo') row.us = bullets(`${current(o.facts?.venues) ? 'American Stock Exchange, ' : ''}Nasdaq et NYSE : ${pct(us.rate)} avec un minimum de ${euro(us.minimum)}`, `${euro(us.thirdParty)} supplémentaires de frais de courtier étranger`)
    if (id === 'saxo') row.us = bullets(`Nasdaq et NYSE : ${pct(us.rate)} avec un minimum de ${number(us.minimumUsd)} USD`)
    if (id === 'bourso') row.us = bullets(`${euro(us.fee)} jusqu’à ${euro(us.threshold)} inclus`, `${pct(us.rate)} au-delà`, `Achat minimum : ${euro(us.buyMinimum)} hors CTO Business`)
    if (id === 'ibkr') row.us = bullets(`${number(us.perShareUsd)} USD par action, minimum ${number(us.minimumUsd)} USD`, `Plafond de ${pct(us.cap)} de l’ordre. Des frais réglementaires peuvent s’ajouter.`)
  }
  row.transfer = transferFee(id,fields,today)
  row.etf = etfOffer(id,fields.offerAmundi,today)
  if (id === 'bourso') {
    if (confirmed(p.boursomarkets)) row.etf = bullets('BoursoMarkets : 0 € de courtage à l’achat sur une sélection d’ETF Amundi.', 'À la revente, le tarif habituel s’applique.')
    const m = o.duel?.minimum?.values
    const etf = fields.minimumOrder
    if (proof('minimum',{pea:100,cto:20})) row.minimum = bullets(
      `Actions hors BoursoMarkets sur PEA : ${euro(m.pea)}`, `Actions hors BoursoMarkets sur CTO : ${euro(m.cto)}`,
      current(etf) && valid(etf.values,'etfEuronext') && `ETF sur PEA et CTO à Paris et Amsterdam : ${euro(etf.values.etfEuronext)}`)
  }
  if (id === 'bd' && current(o) && valid(v,'buyMinimumPea')) row.minimum = bullets(`Actions sur PEA : ${euro(v.buyMinimumPea)}`)
  if (current(p.dca) && p.dca.status === 'confirmé') {
    if (id === 'bourso' && confirmed(p.dca)) {
      const amount = p.dca.copy?.full?.match(/dès ([\d ,]+) €\/fonds\/mois, négociation gratuite/)
      if (amount) {
        row.plan = `Plan d’Épargne : souscription programmée dès ${amount[1]} € par fonds et par mois, hors CTO Business.`
        row.plan += '\n• Pas de frais de négociation. Les frais de gestion figurent dans le document d’informations clés de chaque fonds.'
      }
    }
    if (id === 'caidf' && confirmed(p.dca)) row.plan = p.dca.copy?.full?.replace(' ; mise en place : consulter la caisse Île-de-France.', '. La caisse Île-de-France précise les modalités de mise en place.')
    if (id === 'fortuneo' && p.dca.status === 'confirmé' && typeof p.dca.available === 'boolean' && /sur PEA/.test(p.dca.statement))
      row.plan = p.dca.available ? 'Achats programmés possibles sur PEA.' : 'Achats programmés indisponibles sur PEA.'
    if (id === 'saxo' && proof('whole',{whole:true}) && p.dca.available === false && p.dca.programmed?.frequency === 'monthly' && p.dca.programmed.salePaid && valid(p.dca.programmed,'purchaseFee'))
      row.plan = `PEPS hors PEA, achats mensuels sur une sélection de fonds et de parts entières d’ETF. Courtage à l’achat de ${euro(p.dca.programmed.purchaseFee)}, ventes payantes et frais de change éventuels.`
    if (id === 'tr' && confirmed(p.dca)) row.plan = 'Sur PEA, plans sans frais d’exécution sur les ETF éligibles. Les frais du fonds restent dus.'
    if (id === 'ibkr' && p.dca.available === false) row.plan = 'Sur PEA, les achats récurrents sont exclus car ils exigent les fractions.'
    if (id === 'xtb' && p.dca.available === false) row.plan = 'Sur PEA, les plans sont annoncés mais ne sont pas encore disponibles.'
    if (id === 'bd' && confirmed(p.dca)) row.plan = 'Sur PEA et CTO, pas de courtage sur les achats programmés d’ETF de la sélection. Les actions suivent le tarif habituel.'
  }
  if (id === 'tr' && current(fields.gardeCto) && fields.gardeCto.values?.fee === 0)
    row.custody = 'Pas de droits de garde sur CTO.'
  if (id === 'bourso' && confirmed(p.garde)) row.custody = 'Pas de droits de garde sur les titres cotés.'
  if (current(guard)) {
    if (id === 'bd' && valid(g,'fee','foreignAnnualRate')) row.custody = `${euro(g.fee)} hors Bourses étrangères. Sur les Bourses étrangères : ${pct(g.foreignAnnualRate)} par an, facturés chaque trimestre.`
    if (id === 'saxo' && g?.fee === 0) row.custody = 'Pas de droits de garde sur les titres cotés. Le non-coté en PEA fait exception.'
    if (id === 'fortuneo' && proof('account',{fee:0}) && g?.fee === 0) row.custody = 'Pas de droits de garde ni de frais de tenue de compte.'
    if (id === 'ibkr' && g?.fee === 0) row.custody = 'Pas de droits de garde ni de frais de tenue sur PEA.'
    if (id === 'caidf' && guard.copy?.full?.includes('Integral')) row.custody = 'Exonération avec Invest Store Intégral.'
    if (id === 'xtb' && proof('custody',{monthly:true}) && valid(g,'rate','threshold')) row.custody = `${pct(g.rate)} par an sur la part du portefeuille au-dessus de ${euro(g.threshold)}, selon la valeur quotidienne moyenne du mois.`
  }
  if (id === 'xtb' && proof('inactivity',{monthly:10,tradingDays:365,depositDays:90})) {
    const fee = o.duel.inactivity.values
    row.custody = [row.custody, `Inactivité : jusqu’à ${euro(fee.monthly)} par mois hors PEA et compte lié, sans position ouverte, sans opération d’ouverture ou de clôture depuis ${fee.tradingDays} jours et sans dépôt depuis ${fee.depositDays} jours.`].filter(Boolean).join('\n• ')
  }
  if (row.paris && id === 'ibkr' && valid(v,'rate','minimum','directRate','directMinimum'))
    row.paris += '\n' + bullets(
      `Dégressif, premier palier : ${pct(v.rate)}, minimum ${euro(v.minimum)}, hors frais de tiers.`,
      `Routage direct : ${pct(v.directRate)}, minimum ${euro(v.directMinimum)}.`)
  if (row.paris && id === 'caidf' && valid(v,'initial'))
    row.paris += '\n' + bullets(`Avec Invest Store Initial sur PEA : ${pct(v.initial)}.`)
  if (row.plan && id === 'tr' && confirmed(p.dca))
    row.etf = bullets('Sur PEA, les achats via un plan d’épargne sur ETF éligibles sont sans frais d’exécution.')
  if (row.plan && id === 'bd' && confirmed(p.dca))
    row.etf = bullets('PEA et CTO : aucun courtage sur les achats programmés d’ETF de la sélection.')
  addFacts(row,id,o,today)
  return row
}

export function brokerDuel(ids, observations = BROKER_TARIFFS, today = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Paris'}).format(new Date()), failures = snapshot.profileCollection?.failures) {
  if (ids.length !== 2 || ids[0] === ids[1] || !ids.every(id => Object.hasOwn(names,id)))
    return {text:'', blocks:['Sélectionnez deux courtiers distincts.'], omitted:[]}
  const blocks = [], omitted = [], checks = []
  const rows = ids.map(id => details(id, observations[id], today, blocks, checks))
  const [a,b] = ids.map(id => names[id][0])
  const sections = []
  const markers = ['🟢', '🔵']
  const commonTax = rows[0].tax && rows[0].tax === rows[1].tax
  const coverage = []
  const paths = {accounts:'profile.pea',paris:'grid',europe:'facts.europe',us:'duel.us',etf:'fields.offerAmundi',
    minimum:'fields.minimumOrder',plan:'profile.dca',fx:'fields.change',custody:'fields.garde',transfer:'fields.sortant',tax:'profile.ifu'}
  function reason(id,field) {
    const o = observations[id]
    const path = field === 'us' && id === 'bd' ? 'facts.us' : paths[field]
    const source = path === 'grid' ? o : path.split('.').reduce((v,k)=>v?.[k],o)
    if (source?.suspended) return source.suspended
    if (source?.until < today) return 'offre terminée le ' + source.until
    if (source?.start > today || source?.asOf > today) return 'prise d’effet future'
    if (source?.checkedAt && !recent(source.checkedAt,today)) return 'preuve hors délai du ' + source.checkedAt
    if (failures?.[id+':'+path.replace('.',':')]) return 'échec de collecte'
    if (!source || source.status === 'non établi') return 'aucune preuve qualifiée pour ce périmètre'
    if (field === 'us' && !fresh(o?.fields?.change,today)) return 'change non vérifié'
    return 'conditions ou pièces complémentaires insuffisantes'
  }
  for (const [field, label] of Object.entries(headings)) {
    const missing = ids.filter((_,i) => !rows[i][field])
    const reasons = Object.fromEntries(missing.map(id=>[id,reason(id,field)]))
    const entry = {field,label,missing,reasons}
    coverage.push(entry)
    if (missing.length) omitted.push(entry)
    if (missing.length === 2) continue
    let heading = label
    if (field === 'etf' && rows.some(r=>r.refund)) heading = '🌍 ETF sans frais de courtage ou avec remboursement'
    if (field === 'custody') {
      const charges = rows.map(r => r.custody).join(' ')
      if (!charges.includes('Inactivité :')) heading = charges.includes('Abonnement mensuel')
        ? '🏦 Droits de garde, tenue de compte et abonnement' : '🏦 Droits de garde et frais de compte'
    }
    if (field === 'paris') {
      if (ids.includes('tr') || ids.includes('xtb')) heading = '🇫🇷 Actions françaises sur PEA'
      else if (ids.every(id=>/Paris.*(?:Amsterdam.*Bruxelles|Bruxelles.*Amsterdam)/i.test(observations[id]?.scope))) heading += ', Amsterdam et Bruxelles'
      else if (ids.includes('ibkr')) heading = '🇫🇷 Actions françaises sur PEA'
    }
    entry.label = heading
    const lines = ids.map((id,i) => {
      if (!rows[i][field]) return
      const [name,,formula] = names[id]
      const profile = observations[id]?.profile
      const used = {plan:['dca'], etf:['boursomarkets'], custody:['garde'], tax:['ifu'], accounts:['pea','pme','jeune']}[field] ?? []
      for (const key of used) {
        const entry = profile?.[key]
        if (key === 'pme' && !rows[i].accounts.includes('PEA-PME')) continue
        if (key === 'jeune' && !rows[i].accounts.includes('PEA Jeune')) continue
        if (field === 'custody' && (id !== 'bourso' || !fresh(entry,today))) continue
        if (!entry || !failures?.[id+':profile:'+key]) continue
        const label = {garde:'garde',boursomarkets:'BoursoMarkets',dca:'plan programmé',ifu:'IFU',pea:'PEA',pme:'PEA-PME',jeune:'PEA Jeune'}[key]
        checks.push({output:'Texte', field:name+' · '+label, reason:'Dernière collecte en échec, ancienne observation conservée',
          date:entry.checkedAt, url:entry.sourceUrl, line:field === 'tax' ? `${markers[i]} ${name} : ✅` : rows[i][field]})
      }
      const mention = formula && ['paris','europe','us','custody'].includes(field) ? ` (${formula})` : ''
      const title = `${markers[i]} ${name}${mention}`
      if (field === 'tax') return `${title} : ✅${commonTax ? '' : ' ' + rows[i].tax}`
      const scope = field !== 'paris' ? '' : ['bourso','fortuneo'].includes(id) ? ' · CTO et PEA'
        : heading.includes('sur PEA') ? '' : ' · PEA'
      const body = rows[i][field]
      return `${title}${scope}\n\n${body.startsWith('• ') ? body : '• ' + body}`
    })
    sections.push(heading,...lines.filter(Boolean))
    if (field === 'paris' && !blocks.length)
      sections.push(`Sur PEA, les frais de courtage des actions cotées dans l’Union européenne sont plafonnés à ${pct(observations[ids[0]].duel.cap.values.rate)} du montant de l’ordre si son exécution est entièrement dématérialisée.`)
    if (field === 'tax' && commonTax) sections.push('Les deux établissements fournissent un IFU si vous avez des opérations à déclarer.')
  }
  const intro = rows.every(row => row.us && row.accounts && row.etf && !row.refund)
    ? `Vous achetez un ETF chaque mois sur votre PEA ? Vous passez aussi des ordres à Wall Street sur votre compte-titres ?\n\nChez ${a} et ${b}, les frais dépendent du marché, du montant de l’ordre et de la formule choisie.`
    : rows.every(row => row.us)
      ? `Vous passez des ordres sur votre PEA ? Vous achetez aussi des actions américaines sur votre compte-titres ?\n\nChez ${a} et ${b}, le mode de calcul des frais varie selon le marché et la formule choisie.`
      : rows.every(row => row.plan)
        ? `Vous investissez régulièrement sur votre PEA ? Comment passer de l’ordre ponctuel aux achats programmés ?\n\nVoici les tarifs de ${a} et ${b} et les possibilités de programmation selon le compte utilisé.`
        : `Combien coûte un ordre sur votre PEA ? Quels frais faut-il prévoir pour vos titres ?\n\nPassons en revue les conditions de ${a} et ${b} pour gérer votre portefeuille.`
  const text = [
    '🥊 ' + ids.map(id => names[id][1]).join(' VS '), intro,
    ids.includes('xtb') && '🤝 Je suis affilié à XTB. Ce comparatif est réalisé de ma propre initiative, sans rémunération pour ce post ni lien affilié.',
    'Voici le comparatif 👇', ...sections,
    `💬 Vous êtes plutôt ${a} ou ${b} ?`,
    'Et surtout, qu’est-ce qui vous a fait choisir l’un plutôt que l’autre ?',
  ].filter(Boolean).join('\n\n')
  return {text, blocks, omitted, checks, coverage}
}
