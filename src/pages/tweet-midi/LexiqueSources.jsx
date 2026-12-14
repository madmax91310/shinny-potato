import { sourcesFor } from './data/ficheLexiqueSources.js'

export default function LexiqueSources({ id }) {
  return (
    <details className="text-sm" key={id}>
      <summary className="cursor-pointer">Sources internes · hors publication</summary>
      <ul className="mt-2 space-y-2">
        {sourcesFor(id).map(({ url, date, observation }, index) => (
          <li key={url}>
            <a className="underline" href={url} target="_blank" rel="noreferrer">
              {index + 1}. {new URL(url).hostname}
            </a>
            {observation && ' · relevé du ' + observation} · revue du {date}
          </li>
        ))}
      </ul>
    </details>
  )
}
