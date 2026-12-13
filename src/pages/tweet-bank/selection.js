export const tools = {
  brokers:['Comparatif courtiers','comparatif-courtiers'], fund:['Présentation ETF','fiches-etf'],
  duel:['Comparatif ETF','comparatif-etf'], performance:['Qui a vraiment gagné ?', 'classements-performances'],
  simulation:['Et si tu avais investi ?', 'calculateur-investissement'], budget:['Le budget de…','le-budget-de'],
  dca:['Portefeuille & DCA','le-dca-de'], investor:['Investisseur connu','portefeuilles-investisseurs'],
  index:['Coulisses des indices','tweets-factsheets'], france:['La France en chiffres','france-100-menages'],
  sheet:['Fiches pratiques','fiches-pratiques'], insurance:['Présentations','presentations'],
  flows:['Flux ETF','flux-etf'], comparison:['Comparateur d’indices','comparateur-indices'],
  story:['Histoires de marchés','faits-marquants-marches'], grok:['Hey @Grok','hey-grok'],
  buying:['Pouvoir d’achat','pouvoir-achat'], annual:['Performance depuis','performance-depuis'],
  lexicon:['Fiche lexique','fiche-lexique'], past:['Il y a X ans','il-y-a-x-ans']
}
export const metrics={impressions:'Vues',replies:'Réponses reçues',likes:'J’aime',reposts:'Reposts',bookmarks:'Signets',engagement:'Taux d’engagement',score:'J’aime + reposts'}
export function metric(post,key='score') {
  if(key==='score') return post?.likes==null||post.reposts==null?null:post.likes+post.reposts
  if(key==='engagement'){
    if(!(post.impressions>0) || [post.likes,post.reposts,post.replies].some(x=>x==null)) return null
    return 100*(post.likes+post.reposts+post.replies)/post.impressions
  }
  return post[key] ?? null
}
// Coverage describes the output, not merely the instruments in a catalog.
export function covered(post) {
  return ['brokers','fund','duel'].includes(post.tool) || post.coverage==='full'
}
export function matchesView(post,view) {
  if(view==='winners') return post.winner===true
  if(view==='guides') return post.guide===true && !covered(post)
  return true
}
export function relevant(posts,filters) {
  return posts.filter(p=>matchesView(p,filters.view) &&
    (filters.state!=='selected' || p.winner || matchesView(p,'guides')) &&
    (filters.state!=='update' || p.update) &&
    (filters.state!=='confirm' || p.winner || p.guide) && (!filters.period || p.date.startsWith(filters.period)))
}
