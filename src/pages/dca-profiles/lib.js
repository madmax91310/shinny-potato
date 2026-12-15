import { validateProfile, prepareProfile, pct } from './engine.js'
import { ALL_PROFILES, ASSETS } from './data.js'
import { questions } from './questions.js'

// Preserve custom names while disambiguating historic labels on confirmed ETPs.
export function publicLabel(line) {
  if (line.asset==='btc' && line.label==='Bitcoin' || line.asset==='eth' && line.label==='Ethereum') return ASSETS[line.asset][1]
  return line.label
}

function closingQuestion(profile,ending) {
  const source = profile.mode==='prepared' && ALL_PROFILES.find(p=>p.id===profile.id)
  if (source && source.name===profile.name && source.age===profile.age && source.lines.length===profile.lines.length && source.lines.every((line,i)=>{
    const current=profile.lines[i]
    return current.asset===line.asset && current.amount===line.amount && current.weight===source.holdings[i]
  })) return source.question || questions[source.id]
  return `Que pensez-vous du DCA ${ending} ?`
}

// Sort copies at publication time so manual editor rows keep their identity and focus.
export const sortHoldings = lines => lines.filter(line => line.weight > 0).sort((a,b) => b.weight-a.weight)
export const sortContributions = lines => lines.filter(line => line.amount > 0).sort((a,b) => b.amount-a.amount)
export const compactEuro = n => `${n.toLocaleString('fr-FR', {maximumFractionDigits:2})} €`
export function incomeLabel(profile) {
  if (/retrait/i.test(profile.job || '')) return 'Retraite'
  return profile.variable || /libéral|libérale|à son compte|indépendant|gérant|associé|entrepreneur/i.test(profile.job || '') ? 'Revenu moyen' : 'Salaire'
}
export function buildTweetText(input) {
  const profile = input.lines.every(l => Number.isFinite(l.weight)) ? input : prepareProfile(input)
  const a = {errors:validateProfile(profile),monthly:profile.imageOnly?0:profile.lines.reduce((sum,line)=>sum+line.amount,0)}
  if (a.errors.length) return ''
  const intro = `${profile.emoji || '👤'} ${[profile.name,profile.age && `${profile.age} ans`,profile.job].filter(Boolean).join(', ')}`
  const income = profile.income ? `💸 ${incomeLabel(profile)} : ${compactEuro(profile.income)}/mois` : ''
  const held = sortHoldings(profile.lines).map(l=>`${l.emoji || '•'} ${pct(l.weight)} ${publicLabel(l)}`).join('\n')
  if(profile.imageOnly)return `📊 Voilà la répartition de ce portefeuille :\n\n${held}\n\nPas un conseil financier`
  const paused = sortHoldings(profile.lines).filter(line=>line.amount===0)
  const flows = sortContributions(profile.lines).map(l=>`→ ${compactEuro(l.amount)} sur ${publicLabel(l)}`).join('\n')
  const ending = /^(?:[aàâäeéèêëiîïoôöuùûüyœ]|h(?:ugo|élène)(?:\s|$))/i.test(profile.name) ? `d’${profile.name}` : `de ${profile.name}`
  const scope = profile.scope && profile.scope!=='Portefeuille investi' ? ` (${profile.scope})` : ''
  const opening = a.monthly
    ? '📅 Si vous investissez chaque mois, comparez la répartition des versements et celle du portefeuille 👇'
    : '🔎 Si vous avez suspendu vos versements, regardez comment cette épargne est répartie 👇'
  return `${opening}\n\n${[intro,income,`📊 DCA de ${compactEuro(a.monthly)} par mois`].filter(Boolean).join('\n')}\n\n💼 Son portefeuille${scope} :\n\n${held}\n\n${a.monthly?'Chaque mois, les versements sont répartis ainsi :':'Aucun versement mensuel prévu.'}${flows?'\n'+flows:''}${paused.length && a.monthly ? '\n\nSans nouveau versement ce mois-ci : '+paused.map(publicLabel).join(', ')+'.' : ''}\n\n${closingQuestion(profile,ending)} 👇\n\nPas un conseil financier`
}
export function pickUnseenProfile(profiles, currentId, seen, random = Math.random) {
  let pool = profiles.filter(profile => profile.id !== currentId && !seen.has(profile.id))
  if (!pool.length) {
    seen.clear()
    seen.add(currentId)
    pool = profiles.filter(profile => profile.id !== currentId)
  }
  return pool[Math.floor(random() * pool.length)]
}
