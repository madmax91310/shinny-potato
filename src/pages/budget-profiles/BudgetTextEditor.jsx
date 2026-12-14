import { isDetailedCase } from './publicationFormat.js'
import Button from '../../design-system/Button'
import { buildBudgetLedger, buildBudgetText } from './lib.js'
import { budgetFinancialReference, staleBudgetText } from './completion.js'
import { reviewedStory, reviewChanges } from './manual.js'

export default function BudgetTextEditor({ record, setRecord, approved, setApproved, prepared, a, copy, queued, markQueued, feedback }) {
  const { profile, text, edited, story } = record
  const stale = staleBudgetText(record)
  const catalogue = prepared && edited ? buildBudgetText(profile) : null
  return (
    <section className="dca-simple-card dca-text-card">
      {prepared && isDetailedCase(profile) && <small>Cas adapté</small>}
      <label htmlFor="budget-draft">{story && stale ? 'Brouillon à relire' : 'Texte prêt à publier'}</label><textarea id="budget-draft" maxLength={20000} value={text} onChange={e => { setApproved(false); setRecord({ ...record, text: e.target.value, edited: true, ...(story && stale && { reviewPending: true }) }) }}/>
      {Array.isArray(record.textCorrections) && record.textCorrections.length > 0 && <details className="dca-note" open>
        <summary>Montants corrigés dans votre texte</summary>
        <ul>{record.textCorrections.map(({ label, before, after }, index) => <li key={index}>{label} · {before} → {after}</li>)}</ul>
      </details>}
      {catalogue && catalogue !== text && <details>
        <summary>Comparer avec la version actuelle du catalogue</summary>
        <p>Votre texte personnel est conservé. Seul « Rétablir le texte » le remplacera par cette version.</p>
        <pre className="budget-import-text">{catalogue}</pre>
      </details>}
      {story && <>
        <details><summary>Détail financier actualisé</summary><pre className="budget-import-text">{buildBudgetLedger(profile) || 'Complétez les lignes du budget.'}</pre></details>
        {stale && <div className="dca-errors" role="alert">
          <p>Le récit est conservé. Relisez l’accroche, les chiffres et la question avant de copier ou télécharger.</p>
          <ul>{reviewChanges(record, a).map(note => <li key={note}>{note}</li>)}</ul>
          <Button variant="secondary" disabled={!!a.errors.length || !text.trim()} onClick={() => setRecord(reviewedStory(record))}>J’ai relu le récit et la question</Button>
        </div>}
      </>}
      {!story && stale && <div className="dca-errors" role="alert"><p>Les montants du budget ont changé. Les passages qui nécessitent une vérification restent dans votre texte. Relisez-les avant la publication.</p><Button variant="secondary" onClick={() => setRecord({ ...record, textFinance: budgetFinancialReference(profile) })}>J’ai vérifié les montants de mon texte</Button></div>}
      <div className="dca-buttons"><Button disabled={(story && stale) || !text.trim() || !!a.errors.length} onClick={() => copy(text)}>Copier le texte</Button><Button variant="secondary" onClick={() => { setApproved(false); setRecord({ ...record, text: buildBudgetText(profile), edited: false, textFinance: budgetFinancialReference(profile), textCorrections: undefined, story: undefined, reviewPending: undefined }) }}>{story ? 'Remplacer le récit par le détail financier' : 'Rétablir le texte'}</Button></div>
      <label className="budget-check"><input type="checkbox" checked={queued.includes(profile.id)} onChange={e => markQueued(e.target.checked)}/>À publier prochainement</label><p className="dca-note">Trois statuts indépendants, enregistrés manuellement dans ce navigateur.</p>
      {edited && !story && <p className="dca-note">{prepared ? 'Texte personnalisé conservé. « Rétablir le texte » reprend les chiffres du budget.' : 'Texte personnalisé conservé. « Rétablir le texte » réactive la mise à jour depuis les lignes et garde vos questions.'}</p>}
      {!prepared && <label className="budget-check"><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)}/>{story ? 'J’ai validé les informations de ce cas adapté.' : 'La personne a validé les informations à publier.'}</label>}
      {!prepared && !story && !approved && <p className="dca-note">Participation à faire valider avant publication.</p>}
      <p role="status" aria-live="polite">{feedback}</p>
    </section>
  )
}
