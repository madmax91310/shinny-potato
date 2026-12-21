import GraphiquesLink from '../GraphiquesLink'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { editorialWeek, parisDay, periods } from '../../data/editorial-calendar.js'
import { generate } from './generate.js'
import { restore, save } from './storage.js'
import { exportDay, localImage, prefix } from './exports.js'
import { dataURLBytes } from '../../lib/zip-store.js'
import { expired, ready } from './status.js'
import './daily.css'

const DAY = 86400000
const iso = (day) => new Date(day * DAY).toISOString().slice(0, 10)
const dateLabel = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' })
const edited = (card) => card.original !== undefined && card.original !== card.text

export default function Daily() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('date')
  const today = parisDay(new Date())
  const parsed = Date.parse(requested) / DAY
  const day =
    /^\d{4}-\d\d-\d\d$/.test(requested) && Number.isInteger(parsed) && iso(parsed) === requested ? parsed : today
  const { monday, cycle, days } = editorialWeek(day)
  const entry = days[day - monday]
  const date = iso(day)
  const slots = periods.map(([period, time]) => ({ ...entry[period], period, time }))
  return (
    <div className="daily">
      <Link to="/">← Semainier</Link>
      <h1>Ma journée</h1>
      <div className="daily-row">
        <h2>{dateLabel.format(entry.date)}</h2>
        <strong>Semaine {cycle}</strong>
      </div>
      <div className="daily-row">
        {['Hier', 'Aujourd’hui', 'Demain'].map((label, i) => (
          <button
            key={label}
            aria-pressed={day === today + i - 1}
            onClick={() => setParams({ date: iso(today + i - 1) })}
          >
            {label}
          </button>
        ))}
        <input
          type="date"
          aria-label="Date de préparation"
          value={date}
          onChange={(event) => event.target.value && setParams({ date: event.target.value })}
        />
      </div>
      <GraphiquesLink />
      <Day key={date} slots={slots} date={date} />
    </div>
  )
}

function Day({ slots, date }) {
  const [keys] = useState(() => slots.map((s) => [date, s.period, s.path || s.title]))
  const [cards, setCards] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState({})
  const [storageError, warn] = useState(false)
  const [, refresh] = useState(0)
  const [zipError, report] = useState('')
  const active = useRef(false)
  const writable = useRef(false)
  useEffect(() => {
    let current = true
    active.current = true
    restore(keys)
      .then((saved) => {
        if (!current) return
        writable.current = true
        setCards(saved)
      })
      .catch(() => {
        if (!current) return
        warn(true)
        setCards(keys.map(() => ({})))
      })
    return () => {
      current = false
      active.current = false
    }
  }, [keys]) // Day is remounted for each civil date.
  useEffect(() => {
    const next = Math.min(...(cards ?? []).map((card) => card.expires).filter((date) => date >= Date.now()))
    if (!Number.isFinite(next)) return
    const timer = setTimeout(() => refresh((n) => n + 1), Math.min(2147483647, next - Date.now() + 1))
    return () => clearTimeout(timer)
  })
  if (!cards) return <p role="status">Ouverture des brouillons…</p>

  function update(i, next, includeImages = true) {
    if (!active.current) return
    setCards((old) => old.with(i, next))
    if (writable.current) save(keys[i], next, includeImages).catch(() => warn(true))
  }
  async function prepare(i, file, requested) {
    const prior = cards[i]
    if (
      busy[i] ||
      (!file &&
        (edited(prior) || (prior.idea && prior.images.length)) &&
        !confirm('Remplacer vos retouches et les images de ce seul créneau ?'))
    )
      return
    setBusy((old) => ({ ...old, [i]: true }))
    setErrors((old) => ({ ...old, [i]: '' }))
    try {
      if (file)
        update(i, { ...prior, text: prior.text ?? '', images: [...(prior.images ?? []), await localImage(file)] })
      else update(i, await generate(slots[i].path, prior, requested))
    } catch (error) {
      setErrors((old) => ({
        ...old,
        [i]: file ? 'Image illisible. Choisissez un autre fichier.' : error.message || 'Échec du rendu.',
      }))
    } finally {
      setBusy((old) => ({ ...old, [i]: false }))
    }
  }
  const pending = Object.values(busy).some(Boolean)
  const available = cards.filter(ready).length
  const failed = cards.filter((card, i) => !ready(card) && (expired(card) || errors[i])).length
  const missing = slots.flatMap((s, i) => (s.path && !cards[i].created ? [i] : []))
  return (
    <>
      <p>
        Les brouillons et images restent sur cet appareil. Les données sont celles disponibles à la génération. Pour
        une date future, revérifiez les cours avant publication.
      </p>
      <div className="daily-row">
        <button
          className="primary"
          disabled={pending || !missing.length}
          onClick={() => missing.forEach((i) => prepare(i))}
        >
          Générer ma journée
        </button>
        {available > 0 && (
          <button
            disabled={pending}
            onClick={() => {
              report('')
              try {
                exportDay(date, slots, cards)
              } catch {
                report('Archive impossible. Utilisez les téléchargements individuels.')
              }
            }}
          >
            Télécharger la journée (.zip)
          </button>
        )}
      </div>
      <p role="status">
        {available} prêts · {slots.length - available - failed} à compléter · {failed} indisponibles
      </p>
      {storageError && (
        <p role="alert">
          Stockage local indisponible ou illisible. Copiez vos textes et téléchargez vos images avant de changer de
          date ou de quitter.
        </p>
      )}
      {zipError && <p role="alert">{zipError}</p>}
      {slots.map((slot, i) => (
        <Card
          key={slot.period}
          slot={slot}
          card={cards[i]}
          busy={busy[i]}
          error={errors[i]}
          name={prefix(date, slot, i)}
          prepare={(file, requested) => prepare(i, file, requested)}
          update={(patch, images) => update(i, { ...cards[i], ...patch }, images)}
        />
      ))}
    </>
  )
}

