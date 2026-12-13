import { BROKER_TARIFFS as rates } from '../../data/broker-tariffs.js'

// Atelier daté du 13 décembre 2026. Centimes, une exécution par mois actif.
// 0 Starter, 1 Saxo Classic, 2 Découverte, 3 BoursoBank Classic.
// USD: parité illustrative, change sur nominal, hors variation J+1.
export function cost(market, broker, amount, count, first = true) {
  const cents = Math.round(amount * 100)
  if (!['USD', 'PEA', 'CTO'].includes(market) || ![1, 12].includes(count) ||
      !Number.isSafeInteger(cents) || cents <= 0) return null
  const pea = market === 'PEA'
  const percent = rate => Math.round(cents * Math.round(rate * 100) / 10000)
  const { fortuneo, saxo, bourso } = rates
  if (market === 'USD') {
    // Fortuneo p. 10, Saxo p. 6
    if (broker === 0) return count * (Math.max(2000, percent(0.20)) + 3000 + percent(fortuneo.fields.change.values.rate))
    if (broker === 1) return count * (Math.max(100, percent(0.08)) + percent(saxo.fields.change.values.rate))
    return null
  }
  if (broker === 3) {
    if (pea || amount < 20) return null
    return count * (amount <= 1000 ? 550 : Math.max(895, percent(0.48))) + (12 - count) * 595
  }
  const cap = pea ? percent(0.5) : Infinity
  if (broker === 0) return count * (first && amount <= fortuneo.values.threshold ? fortuneo.values.freeFee : percent(fortuneo.values.rate))
  if (broker === 1) return count * Math.min(cap, Math.max(saxo.values.minimum * 100, percent(saxo.values.rate)))
  if (broker !== 2 || amount < (pea ? 100 : 20)) return null
  return count * Math.min(cap, amount <= bourso.values.threshold ? Math.round(bourso.values.minimum * 100) : percent(bourso.values.rate))
}

const euro = n => {
  if (n == null) throw new Error('Tarif hors périmètre')
  return (n / 100).toFixed(n % 100 ? 2 : 0).replace('.', ',') + ' €'
}
const quote = (...args) => euro(cost(...args))
const monthly = quote('PEA', 1, 100, 1)
const annual = quote('PEA', 1, 100, 12)
const free = quote('PEA', 0, 100, 12)
const saxo = quote('PEA', 1, 1000, 1)
const bourso = quote('PEA', 2, 1000, 1)
const fx = quote('USD', 1, 1000, 1)
const starter = quote('USD', 0, 1000, 1)
const over = quote('PEA', 0, 600, 1)
const other = quote('PEA', 1, 600, 1)
const dca = {
  title: '100 € par mois', tag: 'PEA   /   12 ACHATS MANUELS',
  subtitle: 'Courtage annuel sur Euronext Paris',
  rows: [['Fortuneo', 'Starter · 1er ordre du mois', free], ['Saxo', 'Classic · '+monthly+' par achat', annual]],
  key: 'Pourquoi cet écart ?',
  lines: ['1er ordre du mois offert jusqu’à 500 €.', 'Sur ce PEA, le plafond de 0,5 % ramène', 'le minimum de Saxo de 2 € à '+monthly+'.'],
  tweet: `100 € par mois sur ton PEA, combien ça coûte en courtage ?

Sur une action éligible à Paris, 12 achats manuels en ligne hors promo :
• Fortuneo Starter : ${free} si c’est le 1er ordre du mois.
• Saxo Classic : ${annual} grâce au plafond de 0,5 %.

Pas un conseil financier.`
}
export const examples = {
  a: dca, b: dca,
  achat: {
    title: 'Un ordre de 1 000 €', tag: 'PEA   /   ACHAT PONCTUEL',
    subtitle: 'Courtage sur Euronext Paris',
    rows: [['Saxo', 'Classic · minimum appliqué', saxo], ['BoursoBank', 'Découverte · plafond PEA', bourso]],
    key: 'Le plafond change le calcul',
    lines: ['Au-delà de 500 €, Découverte facture', '0,60 %. Sur ce PEA, le plafond de 0,5 %', 'limite le courtage à '+bourso+' au lieu de 6 €.'],
    tweet: `Pourquoi payer ${bourso} et non 6 € chez BoursoBank ?

Pour 1 000 € d’actions éligibles sur PEA à Paris, le plafond de 0,5 % limite le courtage Découverte. Chez Saxo Classic, le minimum de ${saxo} s’applique.

Ordre en ligne hors promo. Pas un conseil financier.`
  },
  change: {
    title: '1 000 $ au Nasdaq', tag: 'CTO   /   ACHAT EN DOLLARS',
    subtitle: 'Courtage et change estimés à parité',
    rows: [['Saxo', 'Classic · 1 € + 2,50 €', fx], ['Fortuneo', 'Starter · 50 € + 1,20 €', starter]],
    key: 'Le poids des frais fixes',
    lines: ['Starter ajoute 30 € au minimum de 20 €.', 'Hypothèse : 1 € = 1 $, change sur 1 000 $.', 'Le cours à J+1 peut modifier le résultat.'],
    tweet: `Un achat de 1 000 $ au Nasdaq sur CTO en euros ?

À parité fictive, change sur le nominal, hors spread :
• Saxo Classic ≈ ${fx}.
• Fortuneo Starter ≈ ${starter}, dont 20 € minimum et 30 € de frais de courtier étranger.

Pas un conseil financier.`
  },
  seuil: {
    title: '500 € ou 600 € ?', tag: 'PEA   /   1er ORDRE DU MOIS',
    subtitle: 'Courtage sur Euronext Paris',
    rows: [['À 500 €', 'Fortuneo Starter puis Saxo Classic', quote('PEA',0,500,1)+' / '+quote('PEA',1,500,1)], ['À 600 €', 'Fortuneo Starter puis Saxo Classic', over+' / '+other]],
    key: 'Le classement s’inverse',
    lines: ['Au-delà de 500 €, Starter prélève 0,35 %', 'sur tout l’ordre. À 600 €, Saxo Classic', 'coûte donc 10 centimes de moins.'],
    tweet: `500 € ou 600 € sur ton PEA ? Le courtier le moins cher change.

Premier achat du mois en ligne à Paris, action éligible hors promo :
• 500 € : Fortuneo Starter ${free}, Saxo Classic ${other}.
• 600 € : ${over} contre ${other}.

Pas un conseil financier.`
  }
}
