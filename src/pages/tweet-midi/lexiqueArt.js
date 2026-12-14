// Plan de travail 800 × 640. Les scènes ne contiennent que des tracés locaux.
export function drawScene(c, id) {
  const ink = '#0b2033',
    ivory = '#ffedc5',
    gold = '#ffc65b',
    amber = '#db813b',
    red = '#ef7658',
    sea = '#57b9ab',
    deep = '#226573',
    blue = '#13394b'
  c.lineCap = c.lineJoin = 'round'
  function paint(path, fill, stroke = ink, w = 7) {
    if (fill) {
      c.fillStyle = fill
      c.fill(path)
    }
    if (stroke) {
      c.lineWidth = w
      c.strokeStyle = stroke
      c.stroke(path)
    }
  }
  function path(d, ...args) {
    paint(new Path2D(d), ...args)
  }
  function box(x, y, w, h, r, ...args) {
    const p = new Path2D()
    p.roundRect(x, y, w, h, r)
    paint(p, ...args)
  }
  function oval(x, y, r, h, ...args) {
    const p = new Path2D()
    p.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
    paint(p, ...args)
  }
  function dot(x, y, r, ...args) {
    oval(x, y, r, r, ...args)
  }
  function place(fn, x, y, s = 1, a = 0, ...args) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.scale(s, s)
    fn(...args)
    c.restore()
  }
  const line = (d, color = ink, w = 8) => path(d, null, color, w)
  function coin(color = gold) {
    dot(0, 0, 100, amber)
    dot(-5, -8, 97, color)
    dot(-5, -8, 74, null, amber, 5)
    line('M-80 -38 Q-60 -90 4 -90', ivory, 7)
    path('M-9 -52 Q-6 -15 29 -9 Q-5 -3 -9 36 Q-15 -1 -48 -9 Q-14 -14 -9 -52', ivory, null)
  }
  function pile(count = 4, color = gold) {
    for (let i = 0; i < count; i++) {
      const y = -32 * i
      box(-105, y - 36, 210, 41, 17, amber)
      for (let j = -80; j <= 80; j += 23) box(j, y - 27, 7, 23, 2, color, null)
      oval(0, y - 33, 104, 24, color)
      oval(0, y - 33, 75, 13, null, amber, 4)
    }
  }
  function leaf(color = sea) {
    path('M0 0 Q-123 -25 -127 -135 Q8 -136 0 0Z', color)
    line('M-87 -96 L0 0', deep, 7)
  }
  function sprout() {
    line('M0 35 Q-18 -106 24 -168', sea, 16)
    place(leaf, -5, -42, 1, -0.28)
    place(leaf, 2, -82, 1, 1.75, gold)
  }
  function building(color = sea) {
    box(-103, -172, 206, 348, 8, color)
    path('M-103 -172 L-45 -210 L148 -210 L103 -172 Z', ivory)
    path('M103 -172 L148 -210 V136 L103 176 Z', deep)
    for (const x of [-76, -17, 42])
      for (let y = -141; y < 109; y += 59) box(x, y, 34, 37, 3, y === -23 ? gold : blue)
    box(-28, 102, 56, 74, 3, ink)
  }
  function house(color = ivory) {
    box(-110, -80, 220, 200, 6, color)
    box(52, -158, 31, 86, 3, red)
    path('M-148 -68 L0 -200 L148 -68 L113 -62 L0 -159 L-114 -62Z', red)
    path('M-106 -61 L0 -153 L106 -61', color, null)
    dot(0, -82, 25, deep)
    box(-78, -25, 64, 69, 4, sea)
    line('M-46 -25V44 M-78 10H-14')
    box(21, -26, 61, 146, 7, deep)
    dot(38, 51, 6, gold, null)
  }
  function basket(color = gold) {
    path('M-170 -36L-130 110 Q-125 133 -96 133 H96 Q125 133 130 110 L170 -36Z', color)
    for (let i = -2; i <= 2; i++)
      place(() => box(-7, 1, 14, 99, 7, ink, null), i * 52, 0, i === 0 ? 1 : 0.99, i * 0.09)
    box(-188, -67, 376, 49, 22, ivory)
  }
  function shield() {
    path('M0 -244 Q85 -175 213 -165 Q213 147 0 248 Q-213 147 -213 -165 Q-85 -175 0 -244Z', gold)
    path('M0 -193 Q80 -137 166 -126 Q157 98 0 197 Q-157 98 -166 -126 Q-80 -137 0 -193Z', deep)
    path('M0 -188 Q80 -132 160 -122 Q151 95 0 191Z', sea, null)
  }
  function globe() {
    dot(0, 0, 194, sea)
    oval(0, 0, 98, 194, null, blue)
    line('M0 -191V191 M-193 0H193 M-162 -103Q0 -64 162 -103 M-162 103Q0 64 162 103', blue)
  }
  function clock() {
    dot(0, 0, 177, gold)
    dot(0, 0, 150, ivory)
    for (let i = 0; i < 12; i++) place(() => box(-5, -136, 10, 19, 4, ink, null), 0, 0, 1, (i * Math.PI) / 6)
    line('M0 -99V0L72 42', ink, 18)
    dot(0, 0, 16, red)
  }
  function envelope(color = sea) {
    box(-273, -143, 546, 320, 19, color)
    path('M-271 -128L0 67L271 -128', deep)
    path('M-269 166L-57 2 L0 44L57 2L269 166', color)
  }
  function key() {
    dot(-112, 0, 96, gold)
    dot(-129, 0, 41, blue)
    path('M-36 -30H202V63H152V32H117V72H69V30H-36', gold)
  }
  function magnifier() {
    line('M96 105L263 274', ink, 65)
    line('M96 105L263 274', red, 45)
    dot(0, 0, 166, gold)
    dot(0, 0, 137, deep)
    line('M-105 -40Q-81 -104 -23 -111', ivory, 10)
  }
  function lock() {
    box(-97, -181, 194, 203, 89, null, ink, 54)
    box(-97, -181, 194, 203, 89, null, ivory, 36)
    box(-147, -43, 294, 219, 24, gold)
    dot(0, 42, 37, ink)
    box(-18, 50, 36, 72, 8, ink)
  }
  function vault() {
    box(-245, -222, 490, 444, 40, deep)
    box(-207, -184, 414, 368, 28, sea)
    for (const y of [-100, 100]) box(-233, y - 43, 53, 86, 12, ivory)
    dot(0, 0, 122, deep)
    for (let i = 0; i < 6; i++) place(() => box(-13, -144, 26, 154, 10, gold), 0, 0, 1, (i * Math.PI) / 3)
    dot(0, 0, 59, ivory)
  }
  function paper() {
    path('M-164 -215H72L164 -123V215H-164Z', ivory)
    path('M72 -215V-123H164Z', gold)
    box(-132, -92, 261, 274, 10, null, amber, 5)
  }
  function peak(color = deep) {
    path('M-233 182L-15 -212 L40 -166 L241 182Z', color)
    path('M-15 -210 L38 -165 L238 179 H65Z', blue, null)
    path('M-91 -77 L-15 -212 L40 -166 L92 -74 L25 -115 L-3 -86 L-29 -121Z', ivory)
  }
  function wave(color = sea) {
    path('M-347 62Q-210 65 -81 -62Q86 -218 219 -92 Q124 -97 133 -33Q140 22 334 65Q0 161 -347 62Z', color)
    path('M-93 -49Q78 -224 219 -92Q130 -100 133 -33Q105 -98 62 -66Q40 -110 -93 -49', ivory)
  }
  function scale(left, right) {
    box(-126, 205, 252, 31, 10, gold)
    box(-15, -178, 30, 383, 10, gold)
    line('M-239 -136H239', ivory, 18)
    dot(0, -136, 31, red)
    for (const x of [-217, 217]) {
      place(
        () => {
          line('M-131 85L0 -135L131 85', ivory, 6)
          ;(x < 0 ? left : right)()
          path('M-138 78Q0 257 138 78Z', gold)
        },
        x,
        0,
      )
    }
  }
  function puzzle(color = sea) {
    path('M-218 -203H-22V-128C-125 -185 -120 -8 -22 -58V14H54C3 126 176 122 131 14H205V212H-218Z', color)
    path('M5 -227H232V-13H154C192 86 43 90 82 -13H5V-95C-100 -40 -100 -197 5 -155Z', gold)
  }
  function scissors() {
    for (const side of [1, -1]) {
      c.save()
      c.scale(side, 1)
      path('M-18 25L88 -198Q154 -142 19 41L-42 121L-87 98Z', ivory)
      oval(-87, 135, 49, 61, null, ink, 39)
      oval(-87, 135, 49, 61, null, red, 23)
      c.restore()
    }
    dot(0, 27, 17, gold)
  }
  function boat() {
    path('M-211 63H212L153 148H-134Z', red)
    line('M0 62V-218', gold, 12)
    path('M-16 -213L-162 42H-16Z', ivory)
    path('M16 -170L147 42H16Z', gold)
  }
  function glass() {
    path('M-137 -200 Q-137 -74 -19 0 Q-137 74 -137 200 H137 Q137 74 19 0 Q137 -74 137 -200Z', ivory)
    path('M-95 -121Q0 -83 95 -121L0 -4Z M-125 194Q0 27 125 194Z', amber, null)
    line('M0 -21V148', amber, 6)
    for (const y of [-218, 218]) box(-172, y - 19, 344, 38, 12, gold)
  }
  function gem(color = sea) {
    path('M-136 -31L-77 -98H77L136 -31L0 114Z', color)
    path('M-136 -31H136L77 -98H-77Z', ivory)
    path('M-54 -31L0 -98L54 -31L0 114Z', color)
    line('M-136 -31H136')
  }
  function flower() {
    for (let i = 0; i < 7; i++) place(() => oval(0, -89, 45, 84, red), 0, 0, 1, (i * Math.PI * 2) / 7)
    place(coin, 0, 0, 0.68)
  }
  function lens(fn) {
    place(magnifier, 441, 318, 1.05)
    place(fn, 441, 318, 0.53)
  }
  const trio = (fn, s = 1) => [161, 400, 639].forEach((x, i) => place(fn, x, 354, s, 0, i))
  const center = (fn, s = 1, a = 0, ...args) => place(fn, 400, 330, s, a, ...args)
  switch (id) {
    case 'pea':
      place(envelope, 400, 408, 1.19)
      place(sprout, 393, 330, 1.12)
      place(coin, 396, 405, 1.03)
      break
    case 'cto':
      place(globe, 403, 263, 1.22)
      place(envelope, 400, 435, 1.15, 0, amber)
      place(gem, 400, 480, 0.77)
      break
    case 'assurance-vie':
      center(shield, 1.22)
      path('M400 479C336 416 216 330 286 255 Q346 201 400 274 Q454 201 514 255C584 330 464 416 400 479Z', red)
      break
    case 'per':
      place(clock, 337, 290, 1.39)
      place(pile, 558, 557, 1.42, 0, 5)
      place(sprout, 558, 335, 0.74)
      break
    case 'livret-a':
      center(vault, 1.14)
      place(coin, 613, 486, 1.13)
      break
    case 'ldds':
      place(sprout, 403, 349, 1.34)
      place(pile, 400, 572, 1.68, 0, 4)
      place(leaf, 232, 525, 0.87)
      break
    case 'pee-perco':
      place(building, 400, 273, 1.04)
      place(pile, 242, 556, 1.21, 0, 5)
      place(pile, 552, 556, 1.21, 0, 5, sea)
      break
    case 'etf':
      place(building, 288, 288, 0.89, -0.28)
      place(globe, 504, 282, 0.94)
      place(basket, 400, 413, 1.68)
      break
    case 'action':
      center(puzzle, 1.16)
      place(building, 260, 359, 0.75)
      break
    case 'obligation':
      center(paper, 1.19, -0.12)
      place(coin, 533, 428, 1.2)
      place(clock, 308, 348, 0.66)
      break
    case 'fcp':
      for (let i = 0; i < 3; i++)
        place(coin, 205 + 194 * i, 213 + 65 * Math.abs(i - 1), 1.05, 0, [sea, gold, ivory][i])
      place(basket, 400, 419, 1.6, 0, red)
      break
    case 'scpi':
      place(building, 404, 290, 1.2)
      place(building, 192, 403, 0.87, 0, gold)
      place(building, 584, 403, 0.88, 0, ivory)
      break
    case 'opci':
      place(house, 360, 301, 1.17)
      place(wave, 400, 476, 1)
      place(coin, 611, 340, 0.89)
      break
    case 'trackers':
      for (let i = 0; i < 3; i++) {
        place(
          () => {
            oval(0, -45, 60, 99, ivory)
            oval(0, 79, 49, 36, ivory)
          },
          171 + i * 187,
          446 - i * 134,
          1,
          -0.08 + i * 0.39,
        )
        place(coin, 297 + i * 188, 503 - i * 134, 0.62)
      }
      break
    case 'dca':
      box(55, 174, 690, 360, 25, ivory)
      box(55, 174, 690, 87, 20, red)
      for (const x of [133, 267, 400, 533, 667]) box(x - 12, 119, 24, 97, 11, gold)
      for (const x of [151, 317, 483, 649]) {
        oval(x, 465, 66, 14, deep)
        place(coin, x, 376, 0.74)
      }
      break
    case 'effet-levier':
      path('M393 555L529 352L650 555Z', sea)
      line('M61 207L735 431', gold, 30)
      place(pile, 613, 371, 0.92, 0.32, 7)
      place(coin, 185, 134, 0.86)
      break
    case 'diversification':
      place(globe, 400, 184, 0.74)
      place(basket, 400, 290, 0.92)
      place(house, 211, 451, 0.77)
      place(basket, 211, 509, 0.92, 0, red)
      place(gem, 588, 398, 0.84)
      place(basket, 588, 509, 0.92, 0, sea)
      break
    case 'reequilibrage':
      center(
        () =>
          scale(
            () => place(pile, 0, 70, 0.79),
            () => place(pile, 0, 70, 0.79, 0, 4, sea),
          ),
        1.04,
      )
      break
    case 'dca-vs-lumpsum':
      place(pile, 229, 511, 1.27, 0, 9)
      place(clock, 531, 317, 1.06)
      for (let i = 0; i < 3; i++) place(coin, 425 + i * 128, 510, 0.62)
      break
    case 'vente-a-decouvert':
      place(glass, 312, 322, 1.13)
      place(key, 544, 358, 0.99, -0.92)
      place(coin, 562, 495, 0.99)
      break
    case 'dividende':
      place(building, 371, 266, 1.02)
      place(basket, 398, 448, 1.48)
      place(coin, 163, 355, 0.85)
      place(coin, 642, 352, 0.85)
      break
    case 'reinvestissement-dividendes':
      place(sprout, 407, 515, 1.19)
      place(flower, 398, 231, 1.09)
      place(pile, 400, 586, 1.13, 0, 2)
      break
    case 'blockchain':
      for (let i = 0; i < 3; i++)
        place(
          () => {
            box(-146, -89, 292, 178, 78, null, ink, 56)
            box(-146, -89, 292, 178, 78, null, i === 1 ? ivory : gold, 39)
          },
          202 + i * 199,
          457 - i * 121,
          1,
          -0.55,
        )
      break
    case 'stablecoin':
      center(
        () =>
          scale(
            () => place(coin, 0, -10, 0.83),
            () => place(coin, 0, -10, 0.83, 0, ivory),
          ),
        1.05,
      )
      break
    case 'cold-hot-wallet':
      place(lock, 250, 316, 1.1)
      place(key, 529, 295, 1.09, -1.03)
      break
    case 'halving':
      place(coin, 202, 313, 1.58)
      path('M460 154 A159 159 0 0 1 460 472Z', gold)
      path('M460 190 A123 123 0 0 1 460 436', null, amber, 9)
      break
    case 'rendement-locatif':
      place(house, 338, 326, 1.33)
      place(key, 249, 503, 0.97, -0.29)
      place(pile, 588, 541, 1.11, 0, 5)
      break
    case 'effet-levier-immo':
      path('M202 559L314 390L416 559Z', sea)
      line('M67 465L727 286', gold, 32)
      place(house, 530, 201, 0.95, -0.26)
      place(pile, 177, 414, 0.8, -0.26, 3)
      break
    case 'lmnp':
      place(house, 401, 291, 1.18)
      box(159, 358, 482, 188, 47, sea)
      box(126, 431, 548, 123, 40, deep)
      box(206, 421, 388, 85, 32, ivory)
      box(219, 334, 155, 97, 26, gold)
      for (const x of [176, 577]) box(x, 553, 40, 39, 7, amber)
      break
    case 'drawdown':
      dot(401, 215, 119, gold)
      place(peak, 216, 318, 1.13)
      place(peak, 594, 369, 0.98, 0, sea)
      path('M35 521Q225 451 399 537Q581 446 756 522Q419 654 35 521', deep)
      path('M382 530Q435 545 355 552Q279 564 439 590Q406 564 444 550Q472 537 382 530', ivory, null)
      break
    case 'volatilite':
      place(wave, 394, 307, 1.03, 0, deep)
      place(boat, 394, 285, 1, 0.31)
      place(wave, 401, 472, 1)
      break
    case 'ratio-sharpe':
      center(
        () =>
          scale(
            () => place(peak, 0, -11, 0.48),
            () => place(coin, 0, -12, 0.85),
          ),
        1.04,
      )
      break
    case 'ter':
      place(paper, 313, 316, 1.13, -0.11)
      place(coin, 289, 352, 1.05)
      place(scissors, 565, 354, 1.13, 0.34)
      break
    case 'capitalisation-boursiere':
      place(coin, 403, 285, 2.2)
      place(building, 329, 412, 0.98)
      place(building, 517, 458, 0.68, 0, ivory)
      break
    case 'indice-boursier':
      place(globe, 401, 292, 1.27)
      place(building, 236, 461, 0.66, 0, gold)
      place(building, 427, 416, 0.91)
      place(building, 574, 480, 0.5, 0, ivory)
      break
    case 'rendement-vs-performance':
      place(leaf, 367, 349, 1.53)
      place(leaf, 372, 349, 1.5, 1.56, red)
      place(coin, 393, 246, 1.13)
      place(basket, 402, 432, 1.45, 0, sea)
      place(coin, 637, 501, 0.86)
      break
    case 'inflation':
      place(coin, 408, 237, 1.98)
      line('M410 430Q340 502 444 562', ivory)
      place(basket, 409, 528, 0.53)
      break
    case 'taux-interet':
      place(clock, 306, 321, 1.32)
      place(coin, 554, 386, 1.48)
      break
    case 'taux-sans-risque':
      place(peak, 357, 321, 1.32)
      place(shield, 529, 399, 0.82)
      place(coin, 530, 379, 0.79)
      break
    case 'flat-tax':
      place(pile, 330, 530, 1.83, 0, 6)
      place(scissors, 541, 302, 1.28, -0.43)
      break
    case 'abattement-pea':
      place(envelope, 402, 401, 1.17)
      place(clock, 406, 240, 1.08)
      place(key, 479, 463, 0.87, -0.25)
      break
    case 'prelevements-sociaux':
      place(coin, 400, 159, 1.12)
      path('M82 242H718L574 406H491L400 308L309 406H226Z', deep)
      for (const x of [266, 534]) place(pile, x, 565, 1.13, 0, 3, x < 400 ? gold : ivory)
      break
    case 'plus-value-imposable':
      place(pile, 249, 501, 1.41, 0, 7)
      lens(() => place(coin, 0, 0, 1.91))
      break
    case 'plus-value-immobiliere':
      place(house, 338, 331, 1.42)
      place(key, 410, 486, 1.1, -0.38)
      place(coin, 597, 410, 0.86)
      break
    case 'tracking-error':
      for (const r of [259, 194, 129, 64]) dot(400, 317, r, r % 2 ? ivory : red)
      for (const [x, y] of [
        [292, 163],
        [479, 318],
        [317, 409],
        [605, 317],
      ])
        dot(x, y, 24, ink)
      break
    case 'tracking-difference':
      dot(351, 320, 235, null, sea, 42)
      dot(460, 320, 235, null, gold, 42)
      dot(351, 320, 35, sea)
      dot(460, 320, 35, gold)
      break
    case 'replication-etf':
      box(83, 101, 634, 437, 43, deep)
      box(114, 131, 572, 377, 33, blue)
      place(gem, 241, 319, 1.08)
      place(gem, 559, 319, 1.08, 0, gold)
      box(391, 112, 18, 415, 6, ivory)
      break
    case 'capitalisant-distribuant':
      place(sprout, 222, 353, 1.02)
      place(pile, 222, 526, 1.24, 0, 4)
      place(coin, 584, 184, 0.85)
      place(coin, 584, 329, 0.7)
      place(basket, 585, 462, 0.9)
      break
    case 'spread':
      for (const x of [206, 594])
        place(
          () => {
            path('M-159 -95H162V223H-159Z', deep)
            box(-172, -99, 342, 36, 9, ivory)
            place(coin, 0, -203, 0.9)
          },
          x,
          366,
          0.98,
        )
      break
    case 'liquidite':
      path('M400 42Q501 185 589 319C701 574 305 709 203 455Q136 322 400 42Z', sea)
      place(coin, 400, 398, 1.47)
      break
    case 'encours-etf':
      for (const x of [244, 539]) place(pile, x, 525, 1.3, 0, 6)
      place(pile, 395, 561, 1.44, 0, 10)
      place(gem, 395, 172, 0.99)
      break
    case 'risque-change':
      place(globe, 403, 287, 1.21)
      place(wave, 396, 476, 1)
      place(coin, 251, 427, 0.97)
      place(coin, 552, 514, 0.87, 0, ivory)
      break
    case 'couverture-change':
      center(shield, 1.21)
      place(globe, 400, 304, 0.78)
      break
    case 'correlation':
      for (let i = 0; i < 2; i++) place(boat, 225 + 352 * i, 319, 0.82, -0.24)
      place(wave, 403, 465, 1.02)
      break
    case 'allocation-actifs':
      center(puzzle, 1.16)
      place(house, 258, 294, 0.57)
      place(coin, 391, 465, 0.71)
      place(gem, 551, 185, 0.56)
      break
    case 'interets-composes':
      place(sprout, 399, 465, 1.44)
      place(sprout, 398, 277, 0.91)
      place(coin, 401, 139, 0.81)
      place(coin, 237, 281, 0.65)
      place(coin, 573, 258, 0.62)
      place(pile, 400, 578, 1.15, 0, 3)
      break
    case 'per-boursier':
      place(building, 268, 320, 1.24)
      lens(() => place(pile, 0, 99, 1.31, 0, 5))
      break
    case 'flux-tresorerie':
      path('M95 66H341Q545 66 545 258V291H379V257Q379 223 335 223H95Z', sea)
      box(348, 263, 229, 57, 12, ivory)
      box(77, 42, 58, 208, 15, ivory)
      place(coin, 461, 399, 0.71)
      place(basket, 458, 518, 1)
      break
    case 'marge-operationnelle':
      path('M86 113H716L455 337V411H345V337Z', sea)
      box(68, 95, 666, 46, 16, ivory)
      place(coin, 400, 509, 0.83)
      break
    case 'rachat-actions':
      place(building, 401, 273, 1.11, 0, ivory)
      place(basket, 401, 451, 1.33)
      place(coin, 399, 345, 0.92)
      break
    case 'cycles-boursiers':
      dot(271, 222, 131, gold)
      dot(556, 302, 135, ivory)
      dot(607, 258, 113, blue, null)
      place(peak, 292, 384, 1.03)
      place(peak, 543, 438, 0.71, 0, sea)
      break
    case 'correction-krach':
      path('M75 199L196 103L335 130 L314 295L267 365L249 565H75Z', sea)
      path('M727 362L524 421L454 547H727Z', deep)
      place(coin, 430, 260, 0.92)
      path('M339 420L396 454L308 529Z', red)
      break
    case 'fonds-euros':
      place(vault, 368, 317, 1.09)
      place(shield, 557, 411, 0.74)
      break
    case 'unites-compte':
      trio((i) => {
        place(gem, 0, -112, 0.82, 0, [sea, gold, red][i])
        place(basket, 0, 81, 0.62, 0, [sea, gold, red][i])
      })
      break
    default:
      throw new Error('Illustration manquante pour ' + id)
  }
}
