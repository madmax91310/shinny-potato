import { filterIdeas, ideaText } from './lib.js'
export function draft({ pick }) {
  return { text: ideaText(pick(filterIdeas().flatMap((group) => group.ideas))), textOnly: true, idea: true }
}
