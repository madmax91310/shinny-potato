import { sum, pc, tools } from './canvas.js'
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
  if (d.grouped) return [n, v(n), n === 1 ? 'premier groupe' : n + ' premiers groupes']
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
export function header(c, d, stat, page) {
  let { txt } = tools(c)
  c.fillStyle = '#063c32'
  c.fillRect(0, 0, 1080, 205)
  let firm = ['berkshire', 'gates-trust', 'renaissance', 'baker-bros'].includes(d.k)
  txt(
    d.model
      ? 'ALLOCATION MODÈLE'
      : page
        ? 'DÉTAIL DES POSITIONS'
        : firm
          ? 'PORTEFEUILLE DÉCLARÉ'
          : 'LES INVESTISSEMENTS DE',
    36,
    36,
    28,
    730,
    '#b3daca',
    'left',
    630,
  )
  txt(d.name, 32, 104, 86, 855, 'white', 'left', 650)
  txt(d.sub + (d.model ? '' : '   ·   ' + d.quarter), 36, 170, 35, 590, '#deeee5', 'left', 650)
  txt(page || pc(stat[1]), 1042, 82, page ? 73 : 93, 840, '#daf799', 'right', 335)
  txt(page ? 'suite du portefeuille' : stat[2], 1040, 155, 32, 630, 'white', 'right', 343)
}
