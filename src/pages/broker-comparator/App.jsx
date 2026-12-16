import PublicationChecks from '../../design-system/PublicationChecks'
import { brokerDuel } from './duelText'
import snapshot from '../../data/automated-broker-tariffs.json' with { type: 'json' }
import { PARTIAL_PUBLICATION_SCOPE, profileReservation } from './publicationScope.js'
import { copyPublicationText } from '../../design-system/publicationActions.js'
import ToolWorkspace from '../../design-system/ToolWorkspace'
import { useState, useEffect, Fragment } from 'react'
import { BROKERS, ROWS, DUELS, MAX_SELECT, byId, rankRow, buildTweet, documentedForAll } from './data'
import { BROKER_EVIDENCE, EVIDENCE_FIELDS, OFFICIAL_SOURCES, SECONDARY_SOURCES } from './evidence'
import { tariffDates } from './lib'
import PageHeader from '../../design-system/PageHeader'
import Button from '../../design-system/Button'
import BrokerVersusCard from './BrokerVersusCard'
import './broker-comparator.css'

const longDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
const fmtDay = value => value ? longDate.format(new Date(`${value}T12:00:00Z`)) : null
const fmtDate = longDate.format(new Date())


function PeaPill({ val, label }) {
  const cls = val === null ? 'nc' : val ? 'yes' : 'no'
  const mark = val === null ? '?' : val ? '✓' : '✕'
  return (
    <span className={`bc-pea-pill ${cls}`}>
      {mark} {label}
    </span>
  )
}

const getRow = (key) => ROWS.find((r) => r.key === key)

