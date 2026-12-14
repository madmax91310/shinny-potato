import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import parseTweet from 'twitter-text/dist/parseTweet.js'
import { readPreference, writePreference } from '../../../../lib/publication-preferences.js'
import { downloadImage } from '../../../../design-system/downloadImage.js'
import { copyPublicationText, notifyPublication } from '../../../../design-system/publicationActions.js'
import PageHeader from '../../../../design-system/PageHeader.jsx'
import Button from '../../../../design-system/Button.jsx'
import AssetPicker from '../../../../design-system/AssetPicker.jsx'
import ToolWorkspace from '../../../../design-system/ToolWorkspace.jsx'
import { alias, options, subjects, themeById, themes } from './catalogue.js'
import { publication } from './model.js'
import { draw } from './draw.js'
import { currentAum } from '../../../etf-sheets/sheetClock.js'
import './comparison.css'

const validSubject = key => key === 'aleatoire' || themeById.has(alias(key))
const validCurrency = key => ['native','EUR','USD'].includes(key)
function initial(search) {
  const params = new URLSearchParams(search)
  const id = params.get('subject') ?? readPreference('comparison-subject','meme-indice-msci-world',validSubject)
  const free = params.has('a') || params.has('b')
  return {
    subject: free ? null : alias(id === 'aleatoire' ? randomTheme() : id || 'inconnu'),
    ids: [params.get('a'),params.get('b')],
    currency: readPreference('performance-currency','native',validCurrency),
    period:'auto', version:'long',
  }
}
function randomTheme() {
  const eligible = themes.filter(t=>t.ids.length>1)
  return eligible[Math.floor(Math.random()*eligible.length)].id
}

