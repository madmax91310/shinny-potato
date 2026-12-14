import { Children, useState } from 'react'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'

// Keep the filters compact and avoid mounting a full list on every closed card.
export default function BankChoice({ children, value, onChange, 'aria-label': label }) {
  const [open, setOpen] = useState(false)
  const selected = Children.toArray(children).find(option => String(option.props.value) === String(value))
  return <details className="tb-history" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{label} · {selected?.props.children ?? value}</summary>
    {open && <ChoicePicker aria-label={label} value={value} onChange={event => {
      onChange(event)
      setOpen(false)
    }}>{children}</ChoicePicker>}
  </details>
}
