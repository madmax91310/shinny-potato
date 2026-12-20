import Income from './revenu/Income.jsx'
import extractUrls from 'twitter-text/dist/extractUrls.js'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import parseTweet from 'twitter-text/dist/parseTweet.js'
import { downloadPublicationBlob } from '../../design-system/downloadBlob.js'
import { copyPublicationText } from '../../design-system/publicationActions.js'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import Button from '../../design-system/Button'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import SettingsDetails from '../../design-system/SettingsDetails'
import PageHeader from '../../design-system/PageHeader'
import { HOUSEHOLD_STATISTICS, HOUSEHOLD_SOURCES } from '../../data/household-statistics.js'
import { renderHouseholdImage, HOUSEHOLD_DESIGNS } from './image.js'
import { fields, scenarios } from './scenarios.js'
import { comparisons, metrics } from './comparisons.js'
import { filename, archive, catalog, edition, needsReview } from './edition.js'
import { containsSource } from './publication.js'
import { renderPortrait } from './portrait.js'
import Position from './position/Position.jsx'
import './style.css'

const designs = [{ id: 'edition', label: 'A · Crème et vert' }, ...HOUSEHOLD_DESIGNS]
const archiveEntry = {
  id: archive.id,
  code: 'E27',
  title: archive.title + ' · suspendu',
  category: 'Quotidien',
}
const entries = [...catalog, archiveEntry]
const categories = [...new Set(catalog.map((x) => x.category))].sort()
const storageKey = 'france-100-menages:editions:v1'
function read() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '{}') ?? {}
  } catch {
    return null
  }
}
function Source({ data, old }) {
  const ref = data.reference
  return (
    <details className="hh-source">
      <summary>
        {ref.publisher} · {data.period} · Source et calcul
      </summary>
      {old && (
        <a href={HOUSEHOLD_SOURCES[old.source].url} target="_blank" rel="noreferrer">
          Fiche historique • {old.referencePeriod} ↗
        </a>
      )}
      {ref.url && (
        <p>
          <a href={ref.url} target="_blank" rel="noreferrer">
            {ref.name} ↗
          </a>
        </p>
      )}
      <dl>
        {Object.entries({
          Données: data.period + ' • ' + data.status,
          Parution: ref.published,
          Contrôle: '13/12/2026',
          Tableau: data.table,
          Champ: data.area + ' • ' + ref.people,
          Unité: data.unit || 'Effectif',
          Fréquence: ref.frequency,
        }).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {data.method !== data.table && <p>{data.method}</p>}
      {old && (
        <Link to={'/bibliotheque-donnees?type=household&id=household:' + old.id}>
          Bibliothèque de données →
        </Link>
      )}
    </details>
  )
}
export default function HouseholdApp() {
  const [params, setParams] = useSearchParams()
  const item =
    entries.find((x) => x.id === params.get('sujet') || x.code === params.get('sujet')) ??
    (HOUSEHOLD_DESIGNS.some((d) => d.id === params.get('design'))
      ? catalog[0]
      : catalog.find((x) => x.code === 'N01'))
  const income = params.get('mode') === 'revenu'
  const [saved, setSaved] = useState(read)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [category, setCategory] = useState('')
  const { id, code } = item
  const state = saved?.[id] ?? {}
  const config = state.options ?? {}
  const years = item.years ?? (config.history ? comparisons[code]?.years : null)
  function change(options, extra = {}) {
    update({ options, reviewed: null, ...extra })
  }
  function update(fields) {
    const current = read()
    const next = { ...saved, ...current, [id]: { ...current?.[id], ...state, ...fields } }
    setSaved(next)
    try {
      if (current === null) throw Error()
      localStorage.setItem(storageKey, JSON.stringify(next))
      setError('')
    } catch {
      setError('Sauvegarde locale impossible. Votre modification reste en mémoire.')
    }
  }
  function navigate(fields) {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(fields))
      if (v) next.set(k, v)
      else next.delete(k)
    setParams(next)
  }
  const old = HOUSEHOLD_STATISTICS.find((r) => r.id === id)
  const design =
    old && !config.history && designs.some((d) => d.id === params.get('design'))
      ? params.get('design')
      : 'edition'
  const start =
    years?.slice(0, -1).find((y) => y === Number(params.get('debut') ?? state.start)) ?? years?.[0]
  const finish =
    years?.find((y) => y > start && y === Number(params.get('fin') ?? state.finish)) ?? years?.at(-1)
  const { data, issue } = useMemo(() => {
    if (item === archiveEntry) return {}
    try {
      return { data: edition(item, start, finish, state.options) }
    } catch (e) {
      return { issue: e.message }
    }
  }, [item, start, finish, state.options])
  const revision = issue || (data && needsReview(data))
  const key = JSON.stringify([
    data?.columns,
    data?.note,
    data?.parameters,
    data?.mode,
    data?.caption,
    data?.labels,
    data?.unit,
    data?.text,
    data?.values,
    data?.period,
    data?.table,
    data?.area,
    data?.reference,
    data?.status,
  ])
  const tweet = state.draft ?? data?.text ?? ''
  const sourceInDraft = containsSource(tweet) || extractUrls(tweet).length > 0
  const verify = state.draft != null && state.reviewed !== key
  const locked = !data || !!revision || verify || sourceInDraft || !tweet.trim()
  const name = design === 'edition' ? data && filename(data) : 'france-100-menages-' + id + '-' + design
  const [rendered, setRendered] = useState({})
  const image = rendered.owner === data && rendered.design === design && !revision ? rendered : {}
  useEffect(() => {
    if (!data || revision) return
    let active = true
    Promise.resolve()
      .then(() => (design === 'edition' ? renderPortrait(data) : renderHouseholdImage(old, design)))
      .then((url) => {
        if (active) setRendered({ owner: data, design, url })
      })
      .catch((e) => {
        if (active) setRendered({ owner: data, design, error: e.message })
      })
    return () => {
      active = false
    }
  }, [data, design, old, revision])
  const options = entries.filter(
    (x) =>
      (!category || category === x.category) &&
      (!filter ||
        (filter === 'stars'
          ? saved?.[x.id]?.favorite
          : filter === 'new'
            ? !saved?.[x.id]?.published
            : saved?.[x.id]?.published)),
  )
  function select(value) {
    navigate({ debut: null, fin: null, mode: null, sujet: value })
  }
  async function copy() {
    if (locked) return
    try {
      await copyPublicationText(tweet)
    } catch {
      setError('Copie indisponible. Sélectionnez le texte directement.')
    }
  }
  function exportJson() {
    if (locked) return
    const payload = {
      ...old,
      schemaVersion: 2,
      id,
      source: old ? HOUSEHOLD_SOURCES[old.source] : data.reference,
      edition: data,
      tweet,
      design,
      start,
      finish,
      options: config,
      favorite: state.favorite,
      published: state.published,
    }
    downloadPublicationBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      'france-100-menages-' + id + '.json',
    )
  }
  async function restore(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file || item === archiveEntry) return
    const before = location.href,
      snapshot = localStorage.getItem(storageKey)
    try {
      const input = JSON.parse(await file.text())
      if (input.id !== id || ![1, 2].includes(input.schemaVersion) || typeof input.tweet !== 'string')
        throw Error()
      if (location.href !== before || snapshot !== localStorage.getItem(storageKey)) throw Error()
      const restored = input.options ?? {}
      if (
        !restored ||
        typeof restored !== 'object' ||
        Array.isArray(restored) ||
        Object.entries(restored).some(
          ([k, v]) =>
            !['boolean', 'string', 'number'].includes(typeof v) ||
            !(
              Object.hasOwn(scenarios[code] ?? {}, k) ||
              (k === 'history' && comparisons[code]) ||
              (k === 'mode' && metrics[code])
            ),
        )
      )
        throw Error()
      edition(item, input.start, input.finish, restored)
      update({
        options: restored,
        start: input.start,
        finish: input.finish,
        draft: input.tweet,
        reviewed: null,
        previous: state.draft ?? state.previous,
        favorite: typeof input.favorite === 'boolean' ? input.favorite : state.favorite,
        published:
          typeof input.published === 'string' && Number.isFinite(Date.parse(input.published))
            ? input.published
            : state.published,
      })
      if (input.schemaVersion === 2)
        navigate({
          design: old && designs.some((d) => d.id === input.design) ? input.design : null,
          debut: input.start,
          fin: input.finish,
        })
    } catch {
      setError('Import impossible. Vérifiez le sujet et le format du fichier JSON.')
    }
  }
  if (params.get('mode') === 'position') {
    return (
      <div className="hh-scope">
        <PageHeader title="Où te situes-tu ?" subtitle="La France en chiffres" />
        <Button variant="secondary" onClick={() => navigate({ mode: null })}>Retour aux sujets</Button>
        <Position />
      </div>
    )
  }
  const pool = options.filter((x) => x !== item && x !== archiveEntry)
  return (
    <div className="hh-scope">
      <PageHeader
        title="La France en chiffres"
        subtitle="Choisissez un sujet pour préparer votre publication."
      />
      <Button variant="secondary" onClick={() => navigate({ mode: 'position' })}>
        Où te situes-tu ?
      </Button>
      {code === 'P64' && (
        <Button variant="secondary" onClick={() => navigate({ mode: income ? null : 'revenu' })}>
          {income ? 'Revenir à la simulation classique' : 'Calculer par objectif'}
        </Button>
      )}
      {code === 'P64' && income ? <Income /> : (
      <ToolWorkspace
        imageContent={
          image.url ? (
            <img src={image.url} alt={data.heading + ' • ' + data.period} />
          ) : (
            <p>{image.error || (locked ? 'Export suspendu' : 'Préparation…')}</p>
          )
        }
        actions={
          <>
            <Button disabled={locked || !image.url} onClick={copy}>
              Copier le tweet
            </Button>
            {!locked && image.url && (
              <Button as="a" variant="secondary" href={image.url} download={name + '.png'}>
                Télécharger le PNG
              </Button>
            )}
          </>
        }
      >
        <div className="hh-controls tool-settings">
          <SettingsDetails
            title="Catégorie et suivi"
            summary={
              (category || 'Toutes') +
              ' · ' +
              ({ new: 'Non publiés', stars: 'Favoris', done: 'Publiés' }[filter] ?? 'Tous')
            }
          >
            <div className="hh-filters">
              <ChoicePicker
                aria-label="Catégorie"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Toutes les catégories</option>
                {categories.map((c) => (
                  <option value={c} key={c}>
                    {c}
                  </option>
                ))}
              </ChoicePicker>
              <ChoicePicker aria-label="Suivi" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">Tous les sujets</option>
                <option value="new">Non publiés</option>
                <option value="stars">Favoris</option>
                <option value="done">Publiés</option>
              </ChoicePicker>
            </div>
          </SettingsDetails>
          <div className="hh-subject">
            Sujet
            <ChoicePicker
              key={category + filter}
              aria-label="Sujet"
              value={id}
              onChange={(e) => select(e.target.value)}
            >
              {options.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.code} · {x.title}
                </option>
              ))}
            </ChoicePicker>
          </div>
          {scenarios[code] && (
            <details className="hh-tune" key={code}>
              <summary>Modifier la simulation</summary>
              <div>
                {fields(code, config).map(([k, field]) => {
                  const props = {
                    value: config[k] ?? field.value,
                    onChange: (e) => change({ ...config, [k]: e.target.value }),
                  }
                  return (
                    <div key={k}>
                      {field.label}
                      {field.choices ? (
                        <ChoicePicker aria-label={field.label} {...props}>
                          {Object.entries(field.choices).map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </ChoicePicker>
                      ) : (
                        <input
                          aria-label={field.label}
                          inputMode={field.min < 0 ? 'text' : field.integer ? 'numeric' : 'decimal'}
                          {...props}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
              <button onClick={() => change({})}>Réinitialiser la simulation</button>
            </details>
          )}
          {metrics[code] && (
            <div className="hh-choice">
              Indicateur
              <ChoicePicker
                aria-label="Indicateur"
                value={config.mode ?? metrics[code][0]}
                onChange={(e) => change({ ...config, mode: e.target.value })}
              >
                {metrics[code].map((m) => (
                  <option value={m} key={m}>
                    {m}
                  </option>
                ))}
              </ChoicePicker>
            </div>
          )}
          {comparisons[code] && (
            <button
              aria-pressed={!!config.history}
              onClick={() => {
                change({ history: !config.history }, { start: null, finish: null })
                navigate({ design: null, debut: null, fin: null })
              }}
            >
              {config.history ? 'Revenir à la fiche' : 'Comparer deux années'}
            </button>
          )}
          {years?.length === 2 ? (
            <span>{years.join(' – ')}</span>
          ) : (
            years && (
              <>
                <div className="hh-choice">
                  Année de départ
                  <ChoicePicker
                    aria-label="Année de départ"
                    key={code + '-start'}
                    value={start}
                    onChange={(e) => {
                      const start = Number(e.target.value),
                        end = finish > start ? finish : years.at(-1)
                      change(config, { start, finish: end })
                      navigate({ debut: start, fin: end })
                    }}
                  >
                    {years.slice(0, -1).map((y) => (
                      <option value={y} key={y}>
                        {y}
                      </option>
                    ))}
                  </ChoicePicker>
                </div>
                <div className="hh-choice">
                  Année de fin
                  <ChoicePicker
                    aria-label="Année de fin"
                    key={code + '-finish-' + start}
                    value={finish}
                    onChange={(e) => {
                      change(config, { start, finish: Number(e.target.value) })
                      navigate({ debut: start, fin: e.target.value })
                    }}
                  >
                    {years
                      .filter((y) => y > start)
                      .map((y) => (
                        <option value={y} key={y}>
                          {y}
                        </option>
                      ))}
                  </ChoicePicker>
                </div>
              </>
            )
          )}
          {old && data && !config.history && (
            <SettingsDetails title="Style du visuel" summary={designs.find((d) => d.id === design).label}>
              <ChoicePicker
                aria-label="Design"
                value={design}
                onChange={(e) => navigate({ design: e.target.value })}
              >
                {designs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </ChoicePicker>
            </SettingsDetails>
          )}
          <button
            disabled={!pool.length}
            onClick={() => select(pool[Math.floor(Math.random() * pool.length)].id)}
          >
            Autre sujet au hasard
          </button>
          <button aria-pressed={!!state.favorite} onClick={() => update({ favorite: !state.favorite })}>
            {state.favorite ? '★ Favori' : '☆ Favori'}
          </button>
          <button
            aria-pressed={!!state.published}
            onClick={() => update({ published: state.published ? null : new Date().toISOString() })}
          >
            {state.published ? 'Publié le ' + state.published.slice(0, 10) : 'Marquer comme publié'}
          </button>
        </div>
        <div className="hh-layout tool-preview">
          <section className="hh-panel" aria-label="Tweet et sources">
            {item === archiveEntry && (
              <p role="alert">
                E27 suspendu. Les 9,9 % provisoires et les 9,8 % de septembre portent des libellés différents.{' '}
                <button onClick={() => select('X01')}>Voir la nouvelle fiche X01</button>
              </p>
            )}
            {revision && <p role="alert">{revision} Copie et export suspendus. </p>}
            {error && <p role="alert">{error}</p>}
            {image.error && <p role="alert">{image.error}</p>}
            {(data || state.draft != null) && (
              <>
                <div className="hh-panel-head">
                  <h2>Tweet</h2>
                  <span>{parseTweet(tweet).weightedLength} caractères pondérés X</span>
                </div>
                {verify && data && (
                  <div role="alert">
                    Vérifiez les dates et les montants de votre texte pour {data.period}. {data.heading} •{' '}
                    {data.caption} • {data.note}
                    <button onClick={() => update({ draft: null, previous: state.draft })}>
                      Adopter la proposition
                    </button>
                    <details open>
                      <summary>Comparer avec la version proposée</summary>
                      <p style={{ whiteSpace: 'pre-line' }}>{data.text}</p>
                    </details>
                    <button onClick={() => update({ reviewed: key })}>J’ai vérifié mon texte</button>
                  </div>
                )}
                {sourceInDraft && (
                  <p role="alert">Brouillon conservé. Retirez la référence du tweet pour copier ou exporter.</p>
                )}
                <label className="hh-tweet-label">
                  Texte modifiable
                  <textarea
                    value={tweet}
                    onChange={(e) =>
                      update({ draft: e.target.value, reviewed: verify ? state.reviewed : key })
                    }
                  />
                </label>
                <div className="hh-actions">
                  {data && (
                    <button onClick={() => update({ draft: null, previous: state.draft ?? state.previous })}>
                      Réinitialiser le texte
                    </button>
                  )}
                  {state.previous != null && (
                    <button
                      onClick={() =>
                        update({
                          draft: state.previous,
                          previous: state.draft,
                          reviewed: null,
                        })
                      }
                    >
                      Reprendre le brouillon précédent
                    </button>
                  )}
                  <button disabled={locked} onClick={exportJson}>
                    Exporter le JSON
                  </button>
                </div>
              </>
            )}
            {data && <Source data={data} old={old} />}
            <details>
              <summary>Restaurer une sauvegarde</summary>
              <input type="file" accept=".json" onChange={restore} />
            </details>
          </section>
        </div>
      </ToolWorkspace>
      )}
    </div>
  )
}
