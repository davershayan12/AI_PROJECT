/**
 * Check the copy blocks clear the fixed nav and fit the viewport, at real sizes.
 *
 * Measures each block's actual text children, not `scrollHeight`: the decorative scrim
 * is an oversized pseudo-element, so scrollHeight reports a false "clipped" result.
 *
 * Run:  RR_CHROME=<chrome> node scripts/copy_fit2.mjs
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
      const nav = document.querySelector('.rr-nav').getBoundingClientRect()
      return [...document.querySelectorAll('.rr-copy__block')]
        .filter((block) => Number(getComputedStyle(block).opacity) > 0.05)
        .map((block) => {
          const rect = block.getBoundingClientRect()
          // Measure the real text, ignoring the decorative scrim pseudo-element.
          const children = [...block.children].map((child) => child.getBoundingClientRect())
          const textBottom = children.length ? Math.max(...children.map((r) => r.bottom)) : rect.bottom
          return {
            headline: block.querySelector('.rr-copy__headline')?.innerText.split('\n')[0] ?? null,
            hitsNav: !(rect.right < nav.left || nav.right < rect.left || textBottom < nav.top || nav.bottom < rect.top),
            textBottom: Math.round(textBottom),
            fitsViewport: textBottom <= window.innerHeight + 1,
          }
        })
    })
    rows.push({ fraction, blocks: state })
  }

  results.push({ size: size.name, wh: `${size.width}x${size.height}`, rows })
  await page.close()
}

const failures = results.flatMap((r) =>
  r.rows.flatMap((row) =>
    row.blocks
      .filter((b) => b.hitsNav || !b.fitsViewport)
      .map((b) => `${r.size}: ${b.headline} hitsNav=${b.hitsNav} fits=${b.fitsViewport} bottom=${b.textBottom}`),
  ),
)

console.log(JSON.stringify({ failures, results }, null, 1))
await browser.close()
