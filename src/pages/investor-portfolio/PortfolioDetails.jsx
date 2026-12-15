import { portraitCredits } from './media.js'
import Button from '../../design-system/Button'
import { notifyPublication, startPublicationDownload } from '../../design-system/publicationActions.js'
import { useState } from 'react'
import History from './History.jsx'
import { percentage } from './data.js'
import { reportedAmount } from './publication.js'
export default function PortfolioDetails({ portfolio, plan, job, ready, legacy, exporting, setExporting, setError }) {
  const portrait = portraitCredits(portfolio)
  const slug = portfolio.identity.slug
  function save(content, type, suffix) {
    const url = URL.createObjectURL(new Blob([content], { type })),
      link = document.createElement('a')
    link.href = url
    link.download = `portefeuille-${slug}-${portfolio.snapshot.periodEnd}.${suffix}`
    startPublicationDownload(link)
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  async function downloadData(format) {
    setError('')
    try {
      const { detailedExport, detailedCSV } = await import('./exports.js')
      job.controller.signal.throwIfAborted()
      save(
        format === 'json' ? JSON.stringify(detailedExport(portfolio), null, 2) : detailedCSV(portfolio),
        format === 'json' ? 'application/json' : 'text/csv;charset=utf-8',
        format,
      )
    } catch (problem) {
      if (!job.controller.signal.aborted) notifyPublication(problem.message, 'error')
    }
  }
  async function downloadDetails() {
    setExporting(true)
    setError('')
    try {
      const [{ detailedExport, detailedCSV, renderDetailedPages }, { zipStore, dataURLBytes }] =
        await Promise.all([import('./exports.js'), import('../../lib/zip-store.js')])
      const pages = await renderDetailedPages(portfolio)
      const files = pages.map((png, i) => ({ name: `detail-${i + 1}.png`, bytes: dataURLBytes(png) }))
      const encode = (value) => new TextEncoder().encode(value)
      files.push(
        { name: 'positions.json', bytes: encode(JSON.stringify(detailedExport(portfolio), null, 2)) },
        { name: 'positions.csv', bytes: encode(detailedCSV(portfolio)) },
      )
      job.controller.signal.throwIfAborted()
      save(zipStore(files), 'application/zip', 'zip')
    } catch (problem) {
      if (!job.controller.signal.aborted) notifyPublication(problem.message, 'error')
    } finally {
      if (!job.controller.signal.aborted) setExporting(false)
    }
  }

  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        disabled={!ready}
        onClick={() => downloadData('json')}
      >
        Télécharger le détail JSON et les crédits
      </Button>
      <Button
        type="button"
        variant="secondary"
        disabled={!ready}
        onClick={() => downloadData('csv')}
      >
        Télécharger toutes les positions CSV
      </Button>
      {legacy && (
        <Button
          type="button"
          variant="secondary"
          onClick={downloadDetails}
          disabled={exporting || !ready}
        >
          Télécharger les PNG détaillés (ZIP)
        </Button>
      )}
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
