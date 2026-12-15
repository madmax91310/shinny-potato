import {useEffect, useState} from 'react'
import Button from '../../design-system/Button.jsx'
import Card from '../../design-system/Card.jsx'
import {copyPublicationText} from '../../design-system/publicationActions.js'
import {dateRange, lastWeekMonday, shift} from './weekly.js'
import registry from '../../data/etf-flows-weekly.json'

const workflow = 'https://github.com/madmax91310/shinny-potato/actions/workflows/update-etf-flows.yml'
const validatedDate = new Intl.DateTimeFormat('fr-FR', {dateStyle: 'long', timeZone: 'Europe/Paris'})
const number = new Intl.NumberFormat('fr-FR')

function Post({edition, current = false}) {
  const [status, setStatus] = useState('')
  const text = edition.post

  async function copy() {
    if (!current || edition.monday !== lastWeekMonday()) return
    try {
      await copyPublicationText(text)
      setStatus('Post copié.')
    } catch {
      setStatus('Copie indisponible. Sélectionne le texte du post pour le copier.')
    }
  }

  return <>
    <Button type="button" disabled={!current} onClick={copy}>Copier le post</Button>
    <span className="flows-copy-status" role="status">{status}</span>
    <pre className="flows-weekly-text">{text}</pre>
  </>
}

export default function WeeklyPost() {
  const [latest, ...archive] = registry.editions
  const [expected, setExpected] = useState(lastWeekMonday)
  useEffect(() => {
    const timer = setInterval(() => setExpected(lastWeekMonday()), 60000)
    return () => clearInterval(timer)
  }, [])
  const current = latest?.monday === expected
  const gaps = registry.editions.flatMap((edition, i) => {
    const missing = []
    const previous = registry.editions[i + 1]
    if (previous) {
      for (let day = shift(previous.monday, 7); day < edition.monday; day = shift(day, 7)) {
        missing.push(dateRange(day, shift(day, 4)))
      }
    }
    return missing
  })
  return <section className="etf-flows" aria-labelledby="flows-weekly-heading">
    <Card className="flows-weekly">
      <h2 id="flows-weekly-heading">Récap automatique</h2>
      <div className="flows-weekly-actions">
        <div>
          {latest
            ? <p><strong>Dernière édition validée {dateRange(latest.sessions[0], latest.sessions.at(-1))}</strong><br />
              Contrôlée le {validatedDate.format(new Date(latest.validatedAt))}</p>
            : <p>La première édition est en attente de données vérifiées.</p>}
        </div>
        <Button as="a" variant="secondary" href={workflow} target="_blank" rel="noopener noreferrer">Générer sur GitHub</Button>
      </div>
      {latest && <>
        <p>Périmètre ETFIQ · {number.format(latest.coverage.verifiedFunds)} fonds cotés aux États-Unis
          avec toutes les séances vérifiées sur {number.format(latest.coverage.universe)} suivis.
          Les expositions géographiques et sectorielles portent sur les fonds actions classés par ETFIQ.</p>
        {!current && <p role="status">Archive · Aucune édition complète validée pour la semaine du {validatedDate.format(new Date(expected))}. Copie suspendue.</p>}
        {gaps.length > 0 && <p>Semaines sans édition validée · {gaps.join(' · ')}</p>}
        <Post edition={latest} current={current} />
      </>}
      {archive.length > 0 && <details>
        <summary>Archives des éditions automatiques</summary>
        {archive.map(edition => <details key={edition.monday}>
          <summary>{dateRange(edition.sessions[0], edition.sessions.at(-1))}</summary>
          <Post edition={edition} />
        </details>)}
      </details>}
    </Card>
  </section>
}
