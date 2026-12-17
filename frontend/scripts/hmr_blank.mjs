/**
 * Does the canvas go blank during an HMR update?
 *
 * While editing, every save reloads a module. React can re-render the copy instantly while
 * the WebGL scene is still being rebuilt, which would show text floating on a black frame —
 * exactly the "blank" that keeps being reported after the code itself was fixed.
 *
 * This touches a real source file, then samples the frame continuously across the reload.
 *
 * Run:  RR_CHROME=<chrome> node scripts/hmr_blank.mjs
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const TARGET = 'src/cinematic/ui/cinematic.css'
const MARKER = '/* hmr-probe */'

const VIEWPORT = { width: 1432, height: 690 }
const clip = { x: Math.round(VIEWPORT.width * 0.5), y: 20, width: Math.round(VIEWPORT.width * 0.45), height: 340 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(6000)
const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * 0.42))
await page.waitForTimeout(2500)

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

const before = await measure()

// Trigger a real HMR update.
const original = readFileSync(TARGET, 'utf8')
writeFileSync(TARGET, `${original}\n${MARKER}\n`, 'utf8')

const samples = []
for (let i = 0; i < 22; i += 1) {
  await page.waitForTimeout(180)
  samples.push({ t: i * 180, ...(await measure()) })
}

writeFileSync(TARGET, original, 'utf8')

const blanks = samples.filter((s) => s.spread < 14)
console.log(JSON.stringify({ before, blankCount: blanks.length, blanks, samples }, null, 1))
await browser.close()
