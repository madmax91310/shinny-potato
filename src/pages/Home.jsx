import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import ToolIcon from '../design-system/ToolIcon'
import { HOME_TOOLS, LIBRARY } from '../tools'
import { editorialWeek, parisDay, periods, scheduleLabel } from '../data/editorial-calendar'
import { readLocalPreference, writeLocalPreference } from '../lib/publication-preferences.js'
import './home.css'
import { peekWorkspace } from './budget-profiles/workspace.js'
import Illustration from './Illustration'
import RadarStatus from './RadarStatus'

const FAVORITES_KEY = 'epargnant-libre:home-favorites'
const DEFAULT_FAVORITES = ['/radar-editorial', '/le-dca-de', '/generateur-portefeuilles', '/banque-tweets']
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const validFavorites = value => Array.isArray(value) && value.every(path => typeof path === 'string')

function Slots({ entries }) {
  const primary = entries.filter(entry => entry.planned || entry.optional)
  const others = entries.filter(entry => !entry.planned && !entry.optional)
  function row(entry) {
    const { path, href, title } = entry
    const name = title ?? HOME_TOOLS.find(tool => tool.to === path)?.title
    const content = <div><h2>{name}</h2><small className="workspace-publication-day">{scheduleLabel(entry)}{!path && ' · Rappel'}</small></div>
    return <div key={href ?? path ?? name} className={`home-tool-entry ${entry.planned ? 'home-planned' : entry.optional ? 'home-optional' : ''}`}>
      {path ? <Link state={{ fromLibrary: true }} className="agenda-row workspace-tool-card" to={href ?? path}>
      <ToolIcon to={path}/>{content}<b aria-hidden="true">›</b>
    </Link> : <div className="agenda-row home-reminder">{content}</div>}
    </div>
  }
  return <>{primary.map(row)}
    {others.length > 1 ? <details><summary>{others.length} alternatives</summary>{others.map(row)}</details> : others.map(row)}
  </>
}

const range = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
const readToday = () => parisDay(new Date())

function publishedDates() {
  const { readable, value } = peekWorkspace()
  return readable ? Object.values(value.publicationDates).filter(Boolean) : []
}

