/**
 * Screenshot a band of scroll positions and report which camera is active.
 *
 * Run:  RR_CHROME=<chrome> node scripts/gap_shot.mjs
 */

import { chromium } from 'playwright'

const fractions = [0.4, 0.44, 0.48, 0.52, 0.56, 0.6]
const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 30000 })
await page.waitForTimeout(3200)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
const rows = []

for (const fraction of fractions) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(2400)
  await page.screenshot({ path: `screenshots/gap-${Math.round(fraction * 100)}.png` })

  // Expand the camera overlay so the readout is printed.
  await page.evaluate(() => {
    const toggle = document.querySelector('div[style*="monospace"] > button')
    if (toggle && toggle.textContent.includes('+')) toggle.click()
  })
  await page.waitForTimeout(200)

  const text = await page.evaluate(
    () => document.querySelector('div[style*="monospace"]')?.innerText.replace(/\n/g, ' | ') ?? null,
  )
  rows.push({ fraction, text })
}

console.log(JSON.stringify({ rows, errors }, null, 1))
await browser.close()
