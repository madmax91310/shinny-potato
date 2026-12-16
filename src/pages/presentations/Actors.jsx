import { actorCheck } from './actorChecks'
import { notifyPublication, copyPublicationText } from '../../design-system/publicationActions.js'
import { useState } from 'react'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import Button from '../../design-system/Button'
import { downloadImage } from '../../design-system/downloadImage.js'
import { PRESENTATION_ACTORS, applyActorOffer, buildActorTweet } from '../../data/presentation-actors.js'
import { usePresentationDraft } from '../presentation-shared/drafts.jsx'
import { renderPresentationImage } from '../presentation-shared/imageExport.js'
import { dateLabel } from '../presentation-shared/labels.js'
export default function Actors({ family }) {
  const records = PRESENTATION_ACTORS.filter(row => row.family === family)
  const [id, setId, draft, setDraft] = usePresentationDraft(family, records[0].id)
  const actor = records.find(row => row.id === id.split(':')[0])
  const record = applyActorOffer(actor, id.split(':')[1] ?? actor.offers[0]?.id)
  const text = draft ?? buildActorTweet(record)
  const check = actorCheck(record, text)
  const [message, setMessage] = useState('')
  const [exporting, setExporting] = useState(false)
  const renderImage = () => renderPresentationImage(record, 'actor')
  async function copy() {
    if (check?.blocked) return
    try { await copyPublicationText(text); setMessage('Texte copié.') }
    catch { document.querySelector('#actor-draft')?.select(); setMessage('Sélectionne le texte pour le copier.') }
  }
  async function download() {
    if (check?.imageBlocked) return
    setExporting(true)
    try { downloadImage(await renderImage(), `${record.id}${record.selectedOffer.id === actor.offers[0].id ? '' : '-'+record.selectedOffer.id}-epargnant-libre.png`); setMessage('Téléchargement lancé.') }
    catch (error) { setMessage(error.message || 'Impossible de télécharger l’image.'); notifyPublication('Impossible de préparer l’image. Réessaie.', 'error') }
    finally { setExporting(false) }
  }
  return <div className="scpi-presentation actor-presentation">
    <ToolWorkspace renderImage={renderImage} imageAlt={`Visuel de ${record.name}`} actions={<>
      {check && <span role="alert">
        <strong>{check.blocked || check.imageBlocked ? 'Sortie à corriger' : 'À vérifier'}</strong> · {check.reason} Dernière preuve du {dateLabel(check.source.checkedAt)}.{' '}
        <a href={check.url ?? check.source.sourceUrl} target="_blank" rel="noreferrer">Contrôler la source</a>
      </span>}
      <Button onClick={copy} disabled={!!check?.blocked}>Copier le texte</Button>
      <Button onClick={download} disabled={exporting || !!check?.imageBlocked}>{exporting ? 'Préparation…' : 'Télécharger l’image'}</Button>
      <Button variant="secondary" onClick={() => { setDraft(null); setMessage('Texte d’origine rétabli.'); notifyPublication('Texte d’origine rétabli.') }}>Rétablir le texte</Button>
      <span>{message}</span>
    </>}>
      <section className="tool-settings">
        <ChoicePicker aria-label="Choisir un acteur" value={actor.id} onChange={event => { setId(event.target.value); setMessage('') }}>
          {records.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
        </ChoicePicker>
        {actor.offers.length > 1 && <ChoicePicker aria-label="Choisir une offre" value={record.selectedOffer.id} onChange={event => { setId(event.target.value === actor.offers[0].id ? actor.id : `${actor.id}:${event.target.value}`); setMessage('') }}>
          {actor.offers.map(offer => <option key={offer.id} value={offer.id}>{offer.name}</option>)}
        </ChoicePicker>}
        <div className="scpi-evidence">
          <h2>{record.name}</h2><p>{record.role}</p>
          {record.activity?.status === 'ceased' && <p className="data-warning">Activité cessée. Jugement de liquidation du {dateLabel(record.activity.judgmentAt)} ; avis contrôlé le {dateLabel(record.activity.checkedAt)}. <a href={record.activity.sourceUrl} target="_blank" rel="noreferrer">Avis officiel</a></p>}
          <h3>{record.selectedOffer?.scopeType === 'platform' ? 'Fonctionnement de la plateforme' : 'L’offre présentée'}</h3><p>{record.offer}</p><p>{record.selectedOffer?.scope}</p>
          {record.selectedOffer?.availability?.status === 'closed' && <p className="data-warning">Souscriptions clôturées le {dateLabel(record.selectedOffer.availability.asOf)}. <a href={record.selectedOffer.availability.sourceUrl} target="_blank" rel="noreferrer">Statut publié par l’acteur</a></p>}
          <h3>Ce que tu détiens</h3><p>{record.vehicle}</p><p>{record.distinction}</p>
          <h3>Fonctionnement</h3><p>{record.activity && !buildActorTweet(record).includes(record.mechanism) ? 'Gestion extinctive. Consulter le dernier avis de la plateforme.' : record.mechanism}</p>
          <h3>Accès, revenus et sortie</h3>
          {record.selectedOffer.id === 'gfi-patrimoine' && <p role="alert">Anciennes conditions uniquement. DIC de la part à renouveler avant toute reprise.</p>}<p>{record.access}</p><p>{record.income}</p><p>{record.liquidity}</p>
          {record.selectedOffer && <>
            <h3>{record.activity?.status === 'ceased' ? 'Archive des conditions antérieures — aucune nouvelle offre' : 'Frais et durée de l’offre'}</h3>
            {[record.selectedOffer.fields.fees, record.selectedOffer.fields.duration].map(field => <p key={field.label}>{field.value}{field.effectiveAt && <> Conditions datées du {dateLabel(field.effectiveAt)}.</>}</p>)}
            {record.selectedOffer.warnings.map(warning => <p className="data-warning" key={warning}>{warning}</p>)}
            {record.selectedOffer.projectRequirements?.length > 0 && <><h3>Conditions propres à chaque projet</h3>{record.selectedOffer.projectRequirements.map(value => <p key={value}>{value}</p>)}</>}
            {record.selectedOffer.missing.length > 0 && <><h3>Informations à compléter</h3><p>{record.selectedOffer.missing.join(' ; ')}</p></>}
          </>}
          <h3>Risques propres à l’exposition</h3><p>{record.risks}</p>
          <details><summary>Sources et périmètre de la fiche</summary>
            <p>{record.activity?.status === 'ceased' ? 'Archive des anciennes conditions contrôlées le ' : 'Conditions publiques de l’offre collectées le '}{dateLabel(record.checkedAt)}. Le fonctionnement général de l’acteur reste une explication éditoriale vérifiée manuellement le {dateLabel(record.editorialCheckedAt)}. {record.selectedOffer?.availability?.status === 'closed' ? 'La clôture des souscriptions est publiée par l’acteur et signalée ci-dessus.' : 'La disponibilité d’une souscription n’est pas établie par cette fiche.'}</p>
            <p>Collecte quotidienne des conditions publiques accessibles ; les données précédentes sont conservées si la source échoue. Les informations manquantes, la fiscalité et les performances réalisées restent à qualifier dans les documents du véhicule choisi.</p>
            {record.sources.map(source => <p key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></p>)}
          </details>
        </div>
      </section>
      <section className="tool-preview">
        <label htmlFor="actor-draft">Ton texte, modifiable avant publication</label>
        <textarea id="actor-draft" className="scpi-draft" value={text} onChange={event => setDraft(event.target.value)} spellCheck="true" />
        <p className="scpi-length">{text.length.toLocaleString('fr-FR')} caractères · publication longue sur X</p>
      </section>
    </ToolWorkspace>
  </div>
}
