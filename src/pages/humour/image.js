const navy = '#08182f', gold = '#ffcb68', cream = '#fff6df'
const sans = 'HumourManrope', serif = 'HumourSerif'
let pending
export function loadFonts() {
  pending ??= Promise.all([[sans, 'manrope-latin-800'], [serif, 'dm-serif-display-latin-400']].map(async ([name, file]) => {
    const url = import.meta.env.BASE_URL + 'asset-art/investment-b/' + file + '-normal.woff2'
    const face = await new FontFace(name, `url("${url}")`).load()
    document.fonts.add(face)
  })).catch(error => { pending = undefined; throw error })
  return pending
}

export function draw(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  const glow = c.createRadialGradient(540, 360, 10, 540, 360, 920)
  glow.addColorStop(0, '#193965')
  glow.addColorStop(1, navy)
  c.fillStyle = glow
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.textBaseline = 'middle'
  c.lineJoin = c.lineCap = 'round'
  function text(value, y, size, color = cream, font = sans, x = 540, align = 'center', width = 920) {
    c.fillStyle = color
    c.textAlign = align
    c.font = `${size}px ${font}`
    c.fillText(value, x, y, width)
  }
  function line(path, color, width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(new Path2D(path))
  }
  function box(x, y, w, h, radius, color) {
    c.beginPath()
    c.roundRect(x, y, w, h, radius)
    c.fillStyle = color
    c.fill()
  }

  // Paper, counters and handwritten corrections share the same 4:5 grid.
  const red = '#aa3428', green = '#09614c', blue = '#234670'
  const s = scene
  const heading = label => text(label, 150, 88, gold, serif)
  function card(y, h, color = cream) {
    box(78, y, 924, h, 32, color)
  }
  function ink(label, y, size = 56, color = navy, width = 805) {
    text(label, y, size, color, sans, 540, 'center', width)
  }
  function note(label, y, size = 68, color = gold) {
    c.save()
    c.translate(540, y)
    c.rotate(-0.06)
    c.transform(1, 0, -0.17, 1, 0, 0)
    text(label, 0, size, color, serif, 0, 'center', 810)
    line('M-235 52 Q-100 34 250 51', color, 5)
    c.restore()
  }
  function row(label, value, y, color = navy) {
    text(label, y, 48, navy, sans, 135, 'left', 435)
    text(value, y, 52, color, sans, 945, 'right', 355)
  }
  function receipt(y, height, color = cream) {
    box(80, y, 920, height, 5, color)
    for (let x = 80; x < 1000; x += 40) c.fill(new Path2D(`M${x} ${y + height - 8}l20 30 20 -30Z`))
  }
  function rule(y) {
    c.setLineDash([12, 14])
    line(`M135 ${y}H945`, '#ac8c56', 4)
    c.setLineDash([])
  }
  function counter(y, label, value, paper = cream) {
    card(y, 315, paper)
    ink(label, y + 74, 51)
    ink(value, y + 201, 140)
    for (const x of [78, 970]) box(x, y + 150, 32, 24, 6, navy)
  }
  function tick(x, y) {
    box(x, y, 70, 70, 9, navy)
    line(`M${x + 14} ${y + 34}l18 18 42 -52`, gold, 12)
  }
  function fill(path, color) {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }

  switch (s.id) {
    case 'cafe':
      receipt(80, 1070)
      text('Café des intérêts', 192, 84, navy, serif)
      ink(`${s.amount}/mois à ${s.rate} par an`, 293, 48)
      rule(362)
      row('Versements', s.paid, 430)
      row('Intérêts', s.interest, 516)
      ink(s.total, 650, 114)
      ink('Simulation hors frais et impôts', 757, 41)
      box(132, 816, 816, 89, 8, gold)
      ink('Temps d’attente : 42 ans', 860, 51)
      ink('1 expresso', 971, 53)
      line('M370 991L715 947M390 949L700 985', red, 7)
      note('1 chocolat chaud', 1066, 62, red)
      break
    case 'retour':
      heading('« C’est moi qui invite ! »')
      line('M180 369L540 535', '#ff9485', 17)
      line('M540 535L900 369M835 360L900 369L866 424', gold, 17)
      for (const [x, y, label] of [[180, 301, s.price], [540, 594, s.low], [900, 301, s.price]]) {
        text(label, y, 56, cream, sans, x, 'center', 264)
      }
      text('+100 %', 376, 56, gold)
      text(`Gain sur le cours : ${s.gain}`, 708, 61)
      text('Hors frais et dividendes', 784, 40)
      receipt(864, 278)
      row('Restaurant', 'Homard', 935)
      rule(1003)
      row('Addition', s.bill, 1082, red)
      break
    case 'passif':
      heading('CDD • 2 semaines en août')
      text('Bilan annuel du poste', 269, 49)
      counter(340, 'Achats automatiques d’ETF', '12')
      counter(692, 'Consultations manuelles', s.views, gold)
      text(`365 jours × ${s.checks} coups d’œil`, 1086, 48)
      text('Ouvrir. Souffler du nez. Refermer.', 1178, 53, cream, serif)
      break
    case 'alerte':
      heading('La bonne affaire')
      line('M626 231 Q410 256 540 395', cream, 12)
      fill('M100 560L440 310H640L980 560V1170H100Z', gold)
      box(503, 360, 74, 74, 37, navy)
      ink('−' + s.drop, 574, 112, red)
      ink('150 €', 712, 65)
      line('M430 731L650 689', red, 9)
      ink(s.target, 865, 148)
      ink('Prix de départ : 100 €', 1014)
      ink('Surcoût : +' + s.extra, 1106, 51, red)
      break
    case 'diversification':
      heading('Trois enveloppes')
      ;['PEA', 'Assurance vie', 'Compte-titres'].forEach((label, i) => {
        const y = 287 + i * 277
        fill(`M130 ${y + 108}l410 -127 410 127v114H130Z`, '#bb853d')
        box(191, y + 20, 698, 155, 16, cream)
        ink('ETF Monde', y + 70, 53)
        fill(`M130 ${y + 108}l410 37 410 -37v130H130Z`, gold)
        ink(label, y + 189, 47)
      })
      text('3 mots de passe différents', 1172, 55)
      break
    case 'dividendes':
      heading('Les courses du jour')
      card(275, 886)
      row('Dividendes', '2,40 €', 374, green)
      rule(463)
      ;['Pain', 'Lait', 'Persil', 'Fromage', 'Lessive'].forEach((item, i) => {
        const y = 555 + i * 121
        if (i === 2) {
          box(129, y - 51, 805, 102, 14, gold)
          tick(170, y - 35)
        } else line(`M170 ${y - 35}h70v70h-70Z`, blue, 5)
        text(item, y, 55, navy, sans, 300, 'left')
      })
      break
    case 'horizon':
      heading('Profil investisseur')
      card(288, 839)
      ;[['Horizon de placement', '25 ans'], ['Alertes de cours', 'Chaque seconde']].forEach(([label, choice], i) => {
        const y = 405 + 400 * i
        ink(label, y, 54, blue)
        tick(149, y + 116)
        text(choice, y + 153, 82, navy, serif, 272, 'left', 655)
      })
      rule(699)
      break
    case 'krach':
      heading('Petites annonces')
      counter(291, 'ETF Monde • lundi', '−2 %')
      card(655, 486, gold)
      fill('M305 882V806L383 790L443 716H655L731 794L800 816V882Z', navy)
      fill('M422 789L467 737H540V789ZM562 737H639L687 789H562Z', gold)
      for (const x of [417, 695]) {
        box(x - 52, 838, 104, 104, 52, navy)
        box(x - 23, 867, 46, 46, 23, gold)
      }
      ink('Clio • prix ferme', 1043, 73)
      break
    case 'frais':
      heading('Un samedi rentable')
      receipt(280, 435)
      ink('Frais annuels sur ' + s.capital, 371, 50)
      ink('0,20 % → 0,15 %', 478, 61)
      rule(553)
      ink('Économie : ' + s.saving, 634, 57, green)
      receipt(808, 332, gold)
      ink('Dîner livré • 20 h 30', 899, 51)
      ink('32 €', 1045, 116)
      break
    case 'urgence':
      heading('Fonds d’urgence')
      card(287, 351)
      ink('6 mois sur 6', 392, 78)
      for (let i = 0; i < 6; i++) box(145 + i * 134, 495, 117, 65, 12, green)
      line('M80 733Q540 905 1000 733', gold, 9)
      for (const x of [197, 407, 617, 827]) {
        const y = 817 - Math.round((x - 540) ** 2 / 2450)
        fill(`M${x} ${y}h100v210q0 52-59 52h-109q-85-60 68-110Z`, cream)
        box(x + 33, y - 42, 27, 86, 7, gold)
        box(x, y + 54, 100, 19, 0, blue)
      }
      text('Lave-linge • toujours en panne', 1160, 51)
      break
    case 'cadeau':
      heading('Bon cadeau • 6 ans')
      card(296, 663)
      box(78, 450, 924, 68, 0, gold)
      box(497, 296, 86, 275, 0, gold)
      line('M540 478C147 203 226 657 540 478C933 203 854 657 540 478', red, 21)
      ink('1 part d’ETF Monde', 694, 80)
      ink('Des milliers d’entreprises', 838, 51)
      note('On va où ?', 1091, 84)
      break
    case 'moyenne':
      heading('Prix de revient')
      card(265, 481)
      row('1ʳᵉ action', '100 €', 362)
      row('2ᵉ action', '50 €', 483)
      rule(555)
      ink('Moyenne : ' + s.mean, 650, 73, green)
      for (const x of [115, 565]) {
        box(x, 892, 404, 224, 18, cream)
        box(x - 15, 850, 434, 72, 10, gold)
        fill(`M${x + 136} 947h95v66l68 34v27h-99v-24h-27v24h-37Z`, navy)
      }
      break
    case 'bilan':
      heading('Relevé mensuel')
      receipt(300, 831)
      ink('Variation du solde', 409)
      ink('+' + s.change, 569, 132, green)
      rule(694)
      row('Versement', '+' + s.deposit, 785)
      row('Autres flux', '0 €', 900)
      rule(962)
      row('Résultat', '−' + s.loss, 1046, red)
      break
    case 'retraite':
      heading('Ma retraite')
      card(266, 881)
      box(118, 503, 843, 389, 24, gold)
      ;['Vendredi', 'Samedi', 'Dimanche', 'Lundi'].forEach((day, i) => {
        const y = 399 + i * 198
        text(day, y, 55, navy, sans, 163, 'left')
        text(['Départ', 'Retraite', 'Retraite', 'Reprise'][i], y, 58, navy, serif, 914, 'right')
      })
      break
    case 'limite':
      heading('Ordre non exécuté')
      text('Budget : 50 €', 282, 64)
      card(410, 606)
      row('Plus bas', '50,00 €', 507)
      rule(583)
      line('M200 626V801M177 647L200 624L223 647M177 778L200 801L223 778', red, 10)
      ink('0,01 €', 715, 127, red)
      rule(844)
      row('Limite', '49,99 €', 930)
      text('Cours suivant : 65 €', 1135, 65)
      break
    case 'crypto':
      box(149, 94, 782, 1070, 100, cream)
      box(392, 140, 296, 46, 23, navy)
      ink('Samedi', 298, 77)
      ink('Temps d’écran', 403, 51, blue)
      for (let i = 0; i < 17; i++) {
        const h = 45 + (i * 47) % 212
        box(228 + i * 37, 768 - h, 26, h, 9, i > 11 ? gold : blue)
      }
      ink('« Si j’avais gardé »', 874, 58)
      ink('17 fois', 1019, 112)
      break
    case 'famille':
      heading('Noël • plan de table')
      text('Depuis les −40 %', 270, 56)
      box(290, 420, 500, 623, 166, cream)
      for (const y of [559, 731, 903]) {
        for (const x of [393, 687]) {
          box(x - 65, y - 65, 130, 130, 65, gold)
          box(x - 51, y - 51, 102, 102, 51, cream)
          box(x < 540 ? 189 : 811, y - 52, 80, 104, 22, blue)
        }
      }
      for (const [label, y] of [['Mon beau-frère', 417], ['Moi', 1050]]) {
        box(280, y - 53, 520, 106, 19, gold)
        ink(label, y, 54)
      }
      break
    case 'independance':
      heading('Famille')
      box(242, 261, 760, 193, 46, gold)
      text('Avec 1 500 € par mois,', 324, 51, navy, sans, 619)
      text('on peut rentrer ?', 394, 51, navy, sans, 619)
      text('Papa et maman', 549, 46, cream, sans, 87, 'left')
      ;['Studio à louer', 'T2 à louer', 'Duplex à louer'].forEach((label, i) => {
        const y = 613 + i * 184
        box(78, y, 792, 154, 30, cream)
        fill(`M134 ${y + 73}l55 -49 55 49v50H134Z`, blue)
        box(177, y + 86, 25, 38, 0, gold)
        text(label, y + 81, 55, navy, sans, 284, 'left')
      })
      break
    case 'equilibre':
      heading('Rééquilibrage')
      text('Actions inchangées : ' + s.stocks, 277, 51)
      ;[[s.before, s.start], [s.after, s.end]].forEach(([share, total], i) => {
        const y = 359 + i * 450
        card(y, 305)
        row(i ? 'Après' : 'Avant', total, y + 75)
        box(140, y + 142, 800, 97, 13, gold)
        box(140, y + 142, i ? 640 : 600, 97, 13, blue)
        text(share + ' d’actions', y + 193, 47, cream, sans, 445)
      })
      text('Garage : −' + s.invoice + ' en liquidités', 738, 53, gold)
      break
    case 'papier':
      receipt(103, 1031)
      text('Avis de recherche', 232, 85, navy, serif)
      ink('Depuis 2019', 363, 65, red)
      rule(449)
      fill('M342 535H642L758 651V878H342Z', gold)
      line('M342 535H642L758 651V878H342ZM642 535V651H758', navy, 9)
      c.setLineDash([12, 12])
      line('M550 548V863M356 708H746', navy, 4)
      c.setLineDash([])
      ink('Papier plié en quatre', 987, 61)
      ink('Ventes paniques : 0', 1074, 45, green)
      break
    default:
      throw new Error('Illustration inconnue')
  }
  text('Épargnant Libre', 1280, 51, gold, serif)
  return canvas
}
