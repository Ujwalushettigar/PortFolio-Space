import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const INNER_RADIUS = 1.32;
const OUTER_RADIUS = 2.38;

function createRingTexture() {
  const width = 512;
  const height = 16;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) return null;

  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  for (let x = 0; x < width; x++) {
    const u = x / (width - 1);

    // Outer & inner soft fade
    const edgeFade =
      THREE.MathUtils.smoothstep(u, 0.0, 0.08) *
      (1 - THREE.MathUtils.smoothstep(u, 0.9, 1.0));

    // Fine concentric ringlets + Cassini-style division around u = 0.62..0.67
    const fineBands =
      0.68 +
      0.18 * Math.sin(u * 95.0) +
      0.14 * Math.sin(u * 210.0 + 1.1);
    const cassiniGap =
      1.0 -
      0.86 *
        Math.exp(-Math.pow((u - 0.64) / 0.028, 2));
    const innerGap =
      1.0 -
      0.45 *
        Math.exp(-Math.pow((u - 0.28) / 0.016, 2));

    const alpha = Math.max(
      0,
      Math.min(1, edgeFade * fineBands * cassiniGap * innerGap * 0.85)
    );

    // Warm golden-ivory inner rings blending to subtle pale-cyan outer rim
    const r = Math.round(THREE.MathUtils.lerp(228, 170, u * 0.65));
    const g = Math.round(THREE.MathUtils.lerp(196, 185, u * 0.65));
    const b = Math.round(THREE.MathUtils.lerp(142, 212, u * 0.75));
    const a = Math.round(alpha * 255);

    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = a;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const ORBITING_MARKERS = [
  { radius: 1.46, speed: 0.22, angle: 0.4 },
  { radius: 1.66, speed: 0.17, angle: 2.1 },
  { radius: 1.9, speed: 0.14, angle: 3.9 },
  { radius: 2.14, speed: 0.11, angle: 5.2 },
  { radius: 2.28, speed: 0.09, angle: 1.3 },
];

/**
 * Procedural Saturn rings with radial UV remapping and subtle orbiting milestone markers.
 */
export default function SaturnRings({ reducedMotion = false }) {
  const markerGroupRefs = useRef([]);

  const {
    ringGeometry,
    ringTexture,
    ringMaterial,
    markerGeometry,
    markerMaterial,
  } = useMemo(() => {
    const geo = new THREE.RingGeometry(INNER_RADIUS, OUTER_RADIUS, 96, 1);

    // Remap planar XY UVs to radial U (0 inner -> 1 outer) and angular V
    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const r = Math.hypot(x, y);
      const u = THREE.MathUtils.clamp(
        (r - INNER_RADIUS) / (OUTER_RADIUS - INNER_RADIUS),
        0,
        1
      );
      const v = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;

    const tex = createRingTexture();
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.85,
      metalness: 0.05,
    });

    const mGeo = new THREE.OctahedronGeometry(0.042, 0);
    const mMat = new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      transparent: true,
      opacity: 0.9,
    });

    return {
      ringGeometry: geo,
      ringTexture: tex,
      ringMaterial: mat,
      markerGeometry: mGeo,
      markerMaterial: mMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      ringGeometry.dispose();
      ringMaterial.dispose();
      ringTexture?.dispose();
      markerGeometry.dispose();
      markerMaterial.dispose();
    };
  }, [
    ringGeometry,
    ringMaterial,
    ringTexture,
    markerGeometry,
    markerMaterial,
  ]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    ORBITING_MARKERS.forEach((marker, idx) => {
      const group = markerGroupRefs.current[idx];
      if (group) {
        group.rotation.y += delta * marker.speed;
      }
    });
  });

  return (
    <group>
      <mesh
        geometry={ringGeometry}
        material={ringMaterial}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={4}
      />

      {ORBITING_MARKERS.map((marker, idx) => (
        <group
          key={marker.radius}
          ref={(el) => {
            markerGroupRefs.current[idx] = el;
          }}
          rotation={[0, marker.angle, 0]}
        >
          <mesh
            geometry={markerGeometry}
            material={markerMaterial}
            position={[marker.radius, 0.015, 0]}
            renderOrder={5}
          />
        </group>
      ))}
    </group>
  );
}
