/**
 * Print the CSS rules that match an element, to find which stylesheet wins.
 *
 * Run:  RR_CHROME=<chrome> node scripts/why.mjs "<selector>"
 */

import { chromium } from 'playwright'

const selector = process.argv[2] ?? '.rr-nav__item'
const browser = await chromium.launch(process.env.RR_CHROME ? { executablePath: process.env.RR_CHROME } : {})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(2500)

const result = await page.evaluate((selectorText) => {
  const element = document.querySelector(selectorText)
  if (!element) return { missing: true }
  const matches = []
  const visit = (rules, sheetIndex) => {
    for (const rule of rules) {
      if (rule.cssRules && rule.cssRules.length) {
        visit([...rule.cssRules], sheetIndex)
        continue
      }
      if (!rule.selectorText) continue
      try {
        if (!element.matches(rule.selectorText)) continue
      } catch {
        continue
      }
      const important = Object.keys(rule.style)
        .filter((key) => rule.style.getPropertyPriority(key) === 'important')
      matches.push({ sheet: sheetIndex, sel: rule.selectorText.slice(0, 110), color: rule.style.color, opacity: rule.style.opacity, important })
    }
  }
  Array.from(document.styleSheets).forEach((sheet, index) => {
    try {
      visit([...sheet.cssRules], index)
    } catch {
      /* cross-origin sheet */
    }
  })
  const style = getComputedStyle(element)
  return { color: style.color, opacity: style.opacity, matches }
}, selector)

console.log(JSON.stringify(result, null, 1))
await browser.close()
