import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { JOURNEY_STATES } from '../hooks/useJourney';

const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (160.0 / max(-mvPos.z, 0.5)), 0.0, 15.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = pow(smoothstep(0.5, 0.0, d), 1.7);
    gl_FragColor = vec4(vColor, soft * vAlpha);
  }
`;

/**
 * World-space pooled exhaust particle ring buffer emitting from both rear nozzles.
 * Fixed capacity, zero per-frame allocations, disposed cleanly on unmount.
 */
export default function ParticleSystem({
  capacity = 700,
  journeyRef,
  shipStateRef,
  diveRef = null,
  leftAnchorRef,
  rightAnchorRef,
  reducedMotion = false,
}) {
  const pointsRef = useRef(null);
  const matRef = useRef(null);
  const simRef = useRef(null);

  const { geometry, uniforms } = useMemo(() => {
    const positions = new Float32Array(capacity * 3);
    const colors = new Float32Array(capacity * 3);
    const sizes = new Float32Array(capacity);
    const alphas = new Float32Array(capacity);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    const dpr =
      typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;

    return {
      geometry: geo,
      uniforms: {
        uPixelRatio: { value: dpr },
      },
    };
  }, [capacity]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, rawDelta) => {
    const pts = pointsRef.current;
    const s = shipStateRef?.current;
    const j = journeyRef?.current;
    const leftObj = leftAnchorRef?.current;
    const rightObj = rightAnchorRef?.current;
    if (!pts || !s || !j || !leftObj || !rightObj) return;

    if (!simRef.current || simRef.current.capacity !== capacity) {
      simRef.current = {
        capacity,
        cursor: 0,
        spawnCarry: 0,
        toggleNozzle: false,
        velocities: new Float32Array(capacity * 3),
        ages: new Float32Array(capacity),
        lifetimes: new Float32Array(capacity),
        baseSizes: new Float32Array(capacity),
        tmpLeft: new THREE.Vector3(),
        tmpRight: new THREE.Vector3(),
        tmpDir: new THREE.Vector3(),
        cIdle: new THREE.Color('#38bdf8'),
        cBoost: new THREE.Color('#a5f3fc'),
        cDeep: new THREE.Color('#3b82f6'),
        tmpColor: new THREE.Color(),
      };
    }

    const sim = simRef.current;
    const dt = Math.min(rawDelta, 0.05);
    const shipVis = diveRef?.current?.shipVisibility ?? 1;
    pts.visible = shipVis > 0.08;
    if (!pts.visible) return;

    const posAttr = pts.geometry.attributes.position;
    const colAttr = pts.geometry.attributes.color;
    const sizeAttr = pts.geometry.attributes.aSize;
    const alphaAttr = pts.geometry.attributes.aAlpha;

    const posArr = posAttr.array;
    const colArr = colAttr.array;
    const sizeArr = sizeAttr.array;
    const alphaArr = alphaAttr.array;

    const isTravelling = j.state === JOURNEY_STATES.TRAVELLING;
    const boostLevel = THREE.MathUtils.clamp(s.boostVisual ?? 0.12, 0.08, 1.0);

    // Emit from both world-space nozzles
    leftObj.getWorldPosition(sim.tmpLeft);
    rightObj.getWorldPosition(sim.tmpRight);

    const baseRate = isTravelling
      ? (capacity >= 250 ? 60 : 25) + boostLevel * (capacity >= 250 ? 220 : 85)
      : 4;
    const spawnRate = reducedMotion ? Math.min(baseRate, 10) : baseRate;

    sim.spawnCarry += spawnRate * dt;
    const toSpawn = Math.min(Math.floor(sim.spawnCarry), 16);
    sim.spawnCarry -= toSpawn;

    for (let k = 0; k < toSpawn; k++) {
      const idx = sim.cursor;
      sim.cursor = (sim.cursor + 1) % capacity;
      sim.toggleNozzle = !sim.toggleNozzle;
      const origin = sim.toggleNozzle ? sim.tmpLeft : sim.tmpRight;

      const jitter = 0.045;
      posArr[idx * 3] = origin.x + (Math.random() - 0.5) * jitter;
      posArr[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * jitter;
      posArr[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * jitter;

      const ejectSpeed = isTravelling ? 9 + boostLevel * 22 : 2.2;
      const spread = 0.8 + boostLevel * 1.3;
      sim.tmpDir
        .copy(s.tangent)
        .multiplyScalar(-ejectSpeed);

      sim.velocities[idx * 3] = sim.tmpDir.x + (Math.random() - 0.5) * spread;
      sim.velocities[idx * 3 + 1] = sim.tmpDir.y + (Math.random() - 0.5) * spread;
      sim.velocities[idx * 3 + 2] = sim.tmpDir.z + (Math.random() - 0.5) * spread;

      sim.ages[idx] = 0;
      sim.lifetimes[idx] = (isTravelling ? 0.34 + boostLevel * 0.4 : 0.22) * (0.8 + Math.random() * 0.4);
      sim.baseSizes[idx] = (1.5 + boostLevel * 2.0) * (0.7 + Math.random() * 0.6);
      sizeArr[idx] = sim.baseSizes[idx];

      sim.tmpColor.copy(sim.cIdle).lerp(
        boostLevel > 0.65 ? sim.cBoost : sim.cDeep,
        Math.random() * 0.75
      );
      colArr[idx * 3] = sim.tmpColor.r;
      colArr[idx * 3 + 1] = sim.tmpColor.g;
      colArr[idx * 3 + 2] = sim.tmpColor.b;
      alphaArr[idx] = 0.85;
    }

    // Integrate active particles in world space
    let anyActive = toSpawn > 0;
    const boostAlpha = 0.55 + boostLevel * 0.45;
    for (let i = 0; i < capacity; i++) {
      const life = sim.lifetimes[i];
      if (life <= 0) {
        if (alphaArr[i] !== 0) alphaArr[i] = 0;
        continue;
      }

      sim.ages[i] += dt;
      const age = sim.ages[i];
      if (age >= life) {
        sim.lifetimes[i] = 0;
        alphaArr[i] = 0;
        anyActive = true;
        continue;
      }

      anyActive = true;
      const t = age / life;
      posArr[i * 3] += sim.velocities[i * 3] * dt;
      posArr[i * 3 + 1] += sim.velocities[i * 3 + 1] * dt;
      posArr[i * 3 + 2] += sim.velocities[i * 3 + 2] * dt;

      const invT = 1 - t;
      alphaArr[i] = invT * (1 - t * 0.45) * boostAlpha;
      sizeArr[i] = sim.baseSizes[i] * (1 - t * 0.55);
    }

    if (anyActive) {
      posAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      if (toSpawn > 0) {
        colAttr.needsUpdate = true;
      }
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false} renderOrder={2}>
      <shaderMaterial
        ref={matRef}
        vertexShader={PARTICLE_VERTEX_SHADER}
        fragmentShader={PARTICLE_FRAGMENT_SHADER}
        uniforms={uniforms}
        vertexColors
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
