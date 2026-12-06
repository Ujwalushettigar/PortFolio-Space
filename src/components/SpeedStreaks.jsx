import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { JOURNEY_STATES } from '../hooks/useJourney';

const STREAK_COUNT = 28;

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Camera-relative additive speed streaks visible only during strong boost.
 * Pre-warms shader compilation for 2 frames at mount so first boost has zero hitch.
 */
export default function SpeedStreaks({ journeyRef, shipStateRef }) {
  const meshRef = useRef(null);
  const matRef = useRef(null);
  const simRef = useRef(null);

  const { geometry, streaksData } = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.025, 0.025, 1);
    const rand = createSeededRandom(9103);

    const items = Array.from({ length: STREAK_COUNT }, () => {
      const angle = rand() * Math.PI * 2;
      const radius = 4.6 + rand() * 9.5;
      return {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z: -5 - rand() * 36,
        speed: 48 + rand() * 36,
        length: 1.8 + rand() * 2.8,
      };
    });

    return { geometry: geo, streaksData: items };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const handleBeforeRender = useCallback(
    (_renderer, _scene, camera) => {
      const mesh = meshRef.current;
      const sim = simRef.current;
      const s = shipStateRef?.current;
      if (!mesh || !sim || !s || !mesh.visible) return;

      const isWarmup = sim.warmupFrames > 0;
      const lengthScale = isWarmup ? 0.0001 : 0.7 + (s.boostVisual ?? 0.5) * 1.4;
      sim.camQuat.setFromRotationMatrix(camera.matrixWorld);

      for (let i = 0; i < STREAK_COUNT; i++) {
        const item = streaksData[i];
        sim.localPos
          .set(item.x, item.y, sim.zOffsets[i])
          .applyMatrix4(camera.matrixWorld);
        sim.dummy.position.copy(sim.localPos);
        sim.dummy.quaternion.copy(sim.camQuat);
        sim.dummy.scale.set(
          isWarmup ? 0.0001 : 1,
          isWarmup ? 0.0001 : 1,
          item.length * lengthScale
        );
        sim.dummy.updateMatrix();
        mesh.setMatrixAt(i, sim.dummy.matrix);
      }

      mesh.instanceMatrix.needsUpdate = true;
    },
    [shipStateRef, streaksData]
  );

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    const mat = matRef.current;
    const j = journeyRef?.current;
    const s = shipStateRef?.current;
    if (!mesh || !mat || !j || !s) return;

    if (!simRef.current) {
      simRef.current = {
        dummy: new THREE.Object3D(),
        localPos: new THREE.Vector3(),
        camQuat: new THREE.Quaternion(),
        opacity: 0,
        warmupFrames: 2,
        zOffsets: streaksData.map((item) => item.z),
      };
    }

    const sim = simRef.current;
    if (sim.warmupFrames > 0) {
      sim.warmupFrames -= 1;
      mesh.visible = true;
      mat.opacity = 0;
      return;
    }

    const dt = Math.min(rawDelta, 0.05);
    const isStrongBoost =
      j.state === JOURNEY_STATES.TRAVELLING && (s.boostVisual ?? 0) > 0.56;
    const targetOpacity = isStrongBoost
      ? THREE.MathUtils.clamp(((s.boostVisual - 0.56) / 0.44) * 0.48, 0, 0.48)
      : 0;

    sim.opacity = THREE.MathUtils.damp(sim.opacity, targetOpacity, 7.0, dt);
    mat.opacity = sim.opacity;

    if (sim.opacity < 0.01) {
      mesh.visible = false;
      return;
    }

    mesh.visible = true;
    for (let i = 0; i < STREAK_COUNT; i++) {
      sim.zOffsets[i] += streaksData[i].speed * dt;
      if (sim.zOffsets[i] > 2) {
        sim.zOffsets[i] = -38;
      }
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, undefined, STREAK_COUNT]}
      frustumCulled={false}
      renderOrder={5}
      onBeforeRender={handleBeforeRender}
    >
      <meshBasicMaterial
        ref={matRef}
        color="#67e8f9"
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </instancedMesh>
  );
}
