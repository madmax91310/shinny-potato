import { withOpening } from '../../../../lib/x-opening.js'
import { angles } from './angles.js'
import { catalogue, themeById, alias } from './catalogue.js'
import { calendar, returns, amount, pct } from './returns.js'
import { getComparisonComposition, COMPOSITION_LABELS } from '../../../etf-tweets/lib/comparisonComposition.js'

const distinct = list => new Set(list).size
const pea = f => f.pea === true ? 'Éligible' : f.pea === false ? 'Hors PEA' : null
const change = f => f.hedge === true ? 'Couvert' : f.hedge === false ? 'Non couvert' : null
const fee = f => f.fee == null ? null : pct(f.fee)
const date = iso => iso.split('-').reverse().join('/')
const pct1 = n => amount(n, 1) + ' %'
const common = {
  'ia-robotique': 'Une entreprise de semi-conducteurs peut profiter de l’IA sans fabriquer le moindre robot.',
  'world-sri-classic': 'Le filtre SRI réduit le nombre de sociétés retenues. Vérifiez les exclusions avant les frais.',
  'world-quality': 'Le filtre qualité privilégie notamment la rentabilité et la solidité financière.',
  'world-value': 'Le style value privilégie les valorisations basses. Il peut changer vos poids sectoriels.',
  'world-momentum': 'Le momentum renforce les titres en hausse récente. Les positions changent avec la tendance.',
  'world-minvol': 'Réduire les fluctuations visées laisse subsister le risque de baisse des actions.',
  'world-multifactor': 'Combiner plusieurs facteurs modifie la pondération des entreprises du World.',
  'world-islamic': 'Les filtres sectoriels et financiers modifient la composition du portefeuille.',
  'quality-value': 'Une société rentable et peu endettée peut aussi se payer très cher.',
  'quality-momentum': 'Une hausse récente du cours ne prouve pas la solidité du bilan.',
  'europe-banks-insurance': 'Banques et assureurs réagissent différemment aux taux et au coût des sinistres.',
  'europe-media-telecom': 'Publicité et abonnements téléphoniques dépendent de budgets différents.',
  'europe-food-retail': 'Une hausse des coûts peut affecter différemment les fabricants et les distributeurs.',
  'europe-utilities-telecom': 'Réseaux d’énergie et télécoms dépendent de régulations différentes.',
  'energy-or-clean-energy': 'Le prix du pétrole et les coûts de financement affectent ces activités différemment.',
  'semi-robotique': 'Les fabricants de puces peuvent déjà peser dans un fonds sur la robotique.',
  'semiconducteurs-tech': 'Un ETF technologique peut déjà détenir les grands fabricants de puces.',
  'defence-global-europe': 'Le choix européen resserre la zone d’investissement dans un secteur déjà spécialisé.',
  'ev-battery-chain': 'Les batteries servent aussi au stockage de l’électricité hors automobile.',
  'property-europe-world': 'L’immobilier coté mondial peut déjà inclure des foncières européennes.',
  'brent-wti': 'Les contrats Brent et WTI ont des lieux de livraison et des échéances distincts.',
  'agricultural-futures': 'Renouveler les contrats peut créer un écart avec le prix des récoltes au comptant.',
  'energy-futures': 'Le prix des contrats à renouveler compte autant que le mouvement du marché au comptant.',
  'euro-govt-maturities': 'À taux comparables, une duration plus longue amplifie les variations de prix.',
  'monetaire-obligations-courtes': 'Même sur une échéance courte, une obligation peut perdre de la valeur si les taux montent.',
  'world-listed-private-equity': 'Les sociétés de capital-investissement cotées restent exposées aux marchés boursiers.',
  'world-consumption-duel': 'Un achat de loisir se reporte plus facilement qu’une dépense alimentaire.',
  'tech-europe': 'Une poche technologique européenne concentre le risque sur un secteur et une région.',
  renouvelables: 'Une hausse des taux renchérit le financement des nouveaux projets énergétiques.',
  luxe: 'Le pays de cotation d’une marque de luxe ne dit pas où vivent ses clients.',
  defense: 'Les budgets militaires nationaux n’évoluent pas tous au même rythme.',
  sante: 'Médicaments et équipements médicaux ne dépendent pas des mêmes cycles de dépenses.',
  dividendes: 'Un rendement élevé aujourd’hui ne garantit pas le prochain dividende.',
  quantique: 'Les groupes diversifiés peuvent peser lourd dans un fonds consacré au quantique.',
  japon: 'Acheter à Paris en euros ne neutralise pas les variations du yen.',
  emergents: 'L’inclusion des petites capitalisations élargit l’univers des marchés émergents.',
  monde: 'Le MSCI World laisse les pays émergents de côté. L’ACWI et le FTSE All-World les incluent.',
  usa: 'Le Dow Jones donne plus de poids aux actions dont le prix unitaire est élevé.',
  europe: 'La zone euro exclut notamment les entreprises britanniques et suisses.',
  'world-acwi-cto': 'L’ACWI inclut les marchés émergents. Le MSCI World se limite aux pays développés.',
  'world-pea': 'L’ACWI ajoute les marchés émergents aux pays développés du World.',
  'sp500-equal-weight': 'À chaque rééquilibrage, la version équipondérée redonne le même poids à chaque entreprise.',
  'nasdaq-equal-weight': 'L’équipondération réduit la place des plus grosses valeurs à chaque rééquilibrage.',
  'grandes-petites-monde': 'Les petites entreprises complètent les grandes et moyennes valeurs du World.',
  'world-avec-sans-usa': 'La version ex USA permet de régler séparément le poids des actions américaines.',
  'monde-toutes-tailles': 'L’ACWI IMI ajoute les petites valeurs aux grandes et moyennes entreprises.',
  'etc-metaux': 'Le cuivre passe par des contrats à terme. Leur renouvellement peut peser sur le rendement.',
  'gold-or-miners': 'Une mine supporte des coûts d’extraction. Ses bénéfices dépendent aussi du prix de l’or.',
  'nasdaq-sp500': 'Le Nasdaq-100 écarte les financières. Plusieurs grandes valeurs figurent déjà dans les deux indices.',
  'usa-pea': 'Le Nasdaq-100 exclut les financières. Le S&P 500 les inclut.',
  'emergents-avec-sans-chine': 'La version sans Chine permet de choisir séparément le poids de ce pays.',
  'selection-emergents-5': 'Deux parts suivent les émergents. Les deux autres ciblent les pays développés ou les États-Unis.',
}
export function policy(funds, theme) {
  if (funds.some(f => !f?.name || !f.ticker || !f.listing?.sourceUrl || !f.listing.checkedAt))
    return 'Part non identifiée. Vérifiez le lien et choisissez un ISIN coté du catalogue.'
  if (distinct(funds.map(f => f.isin)) !== funds.length) return 'Choisissez deux ISIN distincts, même si les cotations diffèrent.'
  if (theme?.peaOnly && funds.some(f => f.pea !== true) ||
      theme?.peaRequired?.some(i => !funds.some(f => f.isin === i && f.pea === true)))
    return 'Éligibilité au PEA non confirmée. Une preuve pour chaque part requise est nécessaire.'
  if (funds.length < 2) return 'Une seule part dans cette sélection. Ajoutez un second ISIN en mode libre pour comparer.'
  if (funds.length > 4) return 'Plus de quatre parts. Revoir la mise en page avant publication.'
}

