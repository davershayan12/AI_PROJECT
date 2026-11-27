import * as THREE from 'three'

export type PaperLayout = {
  start: THREE.Vector3
  startRotation: THREE.Quaternion
  clean: THREE.Vector3
  cleanRotation: THREE.Quaternion
  stack: THREE.Vector3
  stackRotation: THREE.Quaternion
  startScale: number
  delay: number
}

function mulberry32(seed: number) {
  return () => {
    let t = seed += 0x6d2b79f5
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

export function createPaperLayouts(count = 14): PaperLayout[] {
  const random = mulberry32(42817)
  const euler = new THREE.Euler()
  const layouts: PaperLayout[] = []
  const columns = 7
  const rows = Math.ceil(count / columns)

  for (let i = 0; i < count; i += 1) {
    const column = i % columns
    const row = Math.floor(i / columns)
    euler.set((random() - 0.5) * 2.4, (random() - 0.5) * 2.4, (random() - 0.5) * Math.PI * 2)
    layouts.push({
      start: new THREE.Vector3((random() * 2 - 1) * 6, (random() * 2 - 1) * 3.5, -5 + random() * 8),
      startRotation: new THREE.Quaternion().setFromEuler(euler),
      clean: new THREE.Vector3((column - (columns - 1) / 2) * 2.45, ((rows - 1) / 2 - row) * 3.25, (random() - 0.5) * 0.3),
      cleanRotation: new THREE.Quaternion().setFromEuler(new THREE.Euler((random() - 0.5) * 0.07, (random() - 0.5) * 0.07, (random() - 0.5) * 0.08)),
      stack: new THREE.Vector3(0, 0, i * 0.012),
      stackRotation: new THREE.Quaternion().setFromEuler(new THREE.Euler((random() - 0.5) * 0.018, (random() - 0.5) * 0.018, (random() - 0.5) * 0.024)),
      startScale: 0.8 + random() * 0.35,
      delay: random() * 0.35,
    })
  }

  return layouts
}
