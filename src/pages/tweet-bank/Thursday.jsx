import { selection, thursday } from './guideChecks.js'
export default function Thursday({bank, today, dates, drafts, choose}) {
  if (!bank) return <p>Vérification des guides…</p>
  const pick = selection(bank.rows, dates, drafts, thursday(today))
  const status = bank.report?.guides?.[pick.selected?.slice(10)]
  return <section className="tb-cloud" aria-label="Guide du jeudi">
    <div><h2>Jeudi {pick.when.split('-').reverse().join('/')}</h2>
      {pick.selected ? <p>{pick.substitute ? 'Remplacement · ' : ''}{pick.title} · validé jusqu’au {status?.expires}</p>
        : <p role="alert">Jeudi découvert. Aucun guide actif disponible dans ce cycle.</p>}
      {bank.offline && <p>Suivi indisponible. Nouvelle vérification avant copie.</p>}
      {pick.substitute && <p>Guide prévu · {bank.report?.guides?.[pick.scheduled.slice(10)]?.title}. Déjà utilisé, en attente ou au repos.</p>}
    </div>
    {pick.selected && <button className="tb-chip" onClick={()=>choose(pick.title)}>Afficher ce guide</button>}
  </section>
}
