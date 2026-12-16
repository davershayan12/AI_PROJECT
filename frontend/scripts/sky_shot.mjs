/**
 * Section 1 at both breakpoints, with layout collision checks.
 *
 * Run:  RR_CHROME=<chrome> node scripts/sky_shot.mjs
 */

import { chromium } from 'playwright'

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const results = []

/** Screenshot one viewport and report any overlapping fixed UI. */
async function capture(name, width, height, deviceScaleFactor = 1) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor })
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
  await page.waitForTimeout(3400)
  await page.screenshot({ path: `screenshots/sky-${name}.png` })

  // Measure the fixed UI: do the prompt, the sound control and the copy collide?
  const layout = await page.evaluate(() => {
    const box = (selector) => {
      const element = document.querySelector(selector)
      if (!element) return null
      const rect = element.getBoundingClientRect()
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }
    }
    const overlap = (a, b) => (a && b ? !(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top) : false)
    const prompt = box('.rr-scroll-prompt')
    const sound = box('.rr-sound-button')
    const copy = box('.rr-copy__block')
    const headline = box('.rr-copy__headline')
    return {
      prompt,
      sound,
      copy,
      headline,
      promptHitsSound: overlap(prompt, sound),
      copyHitsSound: overlap(copy, sound),
      copyOffScreen: copy ? copy.bottom > window.innerHeight + 1 || copy.left < 0 : null,
      headlineFits: headline ? headline.right <= window.innerWidth : null,
    }
  })

  results.push({ name, layout, errors })
  await page.close()
}

await capture('desktop', 1440, 900)
await capture('phone', 390, 844, 2)

console.log(JSON.stringify(results, null, 1))
await browser.close()
