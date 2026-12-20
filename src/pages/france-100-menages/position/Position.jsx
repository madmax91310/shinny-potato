import { useEffect, useMemo, useState } from 'react'
import Button from '../../../design-system/Button.jsx'
import { copyPublicationText } from '../../../design-system/publicationActions.js'
import { calculate, examples, indicators, select } from './model.js'
import { poster } from './poster.js'
import './position.css'

const historyKey = 'el.position.examples.v1'
function read() {
  try {
    const list = JSON.parse(localStorage.getItem(historyKey))
    if (Array.isArray(list)) return list.filter((x) => typeof x === 'string')
  } catch {
    /* Navigation privée */
  }
  return []
}
function key(name) {
  const x = examples[name]
  return [name, x.id, x.group, x.amount, select(x.id).period].join('|')
}
export default function Position() {
  const [form, set] = useState({ id: 'salary', amount: '' })
  const [recent, remember] = useState(read)
  const [message, notify] = useState('')
  const [fontReady, setFontReady] = useState(false)
  useEffect(() => {
    const ready = () => setFontReady(true)
    document.fonts.load('800 48px PositionInter').then(ready, ready)
  }, [])
  const series = select(form.id, form.period, form.group)
  const { id, group, options, period, periods, source } = series
  const result = useMemo(() => calculate(select(form.id, form.period, form.group), form), [form])
  const png = useMemo(() => {
    return fontReady && result && !result.source.warning ? poster(result) : null
  }, [result, fontReady])
  function change(next) {
    notify('')
    set({ amount: '', adults: '1', children: '0', ...next })
  }
  function edit(field, value) {
    change({ ...form, example: null, [field]: value })
  }
  const available = Object.keys(examples).filter((name) => !select(examples[name].id).source.warning)
  function choose(name) {
    if (!name) return change({ id })
    const history = [key(name), ...recent.filter((x) => x !== key(name))].slice(0, 12)
    remember(history)
    try {
      localStorage.setItem(historyKey, JSON.stringify(history))
    } catch {
      /* Mémoire de session */
    }
    change({ ...examples[name], example: name })
  }
  const next = available.sort((a, b) => recent.indexOf(key(a)) - recent.indexOf(key(b)))[0]
  function field(name, title) {
    return (
      <label>
        {title}
        <input
          autoComplete="off"
          inputMode={name === 'amount' ? 'decimal' : 'numeric'}
          value={form[name] ?? ''}
          onChange={(e) => edit(name, e.target.value)}
        />
      </label>
    )
  }
  return (
    <div className="el-position">
      <section>
        <div className="pos-pair">
          <label>
            Exemple fictif
            <select value={form.example ?? ''} onChange={(e) => choose(e.target.value)}>
              <option value="">Saisie libre</option>
              {available.map((k) => (
                <option key={k} value={k}>
                  {examples[k].name}
                </option>
              ))}
            </select>
          </label>
          <Button variant="secondary" disabled={!next} onClick={() => choose(next)}>
            Suggérer un exemple
          </Button>
        </div>
        <div className="pos-pair">
          <label>
            Indicateur
            <select value={id} onChange={(e) => change({ id: e.target.value })}>
              {Object.entries(indicators).map(([k, x]) => (
                <option key={k} value={k}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Période
            <select
              value={period}
              disabled={Object.keys(periods).length === 1}
              onChange={(e) => change({ id, period: e.target.value })}
            >
              {Object.keys(periods)
                .reverse()
                .map((k) => (
                  <option key={k}>{k}</option>
                ))}
            </select>
          </label>
        </div>
        <label>
          Population de référence
          <select
            disabled={options.length === 1}
            value={group}
            onChange={(e) => change({ id, period, group: e.target.value })}
          >
            {options.map((k) => (
              <option key={k} value={k}>
                {['Net', 'Brut'].includes(k) ? 'Tous les ménages' : k}
              </option>
            ))}
          </select>
        </label>
        <p>
          {series.scope} {group.startsWith('Profession') && <strong>{group}</strong>}
        </p>
        {form.example === 'age' ? (
          <p>Comparaison des médianes de groupes distincts à 35 et 45 ans.</p>
        ) : (
          <>
            {id === 'living' && (
              <div className="pos-pair">
                {field('adults', '14 ans ou plus (dont un adulte)')}
                {field('children', 'Moins de 14 ans')}
              </div>
            )}
            {field(
              'amount',
              (id === 'living' ? 'Revenu disponible annuel du ménage' : series.title) + ' (€)',
            )}
          </>
        )}
        <small>Calcul local. Seuls les choix d’exemples fictifs sont mémorisés.</small>
        <details>
          <summary>Comment lire les seuils ?</summary>
          D1 et D9 correspondent aux limites des 10 % du bas et du haut. D5 est la médiane.
          P95 et P99 délimitent les 5 % et 1 % du haut. Aucune interpolation.
          À moins d’un demi-pas d’arrondi ({(series.step / 2).toLocaleString('fr-FR')} €), le graphique ne colore aucune tranche.
          Les ex æquo ne permettent pas un rang unique.
        </details>
        {source.warning && (
          <p role="alert">
            Source à vérifier. Derniers seuils validés le {source.collected}. Exports suspendus pour
            cette série.
          </p>
        )}
        <div aria-live="polite">
          {result ? (
            <div className="pos-result">
              {result.calc && <p>{result.calc}</p>}
              <strong>
                {form.example === 'age' ? 'Médiane à 30–39 ans' : result.interval.text} ·{' '}
                {result.interval.bounds}
              </strong>
              {form.example !== 'age' && <p>{result.note || 'Médiane du groupe • ' + result.median}</p>}
            </div>
          ) : (
            form.amount && (
              <p>
                Vérifiez les champs. Montant maximal de 1 000 milliards d’euros, deux décimales au plus.
                Seul le patrimoine net peut être négatif.
              </p>
            )
          )}
        </div>
        <p>
          <a href={source.url} target="_blank" rel="noreferrer">
            Insee · {series.table}
          </a>{' '}
          · Paru le {source.published} · Vérifié le {source.collected}
        </p>
        {png && (
          <>
            <label>
              Tweet
              <textarea readOnly rows="13" value={result.tweet} />
            </label>
            <div className="pos-pair">
              <Button
                onClick={async () => {
                  try {
                    await copyPublicationText(result.tweet)
                    notify('Tweet copié')
                  } catch {
                    notify('Sélectionnez le texte pour le copier.')
                  }
                }}
              >
                Copier le tweet
              </Button>
              <Button as="a" download="position.png" href={png} variant="secondary">
                Télécharger le PNG
              </Button>
            </div>
            <span role="status">{message}</span>
            <details>
              <summary>Texte alternatif</summary>
              {result.alt}
            </details>
          </>
        )}
      </section>
      <aside>
        {png ? (
          <img src={png} alt={result.alt} />
        ) : (
          <p>Choisissez un exemple ou saisissez un montant pour voir le visuel.</p>
        )}
      </aside>
    </div>
  )
}
