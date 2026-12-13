import { matchesTweet } from '../../lib/tweet-discovery.js'
import { contentValidity, bankToday } from './validity.js'
// Logique pure de la Banque de tweets — filtre/tri/cooldown, testable sans React. La persistance
// (localStorage) vit dans App.jsx, pas ici : lire/écrire le navigateur n'est pas une fonction pure.
import { COOLDOWN_DAYS } from "./data.js"

export function daysSince(dateStr, today = bankToday()) {
  return Math.round((Date.parse(today) - Date.parse(dateStr)) / 86400000)
}

export function todayStr() {
  return bankToday()
}

export function isInCooldown(lastPublished, today = bankToday()) {
  return !!lastPublished && daysSince(lastPublished, today) < COOLDOWN_DAYS
}

// Retourne null si jamais publié (pas de badge à afficher), sinon le statut + le texte du badge —
// même seuil que isInCooldown, jamais recalculé séparément.
export function publicationBadge(lastPublished, today = bankToday()) {
  if (!lastPublished) return null
  const days = daysSince(lastPublished, today)
  if (days < COOLDOWN_DAYS) {
    return { status: "cooldown", label: `Publié il y a ${days} j · encore ${COOLDOWN_DAYS - days} j de repos` }
  }
  return { status: "available", label: `Publié il y a ${days} j · repos terminé` }
}

// filters: { month, category, format, search, hideCooldown, sortByAge }, tous optionnels ("Tous"/
// "Toutes"/"" = pas de filtre actif). lastPub: { [id]: "AAAA-MM-JJ" }.
export function filterAndSortTweets(tweets, lastPub, filters) {
  let list = tweets.filter((t) => {
    const versions = t.variants || [t]
    if (filters.archiveView === 'dated' && !versions.some(v => v.xHistory?.length)) return false
    if (filters.archiveView === 'angles' && !versions.some(v => v.writtenAt)) return false
    if (filters.archiveView === 'versions' && versions.length < 2 && !versions.some(v => v.xHistory?.length > 1)) return false
    if (filters.month && filters.month !== "Tous" && !versions.some(v => v.month === filters.month)) return false
    if (filters.category && filters.category !== "Toutes" && t.category !== filters.category) return false
    if (filters.format && filters.format !== "Tous" && !(t.formats || []).includes(filters.format)) return false
    if (filters.theme && t.theme !== filters.theme) return false
    if (filters.unpublished && lastPub[t.id]) return false
    if (filters.hideCooldown && isInCooldown(lastPub[t.id])) return false
    if (filters.search && filters.search.trim()) {
      if (!matchesTweet(t, filters.search)) return false
    }
    return true
  })
  if (filters.sortByAge) {
    // Jamais publiés d'abord (pour épuiser le stock avant de répéter), puis les plus anciennement
    // publiés en premier — jamais un ordre aléatoire, pour rester reproductible d'un rendu à l'autre.
    list = list.slice().sort((a, b) => {
      const pa = lastPub[a.id]
      const pb = lastPub[b.id]
      if (!pa && !pb) return String(a.id).localeCompare(String(b.id), 'fr', {numeric:true})
      if (!pa) return -1
      if (!pb) return 1
      return new Date(pa) - new Date(pb)
    })
  }
  return list
}

export function countAvailable(tweets, lastPub, drafts = {}) {
  return tweets.filter((t) => !isInCooldown(lastPub[t.id]) && contentValidity(t, drafts[t.id]).ready).length
}

// Reuse a published question only after its 45-day rest; keep its publication history.
export function randomAvailableQuestion(questions, lastPub, random = Math.random, today = bankToday()) {
  const candidates = questions.filter(t => t.category === 'Question dimanche' && !isInCooldown(lastPub[t.id], today))
  return candidates.length ? candidates[Math.floor(random() * candidates.length)] : null
}