export function comparison({ subject, ids, currency = 'native', period = 'auto' }) {
  const theme = subject ? themeById.get(alias(subject)) : null
  if (subject && !theme) return { error: 'Sujet introuvable. Choisissez une sélection disponible.' }
  const funds = (theme?.ids ?? ids ?? []).map(i => catalogue.get(i))
  const error = policy(funds, theme)
  if (error) return { error, funds, theme }
  if (!['EUR','USD','native'].includes(currency)) return { error: 'Devise indisponible.' }
  const cal = calendar(funds, currency)
  const selected = period === 'auto' ? cal.periods[0] : period
  if (selected && selected !== 'off' && !cal.periods.includes(selected)) return { error: 'Période non vérifiable.', ...cal }
  const result = selected && selected !== 'off' ? returns(funds, cal.currency, selected) : null
  const gap = funds.length === 2 && funds.every(f => f.fee != null)
    ? Math.round((funds[0].fee - funds[1].fee) * 1e6) / 1e6 : null
  return { funds, theme, gap, result, ...cal }
}

function editorial(m) {
  const { funds: fs, theme, result: r, gap } = m
  const [a,b] = fs
  const duel = fs.length === 2
  const pair = (x,y) => duel && fs.some(f => f.isin === x) && fs.some(f => f.isin === y)
  const terms = fs.map(f => f.ticker).join(' / ')
  const label = theme?.nom.replace(/^Même indice : /,'').replace(/ · sélection.*$/,'') || terms
  const rows = []
  function add(name, values, short = values) {
    if (values.every(Boolean) && !rows.some(row => row.name === name))
      rows.push({ name, values, short })
  }
  const feeRow = () => add('Frais annuels', fs.map(fee))
  const peaRow = () => add('PEA', fs.map(pea))
  const hedgeRow = () => add('Change', fs.map(change))
  const incomeRow = () => add('Revenus', fs.map(f=>f.income), fs.map(f=>f.income === 'Capitalisation' ? 'Capitalisés' : 'Distribués'))
  const perfRow = () => {
    if (r) add((r.multi ? 'Cumul ' : '') + r.period + ' en ' + r.currency, r.values.map(v=>pct(v.total,true)))
  }
  let title, note, hook, opening, extra, sourceDate
  const contrast = fn => fs.every(f=>fn(f)) && distinct(fs.map(fn)) > 1
  const who = (fn, value) => new Intl.ListFormat('fr').format(fs.filter(f=>fn(f) === value).map(f=>f.ticker))
  const identical = fs.every(f=>f.index) && distinct(fs.map(f=>f.index)) === 1
  const price = gap && Math.abs(gap) >= .005 ? amount(Math.abs(gap)*100, Number.isInteger(Math.round(Math.abs(gap)*1e6)/1e4) ? 0 : 2) : null
  if (fs.every(f=>f.allocation?.asOf && f.allocation.asOf === a.allocation.asOf && f.allocation.rows.some(row=>row.name==='Actions' && Number.isFinite(row.weightPct)))) {
    title = 'Quelle part en actions ?'
    hook = 'LifeStrategy — quelle part de votre portefeuille fluctue avec les actions ?'
    opening = `Si vous comparez les fonds LifeStrategy, regardez la part en actions 👇`
    sourceDate = a.allocation.asOf
    add('Actions',fs.map(f=>pct1(f.allocation.rows.find(row=>row.name==='Actions').weightPct)))
    note = 'Augmenter la part des actions vous expose davantage aux baisses boursières.'
  } else if (pair('LU1681043599','IE00B4L5Y983') && contrast(pea) && price) {
    title = 'Deux ETF World, un seul pour le PEA'
    hook = 'Quel World pouvez-vous loger dans votre PEA ? ' + who(pea,'Éligible') + '.'
    note = 'Sur 10 000 € constants, l’écart de frais représente ' + price + ' € par an.'
    extra = 'Cette illustration exclut la fiscalité et les frais de courtage. Elle ne prédit pas l’écart de rendement.'
    peaRow(); feeRow()
    add('Réplication',fs.map(f=>f.replication))
  } else if (pair('IE00BK5BQV03','IE00BFMXXD54') && a.asOf && a.asOf === b.asOf && fs.every(f=>Number.isFinite(f.us) && f.us>=0 && f.us<=100)) {
    const weight = (a.us+b.us)/2
    title = 'World et S&P 500 en parts égales'
    hook = 'Moitié FTSE Developed World, moitié S&P 500. Quelle part aux États-Unis ?'
    note = 'À parts égales, les États-Unis pèseraient environ ' + amount(weight,0) + ' % du portefeuille.'
    extra = 'Moyenne des poids par pays au ' + date(a.asOf) + '. Ce calcul ne mesure pas les titres que les deux ETF ont en commun.'
    sourceDate = a.asOf
    add('Poids américain',fs.map(f=>pct1(f.us)))
    add('Indice',fs.map(f=>f.index),fs.map(f=>f.isin==='IE00BFMXXD54'?'S&P 500':'FTSE Developed'))
    feeRow()
  } else if (pair('IE00B441G979','IE00B4L5Y983') && contrast(change)) {
    title = 'Un World avec ou sans couverture ?'
    hook = 'Acheter un World en euros protège-t-il du change ? Seul IWDE vise ici une couverture en euros.'
    note = 'La couverture atténue les effets du change, même quand ils jouent en votre faveur.'
    extra = 'La conversion des rendements dans une même devise ne crée aucune couverture. Les écarts ne viennent pas forcément tous du change.'
    perfRow(); hedgeRow(); feeRow()
  } else if (pair('IE000DQLYVB9','FR0011871128') && !r && a !== b && fs.find(f=>f.isin==='FR0011871128').perf?.years?.[2025] != null) {
    const late = fs.find(f=>f.isin==='IE000DQLYVB9')
    title = 'Peut-on comparer toute l’année 2025 ?'
    hook = 'Peut-on départager ces deux ETF S&P 500 sur 2025 ? Seul PSP5 couvre toute l’année.'
    note = late.ticker + ' a démarré le ' + date(late.launch) + '. Aucun rendement avant cette date.'
    extra = 'Reprendre les premiers mois de l’indice donnerait à cette part un historique fictif.'
    add('Année 2025',fs.map(f=>f===late?'Incomplète':'Complète'))
    add('Disponible en 2025',fs.map(f=>f===late?date(late.launch):'Dès janvier'))
    incomeRow()
  } else {
    title = label
    if (pair('IE00B4L5Y983','IE00B5BMR087')) title = 'World ou S&P 500 ?'
    if (pair('IE00B4L5Y983','IE0002XZSHO1')) title = 'Deux World chez iShares'
    if (fs.some(f=>f.leveraged)) {
      title = 'Le levier se remet à zéro chaque jour'
      hook = 'Un ETF à levier quotidien double-t-il la hausse annuelle ? Non.'
      note = 'L’objectif ×2 porte sur une journée. Sur un an, le chemin des cours compte aussi.'
      add('Levier quotidien',fs.map(f=>f.leveraged?'×2':'Sans ×2'))
    } else if (fs.every(f=>f.swap > 0)) {
      hook = 'Quel contrat achetez-vous avec ' + terms + ' ?'
      opening = `Avant d’acheter ${terms}, vérifiez quel contrat vous détenez 👇`
      add('Contrats',fs.map(f=>f.name.replace(/^WisdomTree /,'').replace(/ Crude Oil$/,'').replace('Natural Gas','Gaz naturel').replace('Coffee','Café').replace('Cocoa','Cacao').replace('Wheat','Blé')))
      add('Gestion annuelle',fs.map(f=>pct(f.management)))
      add('Swap en supplément par an',fs.map(f=>pct(f.swap)))
      note = 'Le renouvellement des contrats influe sur le résultat de votre placement.'
    } else if (contrast(pea)) {
      peaRow()
      hook = 'Que pouvez-vous garder dans votre PEA ? ' + who(pea,'Éligible') + '.'
      note = 'Sur un compte-titres, vous pouvez aussi envisager ' + who(pea,'Hors PEA') + '.'
    } else if (contrast(change)) {
      hedgeRow()
      hook = 'Quel support cherche à limiter le risque de change ? ' + who(change,'Couvert') + '.'
      note = 'La devise de cotation seule ne vous protège pas des variations de change.'
    } else if (contrast(f=>f.income)) {
      incomeRow()
      hook = 'Vous cherchez des versements ? ' + who(f=>f.income,'Distribution') + ' distribue' + (fs.filter(f=>f.income==='Distribution').length>1?'nt':'') + ' les revenus.'
      note = 'Une part capitalisante réinvestit les revenus. Une part distribuante vous les verse.'
    } else if (r && !identical) {
      perfRow()
      hook = label + ' — que donne la comparaison en ' + r.currency + ' sur ' + r.period + ' ?'
      opening = `${label} — comparez les performances en ${r.currency} sur ${r.period} 👇`
      note = 'Les expositions diffèrent. Le rendement passé ne suffit pas pour choisir votre stratégie.'
    } else if (contrast(fee)) {
      feeRow()
      hook = label + ' — combien de frais par an ?'
      opening = `${label} — comparez les frais annuels 👇`
      note = price && identical ? 'Sur 10 000 € constants, l’écart représente ' + price + ' € par an, hors courtage.' :
        'Les frais sont déjà déduits de la valeur liquidative. Ne les soustrayez pas deux fois.'
    } else if (contrast(f=>f.replication)) {
      add('Réplication',fs.map(f=>f.replication))
      hook = 'Comment ' + terms + ' obtiennent-ils leur exposition ?'
      opening = `Avant de choisir entre ${terms}, comparez leurs méthodes de réplication 👇`
      note = 'Avec un swap, les titres détenus peuvent différer de ceux de l’indice.'
    } else {
      hook = label + ' — que recouvrent ces ' + fs.length + ' supports ?'
      opening = `${label} — regardez ce que vous achetez 👇`
      note = 'Vérifiez la place de chaque support dans votre portefeuille avant de les associer.'
    }
    note = common[theme?.id] ?? angles[theme?.id] ?? note
    if (theme?.id==='defence-nuclear-quantum-selection')
      add('Secteur',fs.map(f=>/Defense/i.test(f.name)?'Défense':/Nuclear/i.test(f.name)?'Nucléaire':'Quantique'))
    if (!theme) {
      if (pair('IE00B4L5Y983','IE0002XZSHO1')) note = 'Le swap permet ici de suivre le World dans un PEA. IWDA détient les actions en direct.'
      if (!fs.some(f=>f.leveraged || f.swap > 0) && a.index && b.index && a.index !== b.index && !contrast(pea) && !contrast(change) && !contrast(f=>f.income))
        note = pair('IE00B4L5Y983','IE00B5BMR087')
          ? 'Le S&P 500 cible les États-Unis. Le World ajoute d’autres pays développés.'
          : 'Les références diffèrent. Comparez les expositions avant de regarder les frais.'
    }
  }
  perfRow(); feeRow(); peaRow(); incomeRow()
  add('Réplication',fs.map(f=>f.replication))
  add('Instrument',fs.map(f=>f.kind))
  add('Cotation',fs.map(f=>f.listing.currency))
  if (r && !rows.slice(0,3).some(row=>row.name.endsWith(' en ' + r.currency))) {
    rows.splice(2,0,rows.splice(rows.findIndex(row=>row.name.endsWith(' en ' + r.currency)),1)[0])
  }
  return { title, hook, opening, note, extra, rows:rows.slice(0,3), sourceDate, terms }
}

