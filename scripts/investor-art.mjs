import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// Keep issuer artwork out of the application bundle. Serve the same individual
// content-addressed PNGs in development and in the published site.
export function issuerImages() {
  const images = new Map()
  for (const prefix of '0123456789abcdef') {
    const source = new URL('./investor-art/' + prefix + '.json', import.meta.url)
    for (const [key, data] of Object.entries(JSON.parse(readFileSync(source, 'utf8')))) {
      const bytes = Buffer.from(data, 'base64')
      if (key !== createHash('sha256').update(bytes).digest('hex').slice(0, 16) || key[0] !== prefix)
        throw new Error('Logo invalide ' + key)
      images.set('asset-art/investor-d4/' + key + '.png', bytes)
    }
  }
  return images
}

export function investorArt(base) {
  const images = issuerImages()
  return {
    name: 'investor-issuer-images',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0]
        const data = path.startsWith(base) && images.get(path.slice(base.length))
        if (!data) return next()
        res.setHeader('Content-Type', 'image/png')
        res.end(data)
      })
    },
    generateBundle() {
      for (const [fileName, source] of images)
        this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
