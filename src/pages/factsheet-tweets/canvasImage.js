import { holdingSecurities } from './holdingSecurities.js'
import { imageDate } from '../../lib/imageDate.js'
import { roundedComposition } from '../../data/index-concentration-core.js'
import { INDEX_RIBBON_ART } from './visualIdentity.js'
import { factsheetCurrency } from './performanceCurrency.js'
import { countryName, companyLabel, plainLabel, sectorLabel, sortedRows } from './editorial.js'
import { countryFlag, drawFlag, drawSector } from './reliefArt.js'
import { companyLogo, companyInitials } from './companyLogos.js'

const W = 1600
const C = { ink: '#291016', navy: '#38170f', rule: '#673c342b', negative: '#d52e39', positive: '#064d4e', background: '#fff7e7', muted: '#603a30' }
const font = (ctx, size, weight = 400, serif = false) => { ctx.font = `${weight} ${size}px ${serif === 'title' ? 'ExportEditorial, Georgia, serif' : serif ? 'Georgia, serif' : 'Arial, sans-serif'}` }
function lines(ctx, value, width) {
  const out = []
  for (const paragraph of String(value).split('\n')) {
    let line = ''
    for (const word of paragraph.match(/\S+(?:[\u00a0\u202f]\S+)*/g) ?? []) {
      if (ctx.measureText(line ? `${line} ${word}` : word).width <= width) { line = line ? `${line} ${word}` : word; continue }
      if (line) { out.push(line); line = '' }
      // Unusual long names wrap rather than disappear behind an ellipsis.
      for (const char of word) {
        if (line && ctx.measureText(line + char).width > width) { out.push(line); line = '' }
        line += char
      }
    }
    if (line) out.push(line)
  }
  return out
}
function block(ctx, text, width, size, weight = 400, serif = false) {
  font(ctx, size, weight, serif)
  const wrapped = lines(ctx, text, width)
  return { lines: wrapped, size, weight, serif, height: wrapped.length * size * 1.23 }
}
function draw(ctx, b, x, y, align = 'left', color = C.ink) {
  font(ctx, b.size, b.weight, b.serif); ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = color
  b.lines.forEach((line, i) => ctx.fillText(line, x, y + i * b.size * 1.23))
}
function fit(ctx, text, width, size, min = 48, serif = true) {
  font(ctx, size, 700, serif)
  while (ctx.measureText(text).width > width && size > min) font(ctx, --size, 700, serif)
  return block(ctx, text, width, size, 700, serif)
}
const percent = (n, signed = false) => `${signed && n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`
function displayLabel(name) {
  return plainLabel(name)
    .replace(/Technologies de l.info\.?/i, 'Technologie')
    .replace(/Services de communication/i, 'Communication')
    .replace(/Consommation discrétionnaire|Consommation cyclique/i, 'Conso cyclique')
    .replace(/Consommation de base/i, 'Conso de base')
    .replace(/Services financiers/i, 'Finance')
    .replace(/^Conso Cyclique$/i, 'Conso cyclique')
    .replace(/^Conso non Cyclique$/i, 'Conso non cyclique')
}
// Only display aliases: no grouping of share classes or change to their weights.
export function imageCompanyLabel(name) {
  const labels = { 'ADVANCED MICRO DEVICES': 'AMD', 'SPACE EXPLORATION TECHNOLOGIES COR': 'SpaceX', 'AIR LIQUIDE SA': 'Air Liquide', 'SAFRAN SA': 'Safran', 'BNP PARIBAS': 'BNP Paribas' }
  if (labels[name]) return labels[name]
  if (name === 'SAMSUNG ELECTRONICS PREF') return 'Samsung Electronics (préférentielles)'
  return companyLabel(name)
    .replace(/ \(classe ([ABC])\)$/, ' ($1)')
    .replace(/^HSBC HOLDING PLC(?: GBP)?$/i, 'HSBC')
    .replace(/^ROCHE HLDG AG-GENUSS(?: CHF)?$/i, 'Roche')
    .replace(/^NOVARTIS AG-REG$/i, 'Novartis')
    .replace(/^SHELL PLC(?: EUR)?$/i, 'Shell')
    .replace(/^NESTLE SA-REG$/i, 'Nestlé')
}
export function compositionCompanyLabel(name) {
  const aliases = {
    'SIEMENS ENERGY AG': 'Siemens Energy', 'SIEMENS HEALTHINEERS AG': 'Siemens Healthineers',
    'AIRBUS SE-BERLIN': 'Airbus', 'AIRBUS SE PARIS': 'Airbus',
    'DEUTSCHE TELEKOM NAM (XETRA)': 'Deutsche Telekom', 'INFINEON TECHNOLOGIES AG': 'Infineon',
    'MUENCHENER RUECKVER AG-REG': 'Munich Re', 'DEUTSCHE BANK NAMEN': 'Deutsche Bank', 'DHL GROUP (XETRA)': 'DHL Group',
    'GOLDMAN SACHS GROUP INC': 'Goldman Sachs', 'CATERPILLAR INC': 'Caterpillar', 'AMGEN INC': 'Amgen',
    'UNITEDHEALTH GROUP INC': 'UnitedHealth', 'TRAVELERS COMPANIES': 'Travelers', 'SHERWIN-WILLIAMS CO/THE': 'Sherwin-Williams',
    'VISA INC-CLASS A SHARES': 'Visa', 'ALPHABET INC CL A': 'Alphabet', 'TESLA INC': 'Tesla', 'ELI LILLY': 'Eli Lilly',
    'SK HYNIX': 'SK Hynix', 'SK SQUARE': 'SK Square', 'SAMSUNG ELECTRO MECHANICS LTD': 'Samsung Electro-Mechanics',
    'KB FINANCIAL GROUP': 'KB Financial', 'SHINHAN FINANCIAL GROUP': 'Shinhan Financial', 'SAMSUNG SDI LTD': 'Samsung SDI',
    'HANA FINANCIAL GROUP': 'Hana Financial', 'CELLTRION': 'Celltrion',
    'LVMH MOET HENNESSY LOUIS VUI': 'LVMH', 'L OREAL (PARIS)': 'L’Oréal', 'SANOFI - PARIS': 'Sanofi', 'AXA SA': 'AXA',
  }
  if (aliases[name.toUpperCase()]) return aliases[name.toUpperCase()]
  return imageCompanyLabel(name)
}

