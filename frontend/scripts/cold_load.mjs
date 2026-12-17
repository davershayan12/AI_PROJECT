/**
 * Reproduce the blank by scrolling to section 3 before its textures arrive.
 *
 * On a cold load the ice scene only exists once the textures finish downloading. If the
 * viewer scrolls to section 3 first, there is nothing to draw — and the moon scene has
 * already been hidden, so the frame goes empty. This delays the image responses to force
 * that race, then measures the frame.
 *
 * Run:  RR_CHROME=<chrome> node scripts/cold_load.mjs
 */

import { chromium } from 'playwright'

const VIEWPORT = { width: 1432, height: 690 }
const clip = { x: Math.round(VIEWPORT.width * 0.5), y: 20, width: Math.round(VIEWPORT.width * 0.45), height: 340 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })

// Hold every texture back for a while: this is a slow connection, not a broken page.
await page.route('**/assets/textures/**', async (route) => {
  await new Promise((resolve) => setTimeout(resolve, 9000))
  await route.continue()
})

await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * 0.42))

const measure = async () => {
  const buffer = await page.screenshot({ clip })
  return page.evaluate(async (bytes) => {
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
}

const samples = []
for (let i = 0; i < 20; i += 1) {
  await page.waitForTimeout(400)
  samples.push({ t: i * 400, ...(await measure()) })
  if (i === 6) await page.screenshot({ path: 'screenshots/cold-load.png' })
}

const blanks = samples.filter((s) => s.spread < 14)
console.log(JSON.stringify({ blankCount: blanks.length, blanks, samples }, null, 1))
await browser.close()
