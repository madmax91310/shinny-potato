import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import dailyCards from './argent.json'
import historical from './data.json'
import { alternative, normalize } from './lib.js'
import { render } from './image.js'
import './charts.css'

const matches = (query, value) =>
  normalize(value).includes(normalize(query.trim()))
const number = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 5 })

function Method({ card, alt }) {
  const [query, search] = useState('')
  const rows = card.rows.filter((r) => matches(query, r.join(' ')))
  return (
    <details>
      <summary>Données et méthode</summary>
      <p>
        {card.period} · Consultation du{' '}
        {card.checked.split('-').reverse().join('/')}
      </p>
      <p>
        → {card.x[1]}
        <br />↑ {card.y[1]}
      </p>
      <p>{card.method}</p>
      {card.threshold ? (
        <p>
          Les points indiquent les valeurs exactes sur deux échelles linéaires.
          À égalité, lecture à droite ou en haut. De gauche à droite, en bas
          puis en haut de chaque côté, les quatre groupes comptent{' '}
          {card.counts.join(' / ')} éléments.
        </p>
      ) : (
        <p>
          {card.id === '016'
            ? 'Les seuils de lecture de 38 heures et 20 000 € ne sont pas des moyennes officielles. À égalité, le pays est à droite ou en haut.'
            : 'Chaque axe sépare la sélection en deux selon le rang. Les ex æquo partagent le rang moyen. Au milieu, ils vont à droite ou en haut.'}{' '}
          Les illustrations sont espacées pour faciliter la lecture dans chaque
          zone. Les distances ne mesurent pas les écarts. Le tableau donne les
          valeurs précises.
        </p>
      )}
      {card.category === 'Banques' && (
        <p>
          Logos des établissements utilisés à titre d’identification, sans
          partenariat. Les montants indiquent les frais du premier scénario puis
          du second.
        </p>
      )}
      {card.art && card.category !== 'Banques' && (
        <p>
          Illustrations <a href="https://github.com/jdecked/twemoji">Twemoji</a>{' '}
          © Twitter et contributeurs,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.{' '}
          <a
            href={import.meta.env.BASE_URL + 'asset-art/graphiques/credits.txt'}
          >
            Crédits
          </a>
        </p>
      )}
      <input
        type="search"
        aria-label="Rechercher dans les données"
        placeholder="Rechercher dans le tableau"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="chart-table">
        <table>
          <thead>
            <tr>
              <th>Élément</th>
              <th>→ {card.x[0]}</th>
              <th>↑ {card.y[0]}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, x, y, , short]) => (
              <tr key={name}>
                <td>
                  {short && (
                    <b>
                      {short}
                      <br />
                    </b>
                  )}
                  {name}
                </td>
                <td>{number(x)}</td>
                <td>{number(y)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && 'Aucun résultat'}
      </div>
      {card.checks && (
        <details>
          <summary>Écarts annuels avec les performances publiées</summary>
          <p>
            En points, série mensuelle moins référence annuelle en euros, de
            2021 à 2025.
          </p>
          {card.checks.map(([isin, ...values]) => (
            <p key={isin}>
              {isin} • {values.map(number).join(' / ')}
            </p>
          ))}
        </details>
      )}
      <h3>Texte alternatif</h3>
      <p>{alt}</p>
      {!!card.sources.length && <h3>Sources</h3>}
      {card.sources.map(([label, url], i) => (
        <a key={i} href={url} target="_blank" rel="noreferrer">
          {label}
          <br />
        </a>
      ))}
      {card.rows.some((row) => row[3]) && (
        <p>
          Drapeaux •{' '}
          <a href="https://github.com/lipis/flag-icons">flag-icons</a> ©
          Panayiotis Lipiridis, MIT.
        </p>
      )}
    </details>
  )
}

