import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTwinkleStrength;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 1.0 - uTwinkleStrength * 0.5 + uTwinkleStrength * 0.5 * sin(uTime * 1.4 + aPhase);
    vAlpha = twinkle;
    gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / max(-mvPosition.z, 1.0)), 1.0, 14.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const DUST_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBoxSize;
  uniform vec3 uCameraPos;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    // Wrap dust relative to camera so modelViewMatrix cancels camera translation cleanly
    vec3 halfBox = vec3(uBoxSize * 0.5);
    vec3 rel = mod(position - uCameraPos + halfBox, uBoxSize) - halfBox;
    vec4 mvPosition = modelViewMatrix * vec4(rel, 1.0);
    float distFade = smoothstep(uBoxSize * 0.52, uBoxSize * 0.12, length(rel));
    vAlpha = distFade * (0.75 + 0.25 * sin(uTime * 0.8 + aPhase));
    gl_PointSize = clamp(aSize * uPixelRatio * (200.0 / max(-mvPosition.z, 1.0)), 1.0, 14.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float falloff = smoothstep(0.5, 0.04, dist);
    float core = smoothstep(0.24, 0.0, dist);
    vec3 finalColor = mix(vColor, vec3(1.0), core * 0.45);
    gl_FragColor = vec4(finalColor, falloff * vAlpha * uOpacity);
  }
`;

const DUST_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float soft = pow(smoothstep(0.5, 0.0, dist), 2.0);
    gl_FragColor = vec4(vColor, soft * vAlpha * uOpacity);
  }
`;

function buildStarSphereGeometry(count, minRadius, maxRadius, sizeRange, palette, seed) {
  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const u = rand();
    const v = rand();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const radius = minRadius + Math.cbrt(rand()) * (maxRadius - minRadius);

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);

    const hex = palette[Math.floor(rand() * palette.length)];
    tmpColor.set(hex);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;

    sizes[i] = sizeRange[0] + rand() * (sizeRange[1] - sizeRange[0]);
    phases[i] = rand() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  return geometry;
}

function buildDustBoxGeometry(count, boxSize, sizeRange, palette, seed) {
  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * boxSize;
    positions[i * 3 + 1] = (rand() - 0.5) * boxSize;
    positions[i * 3 + 2] = (rand() - 0.5) * boxSize;

    const hex = palette[Math.floor(rand() * palette.length)];
    tmpColor.set(hex);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;

    sizes[i] = sizeRange[0] + rand() * (sizeRange[1] - sizeRange[0]);
    phases[i] = rand() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  return geometry;
}

const DUST_BOX_SIZE = 150;

/**
 * Camera-relative starfield (follows camera in onBeforeRender after CameraRig)
 * and infinitely-wrapped cosmic dust volume across the ~1,100-unit route.
 */
export default function Starfield({ starCount = 2200, dustCount = 360, reducedMotion = false }) {
  const starsRef = useRef(null);
  const dustRef = useRef(null);
  const starMatRef = useRef(null);
  const dustMatRef = useRef(null);

  const { starGeometry, dustGeometry, pixelRatio } = useMemo(() => {
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;

    const sGeo = buildStarSphereGeometry(
      starCount,
      320,
      950,
      [1.4, 4.4],
      ['#f8fafc', '#e0f2fe', '#c7d2fe', '#a5f3fc', '#ede9fe'],
      4201
    );

    const dGeo = buildDustBoxGeometry(
      dustCount,
      DUST_BOX_SIZE,
      [2.2, 6.2],
      ['#38bdf8', '#818cf8', '#a78bfa', '#67e8f9'],
      9007
    );

    return {
      starGeometry: sGeo,
      dustGeometry: dGeo,
      pixelRatio: dpr,
    };
  }, [starCount, dustCount]);

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uTwinkleStrength: { value: reducedMotion ? 0 : 0.35 },
      uOpacity: { value: 0.92 },
    }),
    [pixelRatio, reducedMotion]
  );

  const dustUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uBoxSize: { value: DUST_BOX_SIZE },
      uCameraPos: { value: new THREE.Vector3() },
      uOpacity: { value: 0.22 },
    }),
    [pixelRatio]
  );

  useEffect(() => {
    return () => {
      starGeometry.dispose();
      dustGeometry.dispose();
    };
  }, [starGeometry, dustGeometry]);

  const handleStarsBeforeRender = useCallback((_renderer, _scene, camera) => {
    if (starsRef.current) {
      starsRef.current.matrixWorld.copyPosition(camera.matrixWorld);
    }
  }, []);

  const handleDustBeforeRender = useCallback((_renderer, _scene, camera) => {
    if (dustRef.current) {
      dustRef.current.matrixWorld.copyPosition(camera.matrixWorld);
      const dustMat = dustRef.current.material;
      if (dustMat?.uniforms?.uCameraPos) {
        dustMat.uniforms.uCameraPos.value.setFromMatrixPosition(camera.matrixWorld);
      }
    }
  }, []);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    if (starMatRef.current?.uniforms?.uTime) {
      starMatRef.current.uniforms.uTime.value += delta;
    }
    if (dustMatRef.current?.uniforms?.uTime) {
      dustMatRef.current.uniforms.uTime.value += delta;
    }
  });

  return (
    <group>
      <points
        ref={starsRef}
        geometry={starGeometry}
        frustumCulled={false}
        renderOrder={-500}
        onBeforeRender={handleStarsBeforeRender}
      >
        <shaderMaterial
          ref={starMatRef}
          vertexShader={STAR_VERTEX_SHADER}
          fragmentShader={STAR_FRAGMENT_SHADER}
          uniforms={starUniforms}
          vertexColors
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points
        ref={dustRef}
        geometry={dustGeometry}
        frustumCulled={false}
        renderOrder={-400}
        onBeforeRender={handleDustBeforeRender}
      >
        <shaderMaterial
          ref={dustMatRef}
          vertexShader={DUST_VERTEX_SHADER}
          fragmentShader={DUST_FRAGMENT_SHADER}
          uniforms={dustUniforms}
          vertexColors
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
