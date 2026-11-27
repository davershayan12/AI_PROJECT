import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PHASE, range, scanYForProgress } from './timeline'
import { scrollState } from '../state/progress'

function BeamGlowMaterial() {
  return <shaderMaterial transparent depthWrite={false} toneMapped={false}
    vertexShader={`varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`}
    fragmentShader={`varying vec2 vUv; void main(){float d=abs(vUv.y-.5)*2.0; float a=pow(max(0.0,1.0-d),3.0)*.28; gl_FragColor=vec4(.18,.62,1.0,a);}`}
  />
}

export default function ScannerBeam() {
  const group = useRef<THREE.Group>(null)
  const lineMaterial = useRef<THREE.MeshBasicMaterial>(null)
  const light = useRef<THREE.PointLight>(null)

  useFrame(() => {
    const p = scrollState.current
    const phaseIn = range(p, PHASE.scan[0], PHASE.scan[0] + 0.035)
    const phaseOut = 1 - range(p, PHASE.scan[1] - 0.035, PHASE.scan[1])
    const visibility = Math.min(phaseIn, phaseOut)
    if (group.current) group.current.position.y = scanYForProgress(p)
    if (lineMaterial.current) lineMaterial.current.opacity = visibility
    if (light.current) light.current.intensity = visibility * 2
  })

  return <group ref={group}>
    <mesh position={[0, 0, 0.15]}>
      <planeGeometry args={[20, 0.72]} />
      <BeamGlowMaterial />
    </mesh>
    <mesh position={[0, 0, 0.2]}>
      <planeGeometry args={[20, 0.035]} />
      <meshBasicMaterial ref={lineMaterial} color="#4fd1ff" transparent opacity={0} toneMapped={false} blending={THREE.AdditiveBlending} />
    </mesh>
    <pointLight ref={light} color="#4fd1ff" intensity={0} distance={8} decay={2} />
  </group>
}
