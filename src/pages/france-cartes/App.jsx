import { defaults, inputs } from './extra.js'
import { mapSource, composeTweet } from './credits.js'
import ChoicePicker from '../../design-system/ChoicePicker'
import parseTweet from 'twitter-text/dist/parseTweet.js'
import { useEffect, useMemo, useState } from 'react'
import { downloadPublicationBlob } from '../../design-system/downloadBlob.js'
import {
  copyPublicationText,
  notifyPublication,
} from '../../design-system/publicationActions.js'
import Button from '../../design-system/Button'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import PageHeader from '../../design-system/PageHeader'
import { late, refresh } from './cache'
import {
  generate,
  topics,
  suggestions,
  fmt,
  angles,
  sources,
  weekOf,
} from './lib'
import { draw, palettes } from './image'
import './style.css'

const key = 'france-cartes:historique:v1'
function read() {
  try {
    const h = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (
      h &&
      typeof h === 'object' &&
      !Array.isArray(h) &&
      Object.entries(h).every(
        ([k, v]) => Object.hasOwn(topics, k) && Number.isFinite(v),
      )
    )
      return h
  } catch {
    /* stockage indisponible */
  }
  return null
}
function preference(name) {
  try {
    return JSON.parse(localStorage.getItem(key + name)) ?? {}
  } catch {
    return {}
  }
}
export default function App() {
  const [datasets, setDatasets] = useState(sources)
  const [angle, setAngle] = useState('classement')
  const [details, setDetails] = useState(() => preference(':angles'))
  const [rotation, setRotation] = useState(() => preference(':rotation'))
  useEffect(() => {
    let live = true
    function update() {
      refresh(Date.now()).then((d) => {
        if (live) {
          tick(Date.now())
          setDatasets(d)
        }
      })
    }
    if (location.hostname === 'madmax91310.github.io') {
      update()
      const timer = setInterval(update, 3600000)
      return () => {
        live = false
        clearInterval(timer)
      }
    }
  }, [])
  const [id, choose] = useState('appartement'),
    [budget, setBudget] = useState('200000')
  const [palette, setPalette] = useState('Atlas'),
    [tab, setTab] = useState('image')
  const [dept, setDept] = useState('75'),
    [drafts, setDrafts] = useState({}),
    [history, store] = useState(read)
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  const [scenario, setScenario] = useState(defaults)
  const model = useMemo(
    () => generate(id, Number(budget), now, angle, dept, datasets, scenario),
    [id, budget, now, angle, dept, datasets, scenario],
  )
  const code = id + (model.area ? budget : '')
  const draftKey = [
    code,
    angle,
    angle === 'local' ? dept : '',
    model.revision,
    id === 'credit' ? JSON.stringify(scenario) : '',
  ].join('/')
  const edit = (value) => setDrafts({ ...drafts, [draftKey]: value })
  const tweet = composeTweet(drafts[draftKey] ?? model.body, model.credits)
  function editTweet(value) {
    // Seul le corps est modifiable. Recomposer aussi après un collage intégral.
    const marker = value.indexOf('\n\n📊 ')
    if (marker >= 0) edit(value.slice(0, marker))
    else if (
      !value.includes(mapSource.license) &&
      !value.includes(mapSource.derived)
    )
      edit(value)
  }
  const row = model.rows.find((r) => r.code === dept)
  const week = weekOf(now)
  const renewal =
    rotation.week === week && Number.isSafeInteger(rotation.index)
      ? rotation.index
      : 0
  const ideas = useMemo(
    () => suggestions(history ?? {}, now, renewal, datasets, details),
    [history, now, renewal, datasets, details],
  )
  function renew() {
    const value = { week, index: renewal + 1 }
    setRotation(value)
    try {
      localStorage.setItem(key + ':rotation', JSON.stringify(value))
    } catch {
      notifyPublication('Rotation conservée pour cette session.', 'error')
    }
  }
  const locked = Boolean(model.error)
  const image = useMemo(() => {
    if (locked) return null
    try {
      return draw(model, palette).toDataURL('image/png')
    } catch {
      return null
    }
  }, [model, palette, locked])
  function mark() {
    const next = { ...history }
    const choices = { ...details }
    if (next[id] >= week) {
      const previous = details[id]?.previous
      if (previous) {
        next[id] = previous.time
        choices[id] = previous.choice
      } else {
        delete next[id]
        delete choices[id]
      }
    } else {
      const previous = next[id]
        ? {
            time: next[id],
            choice: details[id]
              ? { angle: details[id].angle, department: details[id].department }
              : null,
          }
        : null
      choices[id] = { department: dept, angle, previous }
      next[id] = Date.now()
    }
    try {
      localStorage.setItem(key, JSON.stringify(next))
      store(next)
      setDetails(choices)
      localStorage.setItem(key + ':angles', JSON.stringify(choices))
    } catch {
      notifyPublication('Sauvegarde impossible.', 'error')
    }
  }
  function copy(text) {
    if (Date.now() < model.expires) copyPublicationText(text).catch(() => {})
    else tick(Date.now())
  }
  function download() {
    if (Date.now() >= model.expires) return tick(Date.now())
    const bytes = Uint8Array.from(atob(image.split(',')[1]), (c) =>
      c.charCodeAt(0),
    )
    downloadPublicationBlob(
      new Blob([bytes], { type: 'image/png' }),
      `france-${code}-${model.year}-${angle}.png`,
      60000,
    )
  }
  return (
    <div className="fc">
      <PageHeader
        title="La France en cartes"
        subtitle="Préparez une carte et son texte pour X. Les brouillons restent associés à chaque sujet et budget durant cette session."
      />
      <ToolWorkspace
        publicationTab={tab}
        onPublicationTabChange={setTab}
        imageContent={
          image ? (
            <img src={image} alt={model.description} />
          ) : (
            <p>
              {model.error || 'Erreur de rendu. Essayez une autre palette.'}
            </p>
          )
        }
        actions={
          <>
            <Button
              disabled={locked || !tweet.trim()}
              onClick={() => copy(tweet)}
            >
              Copier le tweet
            </Button>
            <Button variant="secondary" disabled={!image} onClick={download}>
              Télécharger le PNG
            </Button>
          </>
        }
      >
        <div className="tool-settings fc-settings">
          <section>
            <h2>Composer la carte</h2>
            <div className="fc-field">
              <span>Sujet</span>
              <ChoicePicker
                aria-label="Sujet"
                value={id}
                onChange={(e) => choose(e.target.value)}
              >
                {Object.entries(topics).map(([v, t]) => (
                  <option value={v} key={v}>
                    {t}
                  </option>
                ))}
              </ChoicePicker>
            </div>
            <div className="fc-field">
              <span>Angle du texte</span>
              <ChoicePicker
                aria-label="Angle du texte"
                value={angle}
                onChange={(e) => setAngle(e.target.value)}
              >
                {Object.entries(angles).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </ChoicePicker>
            </div>
            {id === 'credit' && (
              <fieldset className="fc-loan">
                <legend>Personne seule • Taux de simulation</legend>
                {Object.entries(inputs).map(([k, [label, min, max, step]]) => (
                  <label key={k}>
                    {label}
                    <input
                      type="number"
                      min={min}
                      max={max}
                      step={step}
                      value={scenario[k]}
                      onChange={(e) =>
                        setScenario({
                          ...scenario,
                          [k]:
                            e.target.value === '' ? '' : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                ))}
                <p>
                  Aucun apport sur le prix. Frais d’acquisition et de garantie
                  payés séparément. La banque reste libre de sa décision.
                </p>
                <Button
                  variant="secondary"
                  onClick={() => setScenario(defaults)}
                >
                  Réinitialiser la simulation
                </Button>
              </fieldset>
            )}
            {model.area && (
              <label>
                Budget du bien (€)
                <input
                  type="number"
                  min="10000"
                  max="800000"
                  inputMode="numeric"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                />
              </label>
            )}
            {model.area && (
              <>
                <div className="fc-presets">
                  {[150, 200, 250, 300].map((n) => (
                    <button
                      key={n}
                      aria-pressed={Number(budget) === n * 1000}
                      onClick={() => setBudget(String(n * 1000))}
                    >
                      {n} k€
                    </button>
                  ))}
                </div>
                <p>
                  Le budget change la surface, pas l’ordre des départements.
                </p>
              </>
            )}
            {!model.method && (
              <p>Hors frais d’acquisition et travaux. Aucune offre garantie.</p>
            )}
            <div className="fc-palettes">
              {Object.entries(palettes).map(([p, colors]) => (
                <button
                  key={p}
                  aria-pressed={palette === p}
                  onClick={() => setPalette(p)}
                >
                  <span
                    style={{
                      background:
                        'linear-gradient(90deg,' + colors.join(',') + ')',
                    }}
                  />
                  {p}
                </button>
              ))}
            </div>
            {locked && <strong role="alert">{model.error}</strong>}
          </section>
          <section>
            <h2>Vérifier les chiffres</h2>
            <div className="fc-field">
              <span>Département</span>
              <ChoicePicker
                aria-label="Département"
                value={dept}
                onChange={(e) => setDept(e.target.value)}
              >
                {model.rows.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </ChoicePicker>
            </div>
            {!locked && (
              <div className="fc-stat">
                <b>
                  {String(row.value).replace('.', ',')}
                  {row.raw != null ? ' ' + model.unit : ''}
                </b>
                {row.info != null
                  ? model.detail
                    ? model.detail(row.info)
                    : model.tax
                      ? fmt(
                          id === 'impot'
                            ? row.info.homes
                            : id === 'pensions'
                              ? row.info.retired
                              : row.info.employees,
                        ) +
                        ' foyers • ' +
                        fmt(row.raw) +
                        ' ' +
                        model.unit
                      : model.method
                        ? row.info.total
                          ? fmt(row.info.small) +
                            ' sur ' +
                            fmt(row.info.total) +
                            ' habitants'
                          : id === 'niveau'
                            ? fmt(row.info.MED_SL) + ' €/an'
                            : fmt(row.info.PR_MD60) + ' %'
                        : fmt(row.info.n) +
                          ' ventes' +
                          (row.info.median
                            ? ' • ' + fmt(row.info.median) + ' €/m²'
                            : ' • ' + row.reason)
                  : row.reason}
              </div>
            )}
            {(model.warning || late(model.sourceKey, model.checked, now)) && (
              <strong role="status">
                {model.warning ||
                  'Contrôle en retard. Dernière version valide conservée.'}
              </strong>
            )}
            <p>{model.coverage}</p>
            <p>
              Les crédits sont inclus dans le tweet. Gardez-les avec le PNG.
            </p>
            <details>
              <summary>Méthode et sources</summary>
              <p>
                {model.method ??
                  'DVF • Vente sur une seule ligne, un logement, au plus un lot, prix et surface bâtie positifs. Médiane des prix par m² dès 50 ventes. Le filtre exclut notamment les dépendances sur plusieurs lignes et peut modifier la composition du marché.'}
              </p>
              <p>
                {model.area
                  ? 'Budget divisé par la médiane. '
                  : id === 'prix'
                    ? 'Médiane multipliée par 60. '
                    : ''}
                Classement avant arrondi. Les écarts du texte utilisent les
                valeurs indiquées dans le texte, en euros pour le niveau de vie.
                Les cartes en k€ sont arrondies au millier. Ex æquo au même
                rang. ND signifie « non disponible » et reste hors classement.
              </p>
              <p>
                Source datée du {model.published} • données récupérées le{' '}
                {model.fetched}
              </p>
              <a href={model.url.replace('?geo=DEP-75', '?geo=DEP-' + dept)}>
                {model.producer} • {model.period}
              </a>
              {model.sourceKey === 'livret' ? <p>Banque de France • Épargne réglementée 2025, annexe 2, carte CA3.</p> : <p>
                Statistiques sous Licence Ouverte {model.tax ? '1.0' : '2.0'}.
              </p>}
              {model.secondary && (
                <p>
                  <a href={model.secondary.url}>
                    {id === 'loyer'
                      ? 'Insee • Pondération du parc locatif'
                      : 'DGFiP • Ventes de référence'}{' '}
                    {model.secondary.year} • {model.secondary.published}
                  </a>
                </p>
              )}
              {model.reference && (
                <p>
                  <a href={model.reference.url}>
                    Insee • Médiane de France métropolitaine et de La Réunion en{' '}
                    {model.year} • publication du {model.reference.published}
                  </a>
                </p>
              )}
              <p>
                <a href={mapSource.url}>
                  Contours {mapSource.year} • IGN et DINUM (data.gouv.fr)
                </a>{' '}
                • <a href={mapSource.license}>ODbL 1.0</a> •{' '}
                <a href={mapSource.derived}>Fond dérivé (JSON)</a>
              </p>
            </details>
            <p>
              {model.snapshot ? 'Instantané vérifié le ' : 'Dernière vérification réussie le '}{' '}
              {new Date(model.checked).toLocaleDateString('fr-FR', {
                timeZone: 'UTC',
              })}
            </p>
          </section>
          <section>
            <h2>Cette semaine</h2>
            {ideas.map(({ id: i, angle: a, department: d }) => (
              <button
                className="fc-idea"
                key={i}
                onClick={() => {
                  choose(i)
                  setAngle(a)
                  setDept(d)
                }}
              >
                {topics[i]} · {angles[a]} {a === 'local' ? '· ' + d : ''} →
              </button>
            ))}
            {ideas.length > 0 && (
              <Button variant="secondary" onClick={renew}>
                Renouveler les suggestions
              </Button>
            )}
            {!ideas.length && (
              <p>
                {Object.keys(topics).every((k) => history?.[k] >= week)
                  ? 'Tous les sujets sont épuisés.'
                  : 'Aucune autre suggestion distincte cette semaine.'}
              </p>
            )}
            {history ? (
              <Button
                variant="secondary"
                disabled={locked && !(history[id] >= week)}
                onClick={mark}
              >
                {history[id] >= week
                  ? 'Annuler l’utilisation'
                  : 'Marquer comme utilisé'}
              </Button>
            ) : (
              <p>
                Historique local illisible ou indisponible. Sauvegarde
                suspendue.
              </p>
            )}
          </section>
        </div>
        <div className="tool-preview fc-editor">
          {locked ? (
            <p>{model.error}</p>
          ) : (
            <>
              <label>
                Texte pour X • {tweet.length} caractères
                {parseTweet(tweet).weightedLength > 280 && (
                  <small>
                    Publication longue sur X requise. Copie intégrale.
                  </small>
                )}
                <textarea
                  value={tweet}
                  onChange={(e) => editTweet(e.target.value)}
                  rows={20}
                />
              </label>
              <Button
                variant="secondary"
                disabled={tweet === model.tweet}
                onClick={() => {
                  if (
                    window.confirm(
                      'Remplacer vos modifications par le texte d’origine ?',
                    )
                  )
                    edit(undefined)
                }}
              >
                Réinitialiser le texte
              </Button>
              <Button
                variant="secondary"
                disabled={!tweet.trim()}
                onClick={() => {
                  if (Date.now() < model.expires)
                    downloadPublicationBlob(
                      new Blob([tweet], { type: 'text/plain;charset=utf-8' }),
                      `france-${code}-${angle}.txt`,
                      60000,
                    )
                }}
              >
                Télécharger le texte
              </Button>
              <details>
                <summary>Description accessible</summary>
                <p>{model.description}</p>
                <Button
                  variant="secondary"
                  onClick={() => copy(model.description)}
                >
                  Copier la description
                </Button>
              </details>
            </>
          )}
        </div>
      </ToolWorkspace>
    </div>
  )
}