function detail(f) {
  const facts = [f.index, f.income, f.replication, change(f), pea(f) && 'PEA — ' + pea(f), fee(f) && fee(f) + ' par an'].filter(Boolean)
  const lines = [f.name + ' (' + f.ticker + ')', f.isin, facts.join(' · ')]
  if (f.swap > 0) lines.push('Gestion annuelle ' + pct(f.management) + ' et taux de swap annuel en supplément de ' + pct(f.swap))
  const sectors = getComparisonComposition(f.isin,'sectors')
  if ((sectors.netAssets || ['IE00B5BMR087','IE00B3FH7618'].includes(f.isin)) && sectors.rows.length && sectors.asOf) {
    lines.push('Secteurs au ' + date(sectors.asOf) + (sectors.netAssets ? ' (% de l’actif net) — ' : ' (répartition publiée par iShares) — ') + sectors.rows.map(([k,v])=>
      (COMPOSITION_LABELS[k] ?? k) + ' ' + v.toLocaleString('fr-FR',{maximumFractionDigits:2})+' %').join(', '))
    if (sectors.hasNegativeBalance) lines.push('Le solde négatif de liquidités et dérivés compense une partie des positions positives.')
  }
  return lines.join('\n')
}

export function publication(selection) {
  const model = comparison(selection)
  if (model.error) return model
  const { funds, theme, result } = model
  const { opening, ...card } = editorial(model)
  const { hook, note, rows, extra, sourceDate } = card
  const list = row => row.name + ' — ' + funds.map((f,i)=>f.ticker+' '+row.values[i]).join(' · ')
  const rates = result && list(rows.find(row=>row.name.endsWith(' en ' + result.currency)))
  const dates = funds.map(f=>f.checked).filter(Boolean).sort()
  const scope = sourceDate ? 'Au ' + date(sourceDate) : dates.length === funds.length
    ? 'Données vérifiées le ' + date(dates.at(0)) : 'Dates par support dans les sources'
  const shortLines = [hook, list(rows[0]), sourceDate && scope, note]
  if (rates && shortLines[1] !== rates) shortLines.splice(2,0,rates)
  if (rows[0].name === 'PEA' && model.gap && extra) shortLines.splice(2,0,list(rows[1]))
  const compact = shortLines.filter(Boolean).join('\n\n')
  const fallback = [list(rows[0]), rates !== list(rows[0]) && rates, sourceDate && scope, note].filter(Boolean).join('\n\n')
  const short = [compact, fallback, [list(rows[0]), note, sourceDate && scope].filter(Boolean).join('\n\n')]
    .find(text => text.length <= 275 && (!rates || text.includes(rates))) ?? [list(rows[0]), rates !== list(rows[0]) && rates, sourceDate && scope].filter(Boolean).join('\n\n')
  const long = [hook, ...rows.map(list), note, extra, theme?.includeComparisonNote && theme.cloture
    .replace(/chez toi/g,'chez vous').replace(/\btes\b/g,'vos').replace(/\bton\b/g,'votre'),
    distinct(funds.map(f=>f.kind))>1 && 'Des produits (' + [...new Set(funds.map(f=>f.kind))].sort().reverse().join(' et ') + ') de structures différentes.',
    ...funds.map(detail), result && [
      result.multi ? 'Rendements cumulés sur les années civiles ' + result.period : 'Performances annuelles en ' + (result.currency==='EUR'?'euros':'dollars') + ' en ' + result.period,
      'Revenus réinvestis, frais du fonds inclus.',
      distinct(funds.map(f=>f.index))>1 && 'Les références diffèrent. Cet écart ne mesure pas la qualité de réplication.',
      result.multi && 'Par an — ' + funds.map((f,i)=>f.ticker+' '+pct(result.values[i].annual,true)).join(' · '),
      result.fx.length && 'Conversion aux taux de référence de la BCE en fin d’année.',
      'Les performances passées ne préjugent pas des performances futures.',
    ].filter(Boolean).join('\n'),
    theme?.id==='meme-indice-msci-world' && 'Que reste-t-il après les frais ? Pour chaque part, soustrayez le rendement de son indice net de celui de l’ETF sur les mêmes dates, dans la même devise. Cet écart en points est la tracking difference. La tracking error mesure la variabilité des écarts périodiques.',
    scope + ' · Risque de perte en capital.',
  ].filter(Boolean).join('\n\n')
  // Le choix des lignes du format court et l’accroche du visuel restent inchangés.
  const text = selection.version === 'short' ? short : long
  const post = withOpening(text, opening, hook)
  return { ...model, ...card, scope, text: selection.version === 'short' && post.length > 275 ? short : post }
}

export function getPublicationText(subject, currency = 'native') {
  return publication({ subject, currency }).text ?? ''
}
