/**
 * Blank-frame hunt during FAST scrolling.
 *
 * Discrete resting positions all looked fine, which is why the gap kept being reported as
 * fixed. The failure mode is motion: each section's ScrollTrigger scrubs on its own 1.5s
 * lag, so during a quick drag their progress values disagree. This jumps the scroll in
 * large steps and samples every animation frame while everything is still settling.
 *
 * Run:  RR_CHROME=<chrome> node scripts/fast_scroll.mjs
 */

import { chromium } from 'playwright'

const VIEWPORT = { width: 1432, height: 690 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 30000 })
await page.waitForTimeout(3200)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)

const steps = [0.3, 0.34, 0.38, 0.42, 0.46, 0.5]
const samples = []
const clip = { x: Math.round(VIEWPORT.width * 0.5), y: 20, width: Math.round(VIEWPORT.width * 0.45), height: 340 }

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

for (const from of steps) {
  const to = Number((from + 0.06).toFixed(2))
  // Jump without waiting: this is the state a fast drag produces.
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * to))

  // Sample immediately, and again while the scrub is still catching up.
  for (let i = 0; i < 8; i += 1) {
    await page.waitForTimeout(80)
    samples.push({ from, to, t: i * 80, ...(await measure()) })
  }
  await page.waitForTimeout(900)
}
const blanks = samples.filter((s) => s.spread < 14)
console.log(
  JSON.stringify(
    {
      totalSamples: samples.length,
      blankCount: blanks.length,
      blanks: blanks.slice(0, 12),
      worstSpread: samples.slice().sort((a, b) => a.spread - b.spread).slice(0, 6),
      errors,
    },
    null,
    1,
  ),
)
await browser.close()
