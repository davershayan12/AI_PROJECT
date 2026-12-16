/**
 * Visual + behavioural check for the cinematic landing.
 *
 * Opens the dev server, waits for the loader to hand over, then captures:
 *  - console errors and page errors (must be none)
 *  - the 1440 and 390 layouts
 *  - the nav labels, section heights and scroll lock state
 *
 * Run:  node scripts/verify_landing.mjs [url]
 */

import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const URL = process.argv[2] ?? 'http://localhost:5173/'
const OUT = 'screenshots'
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
]

async function main() {
  await mkdir(OUT, { recursive: true })
  // Use a system Chromium when the bundled one is not downloaded.
  const executablePath = process.env.RR_CHROME || undefined
  const browser = await chromium.launch(executablePath ? { executablePath } : {})
  const report = {}

  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({ viewport })
    const errors = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
    page.on('requestfailed', (request) => errors.push(`requestfailed: ${request.url()}`))

    await page.goto(URL, { waitUntil: 'networkidle' })

    // Loader screenshot while it is still visible.
    await page.screenshot({ path: `${OUT}/${viewport.name}-01-loader.png` })

    // Wait for the hand-off: the loader is removed from the layout.
    await page.waitForFunction(() => {
      const loader = document.querySelector('.rr-loader')
      return !loader || getComputedStyle(loader).display === 'none'
    }, null, { timeout: 25000 })
    await page.waitForTimeout(600)

    await page.screenshot({ path: `${OUT}/${viewport.name}-02-hero.png` })

    const details = await page.evaluate(() => {
      const sections = [...document.querySelectorAll('.rr-section')].map((element) => ({
        id: element.id,
        height: Math.round(element.getBoundingClientRect().height),
        px: Math.round(element.getBoundingClientRect().height + window.scrollY),
      }))
      const nav = [...document.querySelectorAll('.rr-nav .rr-nav__item')].map((element) => element.textContent?.trim())
      const prompt = document.querySelector('.rr-scroll-prompt')
      return {
        sections,
        nav,
        navVisible: nav.length > 0 && nav.every((text) => text && text.length > 0),
        scrollLocked: document.documentElement.classList.contains('rr-scroll-locked'),
        promptOpacity: prompt ? getComputedStyle(prompt).opacity : null,
        promptVisible: prompt ? getComputedStyle(prompt).visibility : null,
        docHeight: Math.round(document.documentElement.scrollHeight),
        viewportHeight: window.innerHeight,
        canvas: Boolean(document.querySelector('.rr-canvas canvas')),
        bodyBackground: getComputedStyle(document.body).backgroundColor,
        focusable: [...document.querySelectorAll('button')].length,
      }
    })

    // Scroll into the second section to prove the driver moves and the page responds.
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 4))
    await page.waitForTimeout(1200)
    const scrolled = await page.evaluate(() => Math.round(window.scrollY))
    await page.screenshot({ path: `${OUT}/${viewport.name}-03-section2.png` })

    report[viewport.name] = { ...details, scrolled, errors }
    await page.close()
  }

  await browser.close()
  console.log(JSON.stringify(report, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
