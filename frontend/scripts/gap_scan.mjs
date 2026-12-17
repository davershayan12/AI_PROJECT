/**
 * Find the blank gap between sections 2 and 3.
 *
 * Sweeps scroll positions through the hand-over and records, for each frame, whether
 * any scene is actually drawing. A blank frame is one where the canvas is a flat colour.
 *
 * Run:  RR_CHROME=<chrome> node scripts/gap_scan.mjs
 */

import { chromium } from 'playwright'

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 30000 })
await page.waitForTimeout(3200)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
const rows = []

for (let fraction = 0.26; fraction <= 0.42; fraction += 0.02) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(1600)

  // Sample the canvas: how much of it is not a single flat colour?
  const stats = await page.evaluate(() => {
    const canvas = document.querySelector('.rr-canvas canvas')
    if (!canvas) return null
    const copy = document.createElement('canvas')
    copy.width = 120
    copy.height = 75
    const ctx = copy.getContext('2d')
    ctx.drawImage(canvas, 0, 0, 120, 75)
    const data = ctx.getImageData(0, 0, 120, 75).data
    let min = 255
    let max = 0
    for (let i = 0; i < data.length; i += 4) {
      const value = (data[i] + data[i + 1] + data[i + 2]) / 3
      if (value < min) min = value
      if (value > max) max = value
    }
    const overlay = document.querySelector('div[style*="monospace"]')
    return {
      brightnessRange: Math.round(max - min),
      progress: overlay?.innerText.match(/S\d: [\d.]+/g) ?? [],
    }
  })

  rows.push({ fraction: Number(fraction.toFixed(2)), ...stats })
}

console.log(JSON.stringify({ rows, errors }, null, 1))
await browser.close()
