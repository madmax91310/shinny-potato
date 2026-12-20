import useCopyRequest from '../../design-system/useCopyRequest.js'
import { publicationBasis, changedFields } from './review.js'
import { newSubscriberProfile, subscriberId, subscriberSignature, saveSubscriberProfile } from './subscriber-profiles.js'
import { validManualIdentity } from './placements.js'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useSelectedRecords } from '../../lib/use-selected-records.js'
import { exposureRecords } from './records.js'
import PageHeader from '../../design-system/PageHeader'
import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import Button from '../../design-system/Button'
import { copyPublicationText } from '../../design-system/publicationActions.js'
import { ALL_PROFILES, ASSETS } from './data.js'
import { buildTweetText, pickUnseenProfile } from './lib.js'
import { profilePositionLimit, MAX_EXPOSURE_POSITIONS, prepareProfile, analyzeProfile, PROFILE_SCOPES, references, euro, pct } from './engine.js'
import { filterProfiles, profileSelection, migrateProfile, preserveLocalRecord, readSavedState, restoreSavedProfile, validDraftProfile } from './management.js'
import { readUsageHistory, saveUsageHistory, usageDate, USED_KEY } from './usage-history.js'
import ProfilePublication from '../../design-system/ProfilePublication.jsx'
import { publicationLabel } from '../../lib/publication-date.js'
import AllocationEditor from './AllocationEditor.jsx'
import { confirmLines } from './allocation-lines.js'
import ImageExport from './ImageExport.jsx'
import ImageOptions from './ImageOptions.jsx'
import Portfolios from './Portfolios.jsx'
import { useImageExport } from './useImageExport.js'
const Analytics = lazy(() => import('./Analytics.jsx'))
const SubscriberProfiles = lazy(() => import('./SubscriberProfiles.jsx'))
const profiles=ALL_PROFILES.map(prepareProfile)
const draftKey='el-dca-draft-v1'
function initialDraft(){
 let raw=null
 try {
  raw=localStorage.getItem(draftKey)
  if(!raw)return {profile:profiles[0],draft:buildTweetText(profiles[0]),field:'all'}
  const saved=JSON.parse(raw),p=migrateProfile(saved?.profile)
  if(!p||typeof p.id!=='string'||typeof p.name!=='string'||p.name.length>45||!PROFILE_SCOPES.includes(p.scope)||!Array.isArray(p.lines)||p.lines.length>MAX_EXPOSURE_POSITIONS||!p.lines.every(l=>l&&(Object.hasOwn(ASSETS,l.asset)||validManualIdentity(l))&&typeof l.label==='string'&&l.label.length<=250&&(l.weight===null||Number.isFinite(l.weight))&&(p.imageOnly&&l.amount===undefined||l.amount===null||Number.isFinite(l.amount)))||typeof saved.draft!=='string')throw Error()
  return {...saved,profile:{...p,approved:false,lines:confirmLines(p.lines.map(l=>({...l,weight:l.weight===null?NaN:l.weight,amount:p.imageOnly&&!Number.isFinite(l.amount)?0:l.amount===null?NaN:l.amount})))},field:['all','both','countries','sectors','overlap'].includes(saved.field)?saved.field:'all'}
 }catch{return {profile:profiles[0],draft:buildTweetText(profiles[0]),field:'all',damagedDraft:raw,error:'L’ancien brouillon est illisible. Il est conservé sur cet appareil.'}}
}
export default function DcaApp({subscriberMode=false,onShowSaved}){
 const [initial]=useState(initialDraft)
 const [subscriberSession,setSubscriberSession]=useState(()=>initial.subscriberSession&&typeof initial.subscriberSession.id==='string'&&typeof initial.subscriberSession.source==='string'&&typeof initial.subscriberSession.baseline==='string'?initial.subscriberSession:null)
 const [profile,setProfile]=useState(initial.profile),[draft,setDraft]=useState(initial.draft),[field,setField]=useState(initial.field)
 const [libraryProfileOpen,setLibraryProfileOpen]=useState(false),[saveFeedback,setSaveFeedback]=useState('')
 const [feedback,setFeedback]=useState(''),[showAnalysis,setShowAnalysis]=useState(false),[portfolioReset,setPortfolioReset]=useState(0)
 const [baseline,setBaseline]=useState(null),[draftError,setDraftError]=useState(initial.error)
 const draftEdited=useRef(initial.draftEdited || initial.draft!==buildTweetText(initial.profile)),archivedDraft=useRef(false)
 const [reviewed,setReviewed]=useState(initial.reviewed??null)
 const basis=publicationBasis(profile)
 const changes=draftEdited.current && draft!==buildTweetText(profile)?changedFields(basis,reviewed):[]
 const [expanded,setExpanded]=useState(true)
 const preview=useRef(null),composer=useRef(null)
 function jump(ref){ref.current?.focus({preventScroll:true});ref.current?.scrollIntoView({block:'start'})}
 const [filters,setFilters]=useState({selection:profileSelection(initial.profile),budget:'',lines:'',kind:'',unused:false})
 const [usage,setUsage]=useState(()=>readUsageHistory())
 const used=usage.ids
 const publishedDate=usageDate(usage.entries.find(entry=>entry.id===profile.id))
 useEffect(()=>{const changed=e=>{if(e.key===USED_KEY||e.key===null)setUsage(readUsageHistory())};window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed)},[])
 const seen=useRef(new Set([profile.id])),preparedPicker=useRef(null)
 useEffect(()=>{
  try{
   if(initial.error&&!archivedDraft.current){
    if(initial.damagedDraft===null||localStorage.getItem(draftKey)!==initial.damagedDraft)throw Error('Brouillon inaccessible ou modifié ailleurs')
    preserveLocalRecord(localStorage,draftKey,initial.damagedDraft);archivedDraft.current=true
   }
   localStorage.setItem(draftKey,JSON.stringify({profile,draft,field,draftEdited:draftEdited.current,reviewed:draftEdited.current?reviewed:null,subscriberSession}))
   if(initial.error)setDraftError('L’ancien brouillon est conservé à part. Le nouveau brouillon est enregistré automatiquement.')
  }catch{setFeedback('Le brouillon ne peut pas être enregistré sur cet appareil.')}
 },[profile,draft,field,initial.error,initial.damagedDraft,subscriberSession,reviewed])
 const records=useSelectedRecords(profile.lines.map(line=>line.asset),exposureRecords)
 const a=analyzeProfile(profile)
 const total=profile.lines.reduce((sum,line)=>sum+(Number.isFinite(line.weight)?line.weight:0),0)
 const totalHint=total<100?`Il manque ${pct(100-total)} dans l’allocation.`:`${pct(total-100)} en trop dans l’allocation.`
 const reason=!records.ready?(records.error?'Les expositions n’ont pas pu être chargées.':'Chargement des expositions…'):a.errors.map(error=>error.includes('totaliser 100')?totalHint:error).join(' ')
 const image=useImageExport(profile,field,!reason)
 const {retry}=image
 const refreshImage=useCallback(()=>{setProfile(current=>({...current,approved:false}));retry()},[retry])
 const filtered=filterProfiles(profiles,filters,used)
 const setFilter=(key,value)=>setFilters({...filters,[key]:value})
 function update(next){setSaveFeedback('');setProfile({...next,approved:false});if(!draftEdited.current){const text=buildTweetText(next);if(text)setDraft(text)}setFeedback('')}
 function edit(patch){update({...profile,...patch})}
 function editImage(patch){setProfile(current=>({...current,...patch,approved:false}))}
 function changeImageField(next){setField(next);editImage({})}
 function select(next){if(!next)return;setSubscriberSession(null);setPortfolioReset(n=>n+1);if(preparedPicker.current)preparedPicker.current.open=false;draftEdited.current=false;update(structuredClone(next));seen.current.add(next.id)}
 function changeSelection(selection){
  const nextFilters={...filters,selection}
  setFilters(nextFilters)
  const next=filterProfiles(profiles,nextFilters,used)[0]
  if(next)select(next)
 }
 function participate(){if(profile.mode!=='participant')setSubscriberSession(null);edit({id:profile.mode==='participant'?profile.id:newSubscriberProfile().id,mode:'participant',imageOnly:false})}
 function markPublished(id,published,date){
  const next=saveUsageHistory(usage,id,published,date)
  setUsage(next);return !next.error
 }
 function loadPortfolio(item){
  setLibraryProfileOpen(true);setReviewed(null);setFeedback('');setExpanded(true)
  draftEdited.current=item.draft!==buildTweetText(item.profile)
  setFilters(current=>({...current,selection:profileSelection(item.profile)}))
  const restored=restoreSavedProfile(item.profile)
  const next={...restored,lines:confirmLines(restored.lines)}
  if(next.mode==='participant'&&!next.imageOnly)next.id=subscriberId(item)
  setProfile(next);setDraft(item.draft);setField(item.field)
  let stored=null
  try{stored=readSavedState(localStorage).items.find(record=>record.id===item.id)}catch{/* Keep an imported draft usable when local saves cannot be read. */}
  setSubscriberSession(!next.imageOnly&&stored?{id:item.id,source:JSON.stringify(stored),baseline:subscriberSignature({profile:next,draft:item.draft,field:item.field})}:null)
 }
 function createSubscriber(){
  setExpanded(true);setProfile(newSubscriberProfile());setDraft('');setField('all');setSubscriberSession(null);setBaseline(null);setPortfolioReset(n=>n+1);draftEdited.current=false
 }
 function subscriberSaved(item){
  setProfile(current=>({...current,id:item.profile.id}))
  setSubscriberSession({id:item.id,source:JSON.stringify(item),baseline:subscriberSignature(item)})
 }
 const subscriberDirty=profile.mode==='participant'&&!profile.imageOnly&&!!(profile.name.trim()||profile.lines.length||draft.trim())&&(!subscriberSession||subscriberSession.baseline!==subscriberSignature({profile,draft,field}))
 const showComposer=!subscriberMode||profile.mode==='participant'||libraryProfileOpen
 function saveProfile(){
  try{
   const record=saveSubscriberProfile(localStorage,{profile,draft,field},subscriberSession)
   subscriberSaved(record);setSaveFeedback('Profil sauvegardé. Retrouve-le dans « Profils sauvegardés ».')
  }catch(error){setSaveFeedback(error.message||'Sauvegarde impossible. Ton profil reste ouvert.')}
 }
 const beginCopy=useCopyRequest(profile,draft)
 async function copy(){
  if(changes.length||a.errors.length)return
  const signal=beginCopy()
  try{await copyPublicationText(draft,signal);if(!signal.aborted)setFeedback('Texte copié.')}
  catch{if(!signal.aborted)setFeedback('Copie impossible. Sélectionne le texte.')}}
 return <div className="dca-profiles-scope dca-simple">
 <PageHeader title={subscriberMode?"Profils sauvegardés":"Le DCA d’un abonné"} subtitle={subscriberMode?"Enregistre les profils reçus et retrouve-les pour préparer leur publication.":"Choisis un profil ou saisis une participation, puis récupère le texte et l’image."}/>
 {draftError&&<p role="alert">{draftError}</p>}
 {usage.error&&<p role="alert">{usage.error}</p>}
 {subscriberMode&&<Suspense fallback={<p role="status">Chargement des profils enregistrés…</p>}><SubscriberProfiles profile={profile} draft={draft} field={field} session={subscriberSession} dirty={subscriberDirty} onNew={createSubscriber} onOpen={loadPortfolio} onSaved={subscriberSaved} onRemoved={id=>{if(subscriberSession?.id===id)setSubscriberSession(null)}} usage={usage} onPublish={markPublished}/></Suspense>}
 {showComposer&&<><div className="dca-simple-grid">
  <section className="dca-simple-card" id="dca-compose" ref={composer} tabIndex={-1} aria-label="Composer le DCA">
   {!subscriberMode&&profile.mode==='participant'&&!profile.imageOnly&&<div className="dca-profile-save" role="group" aria-label="Sauvegarder le profil DCA">
    <div className="dca-buttons"><Button disabled={!validDraftProfile(profile)} onClick={saveProfile}>{subscriberSession?'Mettre à jour le profil':'Sauvegarder le profil'}</Button><Button variant="secondary" onClick={onShowSaved}>Voir mes profils sauvegardés</Button></div>
    <p className="dca-note">Même incomplet, ton profil peut être sauvegardé dans ce navigateur, sur cet appareil.</p>
    {saveFeedback&&<p role="status" aria-live="polite">{saveFeedback}</p>}
   </div>}
   {!subscriberMode&&<div className="dca-mode"><button aria-pressed={profile.mode==='prepared'} onClick={()=>{const next=filterProfiles(profiles,filters,used)[0];if(next)select(next);else setFeedback('Aucun profil ne correspond dans cette sélection. Modifie les filtres.')}}>Profils préparés</button><button aria-pressed={profile.mode==='participant'} onClick={participate}>Créer une participation</button></div>}
   {profile.mode==='prepared'&&<label>Sélection de profils<ChoicePicker aria-label="Sélection de profils" value={filters.selection} onChange={e=>changeSelection(e.target.value)}><option value="classic">Profils classiques</option><option value="controversial">Profils polémiques</option><option value="flows">Versements décalés</option></ChoicePicker></label>}
   {profile.mode==='prepared'&&!filtered.length&&<p role="status">Aucun résultat dans cette sélection avec les filtres actuels. Le profil de {profile.name} reste ouvert ; modifie les filtres pour choisir un autre profil.</p>}
   {profile.mode==='prepared'&&<details ref={preparedPicker} className="dca-prepared"><summary>Choisir un profil préparé · {profile.name}</summary>
 <details className="dca-filters"><summary>Filtrer les profils · {filtered.length} résultat{filtered.length>1?'s':''}</summary>
 <div className="dca-fields"><label>Budget mensuel<ChoicePicker aria-label="Budget mensuel" value={filters.budget} onChange={e=>setFilter('budget',e.target.value)}><option value="">Tous les budgets</option><option value="small">Jusqu’à 200 €</option><option value="medium">Plus de 200 à 500 €</option><option value="large">Plus de 500 à 1 000 €</option><option value="high">Plus de 1 000 €</option></ChoicePicker></label>
 <label>Nombre de placements<ChoicePicker aria-label="Nombre de placements" value={filters.lines} onChange={e=>setFilter('lines',e.target.value)}><option value="">Tous</option>{[2,3,4,5].map(n=><option key={n} value={n}>{n} placements</option>)}</ChoicePicker></label>
 <label>Contient au moins<ChoicePicker aria-label="Contient au moins" value={filters.kind} onChange={e=>setFilter('kind',e.target.value)}><option value="">Tous les types</option><option value="thematic">Un ETF sectoriel ou thématique</option><option value="equity">Une action en direct</option><option value="crypto">Une crypto en direct</option><option value="etp">Un ETP crypto</option><option value="savings">Un placement d’épargne</option><option value="metal">Un métal précieux</option></ChoicePicker></label></div>
 <label><input type="checkbox" checked={filters.unused} onChange={e=>setFilter('unused',e.target.checked)}/>Afficher les profils non publiés</label>
 <button className="dca-remove" onClick={()=>setFilters({selection:filters.selection,budget:'',lines:'',kind:'',unused:false})}>Effacer les filtres</button></details>
 {filtered.length?<ChoicePicker key={filters.selection} aria-label="Choisir un profil DCA" value={profile.id} onChange={e=>select(filtered.find(p=>p.id===e.target.value))}>{filtered.map(p=><option key={p.id} value={p.id}>{p.name} · {p.monthly} €/mois{used.includes(p.id)?` · ${publicationLabel(usageDate(usage.entries.find(entry=>entry.id===p.id)))}`:' · Non publié'}</option>)}</ChoicePicker>:<p role="status">Aucun profil ne correspond à ces filtres dans cette sélection. Modifie les filtres ou change de sélection.</p>}
 <div className="dca-buttons"><Button variant="secondary" disabled={!filtered.some(p=>p.id!==profile.id)} onClick={()=>select(pickUnseenProfile(filtered,profile.id,seen.current))}>Autre profil aléatoire</Button></div>
 {!filtered.some(p=>p.id===profile.id)&&<p className="dca-note">Le profil affiché reste ouvert, mais ne fait pas partie des résultats filtrés.</p>}
   </details>}
   <ProfilePublication key={profile.id} lockName={USED_KEY} disabled={!usage.readable} published={used.includes(profile.id)} date={publishedDate} onSave={(published,date)=>markPublished(profile.id,published,date)}/>
   <div className="dca-buttons dca-jump">
    <Button onClick={()=>jump(preview)}>Voir l’image et le texte</Button>
    <Button variant="secondary" aria-expanded={expanded} aria-controls="dca-editor" onClick={()=>setExpanded(!expanded)}>{expanded?'Replier la saisie':'Modifier le profil'}</Button>
   </div>
   <div id="dca-editor" className={expanded?'':'dca-collapsed'}>
   <label>Pseudonyme<input maxLength={45} value={profile.name} onChange={e=>edit({name:e.target.value})}/></label>
   <details><summary>Présentation facultative</summary><div className="dca-fields">
    <label>Âge<input type="number" min="18" max="100" value={profile.age||''} onChange={e=>edit({age:Math.min(100,Math.max(0,Number(e.target.value)))})}/></label>
    <label>Activité<input maxLength={70} value={profile.job||''} onChange={e=>edit({job:e.target.value})}/></label>
    <label>Localisation générale<input maxLength={60} value={profile.location||''} onChange={e=>edit({location:e.target.value})}/></label>
    <label>Revenu net mensuel (facultatif)<input type="number" min="0" value={profile.income||''} onChange={e=>edit({income:Math.max(0,Number(e.target.value))})}/></label>
   </div></details>
   <AllocationEditor maxPositions={MAX_EXPOSURE_POSITIONS} ordered lines={profile.lines} onChange={lines=>edit({lines,...(lines.length>8?{multiImage:true}:{})})} dca={!profile.imageOnly}/>
   {!profile.imageOnly&&<p className="dca-note">Versements : {euro(profile.lines.reduce((s,l)=>s+(Number.isFinite(l.amount)?l.amount:0),0))} / mois</p>}
   <ImageOptions multiImage={profile.multiImage===true} onMultiImageChange={multiImage=>edit({multiImage})} field={field} onFieldChange={changeImageField} limit={profile.exposureLimit||4} onLimitChange={exposureLimit=>editImage({exposureLimit})} showCompanies={profile.showCompanies===true} onCompaniesChange={showCompanies=>editImage({showCompanies})}/>
   <details><summary>Détails du portefeuille</summary>
    <label>Périmètre<ChoicePicker aria-label="Périmètre du portefeuille" value={profile.scope} onChange={e=>edit({scope:e.target.value})}>{PROFILE_SCOPES.map(s=><option key={s} value={s}>{s}</option>)}</ChoicePicker></label>
    <label><input type="checkbox" checked={!!profile.imageOnly} onChange={e=>{edit({imageOnly:e.target.checked});if(e.target.checked)setField('all')}}/>Répartition uniquement — sans nom ni montants</label>
    {profile.scope==='PEA'&&profile.lines.some(l=>references[l.asset]?.pea!==true)&&<p className="dca-note">L’éligibilité PEA de certains supports n’est pas établie. Vérifie le périmètre choisi.</p>}
   </details>
   </div>
   {!subscriberMode&&<Portfolios resetSignal={portfolioReset} profile={profile} draft={draft} field={field} onLoad={loadPortfolio} activeRecordId={subscriberSession?.id} onSaved={item=>{if(item.profile.mode==='participant'&&!item.profile.imageOnly)subscriberSaved(item)}} onRemoved={id=>{if(subscriberSession?.id===id)setSubscriberSession(null)}}/>}
  </section>
  <div className="dca-publication-column" ref={preview} tabIndex={-1}>
   <div className="dca-buttons dca-jump"><Button variant="secondary" onClick={()=>{setExpanded(true);jump(composer)}}>Retour à la saisie</Button></div>
   <ImageExport image={image} reason={reason} filename={`dca-${profile.id}.png`} alt={profile.imageOnly?'Expositions du portefeuille':`Portefeuille et versements de ${profile.name}`}>
    {records.error&&<button className="dca-secondary" onClick={records.retry}>Réessayer les données</button>}
   </ImageExport>
   <section className="dca-simple-card dca-text-card">
    <label htmlFor="dca-draft">Texte à relire</label><textarea id="dca-draft" value={draft} onChange={e=>{if(!draftEdited.current)setReviewed(basis);draftEdited.current=e.target.value!==buildTweetText(profile);setFeedback('');setDraft(e.target.value);setProfile({...profile,approved:false})}}/>
    {changes.length>0&&<div className="dca-review" role="alert">
     <p>Ton texte est conservé. À vérifier avant copie : {changes.join(', ')}.</p>
     <Button variant="secondary" disabled={!!a.errors.length||!draft.trim()} onClick={()=>{setReviewed(basis);setFeedback('Relecture confirmée.')}}>J’ai vérifié le texte</Button>
    </div>}
    <div className="dca-buttons"><Button onClick={copy} disabled={!!changes.length||!!a.errors.length||!draft.trim()||profile.lines.length>profilePositionLimit(profile)}>Copier le texte</Button><Button variant="secondary" disabled={profile.lines.length>profilePositionLimit(profile)} onClick={()=>{draftEdited.current=false;setDraft(buildTweetText(profile));setProfile({...profile,approved:false})}}>Rétablir le texte</Button></div>
    {profile.mode==='participant'&&<label className="dca-consent"><input type="checkbox" disabled={!!a.errors.length||!!changes.length} checked={!!profile.approved} onChange={e=>setProfile({...profile,approved:e.target.checked})}/>La personne a validé le texte, le visuel et les informations à publier.</label>}
    {profile.mode==='participant'&&!profile.approved&&<p className="dca-note">Brouillon à faire valider avant publication. Le téléchargement reste disponible.</p>}
    <p role="status" aria-live="polite">{feedback}</p>
   </section>
  </div>
 </div>
 {!a.errors.length&&<details className="dca-analysis-drawer" onToggle={e=>setShowAnalysis(e.currentTarget.open)}><summary>Voir l’analyse détaillée</summary>{showAnalysis&&<Suspense fallback={<p role="status">Chargement de l’analyse…</p>}><Analytics profile={profile} analysis={a} baseline={baseline} onBaselineChange={setBaseline} onHoldingsChange={refreshImage} onViewChange={analysisView=>editImage({analysisView})}/></Suspense>}</details>}
 </>}
 </div>
}