function Sheet({ card }) {
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const zoom = useRef(null)
  const alt =
    alternative(card) +
    (card.threshold
      ? ' De gauche à droite, en bas puis en haut de chaque côté, ' +
        [2, 0, 3, 1]
          .map((k, i) => card.corners[k] + ' (' + card.counts[i] + ')')
          .join(', ') +
        '.'
      : '')
  useEffect(() => {
    const controller = new AbortController()
    let src
    render(card, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return
        src = URL.createObjectURL(blob)
        setUrl(src)
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setMessage('Impossible de créer le PNG. Rechargez la page.')
      })
    return () => {
      controller.abort()
      if (src) URL.revokeObjectURL(src)
    }
  }, [card])
  async function copy() {
    try {
      await navigator.clipboard.writeText(card.question)
      setMessage('Question copiée')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(document.getElementById('chart-question'))
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      setMessage(
        document.execCommand('copy')
          ? 'Question copiée'
          : 'Copiez le texte sélectionné.',
      )
    }
  }
  return (
    <article>
      <small>
        {card.category} · N° {card.id} · {card.period}
        {card.kind && ' · ' + card.kind}
      </small>
      <h2 id="chart-question">{card.question}</h2>
      <div className="chart-actions">
        <button onClick={copy}>Copier la question</button>
        <a
          aria-disabled={!url}
          href={url || undefined}
          download={'el-' + card.id + '.png'}
        >
          Télécharger le PNG
        </a>
      </div>
      <div className="chart-status">
        <span role="status">{message}</span>
        {url && (
          <a href={url} target="_blank" rel="noreferrer">
            Ouvrir le PNG seul
          </a>
        )}
      </div>
      {url ? (
        <button
          className="chart-image"
          aria-label="Agrandir le graphique"
          onClick={() => zoom.current.showModal()}
        >
          <img src={url} alt={alt} />
          <span>Agrandir le graphique</span>
        </button>
      ) : (
        <p aria-busy="true">Préparation du graphique…</p>
      )}
      <dialog ref={zoom}>
        <button onClick={() => zoom.current.close()}>Fermer</button>
        {url && <img src={url} alt={alt} />}
      </dialog>
      <Method card={card} alt={alt} />
    </article>
  )
}

export default function Graphiques() {
  const [params] = useSearchParams()
  const { state, hash } = useLocation()
  const navigate = useNavigate()
  const [query, search] = useState('')
  const catalog = useRef(null)
  const [group, filter] = useState('')
  const cards = dailyCards.some((c) => c.id === params.get('id'))
    ? dailyCards
    : historical
  const categories = [...new Set(cards.map((c) => c.category))]
  const results = cards.filter(
    (c) =>
      (!group || c.category === group) &&
      matches(
        query,
        [c.id, c.heading, c.subtitle, c.question, c.x, c.y, ...c.rows].join(
          ' ',
        ),
      ),
  )
  const index = Math.max(
    0,
    results.findIndex((c) => c.id === params.get('id')),
  )
  const card = results[index]
  const go = useCallback(
    (id) => {
      const next = new URLSearchParams(params)
      next.set('id', id)
      navigate({ search: next.toString(), hash }, { replace: true, state })
    },
    [params, navigate, hash, state],
  )
  useEffect(() => {
    // Preserve the original Pages URL until a selection is made.
    if (card && (query || group) && params.get('id') !== card.id) go(card.id)
  }, [card, query, group, params, go])
  function step(n) {
    go(results[(index + n + results.length) % results.length].id)
  }
  return (
    <div className="charts">
      {state?.fromLibrary ? (
        <button className="charts-back" onClick={() => navigate(-1)}>
          ← Retour
        </button>
      ) : (
        <Link to="/">← Planning</Link>
      )}
      <h1>Graphiques</h1>
      <div className="chart-filters">
        <div role="group" aria-label="Collection">
          {[historical, dailyCards].map((list) => (
            <button
              key={list[0].id}
              aria-pressed={cards === list}
              onClick={() => {
                search('')
                filter('')
                if (catalog.current) catalog.current.open = false
                go(list[0].id)
              }}
            >
              {list === historical ? 'Graphiques' : 'Argent & quotidien'} (
              {list.length})
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Sujet ou élément"
          aria-label="Sujet ou élément"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <div role="group" aria-label="Catégorie">
          {['', ...categories].map((c) => (
            <button
              key={c}
              aria-pressed={group === c}
              onClick={() => filter(c)}
            >
              {c || `Toutes (${cards.length})`}
            </button>
          ))}
        </div>
      </div>
      {card ? (
        <>
          <details ref={catalog} className="chart-catalog">
            <summary>Choisir une fiche · {card.id}</summary>
            <div>
              {results.map((c) => (
                <button
                  key={c.id}
                  aria-current={c.id === card.id}
                  onClick={() => {
                    go(c.id)
                    catalog.current.open = false
                    catalog.current.querySelector('summary').focus()
                  }}
                >
                  {c.id} · {c.question}
                </button>
              ))}
            </div>
          </details>
          <div className="chart-nav">
            <button
              disabled={results.length < 2}
              onClick={() => step(-1)}
              aria-label="Précédente"
            >
              ←
            </button>
            <span>
              {index + 1} / {results.length}
            </span>
            <button
              disabled={results.length < 2}
              onClick={() => step(1)}
              aria-label="Suivante"
            >
              →
            </button>
            <button
              disabled={results.length < 2}
              onClick={() =>
                step(1 + Math.floor(Math.random() * (results.length - 1)))
              }
            >
              Au hasard
            </button>
          </div>
          <Sheet key={card.id} card={card} />
        </>
      ) : (
        <p>Aucune fiche trouvée.</p>
      )}
    </div>
  )
}
