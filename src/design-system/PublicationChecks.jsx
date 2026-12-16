// Keep editorial checks in the action bar, outside the copy and canvas trees.
export default function PublicationChecks({ checks }) {
  if (!checks?.length) return null
  return <span className="publication-checks" role="status">
    {checks.map(({output, field, reason, date, url, blocked}, i) =>
      <span key={i} style={{display:'block'}}>
        <strong>{blocked ? 'Bloqué' : 'À vérifier'} · {output} · {field}</strong>
        {' — '}{reason} · {date ? 'Dernier contrôle du '+date.split('-').reverse().join('/') : 'Date fiable inconnue'}
        {/^https:\/\//.test(url) && <> · <a href={url} target="_blank" rel="noreferrer">Contrôler {field}</a></>}
      </span>)}
  </span>
}
