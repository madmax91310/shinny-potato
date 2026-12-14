// Grille hors ligne pour une notice structurée déjà transcrite et vérifiée.
// Aucune collecte ni déduction d'une suppression à partir d'une liste de cotations.
const date=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
function isin(s){
  if(!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s))return false
  const digits=Array.from(s,c=>parseInt(c,36)).join('')
  return [...digits].reverse().reduce((n,c,i)=>{
    const v=Number(c)*(1+i%2)
    return n+v-(v>9?9:0)
  },0)%10===0
}
export function notice(product,n){
  if(!['fee','merger','liquidation','benchmark','pea','delisting'].includes(n?.kind))return 'technique'
  if(!isin(n.isin)||['isin','share','currency','market'].some(k=>!n[k]||product?.[k]!==n[k])||
    !date(n.announced)||!date(n.effective)||n.announced>n.effective||!n.proofVerified)return 'à vérifier'
  if(n.kind==='delisting')return 'radiation locale'
  if(n.kind==='liquidation'&&n.scope!=='fund')return 'à vérifier'
  if(n.kind==='merger'&&(!isin(n.destination)||n.destination===n.isin))return 'à vérifier'
  if(['fee','pea','benchmark'].includes(n.kind)){
    const valid=v=>n.kind==='pea'?typeof v==='boolean':n.kind==='fee'?Number.isFinite(v)&&v>=0:typeof v==='string'&&v.trim().length>0
    if(!valid(n.before)||!valid(n.after)||n.kind==='fee'&&n.unit!=='bps/year')return 'à vérifier'
    if(n.before===n.after)return 'technique'
  }
  return 'candidat'
}
