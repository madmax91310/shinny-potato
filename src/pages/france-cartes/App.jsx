import { useEffect, useMemo, useState } from 'react'
import { downloadPublicationBlob } from '../../design-system/downloadBlob.js'
import {
  copyPublicationText,
  notifyPublication,
} from '../../design-system/publicationActions.js'
import Button from '../../design-system/Button'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import PageHeader from '../../design-system/PageHeader'
import { generate, topics, suggestions, fmt } from './lib'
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
export default function App() {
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
  const model = useMemo(
    () => generate(id, Number(budget), now),
    [id, budget, now],
  )
  const code = id + (model.area ? budget : '')
  const edit = (value) => setDrafts({ ...drafts, [code]: value })
  const tweet = drafts[code] ?? model.tweet
  const row = model.rows.find((r) => r.code === dept)
  const ideas = suggestions(history ?? {}, now)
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
    if (next[id]) delete next[id]
    else next[id] = Date.now()
    try {
      localStorage.setItem(key, JSON.stringify(next))
      store(next)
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
      `france-${code}-${model.year}.png`,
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
            <label>
              Sujet
              <select value={id} onChange={(e) => choose(e.target.value)}>
                {Object.entries(topics).map(([v, t]) => (
                  <option value={v} key={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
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
            <label>
              Département
              <select value={dept} onChange={(e) => setDept(e.target.value)}>
                {model.rows.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </select>
            </label>
            {!locked && (
              <div className="fc-stat">
                <b>
                  {row.value}
                  {row.raw != null ? ' ' + model.unit : ''}
                </b>
                {row.info
                  ? model.tax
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
                          : ' • sous le seuil')
                  : 'Hors champ'}
              </div>
            )}
            <p>{model.coverage}</p>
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
                Classement avant arrondi, écart entre valeurs affichées. Ex æquo
                au même rang. ND hors classement.
              </p>
              <a href={model.url}>
                {model.producer} • {model.year}
              </a>
              <p>
                <a href="https://www.data.gouv.fr/datasets/contours-administratifs">
                  Contours 2025 • IGN et data.gouv.fr • ODbL
                </a>
              </p>
            </details>
            <p>
              Dernière collecte validée le{' '}
              {new Date(model.fetched).toLocaleDateString('fr-FR', {
                timeZone: 'UTC',
              })}
            </p>
          </section>
          <section>
            <h2>Cette semaine</h2>
            {ideas.map((i) => (
              <button className="fc-idea" key={i} onClick={() => choose(i)}>
                {topics[i]} →
              </button>
            ))}
            {!ideas.length && (
              <p>
                {Object.keys(topics).every((k) => history?.[k])
                  ? 'Tous les sujets sont épuisés.'
                  : 'Aucune autre suggestion distincte cette semaine.'}
              </p>
            )}
            {history ? (
              <Button
                variant="secondary"
                disabled={locked && !history[id]}
                onClick={mark}
              >
                {history[id]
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
                {tweet.length>280 && <small>Publication longue sur X requise. Copie intégrale.</small>}
                <textarea
                  value={tweet}
                  onChange={(e) => edit(e.target.value)}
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
