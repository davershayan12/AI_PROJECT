/**
 * The only colours the landing may use.
 *
 * Source: the colour table in the original scene brief. It is deliberately
 * neutral graphite-and-silver with no accent hue, so nothing here should be
 * read as a primary action colour.
 *
 * Do not add a colour that is not in this list.
 */
export const PALETTE = {
  ink: '#EEEFF2', // all text, buttons, magnifier strokes
  silver: '#D3D5DB', // wind lines (section 4)
  coolGrey: '#9A9BA7', // neutral UI accent
  warmGrey: '#5D585B', // neutral warm graphite accent
  dark: '#1F1D1F', // page background, loader edge, burger menu icon, menu backdrop
  vignette: '#0E0D0F', // final pass vignette
} as const

export type PaletteToken = keyof typeof PALETTE

/** Token names used by CSS custom properties on the landing root element. */
export const CSS_VARS: Record<PaletteToken, string> = {
  ink: '--rr-ink',
  silver: '--rr-silver',
  coolGrey: '--rr-cool-grey',
  warmGrey: '--rr-warm-grey',
  dark: '--rr-dark',
  vignette: '--rr-vignette',
}

/** Colour as a Three.js-friendly hex number, e.g. #1F1D1F -> 0x1f1d1f. */
export function hexNumber(token: PaletteToken): number {
  return Number.parseInt(PALETTE[token].slice(1), 16)
}

/** Colour as an (r, g, b) tuple in 0..1, for shader uniforms. */
export function rgbUnit(token: PaletteToken): [number, number, number] {
  const value = hexNumber(token)
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

/** Blend two tokens; t=0 gives `from`, t=1 gives `to`. Keeps derived tints inside the palette. */
export function mixTokens(from: PaletteToken, to: PaletteToken, t: number): [number, number, number] {
  const a = rgbUnit(from)
  const b = rgbUnit(to)
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** The menu backdrop from the brief: dark at 86% opacity. */
export const MENU_BACKDROP = 'rgba(31, 29, 31, 0.86)'
