import Button from '../../design-system/Button'
import { notifyPublication } from '../../design-system/publicationActions.js'
import { percentage, holdingName } from './data.js'
import { cash, shortPosition } from './publication.js'
import { quarterLabel } from './editorial.js'

export default function DraftEditor({
  intro,
  updateIntro,
  investorIntroduction,
  slug,
  sources,
  draft,
  saveDraft,
  model,
  ready,
  needsReview,
  saved,
  review,
  basis,
  storageFailed,
  tweetLength,
  limitInput,
  setLimitInput,
  count,
  limit,
  copy,
}) {
  return (
    <div className="ip-editor">
      <label htmlFor="ip-intro">Présentation de l’investisseur (modifiable)</label>
      <textarea id="ip-intro" value={intro} onChange={(event) => updateIntro(event.target.value)} rows="3" />
      <Button
        type="button"
        variant="secondary"
        onClick={() => {
          updateIntro(investorIntroduction(slug))
          notifyPublication('Présentation d’origine rétablie.')
        }}
      >
        Rétablir la présentation
      </Button>
      <p className="ip-note">
        Source de la présentation proposée :{' '}
        {sources.map((url, i) => (
          <span key={url}>
            {i > 0 && ' · '}
            <a href={url} target="_blank" rel="noreferrer">
              {new URL(url).hostname} ↗
            </a>
          </span>
        ))}
      </p>
      <label htmlFor="ip-draft">Tweet modifiable</label>
      <textarea
        id="ip-draft"
        value={draft}
        onChange={(event) => saveDraft(event.target.value)}
        rows="16"
        readOnly={!model && !ready}
      />
      {needsReview && (
        <div className="ip-note" role="status">
          <strong>À réviser</strong> ·{' '}
          {saved
            ? 'Ton brouillon a été conservé.'
            : review.text
              ? `Le texte relu couvre ${quarterLabel(review.review.period)}.`
              : 'Aucun texte relu pour ce relevé.'}
          {review.facts && (
            <p>
              Relevé disponible en {quarterLabel(review.facts.period)} · {cash(review.facts.total, 'USD')}{' '}
              hors options. Les trois premières lignes représentent {percentage(review.facts.topThree)}.{' '}
              {review.facts.leading
                .map((row) => `${holdingName(row)} (${percentage(row.weight)})`)
                .join(', ')}
              .
            </p>
          )}
          {!!review.comparisons?.length && (
            <ul aria-label="Comparaisons recalculées à relire">
              {review.comparisons.map(({ rows, weight }, index) => (
                <li key={index}>
                  {rows.map(shortPosition).join(' + ')} · {percentage(weight)}
                </li>
              ))}
            </ul>
          )}
          <Button
            type="button"
            variant="secondary"
            disabled={!saved?.text.trim() || saved.text === review.text}
            onClick={() => saveDraft(draft, basis)}
          >
            Valider le texte pour ce relevé
          </Button>
        </div>
      )}
      {storageFailed && (
        <p className="ip-note" role="status">
          Le navigateur n’a pas enregistré cette modification.
        </p>
      )}
      {!model && ready && tweetLength && (
        <div className="ip-note">
          <label htmlFor="ip-x-limit">Limite de caractères de ton compte X</label>
          <input
            id="ip-x-limit"
            type="number"
            min="1"
            step="1"
            placeholder="280"
            value={limitInput}
            onChange={(event) =>
              setLimitInput(
                event.target.value === '' ||
                  (Number.isSafeInteger(event.target.valueAsNumber) && event.target.valueAsNumber > 0)
                  ? event.target.value
                  : limitInput,
              )
            }
          />
          <p aria-live="polite">
            {count.toLocaleString('fr-FR')} / {limit.toLocaleString('fr-FR')}
            {count > limit && ' · Le texte développé dépasse cette limite.'}
          </p>
          {count > limit && review.status === 'reviewed' && !needsReview && (
            <details>
              <summary>Voir la version courte ({tweetLength(review.short)} caractères)</summary>
              <p className="ip-short-copy">{review.short}</p>
              {saved && <p>Cette version courte correspond au texte relu d’origine.</p>}
              {tweetLength(review.short) > limit && <p>La version courte dépasse aussi la limite saisie.</p>}
              <Button type="button" variant="secondary" onClick={() => copy(review.short, true)}>
                Copier la version courte
              </Button>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