function Calendar({ saved, remember }) {
  const [today, setToday] = useState(readToday)
  const [publishedBudgets, setPublishedBudgets] = useState(publishedDates)
  const [selection, select] = useState(saved.day ?? null)
  const dayButtons = useRef([])
  const selected = selection ?? today
  const { monday, cycle, days } = editorialWeek(selected, publishedBudgets)
  const dayIndex = selected - monday

  useEffect(() => {
    const syncBudgets = () => setPublishedBudgets(publishedDates())
    window.addEventListener('storage', syncBudgets)
    window.addEventListener('pageshow', syncBudgets)
    return () => {
      window.removeEventListener('storage', syncBudgets)
      window.removeEventListener('pageshow', syncBudgets)
    }
  }, [])

  useEffect(() => {
    let timer
    function refresh() {
      clearTimeout(timer)
      setToday(readToday())
      timer = setTimeout(refresh, 60000 - Date.now() % 60000)
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  function choose(date) {
    const value = date === today ? null : date
    select(value)
    remember({ day: value })
  }
  function move(event, index) {
    const next = { Home: 0, End: 6, ArrowRight: (index + 1) % 7, ArrowLeft: (index + 6) % 7 }[event.key]
    if (typeof next !== 'number') return
    event.preventDefault()
    choose(monday + next)
    dayButtons.current[next].focus()
  }

  return <div className="home-calendar">
    <div className="home-week">
      <h2 aria-live="polite"><strong>Semaine {cycle}</strong> {range.formatRange(days[0].date, days[6].date).replace(/\s*–\s*/, ' au ')}</h2>
      <div>
        <button type="button" aria-label="Semaine précédente" onClick={() => choose(selected - 7)}>←</button>
        <button type="button" onClick={() => choose(today)}>Aujourd’hui</button>
        <button type="button" aria-label="Semaine suivante" onClick={() => choose(selected + 7)}>→</button>
      </div>
    </div>
    <div className="home-days" role="tablist" aria-label="Jour de la semaine">
      {days.map(({ day, date }, i) => <button key={day} ref={node => { dayButtons.current[i] = node }}
        type="button" role="tab" id={`home-tab-${i}`} aria-controls={`home-day-${i}`}
        aria-selected={i === dayIndex} tabIndex={i === dayIndex ? 0 : -1}
        aria-label={day + ' ' + date.getUTCDate()} aria-current={monday + i === today ? 'date' : undefined}
        onClick={() => {
          choose(monday + i)
          const panel = document.getElementById(`home-day-${i}`)
          if (panel.getBoundingClientRect().top > innerHeight * .7) panel.scrollIntoView()
        }} onKeyDown={event => move(event, i)}>
        <span className="home-day-short" aria-hidden="true">{day.slice(0, 3)}.</span>
        <span className="home-day-full">{day}</span> <b>{date.getUTCDate()}</b>
        {monday + i === today && <span className="home-today" aria-label="Aujourd’hui"><span aria-hidden="true">•</span><span className="home-today-text"> Aujourd’hui</span></span>}
      </button>)}
    </div>
    <div className="quick-access">
      <Link state={{ fromLibrary: true }} to="/radar-editorial"><Illustration id="news"/><span>Radar éditorial<RadarStatus/></span></Link>
      <Link state={{ fromLibrary: true }} to="/banque-tweets"><Illustration id="library"/><span>Banque de tweets</span></Link>
    </div>
    <div className="home-week-grid" key={monday}>
      {days.map((day, i) => <section key={day.day} className="home-panel home-day" data-day={i}
        data-selected={dayIndex === i} role={dayIndex === i ? 'tabpanel' : 'region'}
        id={`home-day-${i}`} aria-labelledby={`home-tab-${i}`}>
        <div className="home-day-band"><h2>{day.day} {day.date.getUTCDate()}</h2>{monday + i === today && <span>Aujourd’hui</span>}</div>
        {periods.map(([period, label]) => <div className="home-period" data-period={period} key={period}>
          <h3>{label}</h3>
          {!day[period].length && !day[period + 'Note'] && <p className="home-free">Libre</p>}
          <Slots entries={day[period]}/>
          {day[period + 'Note'] && <p className="home-day-note">{day[period + 'Note']}</p>}
        </div>)}
      </section>)}
    </div>
  </div>
}


export default function Home() {
  const { key, search } = useLocation()
  return <Screen key={key} params={new URLSearchParams(search)} />
}

function Screen({ params }) {
  const view = params.get('vue')
  const group = view === 'ensemble' && LIBRARY.find(item => item.id === params.get('groupe'))
  const all = params.get('groupe') === 'tous'
  const searching = view === 'recherche'
  const sorting = view === 'favoris'
  const catalog = view === 'ensemble'
  const title = searching ? 'Recherche' : sorting ? 'Favoris' : catalog ? group?.title ?? (all ? 'Tous les outils' : 'Outils') : 'Planning'
  const root = useRef(null)
  const action = useNavigationType()
  const [saved] = useState(() => history.state?.library ?? {})
  const [query, setQuery] = useState(saved.query ?? '')
  const [favorites, setFavorites] = useState(() => [...new Set(readLocalPreference(FAVORITES_KEY, DEFAULT_FAVORITES, validFavorites))]
    .filter(path => HOME_TOOLS.some(tool => tool.to === path)))
  const [error, setError] = useState(false)

  // Keep navigation context on this history entry, including across reloads.
  function remember(values) {
    history.replaceState({ ...history.state, library: { ...history.state?.library, ...values } }, '')
  }
  function snapshot(target) {
    const node = root.current
    remember({
      y: window.scrollY,
      focus: [...node.querySelectorAll('a,button,input,summary')].indexOf(target),
      expanded: [...node.querySelectorAll('details')].map(item => item.open),
    })
  }
  useLayoutEffect(() => {
    const node = root.current
    if (action === 'POP' && saved.y != null) {
      node.querySelectorAll('details').forEach((item, i) => { item.open = !!saved.expanded[i] })
      node.querySelectorAll('a,button,input,summary')[saved.focus]?.focus({ preventScroll: true })
      window.scrollTo(0, saved.y)
    } else if (searching) node.querySelector('input').focus()
    const save = () => snapshot(document.activeElement)
    window.addEventListener('pagehide', save)
    return () => window.removeEventListener('pagehide', save)
  }, [action, saved, searching])

  function update(paths) {
    setFavorites(paths)
    const unknown = readLocalPreference(FAVORITES_KEY, [], validFavorites).filter(path => !HOME_TOOLS.some(tool => tool.to === path))
    setError(!writeLocalPreference(FAVORITES_KEY, [...paths, ...unknown], validFavorites))
  }
  function move(index, offset) {
    const paths = [...favorites]
    const [path] = paths.splice(index, 1)
    paths.splice(index + offset, 0, path)
    update(paths)
    requestAnimationFrame(() => root.current?.querySelector(`[data-star="${path}"]`)?.focus())
  }
  function change(value) {
    setQuery(value)
    remember({ query: value })
  }
  const terms = normalize(query).split(' ').filter(Boolean)
  const results = !searching || !terms.length ? HOME_TOOLS : HOME_TOOLS.filter(tool => terms.every(term => normalize([tool.title, tool.navLabel, tool.summary, tool.description, tool.publicationDay, tool.to, tool.to === '/le-dca-de' ? 'recouvrement' : ''].join(' ')).includes(term)))
  const tools = sorting ? favorites.map(path => HOME_TOOLS.find(tool => tool.to === path)) : group?.tools ?? results
  return <div className="workspace-home library-screen" ref={root} onClickCapture={event => {
    const link = event.target.closest('a')
    if (link) snapshot(link)
  }}>
    {catalog && (all || group) && <Link className="library-back" to="/?vue=ensemble">← Outils</Link>}
    <h1>{title}</h1>
    {error && <p role="alert">Impossible d’enregistrer les favoris sur cet appareil.</p>}
    {searching && <>
      <div className="library-search">
        <input id="home-tool-search" type="search" aria-label="Rechercher un outil" value={query} onChange={event => change(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') change('') }} placeholder="ETF, DCA, performances…"/>
        {query && <button onClick={() => { change(''); root.current.querySelector('input').focus() }}>Effacer</button>}
      </div>
      <p role="status">{results.length ? results.length + (results.length === 1 ? ' outil' : ' outils') : '0 outil ne correspond. Essaie un autre mot.'}</p>
    </>}
    {sorting && !tools.length && <Link className="library-back" to="/?vue=ensemble">Ajoute des favoris avec les étoiles dans Outils →</Link>}
    {catalog && !group && !all ? <>
      <div className="library-cards">{LIBRARY.map(item => <Link className={'art-' + item.id} key={item.id} to={'/?vue=ensemble&groupe=' + item.id}>
        <Illustration id={item.id}/><strong>{item.title}</strong><span>{item.tools.length} outils →</span>
      </Link>)}</div>
      <Link className="library-back" to="/?vue=ensemble&groupe=tous">Voir tous les outils →</Link>
    </> : searching || sorting || catalog ? <div className="library-list" id="home-search-results">
      {tools.map(({ to, title }, i) => {
        const active = favorites.includes(to)
        return <div key={to}>
          <Link className="workspace-tool-card" to={to} state={{ fromLibrary: true }}><ToolIcon to={to}/><h2>{title}</h2><b aria-hidden="true">›</b></Link>
          {sorting && <>
            <button disabled={!i} aria-label={'Monter ' + title} onClick={() => move(i, -1)}>↑</button>
            <button disabled={i === tools.length - 1} aria-label={'Descendre ' + title} onClick={() => move(i, 1)}>↓</button>
          </>}
          <button data-star={to} aria-label={'Favori : ' + title} aria-pressed={active} onClick={() => update(active ? favorites.filter(path => path !== to) : [...favorites, to])}>{active ? '★' : '☆'}</button>
        </div>
      })}
    </div> : <Calendar saved={saved} remember={remember}/>}
  </div>
}
