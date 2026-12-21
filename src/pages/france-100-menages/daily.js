import { containsSource } from './publication.js'
import { catalog, edition, needsReview } from './edition.js'
import { renderPortrait } from './portrait.js'

export async function draft({ params, pick, requested }) {
  if (params.get('mode') === 'position') {
    const { examples, select, calculate } = await import('./position/model.js')
    const { poster } = await import('./position/poster.js')
    await import('./position/position.css')
    await document.fonts.load('800 48px PositionInter')
    const { orderedExamples, read } = await import('./position/rotation.js')
    const options = orderedExamples(read())
    const example = requested || pick(options)
    const form = examples[example]
    if (!form) throw Error('Aucun exemple à jour.')
    const result = calculate(select(form.id, form.period, form.group), {
      adults: '1',
      children: '0',
      example,
      ...form,
    })
    if (!result || result.source.warning) throw Error('Exemple à vérifier.')
    return {
      choice: example,
      options: options.map((k) => [k, examples[k].name]),
      text: result.tweet,
      images: [poster(result)],
      note: 'Exemple de l’outil · ' + form.name,
    }
  }
  if (params.get('sujet') === 'P64' && params.get('mode') === 'revenu') {
    const { topics, prepare } = await import('./revenu/model.js')
    const { render } = await import('./revenu/image.js')
    const { read, candidatesFor } = await import('./revenu/rotation.js')
    const options = candidatesFor(read()).map((x) => x.key)
    const id = requested || pick(options)
    if (!options.includes(id)) throw Error('Repères de revenu à vérifier.')
    const model = prepare(id, topics[id][1])
    const image = await render(model)
    if (image.degraded) throw Error('Photo ou police indisponible.')
    return { choice: id, options: options.map((k) => [k, topics[k][0]]), text: model.tweet, images: [image.url] }
  }
  const item = pick([...catalog].sort((a, b) => Number(b.code === 'N01') - Number(a.code === 'N01')))
  const data = edition(item, item.years?.[0], item.years?.at(-1))
  const issue = needsReview(data)
  if (issue) throw Error(issue)
  if (containsSource(data.text)) throw Error('Source à vérifier dans le texte.')
  return { text: data.text, images: [renderPortrait(data)], link: '/france-100-menages?sujet=' + item.code }
}
