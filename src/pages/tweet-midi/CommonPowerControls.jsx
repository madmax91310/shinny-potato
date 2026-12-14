import Button from '../../design-system/Button'
import ChoicePicker from '../../design-system/ChoicePicker'
import { AMOUNT_PRESETS, YEAR_MIN, YEAR_MAX, PRICE_OBSERVATION, POSTES } from '../../data/purchasing-power.js'
import { buildTweetText } from '../purchasing-power/lib.js'
import AnnualControls from './AnnualControls.jsx'

const departures = Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, i) => YEAR_MIN + i)

// The mixed studio also supports a comparison to a monthly observation.
// Never put those items in the annual suggestion pool or use them as annual defaults.
export default function CommonPowerControls({ item, onChange, suggest, annual }) {
  const monthly = item.monthly
  function select(changes) {
    const next = {
      format: item.format, monthly: true, mode: 'brut', amount: 1000,
      startYear: YEAR_MAX, posteId: 'alimentation',
      ...(monthly ? item : {}), ...changes,
    }
    onChange({ ...next, result: { text: buildTweetText(next) } })
  }
  return <>
    {monthly
      ? <Button onClick={() => onChange(annual)}>Revenir aux cinq formats annuels</Button>
      : <AnnualControls item={item} onChange={onChange} suggest={suggest} />}
    <section className="grid gap-3 border-t border-slate-400 pt-4" aria-label="Comparaison mensuelle">
      <strong>Comparaison mensuelle · {PRICE_OBSERVATION.label}</strong>
      <p className="text-sm">Choisissez une année pour comparer sa moyenne au dernier IPC mensuel{PRICE_OBSERVATION.provisional ? ' provisoire' : ''}. Cette comparaison est indépendante des cinq publications annuelles.</p>
      <ChoicePicker aria-label="Année de départ pour le calcul mensuel" value={monthly ? item.startYear : ''}
        onChange={event => select({ startYear: Number(event.target.value) })}>
        {departures.map(y => <option key={y} value={y}>{y}</option>)}
      </ChoicePicker>
      {monthly && <>
        <div className="flex flex-wrap gap-2">
          {AMOUNT_PRESETS.map(amount => <Button key={amount} aria-pressed={item.amount === amount}
            variant={item.amount === amount ? 'primary' : 'secondary'} onClick={() => select({ amount })}>{amount} €</Button>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button aria-pressed={item.mode === 'brut'} onClick={() => select({ mode: 'brut' })}>Revenu nécessaire</Button>
          <Button aria-pressed={item.mode === 'par-poste'} onClick={() => select({ mode: 'par-poste' })}>Par poste</Button>
        </div>
        {item.mode === 'par-poste' && <div className="flex flex-wrap gap-2">
          {['alimentation', 'carburant'].map(posteId => <Button key={posteId} aria-pressed={item.posteId === posteId}
            variant={item.posteId === posteId ? 'primary' : 'secondary'} onClick={() => select({ posteId })}>{POSTES[posteId].label}</Button>)}
        </div>}
      </>}
    </section>
  </>
}
