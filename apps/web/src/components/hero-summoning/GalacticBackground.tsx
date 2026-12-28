import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';

export interface GalacticBackgroundProps {
  paused: boolean;
}

/**
 * Multi-layer deep-space starfield with subtle parallax drift.
 * Keeps background rich without competing with the central Hero Card.
 */
export function GalacticBackground({ paused }: GalacticBackgroundProps) {
  const farStarsRef = useRef<THREE.Points>(null);
  const nearStarsRef = useRef<THREE.Points>(null);

  const farPositions = useMemo(() => {
    const count = 950;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      arr[i * 3] = (Math.random() - 0.5) * 75;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 44;
      arr[i * 3 + 2] = -18 - Math.random() * 28;
    }
    return arr;
  }, []);

  const nearPositions = useMemo(() => {
    const count = 260;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      arr[i * 3] = (Math.random() - 0.5) * 42;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 24;
      arr[i * 3 + 2] = -6 - Math.random() * 14;
    }
    return arr;
  }, []);

  useFrame((_state, delta) => {
    if (paused) return;
    const dt = Math.min(0.05, delta);
    if (farStarsRef.current) {
      farStarsRef.current.rotation.y += dt * 0.008;
    }
    if (nearStarsRef.current) {
      nearStarsRef.current.rotation.y += dt * 0.016;
    }
  });

  return (
    <group>
      <points ref={farStarsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[farPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#CBD5E1"
          size={0.09}
          transparent
          opacity={0.7}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      <points ref={nearStarsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[nearPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#7DD3FC"
          size={0.13}
          transparent
          opacity={0.55}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  );
}
