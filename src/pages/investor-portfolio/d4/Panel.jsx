import { useEffect, useState } from 'react'
import Button from '../../../design-system/Button'
import { alphabetSource } from './adapter.js'
import { pc } from './canvas.js'

function Registry({ d }) {
  const [q, setQ] = useState(''),
    [page, setPage] = useState(0)
  const found = d.original.filter((h) =>
    [h.issuer, h.tk, h.cusip, h.cls, h.name].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <details className="ip-reg">
      <summary>Registre complet · {d.original.length} titres</summary>
      <p>
        {d.entity} · {d.period} · {d.original.length} titres hors options · {d.issuerLabels} libellés
        d’émetteur distincts dans la déclaration.
      </p>
      <p>
        {d.sources.map((url, i) => (
          <a key={url} href={url} target="_blank" rel="noreferrer">
            Document SEC {i + 1}{' '}
          </a>
        ))}
      </p>
      <input
        type="search"
        aria-label="Rechercher un titre"
        placeholder="Nom, ticker, CUSIP…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setPage(0)
        }}
      />
      <p>
        {found.length} résultat{found.length > 1 ? 's' : ''}
      </p>
      {found.slice(page * 24, page * 24 + 24).map((h) => (
        <div key={h.cusip}>
          <strong>
            {h.name} {h.tk} · {pc(h.w)}
          </strong>
          <br />
          {h.issuer} · {h.cls} · {h.cusip} · {h.quantity}
          <br />
          {h.value.toLocaleString('fr-FR')} USD{' '}
          {h.proof && (
            <a href={h.proof} target="_blank" rel="noreferrer">
              {' '}
              · Source ↗
            </a>
          )}
        </div>
      ))}
      {found.length > 24 && (
        <>
          <Button variant="secondary" disabled={!page} onClick={() => setPage(page - 1)}>
            Précédent
          </Button>{' '}
          <Button
            variant="secondary"
            disabled={(page + 1) * 24 >= found.length}
            onClick={() => setPage(page + 1)}
          >
            Suivant
          </Button>
        </>
      )}
    </details>
  )
}
export default function Panel({ job, p, byTitle, setByTitle, file }) {
  const [data, setData] = useState(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [suite, setSuite] = useState('1'),
    [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    setError('')
    setBusy(false)
    setSuite('1')
    job.result().then(
      (r) => {
        if (active) setData({ ...r, job })
      },
      () => {
        if (active) setError('Aperçu indisponible.')
      },
    )
    return () => {
      active = false
    }
  }, [job, attempt])
  const failed = error && (
    <p role="alert">
      {error}{' '}
      <button type="button" onClick={() => retry(attempt + 1)}>
        Réessayer
      </button>
    </p>
  )
  if (data?.job !== job) return failed || <p role="status">Préparation de l’aperçu…</p>
  const { d, png, meta, pages } = data
  const page = Number(suite) - 1
  const valid = Number.isInteger(page) && page >= 0 && page < pages.length
  const rest = pages.slice(3).flat().length
  async function run(kind) {
    const signal = job.controller.signal
    setBusy(true)
    setError('')
    try {
      const { transfer } = await import('./exports.js')
      await transfer(p, data, kind, file, signal, page)
    } catch {
      if (!signal.aborted) setError('Export interrompu. Vérifie le chargement des ressources.')
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }
  return (
    <div className="ip-d4">
      <p>
        <strong>{d.model ? 'Allocation modèle' : d.quarter}</strong> ·{' '}
        {new Date(d.period + 'T12:00Z').toLocaleDateString('fr-FR', { timeZone: 'UTC' })}
      </p>
      {d.canGroup && (
        <div role="group" aria-label="Vue du graphique">
          <Button
            variant={byTitle ? 'secondary' : 'primary'}
            aria-pressed={!byTitle}
            onClick={() => setByTitle(false)}
          >
            Regrouper Alphabet
          </Button>
          <Button
            variant={byTitle ? 'primary' : 'secondary'}
            aria-pressed={byTitle}
            onClick={() => setByTitle(true)}
          >
            Par titre
          </Button>
        </div>
      )}
      <img src={png} alt={'Aperçu D4 · ' + d.name} width="1080" height="1350" />
      {d.grouped && (
        <details>
          <summary>Alphabet · classes et tweet par titre</summary>
          <p>
            Alphabet regroupe GOOG et GOOGL. Le tweet et le registre restent par titre. Vérifie les
            comparaisons de rang et de concentration.{' '}
            <a href={alphabetSource} target="_blank" rel="noreferrer">
              Classes A et C ↗
            </a>
          </p>
        </details>
      )}
      {!d.model && (
        <>
          <p>
            {meta.n} {d.grouped ? 'expositions' : 'positions'} · {pc(1 - meta.rest / d.t)} détaillées sur le graphique
          </p>
          {meta.otherTitles > 0 && (
            <p>
              « Autres » · {meta.otherTitles} titres · {meta.mosaic.length} logos distincts affichés.
              {meta.missingArt > 0 && <> {meta.missingArt} titres sans logo associé. Le registre contient la liste complète.</>}
            </p>
          )}
          <details className="ip-pack">
            <summary>
              Exports pour X · {1 + Math.min(3, pages.length)} image{pages.length ? 's' : ''}
            </summary>
            <p>
              {d.original.length - rest} titres sur {d.original.length} dans le lot · {rest} à retrouver dans
              le registre.
            </p>
            <Button disabled={busy} onClick={() => run('zip')}>
              {busy ? 'Préparation…' : 'Télécharger le ZIP pour X'}
            </Button>
            {pages.length > 0 && (
              <>
                <label>
                  Suite à télécharger
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={pages.length}
                    value={suite}
                    onChange={(e) => setSuite(e.target.value)}
                  />
                  sur {pages.length}
                  {valid && ' · ' + pages[page].length + ' titres'}
                </label>
                <Button disabled={busy || !valid} variant="secondary" onClick={() => run('page')}>
                  Télécharger cette suite
                </Button>
              </>
            )}
            <Button disabled={busy} variant="secondary" onClick={() => run('csv')}>
              CSV des titres et correspondances
            </Button>
          </details>
          {failed}
          {/^CC BY/.test(d.photo.license) && (
            <details>
              <summary>Crédit photo à joindre</summary>
              <p>
                {d.photo.author} · {d.photo.license} · détourage et recadrage. {d.photo.source}{' '}
                {d.photo.licenseUrl}
              </p>
            </details>
          )}
          <Registry key={file} d={d} />
        </>
      )}
    </div>
  )
}