function Sources({ model }) {
  // Avoid a catalog frozen at import time in a tab kept open overnight.
  const [, refresh] = useState(0)
  useEffect(() => {
    let timer
    function update() {
      clearTimeout(timer)
      refresh(n => n + 1)
      timer = setTimeout(update, 86400000 - Date.now() % 86400000)
    }
    const events = ['focus', 'pageshow']
    events.forEach(event => window.addEventListener(event, update))
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      clearTimeout(timer)
      events.forEach(event => window.removeEventListener(event, update))
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  const now = new Date()
  return <details className="ce-sources"><summary>Parts, méthodes et sources</summary>
    {model.funds?.filter(Boolean).map(f=><section key={f.isin}>
      <strong>{f.name} · {f.isin}</strong>
      <p>Cotation {f.ticker} · {f.listing?.exchange} ({f.listing?.currency}). Devise de part {f.currency ?? 'non documentée'}.</p>
      <p>{f.index} {f.launch && '· Lancement '+f.launch}</p>
      <p>{f.hedge === true ? 'Couverture de change' : f.hedge === false ? 'Sans couverture' : 'Couverture non documentée'}</p>
      {f.feeIssue && <p>{f.feeIssue}</p>}
      {currentAum(f.aum, now) && <p>Encours {f.aum.scope==='share-class'?'de la part':f.aum.scope==='fund'?'du fonds':'(périmètre non précisé)'} au {f.aum.asOf} · {Math.round(f.aum.amount).toLocaleString('fr-FR')} {f.aum.currency}</p>}
      {f.urls.map(([name,url,day])=><a key={name} href={url} target="_blank" rel="noreferrer">{name} · {day}</a>)}
    </section>)}
    {model.result && <p>Années civiles complètes, revenus réinvestis et frais du fonds inclus. Le cumul compose les rendements annuels. Le taux annualisé est leur moyenne géométrique.</p>}
    {!!model.result?.fx.length && <><p>Dernier cours BCE ouvré de chaque année. Pour passer en euros, le facteur de rendement est multiplié par le taux initial et divisé par le taux final. Pour les dollars, opération inverse depuis l’euro. Ce calcul ne couvre pas le risque de change.</p>
      <a href="https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml">BCE · {model.result.fx.join(' / ')}</a></>}
  </details>
}

function Studio({ search, title, description, embedded }) {
  const [selection,setSelection] = useState(()=>initial(search))
  const saved = readPreference('comparison-subject','monde',validSubject)
  const [view,setView] = useState('settings')
  const [render,setRender] = useState(null)
  const [attempt,retry] = useState(0)
  const { subject, ids, currency, period, version } = selection
  const model = useMemo(()=>{
    try {
      if (!subject && !ids.every(Boolean)) return {error:'Choisissez deux parts pour générer le comparatif.'}
      const m = publication(selection)
      if (m.error) return m
      const length = parseTweet(m.text).weightedLength
      return length > (version==='short'?280:25000) ? {error:'Texte trop long. Choisissez la version détaillée.'} : {...m,length}
    } catch { return {error:'Ces données ne permettent pas un export fiable. Vérifiez les sources.'} }
  },[selection,version,subject,ids])
  useEffect(()=>{
    if (model.error) return
    let active = true
    draw(model).then(canvas=>canvas.toDataURL('image/png')).then(url=>{
      if (active) setRender({model,url,attempt})
    }).catch(error=>{ if (active) setRender({model,error:error.message,attempt}) })
    return ()=>{ active=false }
  },[model,attempt])
  const ready = render?.model===model && render.attempt===attempt ? render : null
  const update = changes => setSelection(prev=>({...prev,...changes}))
  function choose(id) {
    if (validSubject(id)) writePreference('comparison-subject',id,validSubject)
    update({subject:alias(id==='aleatoire'?randomTheme():id),period:'auto'})
  }
  function changeCurrency(key) {
    writePreference('performance-currency',key,validCurrency)
    update({currency:key,period:'auto'})
  }
  const toggle = (label,selected,action,disabled=false) =>
    <Button key={label} aria-pressed={selected} variant={selected?'primary':'secondary'} disabled={disabled} onClick={action}>{label}</Button>
  const message = model.error || ready?.error
  function save() {
    if (!ready?.url) return
    try { downloadImage(ready.url,'comparatif-'+model.funds.map(f=>f.ticker).join('-')+'-'+model.currency+'.png') }
    catch { notifyPublication('Téléchargement impossible. Réessayez.','error') }
  }
  const actions = <>
    <Button disabled={!ready?.url} onClick={()=>copyPublicationText(model.text).catch(()=>{})}>Copier le texte</Button>
    <Button variant="secondary" disabled={!ready?.url} onClick={save}>Télécharger l’image PNG</Button>
  </>
  return <div className="ce">
    {!embedded && <PageHeader title={title ?? 'Comparatif ETF'} subtitle={description}/>}
    <div className="ce-buttons">
      {toggle('Comparatifs préparés',!!subject,()=>{update({subject:saved==='aleatoire'?'monde':alias(saved),period:'auto'});setView('settings')})}
      {toggle('Comparer deux ETF',!subject,()=>{update({subject:null,period:'auto'});setView('settings')})}
    </div>
    <ToolWorkspace view={view} onViewChange={setView} actions={actions}
      imageContent={ready?.url ? <img key={ready.url.length} src={ready.url} alt={model.title}/> : <p role="status">{message || 'Préparation du PNG…'}</p>}>
      <div className="tool-settings">
        <div className="ce-panel">
          {subject ? <>
            <AssetPicker value={subject} id="subject-select" label="Sujet" items={subjects} onChange={choose}
              emptyOption={{id:'aleatoire',label:'Aléatoire'}}/>
            <Button variant="secondary" onClick={()=>{const parts=themeById.get(subject)?.ids ?? [];update({subject:null,ids:[parts[0],parts.length===2?parts[1]:null],period:'auto'})}}>
              {model.funds?.length===2?'Reprendre les deux parts en duel libre':'Garder la première part et choisir la seconde'}
            </Button>
          </> : <>
            {ids.map((isin,i)=><AssetPicker key={i+'-'+(isin??'')} id={'part-'+i} label={i?'Part B':'Part A'} value={isin}
              compact hideIdleResults items={options.filter(o=>o.isin!==ids[1-i])}
              onChange={id=>update({ids:ids.map((v,k)=>k===i?id:v),period:'auto'})}/>)}
            <div className="ce-buttons">
              <Button variant="secondary" disabled={!ids.every(Boolean)} onClick={()=>update({ids:[...ids].reverse()})}>Inverser</Button>
              <Button variant="secondary" onClick={()=>update({ids:[null,null],period:'auto',currency:'native'})}>Repartir de zéro</Button>
            </div>
          </>}
          <div className="ce-buttons" role="group" aria-label="Devise de présentation">
            {['native','EUR','USD'].map((key,i)=>toggle(['Automatique','Euros (EUR)','Dollars (USD)'][i],currency===key,()=>changeCurrency(key),!model.periods?.length))}
          </div>
          {!!model.periods?.length && <div>Période commune
            <div className="ce-buttons" role="group" aria-label="Période commune">
              {['auto',...model.periods.slice(1),'off'].map(key =>
                <Button key={key} data-period={key} variant={period===key?'primary':'secondary'}
                  aria-pressed={period===key} onClick={()=>update({period:key})}>
                  {key==='auto'?'Dernière année · '+model.periods[0]+' en '+model.currency:key==='off'?'Sans rendement':key}
                </Button>)}
            </div>
          </div>}
          {model.reason && <p>{model.reason} Seules les caractéristiques vérifiées sont comparées.</p>}
          <div className="ce-buttons">
            {toggle('Court',version==='short',()=>update({version:'short'}))}
            {toggle('Détaillé',version==='long',()=>update({version:'long'}))}
          </div>
          <Button disabled={!!model.error} onClick={()=>{if (ready?.error) retry(x=>x+1);setView('preview')}}>🔄 Générer</Button>
          {message && <p role="alert">{message}</p>}
          {model.funds && <Sources model={model}/>}
        </div>
      </div>
      <div className="tool-preview">
        {message ? <p role="alert">{message}</p> : <div className="ce-panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-950">Comparatif ETF</span>
            <strong>{model.length} caractères pondérés sur X · {model.length>280?'format long':'format court'}</strong>
          </div>
          <pre>{model.text}</pre>
        </div>}
      </div>
    </ToolWorkspace>
  </div>
}
export default function App(props) {
  const { search } = useLocation()
  return <Studio key={search} search={search} {...props}/>
}
