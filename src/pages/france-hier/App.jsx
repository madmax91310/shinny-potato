import { useCallback, useMemo, useRef, useState } from 'react'
import PageHeader from '../../design-system/PageHeader.jsx'
import Card from '../../design-system/Card.jsx'
import Button from '../../design-system/Button.jsx'
import ToolWorkspace from '../../design-system/ToolWorkspace.jsx'
import { copyPublicationText, notifyPublication } from '../../design-system/publicationActions.js'
import { downloadPublicationBlob } from '../../design-system/downloadBlob.js'
import { readPreference, writePreference } from '../../lib/publication-preferences.js'
import {
  compare,
  groups,
  idsFor,
  yearsFor,
  labels,
  topics,
  observations,
  selectable,
  number,
} from './model.js'
import { draw } from './poster.js'

import ChoicePicker from '../../design-system/ChoicePicker.jsx'

function Picker({ name, value, choices, onChange }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  return (
    <details
      ref={ref}
      data-picker={name}
      data-value={value}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="min-w-0 rounded-lg border border-slate-300 p-3"
    >
      <summary className="cursor-pointer">
        {name} · <strong>{choices[value] ?? value + ' indisponible'}</strong>
      </summary>
      {open && (
        <ChoicePicker
          aria-label={name}
          value={value}
          onChange={(event) => {
            ref.current.open = false
            ref.current.querySelector('summary').focus()
            onChange(event.target.value)
          }}
        >
          {Object.entries(choices).map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </ChoicePicker>
      )}
    </details>
  )
}
const spans = [5, 10, 15, 20, 25, 30]
const latest = yearsFor(groups.clock).at(-1)
const initial = { mode: 'clock', a: latest - 20, b: latest, selection: groups.summary }
const valid = (v) =>
  v &&
  Object.hasOwn(topics, v.mode) &&
  Number.isInteger(v.a) &&
  Number.isInteger(v.b) &&
  Array.isArray(v.selection) &&
  v.selection.every((id) => selectable.includes(id))
const historyValid = (v) => Array.isArray(v) && v.every((item) => valid(item) && typeof item.key === 'string')
function proof(id, a, b) {
  const { source, values, table, selection, labels: meta } = observations[id]
  return (
    <div key={id} className="mt-3 break-words border-t pt-2">
      <a href={source.url} target="_blank" rel="noreferrer" className="underline">
        {labels[id]} · {table} · {Object.values(selection).join(' / ')}
      </a>
      <p>
        {source.title} · {Object.values(meta).join(' • ')}
      </p>
      <p>
        {[a, b]
          .map((y) => y + ' — ' + (Number.isFinite(values[y]) ? number(values[y]) : 'indisponible'))
          .join(' / ')}
      </p>
      <p>
        Édition {source.version.slice(0, 10)} · Collecte {source.collected}
      </p>
      <p className="break-all">SHA-256 {source.sha256}</p>
    </div>
  )
}
export default function France(props) {
  const [state, set] = useState(() => readPreference('france-hier', initial, valid))
  const [history, save] = useState(() => readPreference('france-hier-history', [], historyValid))
  const { mode, a, b, selection } = state
  const ids = idsFor(mode, selection)
  const years = yearsFor(ids)
  const last = years.at(-1)
  const { result, error } = useMemo(() => {
    try {
      return { result: compare(state) }
    } catch (e) {
      return { error: e.message }
    }
  }, [state])
  const render = useCallback(() => {
    const canvas = document.createElement('canvas')
    return draw(canvas, result)
  }, [result])
  const filename = 'france-' + mode + '-' + a + '-' + b + '.png'
  function update(changes) {
    const next = { ...state, ...changes }
    set(next)
    writePreference('france-hier', next, valid)
  }
  function remember(item) {
    const next = [item, ...history.filter((h) => h.key !== item.key)].slice(0, 60)
    save(next)
    if (!writePreference('france-hier-history', next, historyValid))
      notifyPublication('Historique limité à cette session.', 'error')
  }
  function suggest() {
    const seen = [result?.key, ...history.map((h) => h.key)]
    const pool = []
    for (const m of Object.keys(topics)) {
      const dates = yearsFor(idsFor(m))
      for (const span of spans) {
        const end = dates.at(-1)
        const item = { mode: m, a: end - span, b: end, selection: groups.summary }
        try {
          pool.push({ ...item, key: compare(item).key })
        } catch {
          /* écart non disponible */
        }
      }
    }
    const rank = (item) => {
      const i = seen.indexOf(item.key)
      return i < 0 ? Infinity : i
    }
    const age = (item) => {
      const index = history.findIndex((h) => h.mode === item.mode)
      return index < 0 ? history.length : index
    }
    const next = pool.filter((x) => x.mode !== mode).sort((x, y) => rank(y) - rank(x) || age(y) - age(x))[0]
    if (next) {
      remember(next)
      update(next)
    }
  }
  async function download() {
    try {
      const canvas = await render()
      canvas.toBlob((blob) =>
        blob ? downloadPublicationBlob(blob, filename) : notifyPublication('PNG indisponible', 'error'),
      )
    } catch {
      notifyPublication('PNG indisponible', 'error')
    }
  }
  return (
    <>
      <PageHeader {...props} />
      <ToolWorkspace
        renderImage={render}
        imageAlt={result?.alt}
        imageFilename={filename}
        imageDisabled={!result}
        actions={
          <>
            <Button disabled={!result} onClick={() => copyPublicationText(result.text).catch(() => {})}>
              Copier le texte
            </Button>
            <Button variant="secondary" disabled={!result} onClick={download}>
              Télécharger le PNG
            </Button>
          </>
        }
      >
        <div className="tool-settings">
          <Card className="flex flex-col gap-4 p-5 text-sm">
            <Picker name="Sujet" value={mode} choices={topics} onChange={(mode) => update({ mode })} />
            {mode === 'summary' && (
              <fieldset>
                <legend>Choisissez 3 à 5 indices</legend>
                {selectable.map((id) => (
                  <label key={id} className="block py-1">
                    <input
                      type="checkbox"
                      checked={selection.includes(id)}
                      disabled={!selection.includes(id) && selection.length >= 5}
                      onChange={(e) =>
                        update({
                          selection: e.target.checked
                            ? [...selection, id]
                            : selection.filter((k) => k !== id),
                        })
                      }
                    />{' '}
                    {labels[id]}
                  </label>
                ))}
              </fieldset>
            )}
            {['a', 'b'].map((k) => (
              <Picker
                key={k}
                name={k === 'a' ? 'Départ' : 'Arrivée'}
                value={state[k]}
                choices={Object.fromEntries(years.map((y) => [y, y]))}
                onChange={(y) => update({ [k]: Number(y) })}
              />
            ))}
            {last && (
              <button type="button" className="text-left underline" onClick={() => update({ b: last })}>
                Dernière année commune validée · {last}
              </button>
            )}
            <div className="grid grid-cols-3 gap-2">
              {spans.map((n) => {
                const ok = years.includes(b) && years.includes(b - n)
                return (
                  <Button
                    key={n}
                    disabled={!ok}
                    title={
                      ok ? b - n + ' → ' + b : 'Millésime indisponible • ' + (years.includes(b) ? b - n : b)
                    }
                    variant={ok && b - a === n ? 'primary' : 'secondary'}
                    onClick={() => update({ a: b - n })}
                  >
                    {n + ' ans'}
                  </Button>
                )
              })}
            </div>
            <p>
              Écarts grisés si {b} ou l’année de départ manque.
              {ids.includes('bread') && ' Prix du pain indisponible en 2020 • cinq mois manquent.'}
            </p>
            {error && <p role="alert">{error}</p>}
            {['bread', 'smic'].includes(mode) && observations.ipc.source.warning && (
              <p role="alert">IPC à vérifier. Seule la variation nominale est disponible.</p>
            )}
            {mode === 'saving' && (
              <p>
                Les données provisoires sont exclues. Le taux couvre les ménages et les institutions sans but
                lucratif à leur service.
              </p>
            )}
            <Button onClick={suggest}>Autre suggestion</Button>
            {result && (
              <button className="underline" onClick={() => remember({ ...state, key: result.key })}>
                Mémoriser ce choix sur cet appareil
              </button>
            )}
            <details>
              <summary>Historique local · {history.length}</summary>
              {history.map((item) => (
                <button key={item.key} className="block py-2 underline" onClick={() => update(item)}>
                  {topics[item.mode]} · {item.a} → {item.b}
                </button>
              ))}
            </details>
            <details>
              <summary>Calculs et sources</summary>
              <p className="mt-2">
                Années civiles révolues. Les indices en base 100 en 2025 mesurent les variations à qualité
                comparable. Un prix moyen observé peut aussi refléter la composition des achats. Le panier de
                100 € est fictif.
              </p>
              <p className="mt-2">
                Variation nominale = arrivée / départ − 1. Pour les taux, différence en points de pourcentage.
                Montant ancien actualisé = montant × IPC final / IPC initial. La variation réelle compare
                l’arrivée à ce montant, avant arrondi.
              </p>
              <p className="mt-2">
                Pour le pain, moyenne des douze prix mensuels en métropole divisée par le Smic horaire brut
                annuel hors Mayotte, arrondie à la minute. Ce calcul ne mesure pas un salaire disponible. Cinq
                mois manquent en 2020.
              </p>
              {(result?.evidence ?? ids).map((id) => proof(id, a, b))}
            </details>
          </Card>
        </div>
        <div className="tool-preview">
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Comparaison historique</h2>
            {result ? (
              <>
                <p className="whitespace-pre-line leading-relaxed" data-tweet="">
                  {result.text}
                </p>
                <details className="mt-5 text-sm">
                  <summary>Texte alternatif</summary>
                  {result.alt}
                </details>
              </>
            ) : (
              <p>{error}</p>
            )}
          </Card>
        </div>
      </ToolWorkspace>
    </>
  )
}
