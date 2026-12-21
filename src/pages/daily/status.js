export const expired = (card) => Number.isFinite(card.expires) && Date.now() > card.expires
export const ready = (card) =>
  Boolean(card.text?.trim() && (!card.idea || card.original !== card.text) && !expired(card))
