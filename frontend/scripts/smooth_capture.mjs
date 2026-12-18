/**
 * Capture the frames around one transition, for visual comparison.
 *
 * Run:  RR_CHROME=<chrome> node scripts/smooth_capture.mjs <from> <to> <label>
 */
import { chromium } from 'playwright'

const from = Number(process.argv[2] ?? 0.38)
const to = Number(process.argv[3] ?? 0.4)
const label = process.argv[4] ?? 'band'
const VIEWPORT = { width: 1432, height: 690 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 60000 })
await page.waitForTimeout(3000)
const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)

for (let fraction = from; fraction <= to + 1e-9; fraction += 0.005) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(1400)
  await page.screenshot({ path: `screenshots/${label}-${Math.round(fraction * 1000)}.png` })
}
await browser.close()
