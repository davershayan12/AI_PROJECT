/**
 * Loads the cinematic textures and reports progress for the loader ring.
 *
 * Honest by design: if a file fails or takes too long, the loader still finishes
 * (with an error flag) instead of trapping the user on a stuck ring.
 */

import { useEffect, useState } from 'react'
import * as THREE from 'three'

export type TextureKey = 'sky' | 'dawn' | 'earth' | 'crystals' | `paperClean${number}` | `paperScrambled${number}`

export type TextureSet = Partial<Record<TextureKey, THREE.Texture>>

const TEXTURE_URLS: Array<[TextureKey, string]> = [
  ['sky', 'assets/textures/sky.webp'],
  ['dawn', 'assets/textures/dawn.webp'],
  ['earth', 'assets/textures/earth_night.jpg'],
  ['crystals', 'assets/textures/snow_crystals.webp'],
  ...[0, 1, 2, 3].flatMap((i): Array<[TextureKey, string]> => [
    [`paperClean${i}`, `assets/textures/paper_clean_${i}.webp`],
    [`paperScrambled${i}`, `assets/textures/paper_scrambled_${i}.webp`],
  ]),
]

/** Base URL so the app also works when served from a sub-path. */
const BASE = import.meta.env.BASE_URL ?? '/'

const LOAD_TIMEOUT_MS = 15_000

type LoadState = {
  textures: TextureSet
  progress: number
  error: string | null
}

export function useAssets(): LoadState {
  const [state, setState] = useState<LoadState>({ textures: {}, progress: 0, error: null })

  useEffect(() => {
    const manager = new THREE.LoadingManager()
    const loader = new THREE.TextureLoader(manager)
    const loaded: TextureSet = {}
    let done = 0
    let failed = 0
    let cancelled = false

    const publish = () => {
      if (cancelled) return
      setState({
        textures: { ...loaded },
        progress: (done + failed) / TEXTURE_URLS.length,
        error: failed > 0 ? `${failed} texture${failed === 1 ? '' : 's'} could not load` : null,
      })
    }

    const timer = window.setTimeout(() => {
      // Never leave the ring stuck; report what did load.
      if (!cancelled && done + failed < TEXTURE_URLS.length) {
        setState({ textures: { ...loaded }, progress: 1, error: 'Loading timed out' })
      }
    }, LOAD_TIMEOUT_MS)

    TEXTURE_URLS.forEach(([key, path]) => {
      loader.load(
        `${BASE}${path}`,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace
          texture.anisotropy = 4
          texture.wrapS = THREE.MirroredRepeatWrapping
          texture.wrapT = THREE.MirroredRepeatWrapping
          loaded[key] = texture
          done += 1
          publish()
        },
        undefined,
        () => {
          failed += 1
          publish()
        },
      )
    })

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      Object.values(loaded).forEach((texture) => texture?.dispose())
    }
  }, [])

  return state
}
