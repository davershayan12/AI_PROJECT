/**
 * Prove the paper actually waves.
 *
 * Renders the same frame at two times and compares pixels. A static paper field
 * would give near-identical output; a waving one changes substantially, especially
 * where the vortex is dense.
 *
 * Run:  RR_CHROME=<chrome> node scripts/wave_check.mjs
 */

import { chromium } from 'playwright'

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 30000 })
await page.waitForTimeout(3200)

const canvas = page.locator('.rr-canvas canvas')

// Capture the vortex region (right of the copy) at two moments.
const clip = { x: 620, y: 40, width: 780, height: 820 }
const first = await canvas.screenshot({ clip })
const a = await page.evaluate(async (bytes) => {
  const image = new Image()
  image.src = 'data:image/png;base64,' + bytes
  await image.decode()
  const canvasEl = document.createElement('canvas')
  canvasEl.width = image.width
  canvasEl.height = image.height
  const ctx = canvasEl.getContext('2d')
  ctx.drawImage(image, 0, 0)
  return Array.from(ctx.getImageData(0, 0, image.width, image.height).data)
}, first.toString('base64'))

await page.waitForTimeout(900)
const second = await canvas.screenshot({ clip })
const b = await page.evaluate(async (bytes) => {
  const image = new Image()
  image.src = 'data:image/png;base64,' + bytes
  await image.decode()
  const canvasEl = document.createElement('canvas')
  canvasEl.width = image.width
  canvasEl.height = image.height
  const ctx = canvasEl.getContext('2d')
  ctx.drawImage(image, 0, 0)
  return Array.from(ctx.getImageData(0, 0, image.width, image.height).data)
}, second.toString('base64'))

let changed = 0
let total = 0
let sumDelta = 0
for (let i = 0; i < a.length; i += 4) {
  const delta = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
  total += 1
  sumDelta += delta
  if (delta > 12) changed += 1
}

console.log(JSON.stringify({
  changedFraction: Number((changed / total).toFixed(4)),
  meanDelta: Number((sumDelta / total).toFixed(2)),
  errors,
}, null, 1))
await browser.close()
