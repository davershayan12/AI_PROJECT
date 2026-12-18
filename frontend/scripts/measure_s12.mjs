/**
 * Measure the section 1 -> section 2 hand-over: how much the drawn frame changes
 * between neighbouring scroll steps.
 *
 * Same fingerprint idea as smooth_measure.mjs (a 40x24 grayscale copy of the right
 * half of the frame), but locked to the S1 -> S2 band. A smooth hand-over changes a
 * little on every step; a cut jumps tens of units in a single step.
 *
 * Also records each section's progress, so a jump can be traced to a progress value.
 *
 * Run:  RR_CHROME=<chrome> node scripts/measure_s12.mjs
 */

import { chromium } from 'playwright'

const VIEWPORT = { width: 1432, height: 690 }
const clip = { x: Math.round(VIEWPORT.width * 0.5), y: 20, width: Math.round(VIEWPORT.width * 0.45), height: 340 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })

const consoleErrors = []
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text())
})
page.on('pageerror', (error) => consoleErrors.push(String(error)))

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
    return { pixels: out, mean: out.reduce((s, v) => s + v, 0) / out.length }
  }, buffer.toString('base64'))
}

const distance = (a, b) => {
  let sum = 0
  for (let i = 0; i < a.length; i += 1) sum += Math.abs(a[i] - b[i])
  return sum / a.length
}

const band = { from: 0.088, to: 0.148 }
const step = 0.004
let previous = null
const deltas = []

for (let fraction = band.from; fraction <= band.to + 1e-9; fraction += step) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(160)
  const frame = await fingerprint()
  if (previous) {
    deltas.push({
      fraction: Number(fraction.toFixed(3)),
      delta: Number(distance(previous.pixels, frame.pixels).toFixed(2)),
      meanBrightness: Number(frame.mean.toFixed(1)),
    })
  }
  previous = frame
}

const values = deltas.map((d) => d.delta)
const sorted = deltas.slice().sort((a, b) => b.delta - a.delta)
const mean = values.reduce((s, d) => s + d, 0) / values.length

console.log(JSON.stringify({
  band: `${band.from}..${band.to}`,
  step,
  steps: deltas.length,
  largestStep: sorted[0],
  topFive: sorted.slice(0, 5),
  mean: Number(mean.toFixed(2)),
  maxMinusMean: Number((sorted[0].delta - mean).toFixed(2)),
  darkestFrame: deltas.slice().sort((a, b) => a.meanBrightness - b.meanBrightness)[0],
  stalls: deltas.filter((d) => d.delta < 0.4).length,
  series: deltas,
  consoleErrors,
}, null, 1))
await browser.close()
