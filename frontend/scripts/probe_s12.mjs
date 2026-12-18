/**
 * Read the section 1 -> 2 hand-over numbers against the page scroll fraction.
 *
 * Opens the dev camera overlay (top-left "camera S1 +" button), which prints a
 * `handover` line: blend (0..1) and sky presence (0..1, -1 when the hand-over is not
 * running). Printed next to the scroll fraction, this says exactly which progress value
 * drives what, without guessing.
 *
 * Run:  RR_CHROME=<chrome> node scripts/probe_s12.mjs [from] [to] [step]
 */

import { chromium } from 'playwright'

const from = Number(process.argv[2] ?? 0.16)
const to = Number(process.argv[3] ?? 0.3)
const step = Number(process.argv[4] ?? 0.005)
const VIEWPORT = { width: 1432, height: 690 }

const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: VIEWPORT })
const errors = []
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
page.on('pageerror', (error) => errors.push(String(error)))

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 60000 })
await page.waitForTimeout(3000)

const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
await page.locator('button', { hasText: 'camera' }).click()

for (let fraction = from; fraction <= to + 1e-9; fraction += step) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * fraction))
  await page.waitForTimeout(500)
  const text = await page.evaluate(() => {
    const lines = Array.from(document.querySelectorAll('div'))
      .map((node) => node.textContent ?? '')
      .filter((value) => value.includes('handover'))
    const first = lines[0] ?? '(not sampled)'
    const start = first.indexOf('S1:')
    return start >= 0 ? first.slice(start).replace(/handover/, ' handover ') : first
  })
  console.log(fraction.toFixed(3), text)
}

console.log('consoleErrors', JSON.stringify(errors))
await browser.close()
