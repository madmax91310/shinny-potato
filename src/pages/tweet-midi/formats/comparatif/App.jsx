import { lazy, Suspense } from 'react'
import { useLocation } from 'react-router-dom'
import Workspace from '../../Workspace.jsx'
import engine from '../../engines/comparatif.js'

const runtime = { engine, ui: {} }
const Review = import.meta.env.DEV && lazy(() => import('./Review.jsx'))

export default function App(props) {
  const { search } = useLocation()
  const variant = new URLSearchParams(search).get('maquette')
  if (Review && ['A', 'B'].includes(variant)) {
    return <Suspense fallback={null}><Review key={search} variant={variant} {...props} /></Suspense>
  }
  return <Workspace {...props} initialFormat="comparatif-etf" runtime={runtime} />
}
