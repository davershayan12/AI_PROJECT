/**
 * Capture the landing hero at desktop and phone sizes.
 *
 * Run:  RR_CHROME=<path to chrome> node scripts/hero_shot.mjs
 */

import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const OUT = 'screenshots'
await mkdir(OUT, { recursive: true })
const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
]) {
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
  await page.waitForFunction(() => {
    const loader = document.querySelector('.rr-loader')
    return !loader || getComputedStyle(loader).display === 'none'
  }, null, { timeout: 25000 })
  await page.waitForTimeout(3500)
  await page.screenshot({ path: `${OUT}/${viewport.name}-hero-final.png` })
  const layers = await page.evaluate(() => {
    const z = (selector) => {
      const element = document.querySelector(selector)
      return element ? getComputedStyle(element).zIndex : 'missing'
    }
    return { canvas: z('.rr-canvas'), prompt: z('.rr-scroll-prompt'), header: z('.rr-header') }
  })
  console.log(viewport.name, JSON.stringify(layers), 'errors:', errors.length ? errors : 'none')
  await page.close()
}

await browser.close()
