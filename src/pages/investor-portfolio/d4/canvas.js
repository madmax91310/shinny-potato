const TAU = Math.PI * 2,
  pi = Math.PI,
  { sin, cos, hypot, abs, max, min } = Math
const clip = (x, l, h) => Math.max(l, Math.min(x, h)),
  sum = (rs) => rs.reduce((a, b) => a + b.value, 0)
const fmt = (x, n = 1) => x.toFixed(n).replace('.', ','),
  pc = (w) => (w < 0.0001 ? '<0,01' : fmt(100 * w, w < 0.01 ? 2 : 1)) + ' %'
const colors = Object.fromEntries(
  `WAT:d9eeee INDV:21325b VRTX:113858 GTX:eff6f6 CORZ:202934 IEP:cdd9e7 CVI:e9f0f9 VEEV:dbe7ef AER:113344 ONC:ffe8eb KYMR:132d47 PLTR:141822 PS:103c35 UBER:121419 AMZN:202f41 MSFT:dcebf7 META:dee7ff HHH:5f3444 BN:cce9f1 QSR:fff0cb NFLX:bc1023 MA:151f30 V:1c318e SPGI:fce5e6 ICE:d6f2f8 ALC:0055b7 PSUS:19395d SEG:254f5e
TSLA:d91836 SPCX:19344c TEM:101317 TWST:135b59 NVDA:dff2ba TXG:18477f CRCL:232845 CRSP:d2e3e3 COIN:0954e9 HOOD:c3f53c PLTR:141822 SHOP:163936 AMD:af2131 CRWV:c8ddfe GOOG:ecf1f7 GOOGL:d9edfa XYZ:101319 BEAM:ebebe4 AVGO:f3e4e6
HCC:1e333e RIG:08648b AMR:038960 KSPI:ffe1d5 PDD:ffe6d9 BRK-B:273873 BRK-A:283775 EWBC:871c2b TME:006673 CROX:add896 AAPL:171e24
MU:e0d5f1 TSM:f4e7df EWY:faaa33 VST:e4f1ef LRCX:271e43 BABA:ff7213 ORCL:c82229 BA:14589d NRG:e7e9f4 ASML:153bbd AMAT:cfedfc BIDU:3059c0 MOD:e1ebed AAL:9ad6ed PCG:f5d784 ET:3182b6 MPLX:184e39
AXP:0066bb KO:db1231 BAC:233b86 CVX:ebf4ff OXY:c1e2f6 MCO:2849aa CB:22253b KHC:0b3557 DAL:a80a29 DVA:e0eeff SIRI:184bfb
EQX:ffefcc EGO:17324a CVS:fbdfdb UAA:222629 CLF:e1ebf9 UA:889497 TAP:164c74 WEN:f9d8d0 ATS:14181b HP:14878a PFE:2245b7 BNS:ce1427 GM:0d55ab MRK:cfefee COTY:975f82
ALAB:e0e9fb CBRS:f54724 CIEN:ca0007 U:181919 FIG:ffc5ad NBIS:d6ff23 PANW:f34b1b TWLO:ffe5e7 AKAM:dfecfb ONON:161823 COHR:273bcc CRDO:e9f5ff CVNA:0688d9 GTLB:ff8949`
    .split(/\s+/)
    .map((s) => s.split(':')),
)
function ctxNew(w = 1080, h = 1350) {
  let a = document.createElement('canvas')
  a.width = w
  a.height = h
  let c = a.getContext('2d')
  c.imageSmoothingQuality = 'high'
  return c
}
function tools(c, cache = {}) {
  function font(s, w = 700, f = 'PortfolioInter') {
    c.font = w + ' ' + s + 'px ' + f
    c.letterSpacing = -s * 0.028 + 'px'
  }
  function txt(t, x, y, s, w = 700, col = '#122221', align = 'center', limit = 1000, f = 'PortfolioInter') {
    font(s, w, f)
    while (c.measureText(t).width > limit && s > 19) font(--s, w, f)
    c.fillStyle = col
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(t, x, y)
    return s
  }
  function line(x, y, u, v, col, width = 2) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.strokeStyle = col
    c.lineWidth = width
    c.stroke()
  }
  function dot(x, y, r, col) {
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.fillStyle = col
    c.fill()
  }
  function img(im, x, y, w, h, ang = 0, tint = '') {
    let scale = min(w / im.width, h / im.height),
      ww = im.width * scale,
      hh = im.height * scale
    if (tint) {
      let key = im.src + tint
      if (!cache[key]) {
        let q = ctxNew(im.width, im.height)
        q.drawImage(im, 0, 0)
        q.globalCompositeOperation = 'source-in'
        q.fillStyle = tint
        q.fillRect(0, 0, im.width, im.height)
        cache[key] = q.canvas
      }
      im = cache[key]
    }
    c.save()
    c.translate(x, y)
    c.rotate(ang)
    c.drawImage(im, -ww / 2, -hh / 2, ww, hh)
    c.restore()
  }
  return { font, txt, line, dot, img }
}
function tone(hex) {
  let [r, g, b] = hex.match(/../g).map((s) => parseInt(s, 16) / 255)
  return 0.25 * r + 0.62 * g + 0.13 * b
}
function mix(hex, to, p) {
  return hex
    .match(/../g)
    .map((s, i) =>
      Math.round(parseInt(s, 16) * (1 - p) + parseInt(to.slice(i * 2, i * 2 + 2), 16) * p)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
}
export { TAU, pi, sin, cos, hypot, abs, max, min, clip, sum, fmt, pc, colors, ctxNew, tools, tone, mix }
