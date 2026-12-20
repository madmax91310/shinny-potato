import { useEffect, useMemo, useState } from 'react'
import Button from '../../design-system/Button'
import ChoicePicker from '../../design-system/ChoicePicker'
import Card from '../../design-system/Card'
import PageHeader from '../../design-system/PageHeader'
import { copyPublicationText } from '../../design-system/publicationActions.js'
import useCopyRequest from '../../design-system/useCopyRequest.js'
import { downloadImage } from '../../design-system/downloadImage.js'
import { ideas } from './data.js'
import { compose } from './lib.js'
import { draw, loadFonts } from './image.js'

function Editor({ idea, select }) {
  const [inputs, setInputs] = useState({})
  const [fonts, setFonts] = useState('loading')
  useEffect(() => {
    if (fonts === 'loading') loadFonts().then(() => setFonts('ready'), () => setFonts('error'))
  }, [fonts])
  const scene = useMemo(() => compose(idea, inputs), [idea, inputs])
  const image = useMemo(() => fonts === 'ready' && draw(scene).toDataURL(), [scene, fonts])
  const request = useCopyRequest(idea.id, scene.tweet)
  const copy = text => copyPublicationText(text, request()).catch(() => {}) // Feedback handled by publicationActions.
  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
    <div className="grid min-w-0 gap-4">
      <Card className="p-5 grid gap-4">
        <div className="flex items-end gap-3 flex-wrap">
          <details className="min-w-0 grow basis-56">
            <summary className="cursor-pointer rounded-lg border border-[var(--ui-line)] p-3 text-sm font-medium">
              {idea.title}
            </summary>
            <ChoicePicker aria-label="Choisir une idée" value={idea.id} onChange={event => select(event.target.value)}>
              {ideas.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </ChoicePicker>
          </details>
          <Button variant="secondary" onClick={() => select(ideas[(ideas.indexOf(idea) + 1) % ideas.length].id)}>Idée suivante</Button>
        </div>
        {idea.fields.map(([key, label, , min, max, step = 1]) => <label key={key} className="grid gap-2 text-sm">
          <span className="flex justify-between">{label}<strong>{scene.values[key]}</strong></span>
          <input type="range" step={step} min={min} max={max} value={scene.values[key]} className="w-full accent-[var(--ui-accent)]"
            onChange={event => setInputs({ ...inputs, [key]: event.target.valueAsNumber })} />
        </label>)}
      </Card>
      <Card className="p-5 grid gap-4">
        <p className="whitespace-pre-line leading-relaxed">{scene.tweet}</p>
        <div className="flex justify-between items-center"><Button onClick={() => copy(scene.tweet)}>Copier le tweet</Button>
          <span className="text-sm">{scene.tweet.length} / 280</span></div>
      </Card>
      <details className="text-sm leading-relaxed"><summary className="cursor-pointer">Hypothèses et calcul</summary>{scene.detail}</details>
    </div>
    <Card className="p-3 grid gap-3 min-w-0">
      {image ? <img className="rounded-lg w-full" src={image} alt={scene.alt} /> :
        fonts === 'error' ? <Button onClick={() => setFonts('loading')}>Réessayer de charger les polices</Button> : 'Préparation du visuel…'}
      <Button disabled={!image} onClick={() => downloadImage(image, `humour-${idea.id}.png`)}>Télécharger le PNG</Button>
      <Button variant="secondary" onClick={() => copy(scene.alt)}>Copier le texte alternatif</Button>
      <details className="text-sm"><summary className="cursor-pointer">Texte alternatif</summary>{scene.alt}</details>
    </Card>
  </div>
}

export default function App() {
  const [id, select] = useState('passif')
  return <>
    <PageHeader title="Humour boursier" />
    <p className="mb-5">Les statistiques absurdes de la finance · Toutes les histoires sont fictives, même à la première personne.</p>
    <Editor key={id} idea={ideas.find(item => item.id === id)} select={select} />
  </>
}
