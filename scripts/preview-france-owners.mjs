// Hors navigation, catalogue et sélection automatique.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
import {
  generate,
  sources,
  topics,
  angles,
} from '../src/pages/france-cartes/lib.js'
import { palettes } from '../src/pages/france-cartes/image.js'
const [, , input, out] = process.argv
const owners = JSON.parse(await readFile(input, 'utf8'))
assert(!Object.hasOwn(topics, 'owners'))
await mkdir(out, { recursive: true })
const models = Object.keys(angles).map((angle) => {
  const m = generate('owners', 200000, Date.now(), angle, '91', {
    ...sources,
    owners,
  })
  assert(!m.error && m.count === 100 && m.tweet.endsWith(m.credits))
  return [angle, m]
})
const image = await readFile(
  new URL('../src/pages/france-cartes/image.js', import.meta.url),
  'utf8',
)
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({
    executablePath:
      engine === chromium
        ? process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        : undefined,
  })
  try {
    for (const width of [1400, 360, 375, 430]) {
      const page = await browser.newPage({
        viewport: { width, height: 880 },
        permissions:
          engine === chromium ? ['clipboard-read', 'clipboard-write'] : [],
      })
      await page.route('http://localhost/**', (r) =>
        r.fulfill({
          contentType: 'text/html',
          body: '<meta charset="utf-8"><style>canvas,textarea{width:100%;box-sizing:border-box}</style><textarea></textarea>',
        }),
      )
      await page.goto('http://localhost/')
      await page.addScriptTag({ content: image.replaceAll('export ', '') })
      for (const [angle, model] of models) {
        const t = page.locator('textarea')
        await t.fill(model.tweet)
        assert.equal(await t.inputValue(), model.tweet)
        if (engine === chromium) {
          await t.evaluate((e) => navigator.clipboard.writeText(e.value))
          assert.equal(
            await page.evaluate(() => navigator.clipboard.readText()),
            model.tweet,
          )
        }
        const dest = out + '/owners-' + angle + '.txt'
        if (width === 1400 && engine === chromium)
          await writeFile(dest, model.tweet)
        assert.equal(await readFile(dest, 'utf8'), model.tweet)
      }
      for (const palette of Object.keys(palettes)) {
        const png = await page.evaluate(
          ([m, p]) => {
            document.querySelector('canvas')?.remove()
            const canvas = window.draw(m, p)
            document.body.append(canvas)
            if (
              canvas.width !== 1080 ||
              canvas.height !== 1350 ||
              document.documentElement.scrollWidth > innerWidth
            )
              throw Error('Format')
            return canvas.toDataURL().split(',')[1]
          },
          [JSON.parse(JSON.stringify(models[0][1])), palette],
        )
        if (width === 1400 && engine === chromium)
          await writeFile(
            out + '/owners' + palette + '.png',
            Buffer.from(png, 'base64'),
          )
      }
      console.log(engine.name(), width, '3 images et 3 textes OK')
      await page.close()
    }
  } finally {
    await browser.close()
  }
}
