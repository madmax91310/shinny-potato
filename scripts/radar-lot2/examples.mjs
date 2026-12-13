// Independent synthetic documents. Reserved .invalid URLs are display-only.
import {createHash} from 'node:crypto'
export function document(overrides={}) {
  const c = {fact:'Banque Démo / PEA / ouverture 1',stage:'available',material:'ouvert',
    published:'2026-10-12T08:00:00Z',detected:'2026-10-12T08:05:00Z',
    effective:'2026-10-12',deadline:'2026-10-12T15:00:00Z',
    url:'https://banque.example.invalid/pea', primary:true,france:true,
    change:'Banque Démo ouvre son premier PEA en France.',
    audience:'Particuliers résidant en France',impact:'La souscription en ligne est ouverte dès aujourd’hui.',
    newFact:true,substantial:true,costOfWaiting:'La comparaison des frais est utile dès les premières souscriptions.',
    ...overrides}
  c.extract ??= c.change+' '+c.impact
  c.hash ??= createHash('sha256').update(c.extract).digest('hex')
  return c
}
export const examples = [document(),document({
  fact:'ETF Démo Monde / tarif octobre',stage:'change',material:'0.10 → 0.25',etf:true,different:true,
  url:'https://fonds.example.invalid/frais',effective:'2026-11-01',
  change:'ETF Démo Monde relève ses frais annuels de 0,10 % à 0,25 %.',
  audience:'Détenteurs français de cet ETF',impact:'Sur 10 000 € constants, le surcoût annuel atteint 15 €.',
  costOfWaiting:'Le tarif annoncé ce matin remet en cause le comparatif de frais publié aujourd’hui.'
})]
