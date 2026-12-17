/**
 * Does the frame stay blank if you scroll to section 3 before the assets arrive?
 *
 * The loader covers the page while textures load, so this waits for it to finish, then
 * checks the real question: once assets are in, does section 3 draw on its first frame?
 *
 * Run:  RR_CHROME=<chrome> node scripts/cold_load2.mjs
 */

import { chromium } from 'playwright'

const VIEWPORT = { width: 1432, height: 690 }
const clip = { x: Math.round(VIEWPORT.width * 0.5), y: 20, width: Math.round(VIEWPORT.width * 0.45), height: 340 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

// Slow textures to widen the window, but let the page finish loading.
await page.route('**/assets/textures/**', async (route) => {
  await new Promise((resolve) => setTimeout(resolve, 2500))
  await route.continue()
})

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 60000 })
await page.waitForTimeout(400)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)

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

// Jump straight to section 3 with no warm-up: the least forgiving path.
await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * 0.42))
const samples = []
for (let i = 0; i < 14; i += 1) {
  await page.waitForTimeout(300)
  samples.push({ t: i * 300, ...(await measure()) })
  if (i === 3) await page.screenshot({ path: 'screenshots/cold-jump.png' })
}

const blanks = samples.filter((s) => s.spread < 14 || s.mean < 12)
console.log(JSON.stringify({ blankCount: blanks.length, blanks, first: samples.slice(0, 4), errors }, null, 1))
await browser.close()
