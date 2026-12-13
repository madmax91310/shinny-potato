// Documents fournis, jamais une mesure de découverte. Le classifieur ne lit
// que la provenance, la date et le fragment factuel, sans corrigé.
import {createHash} from 'node:crypto'
import {qualify,emptyState} from '../radar-lot2/qualifier.mjs'
import {selection} from '../../src/pages/editorial-radar/selection.js'
export function interpret(host,text){
  if(host==='www.ecb.europa.eu'){
    if(/^(lower|raise) the (three key ECB interest rates|deposit facility rate)/.test(text))
      return ['BCE','Taux directeurs',text.startsWith('lower')?'Baisse':'Hausse','Le coût de refinancement évolue, sans baisse ou hausse mécanique des prêts existants.',true]
    if(/keep .* rates unchanged/.test(text))return ['BCE','Taux directeurs','Statu quo','Pas de changement des taux.',false]
  }
  if(host==='www.banque-france.fr'){
    const rate=text.match(/^Le taux du livret A .*(\d,\d)%$/)
    if(rate)return ['Banque de France','Livret A','Taux à '+rate[1]+' %','La rémunération du livret change.',true]
  }
  if(host==='www.boursobank-group.com'){
    if(/suppression totale des frais bancaires de succession/i.test(text))
      return ['BoursoBank','Succession','Suppression des frais bancaires','La facture de règlement des successions diminue.',true]
    if(/épargne programmée en PEA/i.test(text))
      return ['BoursoBank','PEA','Investissement programmé','Les clients peuvent automatiser leurs versements investis.',true]
    if(/ETN|actions & ETF|BoursoVie/.test(text))
      return ['BoursoBank','Offre spécialisée',text,'Périmètre limité aux clients et instruments concernés.',false,true]
  }
}
export function assess({url,published,fragment}){
  const info=interpret(new URL(url).hostname,fragment)
  if(!info)return {decision:'À vérifier'}
  const [actor,product,change,impact,substantial,daily]=info
  const row=qualify(emptyState(),{actor,fact:[actor,product,published].join('/'),material:fragment,stage:'change',
    primary:true,france:true,published,detected:published,publicationDayOnly:true,url,
    extract:fragment,hash:createHash('sha256').update(fragment).digest('hex'),
    newFact:true,change,impact,substantial,audience:'Particuliers en France',
    costOfWaiting:substantial?'Décision à expliquer dès son annonce.':null,
    todayReason:daily?'Comparer la nouvelle offre.':null,angle:daily?change:null})
  const [card]=selection([row],published).cards
  return {actor,product,change,impact,decision:card?.level??row.decision}
}
