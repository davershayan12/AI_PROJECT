import * as THREE from 'three'

const WIDTH = 1024
const HEIGHT = 1448

function mulberry32(seed: number) {
  return () => {
    let t = seed += 0x6d2b79f5
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

function textureFromCanvas(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

function makePaperCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  return { canvas, context: canvas.getContext('2d')! }
}

export function makeDirtyTexture(seed: number) {
  const { canvas, context: ctx } = makePaperCanvas()
  const random = mulberry32(seed)

  ctx.clearRect(0, 0, WIDTH, HEIGHT)
  ctx.beginPath()
  ctx.moveTo(14 + random() * 28, 0)
  for (let x = 110; x < WIDTH; x += 110) ctx.lineTo(x, (random() - 0.5) * 16)
  ctx.lineTo(WIDTH, 14 + random() * 28)
  for (let y = 110; y < HEIGHT; y += 110) ctx.lineTo(WIDTH + (random() - 0.5) * 16, y)
  ctx.lineTo(WIDTH - 14 - random() * 28, HEIGHT)
  for (let x = WIDTH - 110; x > 0; x -= 110) ctx.lineTo(x, HEIGHT + (random() - 0.5) * 16)
  ctx.lineTo(0, HEIGHT - 14 - random() * 28)
  for (let y = HEIGHT - 110; y > 0; y -= 110) ctx.lineTo((random() - 0.5) * 16, y)
  ctx.closePath()
  ctx.save()
  ctx.clip()
  ctx.fillStyle = '#d9c9a0'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 250, WIDTH / 2, HEIGHT / 2, 950)
  vignette.addColorStop(0, 'rgba(255,248,225,0)')
  vignette.addColorStop(1, 'rgba(77,48,18,.42)')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  for (let i = 0; i < 4 + Math.floor(random() * 4); i += 1) {
    const x = random() * WIDTH
    const y = random() * HEIGHT
    const radius = 45 + random() * 125
    const stain = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius)
    stain.addColorStop(0, 'rgba(104,63,27,.05)')
    stain.addColorStop(0.72, 'rgba(116,75,31,.15)')
    stain.addColorStop(0.9, 'rgba(83,49,22,.25)')
    stain.addColorStop(1, 'rgba(120,80,38,0)')
    ctx.fillStyle = stain
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }

  ctx.lineCap = 'round'
  for (let i = 0; i < 18; i += 1) {
    const x = 70 + random() * 850
    const y = 160 + random() * 1080
    ctx.strokeStyle = random() > 0.5 ? 'rgba(31,42,53,.55)' : 'rgba(48,47,40,.46)'
    ctx.lineWidth = 2 + random() * 4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + 28, y - 38, x + 45, y + 40, x + 82, y - 5)
    ctx.bezierCurveTo(x + 105, y - 31, x + 122, y + 22, x + 150, y - 2)
    ctx.stroke()
  }

  for (let i = 0; i < 5; i += 1) {
    const x = 80 + random() * 700
    const y = 180 + random() * 1060
    ctx.strokeStyle = 'rgba(63,41,32,.62)'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 300 + random() * 180, y + (random() - 0.5) * 12)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(40,34,27,.42)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x + 18, y - 5)
    ctx.lineTo(x + 260, y + 10)
    ctx.stroke()
  }

  for (let i = 0; i < 9; i += 1) {
    const x = random() * WIDTH
    const y = random() * HEIGHT
    const radius = 12 + random() * 42
    ctx.fillStyle = 'rgba(42,35,27,.16)'
    ctx.beginPath()
    ctx.ellipse(x, y, radius, radius * 0.58, random() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let i = 0; i < 8; i += 1) {
    const x = (i / 7) * WIDTH
    ctx.strokeStyle = 'rgba(84,59,33,.17)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + (random() - 0.5) * 70, HEIGHT)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,246,216,.3)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x + 4, 0)
    ctx.lineTo(x + 5 + (random() - 0.5) * 70, HEIGHT)
    ctx.stroke()
  }

  ctx.restore()
  const image = ctx.getImageData(0, 0, WIDTH, HEIGHT)
  for (let i = 0; i < image.data.length; i += 4) {
    if (image.data[i + 3] === 0) continue
    const grain = Math.round((random() - 0.5) * 24)
    image.data[i] = Math.max(0, Math.min(255, image.data[i] + grain))
    image.data[i + 1] = Math.max(0, Math.min(255, image.data[i + 1] + grain))
    image.data[i + 2] = Math.max(0, Math.min(255, image.data[i + 2] + grain))
  }
  ctx.putImageData(image, 0, 0)
  ctx.strokeStyle = 'rgba(87,54,28,.36)'
  ctx.lineWidth = 7
  ctx.stroke()
  return textureFromCanvas(canvas)
}

