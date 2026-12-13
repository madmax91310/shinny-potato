import { useMemo } from 'react'
import Workspace from '../../Workspace.jsx'
import engine from '../../engines/comparatif.js'
import { renderFormatImage, downloadFormatImage } from '../../format-images.js'
import { downloadPublicationBlob } from '../../../../design-system/downloadBlob.js'
import { sample } from './sample.js'
import { draw } from './draw.js'

function reviewRuntime(variant) {
  const read = item => sample(item, variant)
  return {
    ui: {},
    engine: {
      ...engine,
      getPerformanceCurrencies: item => read(item) ? [] : engine.getPerformanceCurrencies(item),
      buildTweetText: (item, args) => read(item)?.tweet ?? engine.buildTweetText(item, args),
    },
    images: {
      render(item) {
        const card = read(item)
        return card ? draw(card, variant) : renderFormatImage(item)
      },
      async download(item) {
        const card = read(item)
        if (!card) return downloadFormatImage(item)
        const canvas = await draw(card, variant)
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
        if (!blob) throw new Error('PNG indisponible')
        downloadPublicationBlob(blob, item.themeId + '-' + variant + '.png')
      },
    },
  }
}

export default function Review({ variant, ...props }) {
  const runtime = useMemo(() => reviewRuntime(variant), [variant])
  return <>
    <p className="p-3 text-center">Étude {variant} du 13 décembre 2026 · exemples à devise fixe. Les autres sujets gardent leur format habituel.</p>
    <Workspace {...props} initialFormat="comparatif-etf" runtime={runtime} />
  </>
}
