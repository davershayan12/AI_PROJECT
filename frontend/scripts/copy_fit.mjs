/**
 * Check copy clears the nav at several window heights.
 *
 * The nav is fixed in the top-left and the copy blocks share that column, so a short
 * window used to push the headline into the menu. This checks real geometry, not vibes.
 *
 * Run:  RR_CHROME=<chrome> node scripts/copy_fit.mjs
 */

import { chromium } from 'playwright'

const sizes = [
  { width: 1432, height: 690, name: 'laptop-short' },
  { width: 1440, height: 900, name: 'desktop' },
  { width: 1280, height: 720, name: 'small-laptop' },
  { width: 390, height: 844, name: 'phone' },
]

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const results = []

for (const size of sizes) {
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height } })
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(5000)
  const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)

  const rows = []
  for (const fraction of [0, 0.42, 0.6]) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
    await page.waitForTimeout(2200)

    const state = await page.evaluate(() => {
      const nav = document.querySelector('.rr-nav')?.getBoundingClientRect() ?? null
      return [...document.querySelectorAll('.rr-copy__block')].map((block) => {
        const rect = block.getBoundingClientRect()
        const opacity = Number(getComputedStyle(block).opacity)
        const hitsNav = nav && opacity > 0.05
          ? !(rect.right < nav.left || nav.right < rect.left || rect.bottom < nav.top || nav.bottom < rect.top)
          : false
        return {
          headline: block.querySelector('.rr-copy__headline')?.innerText.split('\n')[0] ?? null,
          opacity: Number(opacity.toFixed(2)),
          hitsNav,
          // Clipped text is as bad as overlapping text.
          clipped: block.scrollHeight > block.clientHeight + 2,
          fitsViewport: rect.bottom <= window.innerHeight + 1,
        }
      })
    })
    rows.push({ fraction, blocks: state.filter((block) => block.opacity > 0.05) })
  }

  results.push({ size: size.name, wh: `${size.width}x${size.height}`, rows })
  await page.close()
}

console.log(JSON.stringify(results, null, 1))
await browser.close()
