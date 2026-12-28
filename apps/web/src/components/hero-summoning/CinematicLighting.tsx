import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { ArenaAnimState } from './CentralEnergyPlatform';

export interface CinematicLightingProps {
  animState: ArenaAnimState;
  paused: boolean;
}

/**
 * Balanced AAA Cinematic Space Lighting & Subtle Camera Choreography.
 * Gently pushes camera forward on HERO_REVEAL / HERO_ARRIVAL.
 */
export function CinematicLighting({ animState, paused }: CinematicLightingProps) {
  const { camera } = useThree();

  useFrame((state, delta) => {
    if (paused) return;
    const dt = Math.min(0.05, delta);
    const t = state.clock.elapsedTime;

    const targetZ =
      animState === 'HERO_REVEAL' || animState === 'HERO_ARRIVAL'
        ? 10.9
        : animState === 'SUMMONING'
          ? 12.1
          : 11.8;

    const driftX = animState === 'SUMMONING' ? Math.sin(t * 1.4) * 0.22 : Math.sin(t * 0.25) * 0.1;
    const targetY = 0.2 + Math.cos(t * 0.2) * 0.06;

    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, dt * 2.2);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, driftX, dt * 2.2);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, dt * 2.2);
    camera.lookAt(0, -0.35, 0);
  });

  return (
    <>
      <ambientLight intensity={0.55} color="#6366F1" />
      {/* Cyan Key Light from Energy Platform */}
      <pointLight position={[0, -2.2, 3.5]} intensity={3.8} color="#00E5FF" distance={24} />
      {/* Magenta Rim Light from Upper-Left Galaxy */}
      <pointLight position={[-8, 5, -4]} intensity={2.4} color="#D946EF" distance={34} />
      {/* Cool Rim Light illuminating Upper-Right Planet */}
      <directionalLight position={[-6, 4, 6]} intensity={1.35} color="#BAE6FD" />
    </>
  );
}
