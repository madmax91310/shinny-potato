import assert from 'node:assert/strict'
import {chromium, webkit} from 'playwright'
import {checkPublicAccess} from './hsbc-public-access.mjs'

const engine = process.env.HSBC_ENGINE === 'webkit' ? webkit : chromium
const browser = await engine.launch({executablePath:process.env.HSBC_BROWSER})
try {
  const page = await browser.newPage()
  await page.setContent(`<button onclick="window.opened=true">Dividends</button>
    <div id="terms-and-conditions-modal" hidden role="dialog">
      Terms and conditions
      <button onclick="window.accepted=true">ACCEPT</button>
    </div>`)
  await checkPublicAccess(page)
  const modal = page.locator('#terms-and-conditions-modal')
  await modal.evaluate(el=>{el.hidden=false})
  await assert.rejects(checkPublicAccess(page), /HSBC.*conditions.*IE00B4K6B022/)
  assert.equal(await page.evaluate(()=>window.accepted || window.opened), undefined)
  assert(await modal.isVisible())
  await page.setContent('<button>Dividends</button>')
  await checkPublicAccess(page)
  console.log(engine.name(), 'HSBC hidden, visible, and absent conditions dialog checked. No consent given.')
} finally { await browser.close() }