function RankedRow({ rowKey, brokers, gridStyle }) {
  const row = getRow(rowKey)
  // Tarifs et garde dépendent du montant, du marché et de l'enveloppe : aucun vainqueur universel.
  const best = ['frais', 'garde'].includes(rowKey) ? null : rankRow(row, brokers)
  return (
    <div className="bc-row">
      <div className="bc-row-label">
        {row.icon} {row.label}
      </div>
      <div className="bc-cells" style={gridStyle}>
        {brokers.map((b) => {
          const c = b[row.key]
          const isBest = best !== null && c.rank === best
          return (
            <div className={`bc-cell${isBest ? ' best' : ''}`} key={b.id}>
              <div className="bc-resume">{c.resume}</div>
              {c.detail && <div className="bc-detail">{c.detail}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TextRow({ icon, label, dataKey, brokers, gridStyle }) {
  return (
    <div className="bc-row">
      <div className="bc-row-label">
        {icon} {label}
      </div>
      <div className="bc-cells" style={gridStyle}>
        {brokers.map((b) => (
          <div className="bc-cell" key={b.id}>
            <div className="bc-resume">{dataKey === 'transfertPea' ? BROKER_EVIDENCE[b.id].transfert.summary : b[dataKey]?.resume}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function CashRow({ brokers, gridStyle }) {
  return (
    <div className="bc-row">
      <div className="bc-row-label">💵 Liquidités rémunérées</div>
      <div className="bc-cells" style={gridStyle}>
        {brokers.map((b) => (
          <div className="bc-cell" key={b.id}>
            <div className="bc-resume">{b.cash.resume}</div>
            <div className="bc-detail">{b.cash.detail}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function EvidencePanel({ selected }) {
  return (
    <section className="bc-panel bc-evidence" aria-labelledby="bc-evidence-title">
      <h2 id="bc-evidence-title">Registre des preuves</h2>
      <p className="bc-hint">La date de vérification figure dans chaque source. Une disponibilité non confirmée reste « à vérifier ». Le cash concerne uniquement les espèces non investies, hors livrets et fonds ; les conditions du PEA et du CTO sont distinguées.</p>
      {selected.map((id) => {
        const broker = byId(id)
        return (
          <details className="bc-evidence-broker" key={id}>
            <summary>{broker.nom} · {EVIDENCE_FIELDS.filter(([field]) => BROKER_EVIDENCE[id][field].status === 'confirmé' && !profileReservation(id, field, snapshot)).length}/{EVIDENCE_FIELDS.length} champs confirmés avec preuves</summary>
            <ul>
              {EVIDENCE_FIELDS.map(([field, label]) => {
                const entry = BROKER_EVIDENCE[id][field]
                const reservation = profileReservation(id, field, snapshot)
                const scope = !reservation && entry.status === 'partiel' ? PARTIAL_PUBLICATION_SCOPE[id]?.[field] : null
                return (
                  <li key={field}>
                    <strong>{label} · {reservation ? 'à vérifier' : entry.status}</strong> — {reservation?.reason ?? entry.summary}
                    {scope && <p><strong>Périmètre publiable :</strong> {scope.published} <strong>Informations exclues :</strong> {scope.excluded}</p>}
                    {entry.automatedEvidence?.method?.startsWith('Rapprochement') && <span> · {entry.automatedEvidence.method}.</span>}
                    {entry.refs?.map(({ document, page }) => {
                      const source = OFFICIAL_SOURCES[document] ?? SECONDARY_SOURCES[document]
                      const type = source.kind?.startsWith('secondary') ? `source externe ${source.edition}` : source.kind === 'customer-notice' ? `avis client, ${source.edition}` : source.kind === 'page' ? 'page officielle' : `PDF officiel ${source.edition}`
                      const url = source.kind === 'customer-notice' ? `${import.meta.env.BASE_URL}${source.url}` : source.url
                      return <span key={`${document}-${page ?? 'web'}`}> <a href={page ? `${url}#page=${page}` : url} target="_blank" rel="noreferrer">{source.title}{page ? `, p. ${page}` : ''} ({type}, vérifié le {source.checked})</a></span>
                    })}
                    {entry.checked?.map((document) => {
                      const source = OFFICIAL_SOURCES[document]
                      return <span key={document}> · {source.availability ? `${source.title} : ${source.availability}` : `Source consultée : ${source.title}`}</span>
                    })}
                  </li>
                )
              })}
            </ul>
          </details>
        )
      })}
    </section>
  )
}

function ComparisonCard({ selected }) {
  if (selected.length < 2) {
    return (
      <div className="bc-card">
        <div className="bc-empty-state">Sélectionne au moins 2 courtiers pour générer le comparatif.</div>
      </div>
    )
  }
  const brokers = selected.map(byId)
  const n = brokers.length
  const gridStyle = { gridTemplateColumns: `repeat(${n}, 1fr)` }
  const shown = (field) => documentedForAll(selected, field)
  const envelopes = [['pea', 'PEA'], ['pme', 'PME'], ['jeune', 'Jeune']].filter(([field]) => shown(field))
  const dates = tariffDates(selected)

  return (
    <div className="bc-card">
      <div className="bc-eyebrow">
        <span>Comparatif courtiers · {(dates.checkedAt ?? '').slice(0, 4) || new Date().getFullYear()}</span>
        <span className="bc-handle">{dates.checkedAt ? `Tarifs contrôlés le ${fmtDay(dates.checkedAt)}` : fmtDate}</span>
      </div>
      <h1 className="bc-title">
        {brokers.map((b, i) => (
          <Fragment key={b.id}>
            {i > 0 && ' vs '}
            <em>{b.nom}</em>
          </Fragment>
        ))}
      </h1>
      <p className="bc-subtitle">PEA, frais &amp; investissement programmé — espèces non investies uniquement, hors livrets et fonds</p>

      {selected.flatMap(id => ['jeune','cash'].map(field => {
        const check = profileReservation(id, field, snapshot)
        return check && <p className="bc-hint" key={id+field}>
          {check.reason} {check.date && <>Dernière lecture conservée du {fmtDay(check.date)}. </>}
          {check.url && <a href={id === 'bd' ? OFFICIAL_SOURCES.bdCto.url : check.url} target="_blank" rel="noreferrer">Contrôler la source</a>}
        </p>
      }))}
      <div className="bc-head-row" style={gridStyle}>
        {brokers.map((b) => (
          <div className="bc-head-cell" key={b.id}>
            <div className="bc-badge" style={{ background: b.color }}>
              {b.code}
            </div>
            <div className="bc-head-name">
              {b.emoji} {b.nom}
            </div>
          </div>
        ))}
      </div>

      {shown('frais') && <RankedRow rowKey="frais" brokers={brokers} gridStyle={gridStyle} />}
      {selected.includes('bourso') && <RankedRow rowKey="boursomarkets" brokers={brokers} gridStyle={gridStyle} />}
      {shown('dca') && <RankedRow rowKey="dca" brokers={brokers} gridStyle={gridStyle} />}
      {shown('garde') && <RankedRow rowKey="garde" brokers={brokers} gridStyle={gridStyle} />}

      {envelopes.length > 0 && <div className="bc-row">
        <div className="bc-row-label">🌱 PEA / PEA-PME / PEA Jeune</div>
        <div className="bc-cells" style={gridStyle}>
          {brokers.map((b) => (
            <div className="bc-pea-pills" key={b.id}>
              {envelopes.map(([field, label]) => <PeaPill key={field} val={profileReservation(b.id, field, snapshot) ? null : b.pea[field]} label={`${label}${BROKER_EVIDENCE[b.id][field].status === 'corroboré' ? '*' : ''}`} />)}
            </div>
          ))}
        </div>
      </div>}

      {shown('ifu') && <RankedRow rowKey="ifu" brokers={brokers} gridStyle={gridStyle} />}
      {shown('cash') && <CashRow brokers={brokers} gridStyle={gridStyle} />}
      {shown('transfert') && <TextRow icon="🔄" label="Transfert PEA" dataKey="transfertPea" brokers={brokers} gridStyle={gridStyle} />}

      <div className="bc-synth">
        <div className="bc-label">En bref</div>
        <div className="bc-line">
          💰 Seuls les critères documentés pour tous les courtiers sélectionnés figurent sur cette carte. Sources et limites dans le registre ci-dessous.
        </div>
      </div>

      <div className="bc-footer">
        <span className="bc-disclaimer">
          {dates.checkedAt ? `Grilles tarifaires officielles contrôlées le ${fmtDay(dates.checkedAt)}${dates.asOf ? `, dernière grille datée du ${fmtDay(dates.asOf)}` : ''} ; carte générée le ${fmtDate}.` : `Carte générée le ${fmtDate}.`} Les dates de revue des fiches ne valident pas chaque donnée. Vérifie les tarifs avant publication — ceci ne constitue pas un
          conseil en investissement.
        </span>
        <span className="bc-datestamp">📊 Éducation financière</span>
      </div>
    </div>
  )
}

export default function App() {
  const [selected, setSelected] = useState(['tr', 'bourso'])
  const [edit, setEdit] = useState(null)
  const [copied, setCopied] = useState(false)
  const { text, blocks, checks, coverage } = brokerDuel(selected)
  const [, refresh] = useState(0)
  useEffect(() => {
    const update = () => refresh(version => version + 1)
    const timer = setInterval(update, 60000)
    window.addEventListener('focus',update)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus',update)
    }
  }, [])
  const staleEdit = edit && edit.source !== text
  const tweet = edit?.value ?? (selected.length === 2 ? text : buildTweet(selected))

  function selectDuel(d) {
    setEdit(null)
    setCopied(false)
    setSelected([d.a, d.b])
  }

  function toggleBroker(id) {
    setEdit(null)
    setCopied(false)
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= MAX_SELECT) return prev
      return [...prev, id]
    })
  }

  async function copyTweet() {
    const current = brokerDuel(selected)
    if (current.text !== text) {
      refresh(version => version + 1)
      return
    }
    if (current.blocks.length || staleEdit || !tweet.trim()) return
    try {
      await copyPublicationText(tweet)
    } catch {
      setCopied(false)
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const doneCount = DUELS.filter((d) => d.done).length

  return (
    <div className="bc-scope">
      <PageHeader
        title="Générateur de comparatif courtiers"
        subtitle="Choisis un duel de la série, ou coche 2 à 3 courtiers à la main. La carte reprend les deux logos du duel."
      />

      <ToolWorkspace imageContent={<BrokerVersusCard selected={selected} />} actions={<>
        <PublicationChecks checks={checks?.filter(check => check.blocked || tweet.includes(check.line))} />
        <Button disabled={blocks.length > 0 || !!staleEdit || !tweet.trim()} onClick={copyTweet}>{copied ? "Copié ✓" : "Copier le tweet"}</Button></>}>
      <section className="tool-settings">
      {coverage && <details className="bc-panel">
        <summary>Contrôle du texte · {coverage.filter(c=>c.missing.length<2).length}/11 rubriques affichées · {coverage.filter(c=>!c.missing.length).length}/11 bilatérales</summary>
        {coverage.map(({field,label,missing,reasons})=><p key={field}>
          <strong>{label}</strong> {missing.length===2 && ' — rubrique absente'}
          {missing.length ? missing.map(id=><span key={id}><br/>{byId(id).code} — {reasons[id]}</span>) : ' · deux côtés renseignés'}
        </p>)}
      </details>}
      <div className="bc-panel">
        <h2>Prochain duel de la série</h2>
        <p className="bc-hint">Les duels déjà publiés restent cliquables si tu veux régénérer un visuel.</p>
        <div className="bc-duels-grid">
          {DUELS.map((d, i) => {
            const active = selected.length === 2 && selected.includes(d.a) && selected.includes(d.b)
            return (
              <button
                key={i}
                type="button"
                className={`bc-duel-chip${d.done ? ' pending' : ''}${active ? ' active' : ''}`}
                title={d.done ? 'Déjà publié — cliquer pour régénérer' : 'À publier'}
                onClick={() => selectDuel(d)}
              >
                <span className="bc-dot" />
                {byId(d.a).code} vs {byId(d.b).code}
              </button>
            )
          })}
        </div>
        <div className="bc-progress-line">
          <span>
            {doneCount} / {DUELS.length} duels publiés
          </span>
          <span className="bc-progress-track">
            <span className="bc-progress-fill" style={{ width: (doneCount / DUELS.length) * 100 + '%' }} />
          </span>
        </div>
      </div>

      <div className="bc-panel">
        <h2>Sélection manuelle</h2>
        <p className="bc-hint">2 ou 3 courtiers maximum — utile pour un comparatif hors-série.</p>
        <div className="bc-broker-select">
          {BROKERS.map((b) => {
            const checked = selected.includes(b.id)
            const disabled = !checked && selected.length >= MAX_SELECT
            return (
              <div className="bc-broker-pill" key={b.id}>
                <input
                  type="checkbox"
                  id={'chk-' + b.id}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggleBroker(b.id)}
                />
                <label htmlFor={'chk-' + b.id}>
                  <span className="bc-swatch" style={{ background: b.color }} />
                  {b.nom}
                </label>
              </div>
            )
          })}
        </div>
        {selected.length < 2 && <div className="bc-select-warning">Sélectionne au moins 2 courtiers pour générer la carte.</div>}
      </div>

      </section>
      <section className="tool-preview">
      <div className="bc-stage">
        <ComparisonCard selected={selected} />
      </div>



      <EvidencePanel selected={selected} />

      <div className="bc-panel">
        <h2>Post X (format duel)</h2>
        <p className="bc-hint">
          Les pastilles suivent l’ordre de sélection. Une condition affichée pour un seul courtier ne permet pas de conclure pour l’autre.
        </p>
        {staleEdit && <p role="alert">Les conditions ont changé. Votre brouillon est conservé et sa copie est bloquée. <Button onClick={() => setEdit(null)}>Recharger le texte à jour</Button></p>}
        {selected.length === 2 && blocks.length > 0 && <p role="alert" className="bc-select-warning">Brouillon · copie bloquée. {blocks.join(' · ')}</p>}
        <textarea
          className="bc-tweet-textarea"
          spellCheck={false}
          value={tweet}
          onChange={(e) => {
            setCopied(false)
            setEdit({value:e.target.value,source:edit?.source ?? text})
          }}
        />
        <div className="bc-tweet-actions">

          <span className={`bc-copy-msg${copied ? ' show' : ''}`}>Copié ✓</span>
          <span className="bc-char-count">{tweet.length} caractères</span>
        </div>
      </div>
      </section>
      </ToolWorkspace>
    </div>
  )
}
