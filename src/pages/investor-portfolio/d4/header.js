import { sum, tools } from './canvas.js'
export function stats(d) {
  let a = d.rows,
    N = a.length,
    v = (i) => sum(a.slice(0, i)) / d.t
  let n =
    N === 1
      ? 1
      : N === 2 || v(1) > 0.6
        ? 1
        : N <= 5 || v(2) > 0.72
          ? 2
          : v(3) > 0.66
            ? 3
            : N <= 7
              ? 3
              : v(5) < 0.2 && N > 10
                ? 10
                : 5
  if (d.model && a.every((z) => z.value === a[0].value)) return [1, v(1), 'par classe d’actifs']
  if (d.model) {
    let q = a.filter((z) => z.value === a[0].value).length
    return q === 1 ? [1, v(1), 'première catégorie'] : [q, v(q), q + ' premières catégories']
  }
  if (d.grouped) {
    // Limit company counts to distinct, documented ordinary shares. ADRs,
    // funds and multiple classes without a verified merger stay exposures.
    const top = a.slice(0, n)
    const companies =
      top.every(
        (r) => r.group || (r.proof && /^(COM|Common Stock|COM NEW|COM CL A|CLASS A COM STK)$/.test(r.cls)),
      ) && new Set(top.map((r) => (r.group ? '02079K' : r.cusip.slice(0, 6)))).size === n
    const label = companies
      ? n === 1
        ? 'première entreprise'
        : n + ' premières entreprises'
      : n === 1
        ? 'principale exposition'
        : n + ' principales expositions'
    return [n, v(n), label]
  }
  return [
    n,
    v(n),
    n === 1
      ? 'première position'
      : n === 2 && v(2) > 0.8
        ? 'sur seulement 2 positions'
        : n + ' premières positions',
  ]
}
export function header(c, d, page) {
  let { txt } = tools(c)
  c.fillStyle = '#063c32'
  c.fillRect(0, 0, 1080, 205)
  if (!page) {
    const subtitle = d.model
      ? 'Modèle · ' + d.sub
      : [d.sub, d.quarter].filter(Boolean).join('   ·   ')
    txt(d.name, 540, 78, 88, 855, 'white', 'center', 1000)
    txt(subtitle, 540, 159, 36, 590, '#deeee5', 'center', 1000)
    return
  }
  txt('DÉTAIL DES POSITIONS', 36, 36, 28, 730, '#b3daca', 'left', 630)
  txt(d.name, 32, 104, 86, 855, 'white', 'left', 650)
  txt([d.sub, d.quarter].filter(Boolean).join('   ·   '), 36, 170, 35, 590, '#deeee5', 'left', 650)
  txt(page, 1042, 82, 73, 840, '#daf799', 'right', 335)
  txt('suite du portefeuille', 1040, 155, 32, 630, 'white', 'right', 343)
}
