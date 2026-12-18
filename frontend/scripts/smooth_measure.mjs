/**
 * Measure transition smoothness: how the drawn frame changes per scroll step.
 *
 * A smooth hand-over changes a little on every frame. A glitchy one jumps (big change
 * between neighbours) or stalls (no change at all while the camera should be moving).
 * Reports the largest single-step jump and the longest stall in each transition band.
 *
 * Run:  RR_CHROME=<chrome> node scripts/smooth_measure.mjs
 */

import { chromium } from 'playwright'

const VIEWPORT = { width: 1432, height: 690 }
const clip = { x: Math.round(VIEWPORT.width * 0.5), y: 20, width: Math.round(VIEWPORT.width * 0.45), height: 340 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 60000 })
await page.waitForTimeout(3000)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)

/** A small grayscale fingerprint of the frame, for comparing neighbours. */
const fingerprint = async () => {
  const buffer = await page.screenshot({ clip })
  return page.evaluate(async (bytes) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + bytes
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 40
    canvas.height = 24
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, 40, 24)
    const data = ctx.getImageData(0, 0, 40, 24).data
    const out = []
    for (let i = 0; i < data.length; i += 4) out.push((data[i] + data[i + 1] + data[i + 2]) / 3)
    return out
  }, buffer.toString('base64'))
}

const distance = (a, b) => {
  let sum = 0
  for (let i = 0; i < a.length; i += 1) sum += Math.abs(a[i] - b[i])
  return sum / a.length
}

const bands = [
  { name: 'S1->S2', from: 0.2, to: 0.3 },
  { name: 'S2->S3', from: 0.36, to: 0.46 },
]

const report = []
const step = 0.004

for (const band of bands) {
  // Scrub through slowly, the way a reader scrolls.
  let previous = null
  const deltas = []
  for (let fraction = band.from; fraction <= band.to + 1e-9; fraction += step) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
    await page.waitForTimeout(160)
    const frame = await fingerprint()
    if (previous) deltas.push({ fraction: Number(fraction.toFixed(3)), delta: Number(distance(previous, frame).toFixed(2)) })
    previous = frame
  }
  const sorted = deltas.slice().sort((a, b) => b.delta - a.delta)
  const stalls = deltas.filter((d) => d.delta < 0.4)
  report.push({
    band: band.name,
    steps: deltas.length,
    biggestJumps: sorted.slice(0, 3),
    stallCount: stalls.length,
    meanDelta: Number((deltas.reduce((s, d) => s + d.delta, 0) / deltas.length).toFixed(2)),
  })
}

console.log(JSON.stringify(report, null, 1))
await browser.close()
