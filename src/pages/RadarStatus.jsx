import { editorialTreatments, treatmentFor } from '../lib/radar-workflow-state.js'
import useRadarOverview from '../lib/use-radar-overview.js'
import { readIds } from '../lib/radar-read-state.js'

export default function RadarStatus() {
  const { status, data, reason } = useRadarOverview()
  if (status === 'loading') return <small>Vérification…</small>
  if (status !== 'ready') return <small>{reason === 'paused' ? 'Veille en pause' : reason === 'stale' ? 'À actualiser' : 'Indisponible'}</small>
  const read = new Set(readIds())
  const treatments = editorialTreatments()
  const count = data.selection.filter(row => treatmentFor(row.eventIds, treatments) === 'active' &&
    row.readEventIds.some(id => !read.has(id))).length
  return <small>{count} {count === 1 ? 'priorité non lue' : 'priorités non lues'}</small>
}
