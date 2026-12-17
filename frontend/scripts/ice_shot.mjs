/**
 * Screenshot Section 3 (the ice lake) at several scroll depths.
 *
 * Reports the copy state and whether it collides with the fixed nav, so a blank or
 * misplaced section fails loudly rather than passing on a nice picture.
 *
 * Run:  RR_CHROME=<chrome> node scripts/ice_shot.mjs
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

for (const fraction of [0.36, 0.44, 0.52, 0.6]) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `screenshots/ice-${Math.round(fraction * 100)}.png` })

  const state = await page.evaluate(() => {
    const nav = document.querySelector('.rr-nav')?.getBoundingClientRect() ?? null
    const blocks = [...document.querySelectorAll('.rr-copy__block')]
    return blocks.map((block) => {
      const rect = block.getBoundingClientRect()
      const hitsNav = nav
        ? !(rect.right < nav.left || nav.right < rect.left || rect.bottom < nav.top || nav.bottom < rect.top)
        : false
      return {
        headline: block.querySelector('.rr-copy__headline')?.innerText.replace(/\n/g, ' / ') ?? null,
        opacity: Number(Number(getComputedStyle(block).opacity).toFixed(3)),
        hitsNav,
      }
    })
  })
  shots.push({ fraction, state })
}

console.log(JSON.stringify({ shots, errors }, null, 1))
await browser.close()
