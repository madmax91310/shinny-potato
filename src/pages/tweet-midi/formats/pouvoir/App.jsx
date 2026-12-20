import { lazy, Suspense, useState } from 'react'
import Button from '../../../../design-system/Button.jsx'
import France from '../../../france-hier/App.jsx'
const Legacy = lazy(() => import('./Legacy.jsx'))
export default function App(props) {
  const [legacy, setLegacy] = useState(false)
  return (
    <>
      <div className="lg:float-right mb-3">
        <Button variant="secondary" onClick={() => setLegacy(!legacy)}>
          {legacy ? 'Comparer deux années' : 'Scénarios de pouvoir d’achat'}
        </Button>
      </div>
      <Suspense fallback={<p>Chargement…</p>}>
        {legacy ? <Legacy {...props} /> : <France {...props} />}
      </Suspense>
    </>
  )
}