// Relief is composed dynamically: bevels, surface highlights and shadows carry no data.
function paper(ctx, height, width = W) {
  const wash=ctx.createLinearGradient(0,0,width,height)
  wash.addColorStop(0,'#fff9ec');wash.addColorStop(.55,'#f7eed9');wash.addColorStop(1,'#fff9ec')
  ctx.fillStyle=wash;ctx.fillRect(0,0,width,height)
}
function panel(ctx,x,y,width,height,style='peach',radius=55) {
  const palettes={peach:['#ffd9b5','#f8b08d','#efa481'],lavender:['#e3d4f5','#c1a7e1','#b79bd5'],mint:['#c4f4e8','#94dad3','#82ccc5'],ivory:['#fffcf2','#fff5df','#e7d6b4']}
  const colors=palettes[style]??palettes.peach
  ctx.save();ctx.shadowColor='#6b40294f';ctx.shadowBlur=22;ctx.shadowOffsetY=16
  const wash=ctx.createLinearGradient(x,y,x+width*.3,y+height)
  colors.forEach((color,i)=>wash.addColorStop(i/2,color))
  ctx.beginPath();ctx.roundRect(x,y,width,height,radius);ctx.fillStyle=wash;ctx.fill()
  ctx.shadowColor='transparent';ctx.lineWidth=4
  const edge=ctx.createLinearGradient(x,y,x,y+height)
  edge.addColorStop(0,'#ffffffd9');edge.addColorStop(.45,'#ffffff40');edge.addColorStop(1,'#8b654066')
  ctx.strokeStyle=edge;ctx.stroke()
  ctx.save();ctx.beginPath();ctx.roundRect(x+5,y+5,width-10,height-10,radius-4);ctx.clip()
  const shine=ctx.createLinearGradient(x,y,x,y+32)
  shine.addColorStop(0,'#ffffffb0');shine.addColorStop(1,'#ffffff00')
  ctx.fillStyle=shine;ctx.fillRect(x,y,width,32)
  ctx.beginPath();ctx.roundRect(x+12,y+10,width-24,height-23,radius-10)
  ctx.strokeStyle='#ffffff48';ctx.lineWidth=5;ctx.stroke();ctx.restore();ctx.restore()
}
export function logoSupport(ctx, image, name, x, y, size) {
  ctx.save()
  ctx.shadowColor = '#001c4038'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5
  ctx.beginPath(); ctx.roundRect(x, y, size, size, size * .23); ctx.fillStyle = '#f8fcff'; ctx.fill()
  ctx.shadowColor = 'transparent'; ctx.lineWidth = 1.5; ctx.strokeStyle = '#d2e8fa'; ctx.stroke()
  if (image) {
    // A white mark keeps its native colour on a dark insert; never recolour it.
    const dark = image.dataset?.support === 'dark'
    if (dark) { ctx.beginPath(); ctx.roundRect(x + 4, y + 4, size - 8, size - 8, size * .19); ctx.fillStyle = '#123c70'; ctx.fill() }
    const factor = Math.min(/\.(png|jpe?g|avif|webp|gif)(?:[?#]|$)/.test(image.src) ? 1 : Infinity, (size - 18) / image.width, (size - 18) / image.height)
    const w = image.width * factor, h = image.height * factor
    ctx.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h)
  } else {
    draw(ctx, block(ctx, companyInitials(name), size - 12, size * .34, 700), x + size / 2, y + size * .3, 'center', C.navy)
  }
  ctx.restore()
}
const plum = '#2b0d3d'
let typeface
function loadTypeface() {
  if (!typeface) {
    const url = `${import.meta.env.BASE_URL}asset-art/coulisses/outfit.woff2`
    const face = new FontFace('Coulisses', `url("${url}")`, { weight: '100 900' })
    typeface = face.load().then(font => document.fonts.add(font)).catch(() => {
      typeface = null
      // Keep exports usable if the local font cannot be decoded.
    })
  }
  return typeface
}

function card(ctx, x, y, w, h, color, radius = 30) {
  ctx.save()
  ctx.shadowColor = '#47263022'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 5
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
  ctx.restore()
}

// Positions are optical centres of capital letters. Accents and descenders
// can extend beyond them without changing the baseline of adjacent cells.
function caption(ctx, text, x, y, width, maxSize, weight, options = {}) {
  const { align = 'center', color = plum, rows = 1, height = Infinity } = options
  for (let size = maxSize; size >= 12; size--) {
    ctx.font = `${weight} ${size}px Coulisses, Arial, sans-serif`
    const words = text.split(/\s+/)
    if (words.some(word => ctx.measureText(word).width > width) && size > 22) continue
    const parts = rows === 1 ? [text] : lines(ctx, text, width)
    ctx.textBaseline = 'alphabetic'
    const metrics = parts.map(line => ctx.measureText(line))
    const step = Math.max(size * 1.08, ...metrics.slice(1).map((m, i) =>
      m.actualBoundingBoxAscent + metrics[i].actualBoundingBoxDescent + 2))
    if (parts.length > rows || metrics.some(m => m.width > width) ||
        (parts.length - 1) * step + size > height) continue
    ctx.textAlign = align
    ctx.fillStyle = color
    const baseline = y + ctx.measureText('H').actualBoundingBoxAscent / 2 - (parts.length - 1) * step / 2
    parts.forEach((line, i) => ctx.fillText(line, x, baseline + i * step))
    return
  }
  throw new Error(`Libellé trop long : ${text}`)
}

function brand(ctx, image, name, x, y) {
  if (!image) {
    caption(ctx, companyInitials(name), x, y, 150, 44, 800)
    return
  }
  const dark = image.dataset.support === 'dark'
  const limit = image.src.endsWith('.svg') ? Infinity : 1
  const factor = Math.min(limit, (image.src.endsWith('/amazon.svg') ? 168 : 186) / image.width, (dark ? 60 : 74) / image.height)
  const w = image.width * factor, h = image.height * factor
  // Only reversed marks need a contrasting background.
  if (dark) {
    ctx.fillStyle = '#202442'
    ctx.beginPath()
    ctx.roundRect(x - w/2 - 9, y - h/2 - 7, w + 18, h + 14, 12)
    ctx.fill()
  }
  // The single-colour Apple mark uses the same purple as the pictograms.
  if (image.src.endsWith('/apple.svg')) ctx.filter = 'brightness(0) invert(14%) sepia(45%) saturate(3550%) hue-rotate(258deg)'
  ctx.drawImage(image, x - w/2, y - h/2, w, h)
}

export function yearGrid(returns) {
  const years = [...returns].sort(([a], [b]) => a - b)
  const rows = []
  while (years.length) rows.push(years.splice(0, Math.ceil(years.length / Math.ceil(years.length / 5))))
  return rows
}

export async function renderFactsheetImage(sheet) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Impossible de créer l’image')
  const countries = sortedRows(sheet.countries).filter(([name]) => !/autres|others/i.test(name)).slice(0, 4)
  const sectors = sortedRows(sheet.sectors).filter(([name]) => !/autres|others/i.test(name)).slice(0, 4)
  const holdings = sortedRows(sheet.holdings).slice(0, 4)
  const [flags, logos] = await Promise.all([
    Promise.all(countries.map(([name]) => countryFlag(name))),
    Promise.all(holdings.map(row => companyLogo(sheet, row[0], holdingSecurities(sheet, row), 'mint'))),
    loadTypeface(),
  ])
  const bands = [
    ['PAYS', '#ffe6d9', countries, countryName, (i,x,y) => drawFlag(ctx, flags[i], x-60, y-43, 120, 86)],
    ['SECTEURS', '#ecdefd', sectors, name => displayLabel(sectorLabel(name)), (i,x,y) => drawSector(ctx, sectorLabel(sectors[i][0]), x-48, y-48, 96)],
    ['ENTREPRISES', '#ddf8e4', holdings, sheet.compositionOnly ? compositionCompanyLabel : imageCompanyLabel, (i,x,y) => brand(ctx, logos[i], holdings[i][0], x, y)],
  ].filter(([, , rows]) => rows.length)
  ctx.fillStyle = '#fcf8f1'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const count = sheet.constituents ?? sheet.indexFacts?.targetConstituents
  const width = Number.isFinite(count) ? 675 : 1000
  caption(ctx, sheet.index ?? sheet.title, 36, 61, width, 105, 860, {align:'left', rows:2, height:105})
  const subtitle = INDEX_RIBBON_ART[sheet.id]?.[1] ?? sheet.description ?? sheet.title
  caption(ctx, subtitle, 39, 164, width - 43, 40, 500, {align:'left', rows:2, height:86})
  if (Number.isFinite(count)) {
    card(ctx, 736, 104, 313, 88, '#ffcfb7', 23)
    const unit = sheet.constituents == null ? 'sociétés visées' : 'titres'
    caption(ctx, `${count.toLocaleString('fr-FR').replaceAll('\u202f', ' ')} ${unit}`, 892, 148, 278, 51, 760)
  }

  const grid = yearGrid(sheet.returns ?? [])
  const gap = 17
  const perfHeight = grid.length ? 76 + 114 * grid.length : 0
  let y = 238
  const averageHeight = (1281 - y - perfHeight - gap * (bands.length - Number(!grid.length))) / Math.max(1, bands.length)
  function section(title, color, height) {
    card(ctx, 21, y, 1038, height, color)
    caption(ctx, title, 49, y + 34, 980, 44, 815, {align:'left'})
  }
  function columns(rows, top, bottom, paint) {
    const w = 996 / rows.length
    rows.forEach(([name, value], i) => {
      const left = 42 + i * w
      ctx.fillStyle = '#5a26673b'
      if (i) ctx.fillRect(left, top, 2, bottom - top)
      paint(name, value, left + w / 2, w - 14, i)
    })
  }
  for (const [title, color, rows, format, icon] of bands) {
    const adjustment = bands.length === 3 ? { PAYS: 6, SECTEURS: 3, ENTREPRISES: -9 }[title] : 0
    const bandHeight = averageHeight + adjustment
    section(title, color, bandHeight)
    const h = bandHeight - 63
    columns(rows, y+66, y+bandHeight-22, (name, value, x, w, i) => {
      const scale = Math.min(1, h / 201)
      ctx.save()
      ctx.translate(x, y + 63 + h * .21)
      ctx.scale(scale, scale)
      icon(i, 0, 0)
      ctx.restore()
      caption(ctx, format(name), x, y + 63 + h * .54, w, 33, 500, {rows: 2, height: h * .31})
      caption(ctx, value > 0 && value < .005 ? '< 0,01 %' : percent(value), x, y + 63 + h * .81, w, Math.round(46*scale), 755)
    })
    y += bandHeight + gap
  }
  if (grid.length) {
    const currency = factsheetCurrency(sheet)
    section(`PERFORMANCES ANNUELLES${sheet.performance.kind === 'ETF' ? ' DE L’ETF' : ''}${currency ? ' EN ' + currency : ''}`, '#ffe8db', perfHeight)
    y += 68
    for (const row of grid) {
      columns(row, y+3, y+99, (year, value, x, w) => {
        caption(ctx, String(year), x, y+21, w, 34, 750)
        caption(ctx, Number.isFinite(value) ? percent(value, true) : 'Indisponible', x, y+70, w, 39, 750,
          {color: value > 0 ? '#167314' : value < 0 ? '#d52e32' : plum})
      })
      y += 114
    }
  }
  caption(ctx, 'Épargnant Libre', 540, 1314, 800, 42, 755)
  return canvas
}

export async function renderCompositionImage(sheet, composition) {
  if(!composition?.available) throw new Error('Composition indisponible')
  const logos=await Promise.all(composition.top.map(row=>companyLogo(sheet,row.name,row.securities)))
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  if(!ctx)throw new Error('Impossible de créer l’image')
  const width=1200,margin=44,columnW=538,gap=36
  const colors=['#e49c7b','#b49bd3','#6abbb6','#f2c3a4','#8470ae','#94d6c4','#cea4be','#467f83','#dfc4ec','#c99764','#f3e5c6']
  const values=roundedComposition(composition)
  const entries=[...composition.top.map((row,i)=>({name:compositionCompanyLabel(row.name),value:values[i],weight:row.weightPct,color:colors[i],image:logos[i]})),
    {name:'Autres entreprises',value:values[10],weight:composition.otherWeight,color:colors[10],other:true}]
  const title=block(ctx,sheet.index??sheet.title,width-margin*2,76,700)
  const titleY=38,donutTop=titleY+title.height+28,diameter=600
  const legendTop=donutTop+diameter+60
  const rows=[]
  for(let i=0;i<entries.length;i+=2){
    const cells=entries.slice(i,i+2).map(entry=>({...entry,label:block(ctx,entry.name,columnW-124,36,500),valueBlock:block(ctx,entry.value===0&&entry.weight>0?'< 0,01 %':percent(entry.value),columnW-124,42,700)}))
    rows.push({cells,height:Math.max(...cells.map(cell=>cell.label.height+cell.valueBlock.height+18),92)+26})
  }
  const height=Math.ceil(legendTop+rows.reduce((sum,row)=>sum+row.height,0)+90)
  canvas.width=width;canvas.height=height;paper(ctx,height,width)
  draw(ctx,title,width/2,titleY,'center',C.navy)
  panel(ctx,margin,donutTop-8,width-margin*2,diameter+44,'lavender')
  const cx=width/2,cy=donutTop+diameter/2+10,outer=diameter/2-20,inner=185
  let angle=-Math.PI/2
  for(const entry of entries){
    const end=angle+entry.weight/100*Math.PI*2
    if(end>angle){ctx.beginPath();ctx.arc(cx,cy,outer,angle,end);ctx.arc(cx,cy,inner,end,angle,true);ctx.closePath();ctx.fillStyle=entry.color;ctx.fill();ctx.strokeStyle='#84669a';ctx.lineWidth=1.5;ctx.stroke()}
    angle=end
  }
  draw(ctx,fit(ctx,percent(composition.topWeight),inner*2-20,78,58,false),cx,cy-58,'center')
  draw(ctx,block(ctx,'Top 10',inner*2-20,42,700),cx,cy+49,'center',C.navy)
  let y=legendTop
  for(const row of rows){
    row.cells.forEach((entry,i)=>{
      const x=margin+i*(columnW+gap)
      ctx.fillStyle=entry.color;ctx.beginPath();ctx.roundRect(x,y+5,8,row.height-30,4);ctx.fill()
      if(entry.other){
        const dateX=margin+columnW+gap+24
        draw(ctx,block(ctx,'Composition au',columnW-48,32,500),dateX,y+3,'left',C.navy)
        draw(ctx,block(ctx,imageDate(composition.asOf),columnW-48,41,700),dateX,y+48,'left',C.navy)
      }
      if(!entry.other)logoSupport(ctx,entry.image,entry.name,x+20,y+13,68)
      draw(ctx,entry.valueBlock,x+104,y+3,'left',C.navy)
      draw(ctx,entry.label,x+104,y+entry.valueBlock.height+12,'left',C.navy)
    });y+=row.height
  }
  draw(ctx,block(ctx,'Épargnant Libre',width-88,34,700),width/2,height-57,'center',C.navy)
  return canvas
}
