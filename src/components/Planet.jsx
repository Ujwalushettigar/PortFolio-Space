import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { PLANET_SCALE } from '../config/scale';
import SaturnRings from './SaturnRings';

const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const ATMOSPHERE_BACK_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    float viewDot = clamp(-dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
    float halo = pow(viewDot, 2.8) * uIntensity * 0.72;
    gl_FragColor = vec4(uColor, halo);
  }
`;

const ATMOSPHERE_RIM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    float rim = pow(1.0 - clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0), 3.4);
    gl_FragColor = vec4(uColor, rim * uIntensity * 0.55);
  }
`;

function findFirstMesh(node) {
  if (!node) return null;
  if (node.isMesh) return node;
  for (const child of node.children || []) {
    const found = findFirstMesh(child);
    if (found) return found;
  }
  return null;
}

/**
 * Reusable destination planet extracted node-by-node from planets.glb / planets-mobile.glb.
 * Drives slow axial spin, differential cloud drift, Fresnel atmosphere halo, and optional rings.
 */
export default function Planet({ config, modelPath, reducedMotion = false }) {
  const surfaceRef = useRef(null);
  const cloudRefs = useRef([]);
  const pulseTimeRef = useRef(0);

  const { nodes } = useGLTF(modelPath);

  const {
    surfaceGeo,
    surfaceMat,
    baseEmissiveIntensity,
    clouds,
    atmoGeo,
    atmoBackMat,
    atmoRimMat,
  } = useMemo(() => {
    const surfaceNode = nodes?.[config.planetNode];
    const surfaceMesh = findFirstMesh(surfaceNode);

    const sMat = surfaceMesh?.material
      ? surfaceMesh.material.clone()
      : new THREE.MeshStandardMaterial({ color: config.accentColor });
    sMat.side = THREE.FrontSide;
    sMat.depthWrite = true;

    const baseEmissive = sMat.emissiveIntensity ?? 1;

    const cloudLayers = (config.cloudNodes || [])
      .map((cloudCfg, idx) => {
        const cloudNode = nodes?.[cloudCfg.nodeName];
        const cloudMesh = findFirstMesh(cloudNode);
        if (!cloudMesh?.geometry || !cloudMesh?.material) return null;

        const cMat = cloudMesh.material.clone();
        cMat.side = THREE.FrontSide;
        cMat.transparent = true;
        cMat.depthWrite = false;

        return {
          key: cloudCfg.nodeName,
          geometry: cloudMesh.geometry,
          material: cMat,
          radius: cloudCfg.radius,
          speed: cloudCfg.speed,
          renderOrder: idx + 1,
        };
      })
      .filter(Boolean);

    const sphereGeo = new THREE.SphereGeometry(1, 48, 32);
    const atmoColor = new THREE.Color(config.atmosphereColor || config.accentColor);

    const backMat = new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_BACK_FRAGMENT,
      uniforms: {
        uColor: { value: atmoColor },
        uIntensity: { value: config.atmosphereIntensity ?? 0.6 },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const rimMat = new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_RIM_FRAGMENT,
      uniforms: {
        uColor: { value: atmoColor },
        uIntensity: { value: config.atmosphereIntensity ?? 0.6 },
      },
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return {
      surfaceGeo: surfaceMesh?.geometry || null,
      surfaceMat: sMat,
      baseEmissiveIntensity: baseEmissive,
      clouds: cloudLayers,
      atmoGeo: sphereGeo,
      atmoBackMat: backMat,
      atmoRimMat: rimMat,
    };
  }, [nodes, config]);

  useEffect(() => {
    return () => {
      surfaceMat?.dispose();
      clouds.forEach((c) => c.material?.dispose());
      atmoGeo?.dispose();
      atmoBackMat?.dispose();
      atmoRimMat?.dispose();
    };
  }, [surfaceMat, clouds, atmoGeo, atmoBackMat, atmoRimMat]);

  useFrame((_, delta) => {
    if (reducedMotion) return;

    if (surfaceRef.current) {
      surfaceRef.current.rotation.y += delta * (config.rotationSpeed || 0.035);

      if (config.isEmissivePulse && surfaceRef.current.material) {
        pulseTimeRef.current += delta;
        const pulse = 0.85 + 0.38 * (0.5 + 0.5 * Math.sin(pulseTimeRef.current * 1.5));
        surfaceRef.current.material.emissiveIntensity = baseEmissiveIntensity * pulse;
      }
    }

    clouds.forEach((cloud, idx) => {
      const mesh = cloudRefs.current[idx];
      if (mesh) {
        mesh.rotation.y += delta * cloud.speed;
      }
    });
  });

  if (!surfaceGeo) {
    return null;
  }

  return (
    <group position={config.position} scale={PLANET_SCALE}>
      <group rotation={[0, 0, config.axialTilt || 0]}>
        <mesh
          ref={surfaceRef}
          geometry={surfaceGeo}
          material={surfaceMat}
          renderOrder={0}
        />

        {clouds.map((cloud, idx) => (
          <mesh
            key={cloud.key}
            ref={(el) => {
              cloudRefs.current[idx] = el;
            }}
            geometry={cloud.geometry}
            material={cloud.material}
            scale={cloud.radius}
            renderOrder={cloud.renderOrder}
          />
        ))}

        {/* Soft Fresnel rim + outer atmosphere halo to ease 36x20 silhouette faceting */}
        <mesh
          geometry={atmoGeo}
          material={atmoRimMat}
          scale={1.008}
          renderOrder={3}
        />
        <mesh
          geometry={atmoGeo}
          material={atmoBackMat}
          scale={1.13}
          renderOrder={3}
        />

        {config.hasRings && <SaturnRings reducedMotion={reducedMotion} />}
      </group>

      {config.localLightColor && (
        <pointLight
          position={[-1.8, 0.9, -2.2]}
          color={config.localLightColor}
          intensity={config.localLightIntensity || 12}
          distance={75}
          decay={2}
        />
      )}
    </group>
  );
}
