import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const FLAME_VERTEX_SHADER = /* glsl */ `
  varying float vAxial;
  varying float vRadial;

  void main() {
    // Geometry is rotated & shifted so z = 0 is nozzle mouth and z = 1 is flame tip
    vAxial = clamp(position.z, 0.0, 1.0);
    vRadial = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLAME_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorStart;
  uniform vec3 uColorEnd;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;
  uniform float uFlickerAmp;
  varying float vAxial;
  varying float vRadial;

  void main() {
    float axialFade = pow(1.0 - vAxial, 1.55);
    float flicker = 1.0 - uFlickerAmp * 0.5 + uFlickerAmp * 0.5 * sin(uTime * 32.0 - vAxial * 11.0 + uSeed);
    float wave = 0.88 + 0.12 * sin(vRadial * 18.8495 + uTime * 14.0 + uSeed);
    vec3 color = mix(uColorStart, uColorEnd, smoothstep(0.0, 0.85, vAxial));
    float alpha = axialFade * flicker * wave * uIntensity;
    gl_FragColor = vec4(color * (0.9 + uIntensity * 0.6), clamp(alpha, 0.0, 1.0));
  }
`;

const DISC_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISC_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    float d = length(vUv - vec2(0.5)) * 2.0;
    float glow = pow(clamp(1.0 - d, 0.0, 1.0), 1.8);
    gl_FragColor = vec4(uColor, glow * uIntensity);
  }
`;

/**
 * Dual additive cyan/blue plasma exhaust plume for one engine nozzle anchor.
 * Must be mounted inside the ship's un-flipped inner model group where +Z is REAR.
 */
export default function EngineBoost({ shipStateRef, seed = 0, reducedMotion = false }) {
  const outerMeshRef = useRef(null);
  const innerMeshRef = useRef(null);
  const outerMatRef = useRef(null);
  const innerMatRef = useRef(null);
  const discMatRef = useRef(null);
  const timeRef = useRef(0);

  const { coneGeo, discGeo } = useMemo(() => {
    const cone = new THREE.ConeGeometry(1, 1, 20, 1, true);
    // Point +Y tip along +Z (model REAR) with base pinned at z = 0
    cone.rotateX(Math.PI / 2);
    cone.translate(0, 0, 0.5);

    const disc = new THREE.CircleGeometry(0.13, 20);
    return { coneGeo: cone, discGeo: disc };
  }, []);

  const outerUniforms = useMemo(
    () => ({
      uColorStart: { value: new THREE.Color('#22d3ee') },
      uColorEnd: { value: new THREE.Color('#2563eb') },
      uTime: { value: 0 },
      uIntensity: { value: 0.2 },
      uSeed: { value: seed },
      uFlickerAmp: { value: reducedMotion ? 0 : 0.22 },
    }),
    [seed, reducedMotion]
  );

  const innerUniforms = useMemo(
    () => ({
      uColorStart: { value: new THREE.Color('#e0f2fe') },
      uColorEnd: { value: new THREE.Color('#38bdf8') },
      uTime: { value: 0 },
      uIntensity: { value: 0.3 },
      uSeed: { value: seed + 1.7 },
      uFlickerAmp: { value: reducedMotion ? 0 : 0.16 },
    }),
    [seed, reducedMotion]
  );

  const discUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#67e8f9') },
      uIntensity: { value: 0.45 },
    }),
    []
  );

  useEffect(() => {
    return () => {
      coneGeo.dispose();
      discGeo.dispose();
    };
  }, [coneGeo, discGeo]);

  useFrame((_, rawDelta) => {
    const s = shipStateRef?.current;
    if (!s) return;

    const dt = Math.min(rawDelta, 0.05);
    timeRef.current += dt;
    const level = THREE.MathUtils.clamp(s.boostVisual ?? 0.12, 0.08, 1.0);
    const pulse = reducedMotion
      ? 1
      : 0.94 + 0.06 * Math.sin(timeRef.current * 28 + seed * 3.1);

    const outerLen = (0.28 + level * 2.05) * pulse;
    const outerRad = 0.115 + level * 0.055;
    const innerLen = (0.18 + level * 1.4) * pulse;
    const innerRad = 0.065 + level * 0.032;

    if (outerMeshRef.current) {
      outerMeshRef.current.scale.set(outerRad, outerRad, outerLen);
    }
    if (innerMeshRef.current) {
      innerMeshRef.current.scale.set(innerRad, innerRad, innerLen);
    }

    if (outerMatRef.current?.uniforms) {
      outerMatRef.current.uniforms.uTime.value = timeRef.current;
      outerMatRef.current.uniforms.uIntensity.value = 0.22 + level * 0.72;
    }
    if (innerMatRef.current?.uniforms) {
      innerMatRef.current.uniforms.uTime.value = timeRef.current;
      innerMatRef.current.uniforms.uIntensity.value = 0.35 + level * 0.65;
    }
    if (discMatRef.current?.uniforms) {
      discMatRef.current.uniforms.uIntensity.value = 0.38 + level * 0.62;
    }
  });

  return (
    <group>
      <mesh geometry={discGeo} position={[0, 0, 0.02]}>
        <shaderMaterial
          ref={discMatRef}
          vertexShader={DISC_VERTEX_SHADER}
          fragmentShader={DISC_FRAGMENT_SHADER}
          uniforms={discUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh ref={outerMeshRef} geometry={coneGeo}>
        <shaderMaterial
          ref={outerMatRef}
          vertexShader={FLAME_VERTEX_SHADER}
          fragmentShader={FLAME_FRAGMENT_SHADER}
          uniforms={outerUniforms}
          transparent
          depthWrite={false}
          side={THREE.FrontSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh ref={innerMeshRef} geometry={coneGeo}>
        <shaderMaterial
          ref={innerMatRef}
          vertexShader={FLAME_VERTEX_SHADER}
          fragmentShader={FLAME_FRAGMENT_SHADER}
          uniforms={innerUniforms}
          transparent
          depthWrite={false}
          side={THREE.FrontSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
