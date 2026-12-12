import { useState } from 'react'
import History from './History.jsx'
import { percentage } from './data.js'
import { reportedAmount } from './publication.js'
export default function PortfolioDetails({ portfolio, portrait, plan }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {plan?.hiddenCount > 0 && (
        <p className="ip-note">
          « Autres » regroupe {plan.hiddenCount} positions déclarées, soit{' '}
          {percentage(plan.entries.find((row) => row.other).weight)} de la valeur hors options. Toutes les
          positions figurent dans le détail intégral.
        </p>
      )}
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>Détail intégral · {portfolio.holdings.length} positions</summary>
        {open &&
          portfolio.holdings.map((row, i) => (
            <p key={i}>
              {row.issuerName} · {row.ticker} · {row.shareClass || 'classe non transmise'} ·{' '}
              {row.cusip || row.securityId || 'identifiant non transmis'} ·{' '}
              {Number.isFinite(row.value) ? reportedAmount(row) : 'montant indisponible'} ·{' '}
              {percentage(row.weight)}
            </p>
          ))}
      </details>
      {portfolio.snapshot.holdings.some((row) => row.putCall) && (
        <details>
          <summary>Options déclarées · hors image et total</summary>
          <p>
            Poids sur le total déclaré, options incluses. Les valeurs déclarées ne mesurent pas les primes ni
            l’exposition nette.
          </p>
          {portfolio.snapshot.holdings
            .filter((row) => row.putCall)
            .map((row, i) => (
              <p key={i}>
                {row.issuerName} · {row.putCall} · {row.shareClass} ·{' '}
                {row.cusip || 'identifiant non transmis'} ·{' '}
                {Number.isFinite(row.value) ? reportedAmount(row) : 'montant indisponible'} ·{' '}
                {percentage(row.weight)}
              </p>
            ))}
        </details>
      )}
      <p className="ip-note">
        Les lignes et classes transmises restent distinctes. Certains fournisseurs regroupent déjà des classes
        en amont ; ce manque de détail est conservé dans les exports. Les poids du visuel portent sur la somme
        des positions hors options, calculée sans arrondi.
      </p>
      <p className="ip-note">
        Le visuel reprend les chiffres chargés et peut différer si tu modifies manuellement le tweet. Les
        déclarations 13F paraissent après la fin du trimestre et ne montrent pas toutes les positions du
        gestionnaire.
      </p>
      {portrait.illustration?.note && <p className="ip-note">{portrait.illustration.note}</p>}
      <p className="ip-note">
        Portrait de référence · {portrait.person} ·{' '}
        <a href={portrait.source} target="_blank" rel="noreferrer">
          {portrait.author} ↗
        </a>{' '}
        ·{' '}
        {portrait.licenseUrl ? (
          <a href={portrait.licenseUrl} target="_blank" rel="noreferrer">
            {portrait.license} ↗
          </a>
        ) : (
          portrait.license
        )}
        {portrait.status === 'ready' && portrait.adaptation && <> · {portrait.adaptation}</>}
      </p>
      {portrait.status === 'ready' && /^CC BY/.test(portrait.license) && (
        <p className="ip-note">
          Joindre le crédit, la source et la licence de la photographie lors de la republication du PNG.
        </p>
      )}
      <History portfolio={portfolio} />
    </>
  )
}
