import { defaults } from '../src/pages/france-cartes/extra.js'
import { choose } from './card-selection.mjs'
import { chromium, webkit } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { generate, topics, angles } from '../src/pages/france-cartes/lib.js'
import { palettes, labelColor } from '../src/pages/france-cartes/image.js'
const out = process.env.CARTES_RESULTS
if (out) await mkdir(out, { recursive: true })
for (const engine of [chromium, webkit]) {
  const name = engine.name()
  const browser = await engine.launch({
    executablePath:
      engine === chromium
        ? process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        : undefined,
  })
  try {
    for (const width of [1400, 360, 375, 430]) {
      const mobile = width < 500
      const page = await browser.newPage({
        viewport: { width, height: 880 },
        hasTouch: mobile,
        permissions:
          engine === chromium ? ['clipboard-read', 'clipboard-write'] : [],
      })
      page.setDefaultTimeout(8500)
      const errors = []
      await page.addInitScript(() => {
        const proto = CanvasRenderingContext2D.prototype
        const original = proto.fillText
        proto.fillText = function (text, x, y, width) {
          if (this.canvas.width === 1080 && this.canvas.height === 1350) {
            if (!this.trace) {
              this.trace = []
              window.drawing = this.trace
            }
            this.trace.push([
              String(text),
              this.fillStyle,
              x,
              y,
              Math.min(this.measureText(text).width, width),
              y - this.measureText(text).actualBoundingBoxAscent,
              y + this.measureText(text).actualBoundingBoxDescent,
            ])
          }
          return original.call(this, text, x, y, width)
        }
      })
      page.on('pageerror', (e) => errors.push(e.message))
      const btn = (n) => page.getByRole('button', { name: n, exact: true })
      const select = page.locator('.fc [data-selector]')
      const field = page.locator('.fc textarea')
      const img = page.locator('.fc .publication-image-stage img')
      const view = async (text) => {
        if (mobile) await btn(text).click()
      }
      const tab = (text) => page.getByRole('tab', { name: text }).click()
      const download = async (label) => {
        const [dl] = await Promise.all([
          page.waitForEvent('download'),
          btn(label).click(),
        ])
        return readFile(await dl.path())
      }
      await page.goto(
        (process.env.CARTES_ORIGIN || 'http://127.0.0.1:4173') +
          '/shinny-potato/france-en-cartes',
      )
      await select.first().waitFor()
      const suggestions = () => page.locator('.fc-idea').allTextContents()
      const initial = await suggestions()
      await page.reload()
      await select.first().waitFor()
      assert.deepEqual(await suggestions(), initial)
      await btn('Renouveler les suggestions').click()
      assert.notDeepEqual(await suggestions(), initial)
      for (const budget of [150000, 250000, 300000, 200000, 123456]) {
        await page.locator('.fc input[type=number]').fill(String(budget))
        assert.equal(
          await field.inputValue(),
          generate('appartement', budget).tweet,
        )
        await view('Aperçu')
        await tab('Texte')
        const expected = generate('appartement', budget).tweet
        assert.equal(
          (await download('Télécharger le texte')).toString(),
          expected,
        )
        if (engine === chromium) {
          await btn('Copier le tweet').click()
          assert.equal(
            await page.evaluate(() => navigator.clipboard.readText()),
            expected,
          )
        }
        await view('Réglages')
      }
      console.log(name, width, '5 budgets OK')
      await page.locator('.fc input[type=number]').fill('0')
      assert(await btn('Télécharger le PNG').isDisabled())
      await page.locator('.fc input[type=number]').fill('200000')
      for (const id of Object.keys(topics)) {
        await choose(select.first(), id)
        if (id === 'credit') {
          const rate = page.locator('.fc-loan input').nth(4)
          await rate.fill('0')
          assert.equal(
            await field.inputValue(),
            generate(id, 200000, Date.now(), 'classement', '75', undefined, {
              ...defaults,
              rate: 0,
            }).tweet,
          )
          await rate.fill('-1')
          assert(await btn('Copier le tweet').isDisabled())
          await btn('Réinitialiser la simulation').click()
        }
        assert.equal(await btn('Copier les crédits').count(), 0)
        for (const palette of Object.keys(palettes)) {
          await btn(palette).click()
          await view('Aperçu')
          await tab('Image')
          await img.waitFor()
          const png = await download('Télécharger le PNG')
          assert.equal(
            'data:image/png;base64,' + png.toString('base64'),
            await img.getAttribute('src'),
          )
          assert.deepEqual(
            await page.evaluate(async (data) => {
              const im = new Image()
              im.src = 'data:image/png;base64,' + data
              await im.decode()
              return [im.naturalWidth, im.naturalHeight]
            }, png.toString('base64')),
            [1080, 1350],
          )
          const current = generate(id, 200000)
          assert.equal(await img.getAttribute('alt'), current.description)
          const trace = await page.evaluate(() => window.drawing)
          assert.equal(trace[0][0], current.title)
          assert.equal(trace[0][2], 540)
          assert(trace[0][4] <= 1020)
          if (current.caption) {
            assert.equal(trace[1][0], current.caption)
            assert(trace[1][5] > trace[0][6] && trace[1][6] < 145)
            trace.splice(1,1)
          }
          assert.equal(trace[1][0], 'Paris et couronne')
          assert.equal(trace.at(-9)[0], 'En ' + current.unit)
          assert.equal(trace.at(-2)[0], 'ND')
          assert.deepEqual(
            trace.filter((r) => r[3] >= 1248).map((r) => r.slice(0, 3)),
            [['Épargnant Libre', '#92e1d1', 540]],
          )
          const [, , , , , top, bottom] = trace.at(-1)
          assert(Math.abs((top + bottom) / 2 - 1299) < 0.1)
          assert(top > 1248 && bottom < 1350)
          assert.equal(trace.length, 2 + 2 * current.rows.length + 9)
          const bounds = []
          current.rows.forEach((r, index) => {
            const [label, value] = trace.slice(2 + 2 * index, 4 + 2 * index)
            const color =
              r.raw === null
                ? '#c5c8cd'
                : palettes[palette][
                    current.cuts.filter((c) => r.value >= c).length
                  ]
            assert.equal(label[0], r.code)
            assert.equal(
              value[0],
              (current.signed && r.value > 0 ? '+' : '') + String(r.value).replace('.', ','),
            )
            assert.equal(value[1], labelColor(color))
            for (const [, , x, y, w, top, bottom] of [label, value]) {
              assert(x - w / 2 >= 0 && x + w / 2 <= 1080 && y > 0 && y < 1350)
              for (const other of bounds)
                assert(
                  other.bottom <= top ||
                    bottom <= other.top ||
                    Math.abs(other.x - x) >= (w + other.w) / 2 - 0.1,
                  'Collision ' + r.code + ' / ' + other.code,
                )
              bounds.push({ x, y, w, top, bottom, code: r.code })
            }
          })
          assert(
            (await page.evaluate(() => document.documentElement.scrollWidth)) <=
              width,
          )
          if (out && !mobile && engine === chromium)
            await writeFile(out + '/' + id + palette + '.png', png)
          if (out && id === 'niveau' && palette === 'Atlas')
            await page.screenshot({ path: out + '/' + name + width + '.png' })
          await tab('Texte')
          assert.equal(await field.inputValue(), current.tweet)
          assert(
            await field.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
          )
          assert.equal(
            (await download('Télécharger le texte')).toString(),
            current.tweet,
          )
          if (engine === chromium) {
            await btn('Copier le tweet').click()
            assert.equal(
              await page.evaluate(() => navigator.clipboard.readText()),
              current.tweet,
            )
          }
          await view('Réglages')
        }
        for (const angle of Object.keys(angles)) {
          await choose(select.nth(1), angle)
          await view('Aperçu')
          await tab('Texte')
          const text = generate(id, 200000, Date.now(), angle).tweet
          assert.equal(await field.inputValue(), text)
          assert.equal(
            (await download('Télécharger le texte')).toString(),
            text,
          )
          if (engine === chromium) {
            await btn('Copier le tweet').click()
            assert.equal(
              await page.evaluate(() => navigator.clipboard.readText()),
              text,
            )
          }
          if (out && !mobile && engine === chromium)
            await writeFile(out + '/' + id + '-' + angle + '.txt', text)
          await view('Réglages')
        }
        await choose(select.nth(1), 'classement')
      }
      await choose(select.first(), 'appartement')
      await choose(select.nth(1), 'local')
      for (const c of [
        '2A',
        '2B',
        '971',
        '972',
        '973',
        '974',
        '976',
        '57',
        '23',
        '90',
        '75',
      ]) {
        await choose(select.last(), c)
        const model = generate('appartement', 200000, Date.now(), 'local', c)
        assert.equal(
          await btn('Télécharger le PNG').isDisabled(),
          !!model.error,
        )
        if (!model.error) assert.equal(await field.inputValue(), model.tweet)
      }
      await page.clock.setFixedTime(
        new Date(generate('appartement', 200000).expires + 86400000),
      )
      await page.reload()
      await page
        .getByText('Données à actualiser. Export suspendu.', { exact: true })
        .first()
        .waitFor({ state: 'attached' })
      assert(await btn('Télécharger le PNG').isDisabled())
      assert.deepEqual(errors, [])
      console.log(
        name,
        browser.version(),
        width,
        'px',
        Object.keys(topics).length * 3 + ' PNG et autant de textes',
        'OK',
      )
      await page.close()
    }
  } finally {
    await browser.close()
  }
}
