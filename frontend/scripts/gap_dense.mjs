/**
 * Dense scan for blank frames, the way a real scroll sees them.
 *
 * Discrete samples can skip over a gap entirely. This steps through the hand-over in
 * small increments and measures each frame's own brightness spread, so a flat frame is
 * caught wherever it occurs.
 *
 * Run:  RR_CHROME=<chrome> node scripts/gap_dense.mjs
 */

import { chromium } from 'playwright'

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 30000 })
await page.waitForTimeout(3200)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
const rows = []

// Fine steps: a blank band narrower than the old 0.04 stride would have been missed.
for (let fraction = 0.38; fraction <= 0.5; fraction += 0.005) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(900)

  // Measure the rendered frame's own spread of brightness.
  const buffer = await page.screenshot({ clip: { x: 760, y: 60, width: 620, height: 700 } })
  const stats = await page.evaluate(async (bytes) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + bytes
    await image.decode()
    const scale = 0.25
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let min = 255
    let max = 0
    for (let i = 0; i < data.length; i += 4) {
      const v = (data[i] + data[i + 1] + data[i + 2]) / 3
      if (v < min) min = v
      if (v > max) max = v
    }
    return { spread: Math.round(max - min), mean: Math.round((min + max) / 2) }
  }, buffer.toString('base64'))

  rows.push({ fraction: Number(fraction.toFixed(3)), ...stats })
}

// A flat dark frame is the bug: near-zero spread and near-black mean.
const blank = rows.filter((row) => row.spread < 12)
console.log(JSON.stringify({ blankCount: blank.length, blank, worst: rows.slice().sort((a, b) => a.spread - b.spread).slice(0, 5), errors }, null, 1))
await browser.close()
