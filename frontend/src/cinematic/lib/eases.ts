/**
 * The marble-smooth camera ease from the brief, registered once.
 *
 * "M0,0 C0.1,0 0.1,0.1 0.5,0.5 0.9,0.9 0.9,1 1,1" is not a built-in GSAP ease,
 * so it is registered through CustomEase on first use.
 */

import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'

export const CAM_IN_OUT = 'M0,0 C0.1,0 0.1,0.1 0.5,0.5 0.9,0.9 0.9,1 1,1'

let registered = false

/** Make "camInOut" available to GSAP and return its name. */
export function camInOut(): string {
  if (!registered) {
    gsap.registerPlugin(CustomEase)
    CustomEase.create('camInOut', CAM_IN_OUT)
    registered = true
  }
  return 'camInOut'
}
