import { useRef, useState } from 'react'
import ChoicePicker from '../../design-system/ChoicePicker'
import Button from '../../design-system/Button'
import { annualItem, euro, series, topics, years } from '../purchasing-power/annual.js'

function YearPicker({ label, value, options, onChange }) {
  const panel = useRef(null)
  const [open, setOpen] = useState(false)
  return (
    <details ref={panel} onToggle={event => setOpen(event.currentTarget.open)} className="rounded-lg border border-slate-300 p-3">
      <summary className="cursor-pointer">
        {label} · <strong>{value}</strong>
      </summary>
      {open && <ChoicePicker
        key={value}
        aria-label={label}
        value={value}
        onChange={(event) => {
          onChange(Number(event.target.value))
          panel.current.open = false
          panel.current.querySelector('summary').focus()
        }}
      >
        {options.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </ChoicePicker>}
    </details>
  )
}

export default function AnnualControls({ item, onChange, suggest }) {
  const { mode, amount, startYear, endYear } = item
  const topic = topics[mode]
  const [raw, setRaw] = useState(null)
  const [departure, setDeparture] = useState(startYear)
  const past = mode === 'passe'
  function select(values) {
    setRaw(null)
    if (mode !== 'passe') setDeparture(values.startYear ?? startYear)
    const from = past ? Math.min(departure, (values.endYear ?? endYear) - 1) : startYear
    onChange(annualItem({ mode, amount, startYear: from, endYear, ...values }))
  }
  if (years.length < 2) return <p role="alert">{item.error}</p>
  const field = 'mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-base text-slate-100'
  return (
    <>
      <div role="group" aria-label="Sujet" className="grid gap-1.5">
        {Object.entries(topics).map(([id, t]) => (
          <Button
            key={id}
            aria-pressed={id === mode}
            variant={id === mode ? 'primary' : 'secondary'}
            onClick={() =>
              select({
                mode: id,
                amount: t.initial,
                endYear: id === 'passe' ? Math.max(years[4], endYear) : endYear,
              })
            }
          >
            {t.title}
          </Button>
        ))}
      </div>
      {!past && (
        <YearPicker
          label="Départ"
          value={startYear}
          options={years.filter((y) => y < endYear)}
          onChange={(year) => select({ startYear: year })}
        />
      )}
      <YearPicker
        label="Référence"
        value={endYear}
        options={years.slice(past ? 4 : 1)}
        onChange={(year) => select({ endYear: year, startYear: Math.min(startYear, year - 1) })}
      />
      {topic.amounts.length > 0 && (
        <fieldset>
          <legend>
            {mode === 'epargne'
              ? 'Solde constant'
              : mode === 'courses'
                ? 'Budget mensuel'
                : 'Salaire net mensuel'}
          </legend>
          <div className="my-2 flex flex-wrap gap-1">
            {topic.amounts.map((n) => (
              <Button
                key={n}
                aria-pressed={amount === n}
                variant={amount === n ? 'primary' : 'secondary'}
                onClick={() => select({ amount: n })}
              >
                {euro(n)}
              </Button>
            ))}
          </div>
          {topic.free && (
            <label>
              Montant libre (€)
              <input
                className={field}
                inputMode="decimal"
                value={raw ?? (Number.isFinite(amount) ? String(amount).replace('.', ',') : '')}
                onChange={(e) => {
                  const input = e.target.value
                  setRaw(input)
                  const value = input.replace(/\s/g, '').replace(',', '.')
                  onChange(
                    annualItem({
                      mode,
                      startYear,
                      endYear,
                      amount: /^\d+(\.\d{0,2})?$/.test(value) ? Number(value) : NaN,
                    }),
                  )
                }}
              />
            </label>
          )}
        </fieldset>
      )}
      {item.error && <p role="alert">{item.error}</p>}
      <Button
        variant="secondary"
        disabled={!item.result}
        onClick={() => {
          setRaw(null)
          suggest()
        }}
      >
        Autre suggestion
      </Button>
      <details className="text-sm leading-relaxed">
        <summary className="cursor-pointer">INSEE · IPC annuel définitif jusqu’en {years.at(-1)}</summary>
        France · Ensemble des ménages · Base 2025. Moyennes annuelles, vérifiées chaque mois. Les écarts sont
        calculés avant arrondi.
        {Object.entries(series)
          .filter(([id]) => mode === 'prix' || id === (mode === 'courses' ? '011814669' : '011814639'))
          .map(([id, name]) => (
            <a
              key={id}
              className="block underline"
              href={'https://www.insee.fr/fr/statistiques/serie/' + id}
              target="_blank"
              rel="noreferrer"
            >
              {name} · {id}
            </a>
          ))}
      </details>
    </>
  )
}
