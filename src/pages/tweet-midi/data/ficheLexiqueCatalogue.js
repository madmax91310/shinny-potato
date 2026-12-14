import { TERMES } from '../../../data/financial-lexicon.js'
import catalogue from './ficheLexiqueTitres.json' with { type: 'json' }

// Les catégories historiques viennent du registre commun. Seuls les ajouts
// propres au mardi portent leur catégorie dans le catalogue illustré.
const entries = Object.entries(catalogue)
export const titles = Object.fromEntries(entries.map(([id, entry]) => [id, entry.title]))
export const notions = [
  ...TERMES,
  ...entries
    .filter(([, entry]) => entry.categorie)
    .map(([id, { title, categorie }]) => ({ id, titre: title, categorie })),
]
