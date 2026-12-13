const escape = text=>String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const day = value => value ? escape(value.slice(0,10).split('-').reverse().join('/')) : 'inconnue'
function card(r) {
  const title=escape(r.changement)
  const link=/^https:\/\//.test(r.lien)?`<a href="${escape(r.lien)}" rel="noreferrer">${escape(r.origine)}</a>`:'Justificatif absent'
  return `<article><b>${escape(r.decision)} · ${escape(r.etape)}</b>
    <h3>${title}</h3>
    <p>${escape(r.public)} · ${escape(r.impact)}</p>
    <p>${escape(r.motif)}</p>
    <small>Publication ${day(r.publication_document)} · Détection ${day(r.detection)} · Effet ${day(r.effet)}</small>
    <p>${link} · ${escape(r.preuve)}</p></article>`
}

export function report(rows,totals,examples,licence) {
  const alerts=rows.filter(r=>r.alerte)
  const watch=rows.filter(r=>r.decision==='Veille')
  const six=rows.filter(r=>r.groupe_lot1)
  const candidates=rows.filter(r=>r.actif)
  const messages=list=>list.map(x=>`<pre>${escape(x)}</pre>`).join('')
  return `<!doctype html><html lang="fr"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Radar · Rejeu hors ligne</title>
  <style>body{margin:auto;max-width:42rem;padding:1rem;background:#f4f4ed;color:#173233;font:16px/1.48 system-ui;overflow-wrap:anywhere}
  h1,h2,h3{line-height:1.2}h1{font-size:2rem}h2{font-size:1.32rem;margin-top:1.6em}
  article,pre,details{padding:1rem;margin:1rem 0;background:white;border-radius:.65rem}
  b,a{color:#00605a}small{color:#47595b}pre{font:inherit;white-space:pre-wrap;border-left:4px solid #aa570e}
  summary{font-weight:650;cursor:pointer}article p:last-child{margin-bottom:0}h3{margin:.65rem 0}</style>
  <main><b>ÉPARGNANT LIBRE · SIMULATION</b>
  <h1>${alerts.length} interruption${alerts.length===1?'':'s'} proposée${alerts.length===1?'':'s'}</h1>
  <p>Du ${day(rows[0].detection)} au ${day(rows.at(-1).detection)}. Aucune livraison. Les titres rapportent les assertions des sources au jour de leur détection.</p>
  <p>1 007 détections · ${totals.ancien} groupes selon l’ancien plan · ${totals.lot1} après filtrage technique.</p>
  <p>Parmi les ${candidates.length} candidats, ${totals.actifs.Archiver} archives, ${totals.actifs.Vérifier} vérifications et ${watch.length} sujets en veille.</p>
  ${alerts.length?messages(alerts.map(r=>r.alerte)):'<p>Aucun dossier ne démontre à la fois un changement majeur confirmé, son utilité en France et une raison datée de publier immédiatement. Ce résultat ne mesure pas les actualités manquées.</p>'}
  <h2>À lire sans interrompre le calendrier</h2>${watch.map(card).join('')}
  <details><summary>Pourquoi les six groupes ne passent pas</summary>${six.map(card).join('')}</details>
  <details><summary>Vérifier en priorité les changements de frais</summary>${rows.filter(r=>r.decision==='Vérifier'&&/frais/i.test(r.changement)).map(card).join('')}</details>
  <h2>Les angles morts</h2>
  <p>Prêt de titres PEA chez Bourse Direct, J+13. Panne Revolut, article découvert à J+4. Ces retards précèdent la sélection. Une information ancienne ne justifie pas une nouvelle interruption.</p>
  <h2>Exercice séparé sur un document réel</h2>
  <p>Le communiqué du 10 août sur l’agrément français a été capturé le 24 octobre. Voici le texte théorique si le Radar l’avait lu le jour même à midi, heure de Paris. Cette détection est reconstituée et exclue du bilan.</p>
  ${messages([licence.message])}
  <h2>Deux tests positifs fictifs</h2>
  <p>Textes exacts de simulation. Sociétés, chiffres et liens .invalid sont fictifs. Ne pas publier.</p>
  ${messages(examples.map(c=>c.message))}
  <small>Export statique local · aucune requête automatique · règles expérimentales du lot 2</small></main></html>`
}