export function makeCleanTexture(seed: number) {
  const { canvas, context: ctx } = makePaperCanvas()
  const random = mulberry32(seed)
  ctx.fillStyle = '#fbfbf8'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.fillStyle = '#1a2933'
  ctx.fillRect(96, 124, 390, 18)
  ctx.fillStyle = '#59656b'
  ctx.font = '600 28px Arial, sans-serif'
  ctx.fillText(`REPORT 0${seed % 4 + 1}`, 96, 196)
  ctx.fillStyle = '#26343c'
  ctx.fillRect(96, 238, 650, 6)
  for (let i = 0; i < 16; i += 1) {
    const y = 310 + i * 54
    const width = 540 + random() * 300
    ctx.fillStyle = i % 5 === 0 ? '#c9d1d2' : '#dfe4e3'
    ctx.beginPath()
    ctx.roundRect(96, y, width, i % 5 === 0 ? 9 : 6, 4)
    ctx.fill()
  }
  ctx.fillStyle = '#3b6cff'
  ctx.fillRect(735, 990, 150, 120)
  ctx.fillStyle = '#dbe4ff'
  ctx.fillRect(759, 1025, 18, 65)
  ctx.fillRect(792, 1008, 18, 82)
  ctx.fillRect(825, 1042, 18, 48)
  ctx.fillStyle = '#aeb9ba'
  ctx.fillRect(96, 1320, 830, 3)
  return textureFromCanvas(canvas)
}

export function makeCoverTexture() {
  const { canvas, context: ctx } = makePaperCanvas()
  ctx.fillStyle = '#fbfbf8'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.fillStyle = '#53616a'
  ctx.font = '600 28px Arial, sans-serif'
  ctx.fillText('RESEARCHRADAR  /  FINAL REVIEW', 96, 140)
  ctx.fillStyle = '#13252d'
  ctx.font = '700 88px Arial, sans-serif'
  ctx.fillText('COMPILED', 96, 480)
  ctx.fillStyle = '#56636a'
  ctx.font = '36px Arial, sans-serif'
  ctx.fillText('All your pages. One document.', 96, 552)
  ctx.fillStyle = '#3b6cff'
  ctx.fillRect(96, 630, 120, 12)
  ctx.fillStyle = '#d9dedd'
  for (let i = 0; i < 8; i += 1) ctx.fillRect(96, 730 + i * 58, 600 + (i % 3) * 65, 6)
  ctx.fillStyle = '#7e898a'
  ctx.font = '600 22px Arial, sans-serif'
  ctx.fillText('EDITED DRAFT · REVIEW BEFORE USE', 96, 1360)
  return textureFromCanvas(canvas)
}

export function makeStampTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 230
  const ctx = canvas.getContext('2d')!
  ctx.translate(360, 115)
  ctx.rotate(-12 * Math.PI / 180)
  ctx.strokeStyle = '#8a2424'
  ctx.lineWidth = 12
  ctx.strokeRect(-330, -84, 660, 168)
  ctx.fillStyle = '#8a2424'
  ctx.font = '700 88px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('COMPILED', 0, 0)
  return textureFromCanvas(canvas)
}

export function makeHaloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(128, 128, 4, 128, 128, 128)
  gradient.addColorStop(0, 'rgba(77,159,255,.42)')
  gradient.addColorStop(0.35, 'rgba(42,113,190,.18)')
  gradient.addColorStop(1, 'rgba(20,64,110,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 256)
  return textureFromCanvas(canvas)
}

export function createTextureSet() {
  return {
    dirty: Array.from({ length: 4 }, (_, index) => makeDirtyTexture(101 + index * 177)),
    clean: Array.from({ length: 4 }, (_, index) => makeCleanTexture(220 + index)),
    cover: makeCoverTexture(),
    stamp: makeStampTexture(),
    halo: makeHaloTexture(),
  }
}

export type PaperTextureSet = ReturnType<typeof createTextureSet>
