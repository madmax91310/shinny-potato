import { toolPath } from '../routes.js'
import { Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import PublicationFeedback from './PublicationFeedback'
import usePublicationViewport from './usePublicationViewport'
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { TOOL_GROUPS, LIBRARY } from '../tools'
import ToolErrorBoundary from './ToolErrorBoundary'
import './navigation.css'

const destinations = [
  ['', 'Planning', 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2'],
  ['recherche', 'Recherche', 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6'],
  ['favoris', 'Favoris', 'm12 2 3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z'],
  ['ensemble', 'Outils', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
]

function Navigation() {
  const { pathname, search } = useLocation()
  const view = new URLSearchParams(search).get('vue') || ''
  return <nav className="library-nav" aria-label="Navigation principale">
    {destinations.map(([id, title, icon]) => <Link key={id} to={id ? '/?vue=' + id : '/'}
      aria-current={pathname === '/' && view === id ? 'page' : undefined}>
      <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={icon}/></svg>
      {title}{id === 'recherche' && <kbd>⌘ K</kbd>}
    </Link>)}
  </nav>
}

function Sidebar({ pathname }) {
  return <aside className="workspace-sidebar">
    <Navigation />
    <nav className="library-groups" aria-label="Accès directs">
      <NavLink to="/radar-editorial">Radar éditorial</NavLink>
      <NavLink to="/banque-tweets">Banque de tweets</NavLink>
      {LIBRARY.map(group => <details key={group.id} open={group.tools.some(tool => tool.to === pathname)}>
        <summary>{group.title}</summary>
        {group.tools.map(tool => <NavLink key={tool.to} to={tool.to}>{tool.title}</NavLink>)}
      </details>)}
    </nav>
  </aside>
}

export default function Layout() {
  const container = useRef(null)
  usePublicationViewport(container)
  const { pathname: path, search } = useLocation()
  const pathname = toolPath(path)
  const navigate = useNavigate()
  const action = useNavigationType()
  const home = pathname === '/'
  const screen = home ? search : pathname
  useLayoutEffect(() => {
    if (action !== 'POP') window.scrollTo(0, 0)
  }, [screen, action])
  useEffect(() => {
    function shortcut(event) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k' || event.isComposing ||
        event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      const field = document.getElementById('home-tool-search')
      if (field) field.focus()
      else navigate('/?vue=recherche')
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [navigate])
  const family = TOOL_GROUPS.find(group => group.tools.some(tool => tool.to === pathname))?.id ?? 'publish'
  return <div ref={container} data-family={family} className={`workspace ${home ? 'workspace--home' : 'workspace--tool'}`}>
    <PublicationFeedback />
    <a className="workspace-skip" href="#workspace-main">Aller au contenu</a>
    <header className="workspace-masthead">
      <Link to="/" className="workspace-identity"><i aria-hidden="true">é</i>Épargnant Libre</Link>
      {!home && <details className="library-menu" key={pathname}>
        <summary>Menu ☰</summary>
        <Navigation />
      </details>}
    </header>
    <div className="workspace-body">
      <Sidebar pathname={pathname}/>
      {home && <div className="library-dock"><Navigation /></div>}
      <main id="workspace-main" tabIndex={-1} className={`workspace-main ${home ? 'workspace-main--home' : ''}`}>
        <Suspense key={pathname} fallback={<p role="status" className="workspace-loading">Chargement de l’outil…</p>}>
          <ToolErrorBoundary key={pathname}><Outlet /></ToolErrorBoundary>
        </Suspense>
      </main>
    </div>
  </div>
}
