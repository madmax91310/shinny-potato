import {withHistoryVisuals} from '../../data/history-visual-identities.js'
import { EQUITY_HISTORY_IDENTITIES } from '../../data/equity-history-identities.js'
import { loadArtImage } from '../../lib/art-resources.js'
import { MARKET_ART_MARKS } from '../../lib/market-art-marks.js'
import { ETF_HISTORY_IDENTITIES } from '../../data/etf-history-identities.js'

const neonGroups = {
  world: ['world-net','acwi-gross','ftseAllWorld','msciWorld', 'msciWorldSmallCap', 'msciAcwi','msciAcwiImi','msciWorldExUsa', 'msciWorldMomentum', 'msciWorldQuality', 'msciWorldValue'], america: ['sp500', 'nasdaq100', 'msciUsa', 'russell2000'], france: ['cac40'], europe: ['stoxx600', 'msciEurope'], emerging: ['emerging-net','msciEmerging', 'msciIndia', 'msciEmergingExChina'],
  chip: ['soxx', 'apple', 'microsoft', 'broadcom', 'nvidia', 'google', 'meta', 'adobe','sap', 'asml', 'intel'],
  gold: ['or'], silver: ['silver'], money: ['euroMoney'], bonds: ['euroGovShort', 'euroGov13', 'globalBondEur', 'euroInflationBond', 'euroCorporateBond', 'euroHighYieldBond', 'berkshire'],
  luxury: ['lvmh', 'hermes'], car: ['tesla'], shopping: ['booking','home-depot','nike', 'amazon', 'costco'], cinema: ['disney','netflix'], payments: ['mastercard','jpmorgan', 'visa', 'paypal'], groceries: ['pepsico','procter-gamble', 'nestle', 'cocacola'],
  industry: ['unitedhealth','totalenergies','vinci','sanofi','johnson-johnson','exxonmobil','caterpillar','waste-management','airliquide'], electricity: ['schneider'], cosmetics: ['loreal'], food: ['mcdonalds'],
  // Crypto use the existing verified vector symbols, illuminated in Canvas.
  crypto: ['bitcoin', 'ethereum'],
}
// These sectors already have reviewed night-studio illustrations. The neon
// collection has no corresponding files; retain their explicit asset paths.
const historicalEtfSceneFiles = Object.fromEntries(
  ['robotics', 'health', 'finance', 'infrastructure', 'renewables', 'energy', 'commodities'].map(scene => [scene, `etf-night/${scene}.webp`]),
)
const BASE_NEON_ASSET_ART = Object.freeze({
  'japan-net': { scene:'japan', sceneFile:'paper/japan.webp', mark:null },
  ...Object.fromEntries(Object.entries(EQUITY_HISTORY_IDENTITIES).map(([id, asset]) => [id, {scene:asset.scene, sceneFile:`etf-night/${asset.scene}.webp`, mark:null}])),
  ...Object.fromEntries(Object.entries(neonGroups).flatMap(([scene, ids]) => ids.map(id => [id, { scene: scene === 'crypto' ? null : scene, mark: id === 'berkshire' ? null : MARKET_ART_MARKS[id] ?? null }]))),
  ...Object.fromEntries(Object.entries(ETF_HISTORY_IDENTITIES).map(([id, asset]) => [id, {
    scene: id === 'etfCmod' ? 'industry' : asset.scene,
    ...(historicalEtfSceneFiles[asset.scene] ? { sceneFile: historicalEtfSceneFiles[asset.scene] } : {}), mark: null,
  }])),
})

export const NEON_ASSET_ART = Object.freeze(withHistoryVisuals(BASE_NEON_ASSET_ART))
export async function loadNeonArt(id) {
  const art = NEON_ASSET_ART[id]
  if (!art) throw new Error(`Illustration néon absente : ${id}`)
  return { scene: art.scene ? await loadArtImage(art.sceneFile ?? `neon/${art.scene}.webp`) : null, mark: art.mark ? await loadArtImage(art.mark) : null }
}

export function drawNeonArt(ctx, images, x, y, size) {
  ctx.save()
  if (images.scene) {
    const side = Math.min(images.scene.width, images.scene.height)
    ctx.drawImage(images.scene, images.scene.width - side, 0, side, side, x, y, size, size)
  }
  if (images.mark) {
    const side = images.scene ? size * .38 : size * .65
    const layer = document.createElement('canvas'); layer.width = side; layer.height = side
    const c = layer.getContext('2d'), ratio = Math.min(side / images.mark.width, side / images.mark.height)
    const w = images.mark.width * ratio, h = images.mark.height * ratio
    c.drawImage(images.mark, (side - w) / 2, (side - h) / 2, w, h)
    c.globalCompositeOperation = 'source-in'
    const gradient = c.createLinearGradient(0, 0, side, side); gradient.addColorStop(0, '#95ffdc'); gradient.addColorStop(1, '#ffe096')
    c.fillStyle = gradient; c.fillRect(0, 0, side, side)
    ctx.shadowColor = '#6df6c5'; ctx.shadowBlur = 24
    ctx.drawImage(layer, x + (size - side) / 2, images.scene ? y + size * .62 : y + (size - side) / 2)
  }
  ctx.restore()
}
