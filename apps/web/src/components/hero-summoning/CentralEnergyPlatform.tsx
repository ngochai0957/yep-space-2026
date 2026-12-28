import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';

export type ArenaAnimState = 'IDLE' | 'SUMMONING' | 'SLOWDOWN' | 'HERO_REVEAL' | 'HERO_ARRIVAL';

export interface CentralEnergyPlatformProps {
  animState: ArenaAnimState;
  paused: boolean;
}

/**
 * Purely atmospheric 3D floating cosmic dust motes around the central hero.
 * Strictly NO solid platforms, NO cylinders, and NO concentric elliptical rings.
 */
export function CentralEnergyPlatform({ animState, paused }: CentralEnergyPlatformProps) {
  const dustRef = useRef<THREE.Points>(null);

  const dustPositions = useMemo(() => {
    const count = 95;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.8 + Math.random() * 5.2;
      arr[i * 3] = Math.cos(angle) * radius;
      arr[i * 3 + 1] = -3.0 + Math.random() * 6.4;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
    }
    return arr;
  }, []);

  const isIntense = animState === 'HERO_REVEAL' || animState === 'HERO_ARRIVAL';

  useFrame((_state, delta) => {
    if (paused) return;
    const dt = Math.min(0.05, delta);
    if (dustRef.current) {
      dustRef.current.rotation.y += dt * (isIntense ? 0.1 : 0.04);
    }
  });

  return (
    <group position={[0, -0.2, -1.0]}>
      <points ref={dustRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={isIntense ? '#7DD3FC' : '#A78BFA'}
          size={0.052}
          transparent
          opacity={isIntense ? 0.52 : 0.28}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
}
