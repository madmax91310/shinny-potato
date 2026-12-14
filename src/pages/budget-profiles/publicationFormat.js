import publications from './publications-x.json' with { type: 'json' }

// Participants and historical profiles without a catalogue entry use the ledger.
export const isDetailedCase = profile =>
  profile.kind !== 'participant' && Object.hasOwn(publications, profile.id)
