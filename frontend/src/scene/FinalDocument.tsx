import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { PaperTextureSet } from './textures'
import { easeOutBack, easeOutExpo, range } from './timeline'
import { scrollState } from '../state/progress'

export default function FinalDocument({ textures }: { textures: PaperTextureSet }) {
  const group = useRef<THREE.Group>(null)
  const coverMaterial = useRef<THREE.MeshBasicMaterial>(null)
  const haloMaterial = useRef<THREE.MeshBasicMaterial>(null)
  const stamp = useRef<THREE.Group>(null)
  const { size } = useThree()

  useFrame(({ clock }) => {
    const p = scrollState.current
    const appear = range(p, 0.8, 0.86)
    const compile = easeOutExpo(range(p, 0.8, 0.94))
    const stampScale = Math.max(0, easeOutBack(range(p, 0.9, 0.96)))
    if (group.current) {
      group.current.visible = appear > 0
      const mobile = size.width < 760
      group.current.position.x = THREE.MathUtils.lerp(0, mobile ? 0 : 2.05, compile)
      group.current.position.y = THREE.MathUtils.lerp(0, mobile ? -1.15 : 0.05, compile)
      group.current.scale.setScalar((0.96 + easeOutExpo(appear) * 0.04) * (mobile ? 0.72 : 1))
      group.current.rotation.x = THREE.MathUtils.degToRad(10) * compile
      group.current.rotation.y = THREE.MathUtils.degToRad(38) * compile + (p >= 0.96 ? Math.sin(clock.elapsedTime * 0.4) * 0.018 : 0)
    }
    if (coverMaterial.current) coverMaterial.current.opacity = easeOutExpo(appear)
    if (haloMaterial.current) haloMaterial.current.opacity = easeOutExpo(appear) * 0.86
    if (stamp.current) stamp.current.scale.setScalar(stampScale)
  })

  return <group ref={group} visible={false}>
    <sprite position={[0, 0, -0.22]} scale={[5.6, 6.2, 1]}>
      <spriteMaterial ref={haloMaterial} map={textures.halo} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
    </sprite>
    <mesh position={[0, 0, 0]}>
      <boxGeometry args={[2.1, 2.97, 0.05]} />
      <meshStandardMaterial color="#e5e5df" roughness={0.94} metalness={0} />
    </mesh>
    <mesh position={[0, 0, 0.027]}>
      <planeGeometry args={[2.1, 2.97]} />
      <meshBasicMaterial ref={coverMaterial} map={textures.cover} transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
    <group ref={stamp} position={[0.5, -0.79, 0.04]} scale={0}>
      <mesh>
        <planeGeometry args={[0.72, 0.23]} />
        <meshBasicMaterial map={textures.stamp} transparent depthWrite={false} />
      </mesh>
    </group>
  </group>
}
