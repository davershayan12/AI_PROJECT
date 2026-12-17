/**
 * Scan the WHOLE page for blank frames, at the real browser's aspect ratio.
 *
 * Previous scans covered only one band around 0.38–0.50. A gap anywhere else in the
 * scroll would have been missed, and a short viewport (a laptop with browser chrome
 * eating ~1000px of height in a 1440-wide window) changes which part of the rig each
 * scroll fraction maps to.
 *
 * Run:  RR_CHROME=<chrome> node scripts/gap_whole.mjs
 */

import { chromium } from 'playwright'

const VIEWPORT = { width: 1432, height: 690 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 30000 })
await page.waitForTimeout(3200)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
const rows = []

// Whole page, fine enough to catch a narrow band anywhere.
for (let fraction = 0; fraction <= 1.0001; fraction += 0.01) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(750)

  const buffer = await page.screenshot({
    clip: { x: Math.round(VIEWPORT.width * 0.55), y: 40, width: Math.round(VIEWPORT.width * 0.4), height: 400 },
  })
  const stats = await page.evaluate(async (bytes) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + bytes
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * 0.25)
    canvas.height = Math.round(image.height * 0.25)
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
    return { spread: Math.round(max - min) }
  }, buffer.toString('base64'))

  const overlay = await page.evaluate(
    () => document.querySelector('div[style*="monospace"]')?.innerText.split('\n')[0] ?? '',
  )
  rows.push({ fraction: Number(fraction.toFixed(2)), spread: stats.spread, camera: overlay })
}

const blank = rows.filter((row) => row.spread < 12)
console.log(JSON.stringify({ viewport: VIEWPORT, pageHeight: total, blankCount: blank.length, blank, errors }, null, 1))
await browser.close()
