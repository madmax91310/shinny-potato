import { useEffect, useMemo, useState } from 'react'
import parseTweet from 'twitter-text/dist/parseTweet.js'
import Button from '../../../design-system/Button'
import { copyPublicationText } from '../../../design-system/publicationActions.js'
import { referencesDue, topics, labels, prepare, euro } from './model.js'
import { render } from './image.js'
import './income.css'

const storage = 'el-p64-suggestions-v1'
function read() {
  try {
    const list = JSON.parse(localStorage.getItem(storage) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
function Results({ m, onVariant }) {
  const { a, p, id, refs, variants } = m
  return (
    <>
      <div className="inc-result" aria-live="polite">
        <strong>{a.income === null ? 'Revenu non déterminé' : euro(a.income) + ' / mois'}</strong>
        {id === 'home' ? 'Net du foyer avant impôt' : 'Revenu après impôt'}
        {a.effort != null && (
          <p>
            Versement mensuel de {euro(a.effort)} pour viser {euro(a.target)}. Capital reconstitué de{' '}
            {euro(a.achieved)}.
          </p>
        )}
        {a.profile && (
          <p>
            {euro(a.amount)} empruntés • charge totale de {euro(a.burden)} par mois, divisée par {p.ratio} %.
            Coût du crédit de {euro(a.cost)}.
          </p>
        )}
        {a.expenses != null && (
          <p>
            {euro(a.expenses)} avec marge + {euro(p.saving)} d’épargne − {euro(p.other)} déjà disponibles.
          </p>
        )}
        {a.dossier != null && (
          <p>Critère distinct de dossier • {euro(a.dossier)} sur la base du loyer hors charges.</p>
        )}
      </div>
      <h3>Seul ce facteur varie • {labels[m.key]}</h3>
      {variants.map((r) => (
        <div className="inc-row" key={r.label}>
          <button
            type="button"
            onClick={() => onVariant(r.value)}
            aria-label={'Appliquer la variante ' + r.label}
          >
            {r.label}
          </button>
          <b>{r.income === null ? euro(r.effort) + ' à verser' : euro(r.income) + ' / mois'}</b>
        </div>
      ))}
      <p>
        Les minima sont arrondis à l’euro supérieur pour couvrir l’objectif. Calculs avant arrondi, montants
        affichés au centime.
      </p>
      {a.profile && (
        <details>
          <summary>Échéancier • {a.profile.length} mois</summary>
          <p>
            Crédit à taux fixe, taux mensuel = taux nominal / 12. Pic retenu pour couvrir chaque mois,
            assurance éventuelle sur le capital de début de mois. Hors frais payés séparément.
          </p>
          <div className="inc-list" tabIndex={0}>
            {a.profile.map((x, i) => (
              <div className="inc-row" key={i}>
                Mois {i + 1}
                <b>{euro(x)}</b>
              </div>
            ))}
          </div>
        </details>
      )}
      {id === 'home' && (
        <>
          <p>
            Le ratio inclut les autres crédits. Le reste à vivre dépend aussi des impôts et dépenses du foyer.
            Aucun accord garanti.
          </p>
          <h3>Repères publics • hors simulation</h3>
          {referencesDue(refs) && <p role="alert">Repères historiques en attente de vérification.</p>}
          {[refs.rules, refs.rate].filter(Boolean).map((r) => (
            <p key={r.org}>
              <a href={r.url} target="_blank" rel="noreferrer">
                {r.org} · {r.period}
              </a>{' '}
              — {r.scope} • <b>{r.value}</b>. Publication le {r.published}, collecte le {r.collected}.
            </p>
          ))}
          <p>
            Des dérogations encadrées existent, dont un différé possible de deux ans en cas d’entrée en
            jouissance décalée sous conditions.
          </p>
        </>
      )}
      {a.effort != null && (
        <p>
          Versements et retraits en fin de mois. Taux mensuel équivalent (1 + taux annuel effectif)¹⁄¹² − 1.
          Rendements supposés nets de frais et fiscalité, sans garantie. Euros courants sans inflation.{' '}
          {id === 'retire' ? 'Capital épuisé à la fin des retraits prévus, hors arrondi.' : ''} Part épargnée
          à zéro pour masquer le revenu.
        </p>
      )}
    </>
  )
}

export default function Income() {
  const [id, setId] = useState('home')
  const [drafts, set] = useState({})
  const [message, say] = useState('')
  const values = drafts[id] ?? topics[id][1]
  const result = useMemo(() => {
    try {
      const m = prepare(id, values)
      return { m, valid: parseTweet(m.tweet).valid }
    } catch (e) {
      return { error: e.message }
    }
  }, [id, values])
  const { m, valid } = result
  const [preview, setPreview] = useState(null)
  useEffect(() => {
    if (!m) return
    let current = true
    render(m).then(
      (image) => {
        if (current) setPreview({ m, ...image })
      },
      () => {
        if (current) setPreview({ m, failed: true })
      },
    )
    return () => {
      current = false
    }
  }, [m])
  const image = preview?.m === m ? preview : null
  const url = image?.url
  const blocked = id === 'home' && m && referencesDue(m.refs)
  function choose(next) {
    setId(next)
    say('')
  }
  function suggest() {
    const history = read()
    const month = new Date().toISOString().slice(0, 7)
    const candidates = []
    for (const [key, [, defaults, angle]] of Object.entries(topics)) {
      try {
        const item = prepare(key, drafts[key] ?? defaults)
        if (!parseTweet(item.tweet).valid || (key === 'home' && referencesDue(item.refs))) continue
        const stamp = JSON.stringify([key, month, angle, item.p])
        candidates.push({ key, stamp, last: history.indexOf(stamp) })
      } catch {
        continue
      }
    }
    const pick = candidates.filter((x) => x.key !== id).sort((a, b) => a.last - b.last)[0]
    if (!pick) return say('Aucune autre fiche valide.')
    choose(pick.key)
    try {
      localStorage.setItem(
        storage,
        JSON.stringify([...history.filter((x) => x !== pick.stamp), pick.stamp].slice(-50)),
      )
    } catch {
      say('Historique local indisponible.')
    }
  }
  async function copy() {
    try {
      await copyPublicationText(m.tweet)
      say('Tweet copié.')
    } catch {
      say('Copiez le texte manuellement.')
    }
  }
  return (
    <div className="inc-grid">
      <section>
        <h2>Combien faut-il gagner ?</h2>
        <label>
          Objectif
          <select value={id} onChange={(e) => choose(e.target.value)}>
            {Object.entries(topics).map(([k, [name]]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Button variant="secondary" onClick={suggest}>
          Suggérer un objectif
        </Button>
        <p>
          Exemples fictifs • montants en euros, budget mensuel. Les suggestions sont mémorisées sur cet
          appareil.
        </p>
        {['rent', 'family', 'save'].includes(id) && (
          <p>
            Dépenses hors épargne, marge, frais annualisés et postes déjà saisis. Revenus en espèces après
            impôt. Aucun minimum universel.
          </p>
        )}
        {id === 'home' && (
          <p>
            Laissez les frais à zéro s’ils sont payés à part. Apport déduit du prix et des frais financés.
          </p>
        )}
        <div className="inc-fields">
          {Object.entries(values).map(([k, value]) => {
            const props = {
              value,
              onChange: (e) => {
                set({ ...drafts, [id]: { ...values, [k]: e.target.value } })
                say('')
              },
            }
            return (
              <label key={k}>
                {labels[k]}
                {k === 'declining' ? (
                  <select {...props}>
                    <option value="0">Capital initial</option>
                    <option value="1">Capital restant dû</option>
                  </select>
                ) : (
                  <input inputMode="decimal" {...props} />
                )}
              </label>
            )
          })}
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            set({ ...drafts, [id]: undefined })
            say('')
          }}
        >
          Réinitialiser la fiche
        </Button>
        {m ? (
          <Results
            m={m}
            onVariant={(value) => {
              set({ ...drafts, [id]: { ...values, [m.key]: value } })
              say('')
            }}
          />
        ) : (
          <p role="alert">{result.error}</p>
        )}
      </section>
      {m && (
        <section>
          {url ? (
            <img src={url} alt={m.alt} />
          ) : (
            <p role="status">{image?.failed ? 'Image indisponible.' : 'Préparation du visuel…'}</p>
          )}
          {image?.degraded && (
            <p role="alert">Photo ou police indisponible. Le visuel utilise un rendu de secours.</p>
          )}
          <p className="inc-tweet">{m.tweet}</p>
          {blocked ? (
            <p role="alert">
              Repères à actualiser ou contrôle en échec. Dernières données validées conservées, export
              immobilier suspendu.
            </p>
          ) : (
            <>
              {valid ? (
                <Button onClick={copy}>Copier le tweet</Button>
              ) : (
                <p>Texte trop long pour X. Copie désactivée.</p>
              )}
              {url && (
                <Button as="a" variant="secondary" href={url} download={'revenu-' + id + '.png'}>
                  Télécharger le PNG
                </Button>
              )}
            </>
          )}
          <div role="status">{message}</div>
          <details>
            <summary>Texte alternatif</summary>
            {m.alt}
          </details>
        </section>
      )}
    </div>
  )
}
