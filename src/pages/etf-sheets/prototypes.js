// Maquettes de revue datées. Aucune activation dans le build de production.
const examples = {
  FR001400U5Q4: {
    title: 'PEA Monde', benchmark: 'MSCI World · dividendes nets réinvestis',
    basis: 'index', labels: ['Apple', 'Microsoft', 'Nvidia'], ids: ['US0378331005','US5949181045','US67066G1040'],
    insight: 'Les pays émergents restent hors de l’indice.',
    copy: 'Tu as déjà un MSCI World dans ton PEA ? En ajoutant le Nasdaq-100, tu renforces notamment Apple, Microsoft et Nvidia. Ces trois actions pèsent {poids} du World au 9 décembre 2026. Le DCAM reste exposé au change.',
  },
  FR0013412012: {
    title: 'PEA Asie émergente', benchmark: 'MSCI EM Asia Screened Select ex Thermal Coal',
    basis: 'index', labels: ['TSMC', 'Samsung Electronics', 'SK hynix'], ids: ['TW0002330008','KR7005930003','KR7000660001'],
    insight: 'Les trois dépendent du marché des puces.',
    copy: 'Que pèse une seule entreprise dans ton ETF Asie émergente ? Au 9 décembre 2026, TSMC représente {premier} de l’indice du PAASI. Si le titre perd 10 % et que le reste ne bouge pas, l’indice recule d’environ 1,9 %.',
  },
  FR0010527275: {
    title: 'MSCI Water', benchmark: 'MSCI ACWI IMI Water Filtered',
    basis: 'fund', labels: ['DuPont', 'Veolia', 'American Water Works'], ids: ['US26614N2018','FR0000124141','US0304201033'],
    insight: 'Le dividende fait partie de la performance totale.',
    copy: 'WAT a versé 0,72 € par part le 9 décembre 2025. Faut-il les ajouter aux +0,37 % de 2025 ? Non, ce calcul réinvestit déjà le dividende. Tu achètes des actions liées à l’eau et le prochain versement peut changer.',
  },
  LU3180074463: {
    title: 'European Strategic Autonomy', benchmark: 'Euronext European Strategic Autonomy NR',
    basis: 'fund', labels: ['SAP', 'ASML', 'Bayer'], ids: ['DE0007164600','NL0010273215','DE000BAY0017'],
    insight: 'Part créée le 6 novembre 2025.',
    copy: 'Que trouve-t-on dans un ETF « autonomie stratégique » ? Chez INDEP, SAP, ASML et Bayer pèsent {poids} du fonds au 9 décembre 2026. Logiciels, puces et santé se côtoient, mais la part lancée en novembre 2025 a peu de recul.',
  },
}

export function prototype(etf, holdings, variant) {
  const item = examples[etf.isin]
  if (etf.performanceCurrency === 'USD' || !item || !(variant === 'B' || (variant === 'A' && etf.isin === 'FR001400U5Q4'))) return
  // Si les données ont tourné, revenir au rendu courant, jamais recycler un angle daté.
  if (!holdings?.sourceUrl || holdings.asOf !== '2026-12-09' || holdings.basis !== item.basis) return
  const rows = holdings.rows?.slice(0, 3)
  if (!item.ids.every((id,i) => rows?.[i]?.isin === id && Number.isFinite(rows[i].weightPct) && rows[i].weightPct > 0)) return
  const total = rows.reduce((sum,row) => sum + row.weightPct, 0)
  if (total > 100) return
  const pct = n => n.toLocaleString('fr-FR',{maximumFractionDigits:2}) + ' %'
  const weights = rows.map(r => pct(r.weightPct))
  if (etf.isin === 'FR0013412012' && weights[0] !== '19,2 %') return
  const copy = item.copy.replace('{poids}',pct(total)).replace('{premier}',weights[0])
  return {...item, variant, weights, weightsNumeric:rows.map(r=>r.weightPct), total:pct(total), text:copy+'\n\n'+etf.isin+' · Pas un conseil financier.'}
}
