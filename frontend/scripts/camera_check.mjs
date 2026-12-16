/**
 * Measure the camera rigs at several scroll positions.
 *
 * Confirms each section's camera actually travels its path, that focal length
 * changes where the brief says it should, and that scrolling is unlocked after
 * the intro. Run with the dev server up.
 *
 * Run:  RR_CHROME=<chrome> node scripts/camera_check.mjs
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

// Wait for the loader hand-off, then past the 2s unlock.
await page.waitForFunction(() => {
  const loader = document.querySelector('.rr-loader')
  return !loader || getComputedStyle(loader).display === 'none'
}, null, { timeout: 25000 })
await page.waitForTimeout(3000)

/** Read the overlay text, which reports the active camera. */
const read = async () => page.evaluate(() => {
  const box = document.querySelector('.rr-canvas')?.parentElement?.querySelector('div[style*="monospace"]')
  const text = box ? box.innerText : ''
  const pos = text.match(/pos (-?[\d.]+, -?[\d.]+, -?[\d.]+)/)
  const focus = text.match(/focus (-?[\d.]+, -?[\d.]+, -?[\d.]+)/)
  const focal = text.match(/focal ([\d.]+)mm/)
  const sections = [...text.matchAll(/S(\d): ([\d.]+)/g)].map((match) => [Number(match[1]), Number(match[2])])
  return {
    unlocked: !document.documentElement.classList.contains('rr-scroll-locked'),
    label: text.split('\n')[0] ?? '',
    sections,
    position: pos ? pos[1] : null,
    focus: focus ? focus[1] : null,
    focal: focal ? Number(focal[1]) : null,
    scrollY: Math.round(window.scrollY),
  }
})

const samples = []
const height = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
for (const fraction of [0, 0.12, 0.3, 0.55, 0.75, 0.95]) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(height * fraction))
  await page.waitForTimeout(2200)
  const state = await read()
  samples.push({ at: fraction, ...state })
}

console.log(JSON.stringify({ samples, errors }, null, 1))
await page.screenshot({ path: 'screenshots/camera-end.png' })
await browser.close()
