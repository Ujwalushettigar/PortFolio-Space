import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ASTEROID_BELT_LAYOUT } from '../config/worldLayout';
import { buildAsteroidVariants } from '../utils/splitAsteroids';

const ASTEROID_MODEL_PATH = '/models/asteroid-field.glb';

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Instanced asteroid belt placed between Mars and Jupiter, keeping a clear
 * navigable corridor (>= 10 units radius) around the flight axis.
 */
export default function AsteroidField({ count = 200, reducedMotion = false }) {
  const instancedRefs = useRef([]);
  const { scene } = useGLTF(ASTEROID_MODEL_PATH);

  const { variants, uniqueMaterials } = useMemo(() => {
    const { variants: built } = buildAsteroidVariants(scene);
    const mats = [...new Set(built.map((v) => v.material))];
    return { variants: built, uniqueMaterials: mats };
  }, [scene]);

  const buckets = useMemo(() => {
    const rand = createSeededRandom(7331);
    const start = new THREE.Vector3(...ASTEROID_BELT_LAYOUT.startPosition);
    const end = new THREE.Vector3(...ASTEROID_BELT_LAYOUT.endPosition);
    const center = new THREE.Vector3(...ASTEROID_BELT_LAYOUT.center);
    const axis = new THREE.Vector3().subVectors(end, start).normalize();

    // Orthonormal basis perpendicular to the Mars -> Jupiter flight corridor
    const refUp = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const basisU = new THREE.Vector3().crossVectors(axis, refUp).normalize();
    const basisV = new THREE.Vector3().crossVectors(axis, basisU).normalize();

    const groups = variants.map(() => []);
    const { corridorRadius, outerRadius, beltLength } = ASTEROID_BELT_LAYOUT;

    for (let i = 0; i < count; i++) {
      const bucketIdx = i % variants.length;
      const along = (rand() - 0.5) * beltLength;
      const theta = rand() * Math.PI * 2;
      // Bias slightly closer to corridor rim while strictly honoring >= corridorRadius + 1.5
      const radial =
        corridorRadius + 1.5 + Math.pow(rand(), 0.75) * (outerRadius - corridorRadius - 1.5);

      const pos = new THREE.Vector3()
        .copy(center)
        .addScaledVector(axis, along)
        .addScaledVector(basisU, Math.cos(theta) * radial)
        .addScaledVector(basisV, Math.sin(theta) * radial);

      const baseScale = 0.7 + Math.pow(rand(), 1.4) * 2.1;
      const scale = [
        baseScale * (0.8 + rand() * 0.4),
        baseScale * (0.75 + rand() * 0.45),
        baseScale * (0.8 + rand() * 0.4),
      ];

      groups[bucketIdx].push({
        position: pos,
        scale,
        rotX: rand() * Math.PI * 2,
        rotY: rand() * Math.PI * 2,
        rotZ: rand() * Math.PI * 2,
        spinX: (rand() - 0.5) * 0.28,
        spinY: (rand() - 0.5) * 0.34,
        spinZ: (rand() - 0.5) * 0.22,
      });
    }

    return groups;
  }, [variants, count]);

  const scratchDummy = useMemo(() => new THREE.Object3D(), []);
  const beltCenter = useMemo(() => new THREE.Vector3(...ASTEROID_BELT_LAYOUT.center), []);

  // Populate initial instance matrices and compute boundingSphere for frustum culling
  useEffect(() => {
    buckets.forEach((items, bIdx) => {
      const mesh = instancedRefs.current[bIdx];
      if (!mesh) return;
      items.forEach((item, i) => {
        scratchDummy.position.copy(item.position);
        scratchDummy.rotation.set(item.rotX, item.rotY, item.rotZ);
        scratchDummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
        scratchDummy.updateMatrix();
        mesh.setMatrixAt(i, scratchDummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere?.();
    });
  }, [buckets, scratchDummy]);

  useEffect(() => {
    return () => {
      variants.forEach((v) => v.geometry?.dispose());
      uniqueMaterials.forEach((m) => m?.dispose());
    };
  }, [variants, uniqueMaterials]);

  useFrame(({ camera }, delta) => {
    if (reducedMotion) return;
    // Skip per-instance spin updates when far outside visual range of the belt
    if (camera.position.distanceTo(beltCenter) > 340) return;

    buckets.forEach((items, bIdx) => {
      const mesh = instancedRefs.current[bIdx];
      if (!mesh) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        item.rotX += item.spinX * delta;
        item.rotY += item.spinY * delta;
        item.rotZ += item.spinZ * delta;
        scratchDummy.position.copy(item.position);
        scratchDummy.rotation.set(item.rotX, item.rotY, item.rotZ);
        scratchDummy.scale.set(item.scale[0], item.scale[1], item.scale[2]);
        scratchDummy.updateMatrix();
        mesh.setMatrixAt(i, scratchDummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  });

  return (
    <group>
      {variants.map((variant, idx) => {
        const items = buckets[idx];
        if (!items || items.length === 0) return null;
        return (
          <instancedMesh
            key={idx}
            ref={(el) => {
              instancedRefs.current[idx] = el;
            }}
            args={[variant.geometry, variant.material, items.length]}
          />
        );
      })}
    </group>
  );
}

useGLTF.preload(ASTEROID_MODEL_PATH);
