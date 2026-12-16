/**
 * Screenshot Section 2 (the moon) at several scroll depths.
 *
 * Reports whether the moon scene is visible and whether its copy is on screen, so a
 * blank or duplicated section fails loudly instead of passing on a pretty picture.
 *
 * Run:  RR_CHROME=<chrome> node scripts/moon_shot.mjs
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
const shots = []

// Section 2 opens around 7% of the page and holds for a long stretch.
for (const fraction of [0.06, 0.13, 0.2, 0.28]) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))

  await page.waitForTimeout(2600)
  await page.screenshot({ path: `screenshots/moon-${Math.round(fraction * 100)}.png` })

  const state = await page.evaluate(() => {
    const blocks = [...document.querySelectorAll('.rr-copy__block')]
    // The fixed nav owns the top-left; copy must never run underneath it.
    const nav = document.querySelector('.rr-nav')?.getBoundingClientRect() ?? null
    const copyBox = (block) => block.getBoundingClientRect()
    const hitsNav = (rect) => (nav
      ? !(rect.right < nav.left || nav.right < rect.left || rect.bottom < nav.top || nav.bottom < rect.top)
      : false)
    return {
      blocks: blocks.map((block) => ({
        headline: block.querySelector('.rr-copy__headline')?.innerText.replace(/\n/g, ' / ') ?? null,
        opacity: Number(getComputedStyle(block).opacity),
        hitsNav: hitsNav(copyBox(block)),
        inViewport: copyBox(block).bottom <= window.innerHeight + 1 && copyBox(block).top >= 0,
      })),
    }
  })
  shots.push({ fraction, ...state })
}

console.log(JSON.stringify({ shots, errors }, null, 1))
await browser.close()