function Card({ slot, card, busy, error, name, prepare, update }) {
  const area = useRef()
  const [feedback, say] = useState('')
  const manual = !slot.path || card.idea
  async function copy() {
    try {
      if (expired(card)) return say('Données périmées, demandez une autre proposition.')
      await navigator.clipboard.writeText(card.text)
      say('Tweet copié.')
    } catch {
      area.current.focus()
      area.current.select()
      say('Texte sélectionné. Utilisez « Copier » dans le menu ou Ctrl + C.')
    }
  }
  return (
    <article aria-busy={!!busy}>
      <div className="daily-row">
        <strong>{slot.time}</strong>
        <h2>{slot.title}</h2>
        <span>
          {busy ? 'Préparation…' : ready(card) ? 'Prêt' : error || expired(card) ? 'Indisponible' : 'À compléter'}
        </span>
      </div>
      {card.created && (
        <small>
          Généré le {new Date(card.created).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })} · Paris
        </small>
      )}
      {expired(card) ? (
        <p role="alert">
          Données périmées. Ce brouillon est conservé et exclu de l’export. Demandez une autre proposition.
        </p>
      ) : (
        card.created &&
        !card.idea &&
        parisDay(new Date(card.created)) !== parisDay(new Date()) && (
          <p role="alert">
            Brouillon antérieur. Vérifiez les données dans l’outil ou demandez une autre proposition avant
            publication.
          </p>
        )
      )}
      {card.options && (
        <label>
          Exemple de l’outil
          <select
            value={card.choice}
            disabled={busy}
            onChange={(event) => {
              say('')
              prepare(null, event.target.value)
            }}
          >
            {card.options.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {card.note && <p>{card.note}</p>}
      {card.idea && <p>Piste à documenter. Rédigez le tweet avant de le copier ou de l’exporter.</p>}
      {error && (
        <p role="alert">
          {error} {card.created && 'Proposition précédente conservée.'}
        </p>
      )}
      {(manual || card.created) && (
        <textarea
          ref={area}
          aria-label={'Tweet · ' + slot.title}
          rows={card.text ? 9 : 4}
          value={card.text ?? ''}
          disabled={busy}
          placeholder="Rédigez votre tweet…"
          onChange={(event) => {
            say('')
            update({ text: event.target.value }, !card.images)
          }}
        />
      )}
      {edited(card) && card.images?.length > 0 && (
        <p role="status">Texte modifié · vérifiez le visuel d’origine.</p>
      )}
      {card.textOnly && !card.images?.length && <p>Texte seul</p>}
      <div className="daily-row">
        {ready(card) && (
          <button className="primary" disabled={busy} onClick={copy}>
            Copier le tweet
          </button>
        )}
        {slot.path && (
          <button
            disabled={busy}
            onClick={() => {
              say('')
              prepare()
            }}
          >
            {error ? 'Réessayer' : card.created ? 'Autre proposition' : 'Générer ce créneau'}
          </button>
        )}
        {slot.path && (
          <Link to={card.link || (slot.path === '/le-dca-de' ? '/le-dca-de?mode=dca' : slot.path)}>
            Ouvrir l’outil ↗
          </Link>
        )}
      </div>
      <div role="status">{feedback}</div>
      {manual && (
        <label>
          Ajouter une image locale
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files[0]
              if (file) prepare(file)
              event.target.value = ''
            }}
          />
        </label>
      )}
      <div className="daily-images">
        {!expired(card) &&
          card.images?.map((url, j) => (
            <Picture
              key={j}
              url={url}
              title={slot.title}
              name={name}
              j={j}
              busy={busy}
              remove={manual ? () => update({ images: card.images.filter((_, k) => k !== j) }, true) : null}
            />
          ))}
      </div>
    </article>
  )
}

function Picture({ url, title, name, j, busy, remove }) {
  const [source, setSource] = useState()
  useEffect(() => {
    const href = URL.createObjectURL(new Blob([dataURLBytes(url)], { type: 'image/png' }))
    setSource({ url, href })
    return () => {
      setTimeout(() => URL.revokeObjectURL(href), 60000)
    }
  }, [url])
  const href = source?.url === url ? source.href : url
  return (
    <figure>
      <a href={href} target="_blank" rel="noreferrer" aria-label={'Ouvrir l’image ' + (j + 1)}>
        <img src={href} alt={title + ' · image ' + (j + 1)} />
      </a>
      <a download={name + '-' + String(j + 1).padStart(2, '0') + '.png'} href={href}>
        Télécharger le PNG {j + 1}
      </a>
      {remove && (
        <button disabled={busy} onClick={remove}>
          Retirer
        </button>
      )}
    </figure>
  )
}
