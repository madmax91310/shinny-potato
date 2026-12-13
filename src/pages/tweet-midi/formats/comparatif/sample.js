// Prototypes figés sur la revue du 13/12/2026. Aucune inscription au catalogue.
import { getComparatifEtfTheme } from '../../data/comparatifEtf.js'
import { getComparisonPaperCards } from '../../comparatifEtfImage.js'
import { getComparisonPerformance, getComparisonYears } from '../../comparisonPerformance.js'
import { buildTweetText } from '../../../etf-tweets/lib/tweetFormat.js'

const world = 'meme-indice-msci-world'
const samples = {
  [world]: {
    ids: ['LU1681043599', 'IE00B4L5Y983'],
    title: ['Deux ETF World,', 'un seul pour le PEA'],
    label: 'MSCI WORLD', names: ['Amundi · CW8', 'iShares · IWDA'],
    rows: [['PEA', 'Éligible', 'Non éligible'], ['Frais annuels', '0,38 %', '0,20 %'], ['Réplication', 'Par swap', 'Physique']],
    note: ['Sur 10 000 € investis, 0,18 point de frais', 'représente 18 € par an à encours constant.'],
    source: 'Amundi et iShares · 13 déc. 2026',
    tweet: 'Le moins cher de ces deux ETF World peut-il entrer dans ton PEA ? Non.\n\nIWDA facture 0,20 % par an. CW8, éligible au PEA, coûte 0,38 %. Sur 10 000 € constants, ça fait 18 € d’écart par an.\n\nEn compte-titres, les deux sont accessibles. Dans un PEA, le choix change.',
  },
  'selection-emergents-5': {
    ids: ['IE00BK5BQV03', 'IE00BFMXXD54'],
    title: ['Ajouter le S&P 500', 'renforce les États-Unis'],
    label: 'VANGUARD', names: ['FTSE Developed', 'S&P 500'],
    rows: [['Poids américain', '69,3 %', '100 %'], ['Part', 'VHVE', 'VUAA'], ['Frais annuels', '0,12 %', '0,07 %']],
    note: ['À parts égales, les États-Unis pèseraient', 'environ 85 % du portefeuille.'],
    source: 'Vanguard · 31 oct. 2026',
    tweet: 'Moitié World, moitié S&P 500, ça fait combien d’actions américaines ?\n\nEnviron 85 % du portefeuille. Au 31 octobre 2026, les États-Unis pesaient déjà 69,3 % du Vanguard FTSE Developed World.\n\nAjouter le S&P 500 renforce donc une exposition que tu as déjà.',
  },
  'world-eur-hedged': {
    ids: ['IE00B441G979', 'IE00B4L5Y983'],
    title: ['Un World avec ou', 'sans couverture ?'],
    label: 'MSCI WORLD', names: ['iShares · IWDE', 'iShares · IWDA'],
    rows: [['Année 2025 en €', '+16,34 %', '+7,13 %'], ['Change', 'Couvert en €', 'Non couvert'], ['Frais annuels', '0,55 %', '0,20 %']],
    note: ['La couverture atténue les effets du change,', 'y compris quand ils jouent en ta faveur.'],
    source: 'iShares · VL, revenus réinvestis · change BCE',
    tweet: 'En 2025, le World couvert en euros a gagné 16,34 %, contre 7,13 % pour l’ETF non couvert, en euros aussi.\n\nLa couverture a aidé cette année-là. Si les devises étrangères remontent face à l’euro, elle peut aussi te priver d’une partie de la hausse.',
  },
  'sp500-meme-indice-pea': {
    ids: ['IE000DQLYVB9', 'FR0011871128'],
    title: ['Peut-on comparer', 'toute l’année 2025 ?'],
    label: 'S&P 500', names: ['iShares · SPEA', 'Amundi · PSP5'],
    rows: [['Année 2025', 'Incomplète', 'Complète'], ['Disponible en 2025', '29 mai', 'Dès janvier'], ['Dividendes', 'Réinvestis', 'Réinvestis']],
    note: ['SPEA a été lancé en mai. Lui attribuer', 'le début d’année de l’indice serait trompeur.'],
    source: 'iShares et Amundi · année civile 2025',
    tweet: 'Quel ETF S&P 500 a gagné le plus en 2025 ? Impossible de départager ces deux parts sur l’année entière.\n\nPSP5 était disponible dès janvier. SPEA a démarré le 29 mai. Avant cette date, on connaît le parcours de l’indice, mais personne ne pouvait encore acheter cette part.',
  },
}

export function sample(item, variant) {
  const id = item.themeId
  const card = samples[id]
  if (!card || (variant === 'A' && id !== world)) return null
  const theme = getComparatifEtfTheme(id)
  // Les mêmes contrôles que la route précèdent toute copie ou image.
  buildTweetText(theme)
  getComparisonPaperCards(theme)
  const funds = card.ids.map(isin => theme.etfs.find(f => f.isin === isin))
  if (funds.some(f => !f)) return null
  const fees = card.rows.find(row => row[0] === 'Frais annuels')
  if (fees && funds.some((f, i) => f.frais + ' %' !== fees[i + 1])) return null
  if (id === 'world-eur-hedged') {
    const values = card.ids.map(i => getComparisonPerformance(i, [2025], 'EUR')?.rows[0]?.pct)
    if (values.some((v, i) => v?.toFixed(2) !== ['16.34','7.13'][i])) return null
  }
  if (id === 'sp500-meme-indice-pea' && getComparisonYears(card.ids).includes(2025)) return null
  return card
}
