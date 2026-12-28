import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { SceneCode } from '@vacif/types';

export type QualityPreset = 'HIGH' | 'MEDIUM' | 'LOW';

export interface GalacticStageCanvasProps {
  scene: SceneCode;
  paused: boolean;
  quality?: QualityPreset;
}

const PRESET_CONFIG: Record<QualityPreset, { starCount: number; maxDpr: number; antialias: boolean }> = {
  HIGH: { starCount: 1600, maxDpr: 2, antialias: true },
  MEDIUM: { starCount: 900, maxDpr: 1.5, antialias: true },
  LOW: { starCount: 400, maxDpr: 1, antialias: false },
};

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

/**
 * Three.js Galactic Stage 3D Environment:
 * - Deep Space Starfield
 * - Rotating Galactic Portal Rings (Cyan / Nebula Purple)
 * - Central Energy Core (intensifies during STOP_CHALLENGE & REWARD_REVEAL)
 * - Automatic WebGL fallback to CSS CosmicBackground
 * - Freezes animation cleanly during Emergency Pause
 * - Full GPU resource disposal on unmount
 */
export function GalacticStageCanvas({
  scene,
  paused,
  quality = 'MEDIUM',
}: GalacticStageCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  const sceneRef = useRef(scene);
  const [webglSupported, setWebglSupported] = useState(true);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    if (!isWebGLAvailable()) {
      setWebglSupported(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const cfg = PRESET_CONFIG[quality];
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: cfg.antialias,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglSupported(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxDpr));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const threeScene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      55,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      200,
    );
    camera.position.set(0, 0, 14);

    // Lighting
    const ambient = new THREE.AmbientLight(0x8b5cf6, 0.7);
    const cyanLight = new THREE.PointLight(0x00e5ff, 3.2, 45);
    cyanLight.position.set(6, 5, 8);
    const magentaLight = new THREE.PointLight(0xd946ef, 2.4, 45);
    magentaLight.position.set(-7, -4, 6);
    threeScene.add(ambient, cyanLight, magentaLight);

    // Starfield Points
    const starPositions = new Float32Array(cfg.starCount * 3);
    for (let i = 0; i < cfg.starCount; i += 1) {
      starPositions[i * 3] = (Math.random() - 0.5) * 80;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 50;
      starPositions[i * 3 + 2] = -Math.random() * 60 + 5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe0f7ff,
      size: 0.14,
      transparent: true,
      opacity: 0.78,
    });
    const starfield = new THREE.Points(starGeo, starMat);
    threeScene.add(starfield);

    // Galactic Portal Rings
    const outerRingGeo = new THREE.TorusGeometry(4.8, 0.055, 16, 96);
    const outerRingMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.8,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);

    const innerRingGeo = new THREE.TorusGeometry(3.6, 0.04, 16, 80);
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0xd946ef,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.75,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);

    // Central Energy Core
    const coreGeo = new THREE.IcosahedronGeometry(1.15, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x397bff,
      emissiveIntensity: 0.8,
      wireframe: true,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);

    const portalGroup = new THREE.Group();
    portalGroup.add(outerRing, innerRing, core);
    portalGroup.position.set(0, 0, -3);
    threeScene.add(portalGroup);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let elapsed = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!pausedRef.current) {
        const activeScene = sceneRef.current;
        const energyBoost =
          activeScene === 'STOP_CHALLENGE' || activeScene === 'REWARD_REVEAL' ? 2.4 : 1.0;

        elapsed += dt * energyBoost;
        starfield.rotation.y += dt * 0.025;
        starfield.rotation.x += dt * 0.008;

        outerRing.rotation.z += dt * 0.22 * energyBoost;
        outerRing.rotation.x = Math.sin(elapsed * 0.4) * 0.25;

        innerRing.rotation.z -= dt * 0.32 * energyBoost;
        innerRing.rotation.y = Math.cos(elapsed * 0.5) * 0.35;

        core.rotation.x += dt * 0.45 * energyBoost;
        core.rotation.y += dt * 0.55 * energyBoost;
        const pulse = 1 + Math.sin(elapsed * 2.2) * 0.07;
        core.scale.setScalar(pulse);

        camera.position.x = Math.sin(elapsed * 0.2) * 0.6;
        camera.position.y = Math.cos(elapsed * 0.16) * 0.35;
        camera.lookAt(0, 0, -3);
      }

      renderer.render(threeScene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      starGeo.dispose();
      starMat.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [quality]);

  if (!webglSupported) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-85"
    />
  );
}
