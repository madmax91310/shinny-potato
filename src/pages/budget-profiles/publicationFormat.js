// Reviewed long-form catalogue entries. A participant keeps their own text.
const detailedCases = new Set([
  'finary-cyber-24-2026-08-27',
  'prepared-lot2-02-2026-10-30',
  'prepared-lot2-08-2026-10-30',
  'prepared-lot2-17-2026-10-30',
  'budget-conseil-monoparent_1enfant-2025-2026',
  'websourd-retraite-normandie-2026-10-02',
  'reference-vendeuse-rennes-2026',
  'editorial-morgane-saisonnier-2026-11-15',
  'editorial-delphine-garde-alternee-2026-11-15',
  'editorial-noemie-frontaliere-2026-11-15',
  'editorial-qualified-36724-2026-11-15',
  'editorial-complementary-solo-2026-11-16',
])

export const isDetailedCase = profile => profile.kind !== 'participant' && detailedCases.has(profile.id)
