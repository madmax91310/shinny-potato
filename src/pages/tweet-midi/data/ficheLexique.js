import { CATEGORY_ORDER } from '../../../data/financial-lexicon.js'
import { notions } from './ficheLexiqueCatalogue.js'
import { FICHE_LEXIQUE_EDITORIAL } from './ficheLexiqueEditorial.js'

export const FICHE_LEXIQUE_SUBJECTS = CATEGORY_ORDER.map((categorie) => ({
  categorie,
  items: notions.filter((t) => t.categorie === categorie).map((t) => ({ id: t.id, label: t.titre })),
})).filter((g) => g.items.length)

const ids = new Set(notions.map((t) => t.id))
export const isFicheLexiqueSubject = (id) => ids.has(id)

export function getFicheLexiqueSections(id) {
  if (!ids.has(id)) return []
  return FICHE_LEXIQUE_EDITORIAL[id].map((contenu) => ({ contenu }))
}

export function getFicheLexiqueText(id) {
  return getFicheLexiqueSections(id)
    .map((section) => section.contenu)
    .join('\n\n')
}
