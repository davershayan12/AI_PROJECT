/**
 * Dense blank-frame hunt at one exact viewport.
 *
 * A "blank" is a frame where the scene is missing: very dark AND very flat. Screenshots of
 * the scene region are measured directly, and any suspicious frame is written to disk so it
 * can be inspected instead of trusted as a number.
 *
 * Run:  RR_CHROME=<chrome> node scripts/blank_hunt.mjs
 */

import { chromium } from 'playwright'

const VIEWPORT = { width: 1432, height: 690 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 30000 })
await page.waitForTimeout(3200)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
const rows = []

// Sample the right half, away from the text scrim, so copy never masks a missing scene.
const clip = { x: Math.round(VIEWPORT.width * 0.5), y: 20, width: Math.round(VIEWPORT.width * 0.45), height: 340 }

for (let fraction = 0; fraction <= 1.0001; fraction += 0.01) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(820)

  const buffer = await page.screenshot({ clip })
  const stats = await page.evaluate(async (bytes) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + bytes
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * 0.3)
    canvas.height = Math.round(image.height * 0.3)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let sum = 0
    let min = 255
    let max = 0
    for (let i = 0; i < data.length; i += 4) {
      const v = (data[i] + data[i + 1] + data[i + 2]) / 3
      sum += v
      if (v < min) min = v
      if (v > max) max = v
    }
    return { mean: Math.round(sum / (data.length / 4)), spread: Math.round(max - min) }
  }, buffer.toString('base64'))

  const fractionLabel = Number(fraction.toFixed(2))
  rows.push({ fraction: fractionLabel, ...stats })
  if (stats.mean < 26 && stats.spread < 20) {
    await page.screenshot({ path: `screenshots/suspect-${Math.round(fractionLabel * 100)}.png` })
  }
}

const suspects = rows.filter((row) => row.mean < 26 && row.spread < 20)
const darkest = rows.slice().sort((a, b) => a.mean - b.mean).slice(0, 6)
console.log(JSON.stringify({ suspectCount: suspects.length, suspects, darkest, errors: [] }, null, 1))
await browser.close()
