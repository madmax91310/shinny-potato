import { contentValidity, renderBankCopy, bankToday } from './validity.js'
import { isInCooldown } from './lib.js'

export async function matchesReference(text, hash) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') === hash
}

// A saved version keeps its own proof. Never apply the old proof to the new text.
export function resumeVersion(draft, text) {
  const saved = [...(draft?.savedVersions ?? [])]
  if (draft?.text !== undefined) {
    const { text, asOf, checkedAt, verifiedText, verifiedAsOf } = draft
    saved.push({ text, asOf, checkedAt, verifiedText, verifiedAsOf })
  }
  return { ...draft, savedVersions:saved, first:false, text, asOf:null, checkedAt:null, verifiedText:null, verifiedAsOf:null }
}

export function copyPayload({tweet, version, familyDate, blocked}, publish, today = bankToday()) {
  const text = version?.text ?? tweet.text
  if (!text.trim()) return null
  if (tweet.archivedFees) return publish ? null : "ARCHIVE · FRAIS NON VALIDÉS\n\n" + text
  if (!publish) return text
  if (blocked || isInCooldown(familyDate, today) || !contentValidity(tweet, version, today).ready) return null
  return renderBankCopy(tweet, version, today)
}
