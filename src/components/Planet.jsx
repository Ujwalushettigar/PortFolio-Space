import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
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
    float halo = pow(viewDot, 3.4) * uIntensity * 0.72;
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

const TEXTURE_SLOTS = [
  'map',
  'emissiveMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'alphaMap',
];

function configurePlanetTextures(material, maxAnisotropy) {
  if (!material) return;
  for (const slot of TEXTURE_SLOTS) {
    const tex = material[slot];
    if (!tex) continue;
    tex.anisotropy = maxAnisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (slot === 'map' || slot === 'emissiveMap') {
      tex.colorSpace = THREE.SRGBColorSpace;
    } else {
      tex.colorSpace = THREE.NoColorSpace;
    }
    tex.needsUpdate = true;
  }
}

/**
 * Adds seamless 3D spherical procedural micro-detail modulation on diffuse albedo
 * and roughness during close-up orbital dives without extra texture fetches.
 */
function createDiveDetailMaterial(baseMaterial) {
  const mat = baseMaterial.clone();
  mat.customProgramCacheKey = () => 'planet-dive-microdetail-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vDiveObjectPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vDiveObjectPos = normalize(position);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vDiveObjectPos;

        float diveHash31(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float diveNoise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = diveHash31(i + vec3(0.0, 0.0, 0.0));
          float n100 = diveHash31(i + vec3(1.0, 0.0, 0.0));
          float n010 = diveHash31(i + vec3(0.0, 1.0, 0.0));
          float n110 = diveHash31(i + vec3(1.0, 1.0, 0.0));
          float n001 = diveHash31(i + vec3(0.0, 0.0, 1.0));
          float n101 = diveHash31(i + vec3(1.0, 0.0, 1.0));
          float n011 = diveHash31(i + vec3(0.0, 1.0, 1.0));
          float n111 = diveHash31(i + vec3(1.0, 1.0, 1.0));
          float nx00 = mix(n000, n100, f.x);
          float nx10 = mix(n010, n110, f.x);
          float nx01 = mix(n001, n101, f.x);
          float nx11 = mix(n011, n111, f.x);
          float nxy0 = mix(nx00, nx10, f.y);
          float nxy1 = mix(nx01, nx11, f.y);
          return mix(nxy0, nxy1, f.z);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 dp = normalize(vDiveObjectPos);
        float micro = diveNoise3(dp * 42.0) * 0.65 + diveNoise3(dp * 108.0) * 0.35;
        float grain = mix(0.91, 1.09, micro);
        diffuseColor.rgb *= grain;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float microR = diveNoise3(normalize(vDiveObjectPos) * 86.0);
        roughnessFactor = clamp(roughnessFactor + (microR - 0.5) * 0.08, 0.12, 1.0);`
      );
  };
  return mat;
}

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
 * Drives slow axial spin, differential cloud drift, Fresnel atmosphere halo, optional rings,
 * and swaps lazily to a high-segment SphereGeometry with procedural micro-detail during dive.
 */
export default function Planet({
  config,
  modelPath,
  reducedMotion = false,
  isMobileOrLowEnd = false,
  isDiving = false,
  diveRef = null,
}) {
  const diveYawGroupRef = useRef(null);
  const surfaceRef = useRef(null);
  const atmoRimRef = useRef(null);
  const atmoBackRef = useRef(null);
  const cloudRefs = useRef([]);
  const pulseTimeRef = useRef(0);

  const { gl } = useThree();
  const maxAnisotropy = useMemo(
    () => Math.min(gl?.capabilities?.getMaxAnisotropy?.() || 4, 16),
    [gl]
  );

  const { nodes } = useGLTF(modelPath);

  const {
    surfaceGeo,
    surfaceMat,
    baseEmissiveIntensity,
    clouds,
    atmoGeo,
    atmoBackMat,
    atmoRimMat,
    baseAtmoIntensity,
  } = useMemo(() => {
    const surfaceNode = nodes?.[config.planetNode];
    const surfaceMesh = findFirstMesh(surfaceNode);

    const sMat = surfaceMesh?.material
      ? surfaceMesh.material.clone()
      : new THREE.MeshStandardMaterial({ color: config.accentColor });
    sMat.side = THREE.FrontSide;
    sMat.depthWrite = true;
    configurePlanetTextures(sMat, maxAnisotropy);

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
        configurePlanetTextures(cMat, maxAnisotropy);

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
    const baseAtmo = config.atmosphereIntensity ?? 0.6;

    const backMat = new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_BACK_FRAGMENT,
      uniforms: {
        uColor: { value: atmoColor },
        uIntensity: { value: baseAtmo },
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
        uIntensity: { value: baseAtmo },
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
      baseAtmoIntensity: baseAtmo,
    };
  }, [nodes, config, maxAnisotropy]);

  useEffect(() => {
    return () => {
      surfaceMat?.dispose();
      clouds.forEach((c) => c.material?.dispose());
      atmoGeo?.dispose();
      atmoBackMat?.dispose();
      atmoRimMat?.dispose();
    };
  }, [surfaceMat, clouds, atmoGeo, atmoBackMat, atmoRimMat]);

  // Create high-resolution sphere & micro-detail material ONLY while diving on this planet
  const diveAssets = useMemo(() => {
    if (!isDiving || !surfaceMat) return null;

    const widthSegs = isMobileOrLowEnd ? 64 : 128;
    const heightSegs = isMobileOrLowEnd ? 48 : 96;
    const highGeo = new THREE.SphereGeometry(1, widthSegs, heightSegs);
    highGeo.computeTangents();

    const cloudHighGeo =
      clouds.length > 0 ? new THREE.SphereGeometry(1, widthSegs, heightSegs) : null;
    const diveMat = createDiveDetailMaterial(surfaceMat);

    return {
      surfaceGeo: highGeo,
      surfaceMat: diveMat,
      cloudGeo: cloudHighGeo,
    };
  }, [isDiving, isMobileOrLowEnd, surfaceMat, clouds.length]);

  useEffect(() => {
    return () => {
      diveAssets?.surfaceGeo?.dispose();
      diveAssets?.surfaceMat?.dispose();
      diveAssets?.cloudGeo?.dispose();
    };
  }, [diveAssets]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const diveBlend = isDiving ? (diveRef?.current?.blend ?? 0) : 0;

    if (diveYawGroupRef.current) {
      diveYawGroupRef.current.rotation.y = isDiving
        ? (diveRef?.current?.planetYawOffset ?? 0)
        : 0;
    }

    // Subtle cinematic atmospheric limb lift during close-up dive
    const atmoGain = 1 + diveBlend * 0.42;
    if (atmoBackRef.current?.material?.uniforms?.uIntensity) {
      atmoBackRef.current.material.uniforms.uIntensity.value =
        baseAtmoIntensity * atmoGain;
    }
    if (atmoRimRef.current?.material?.uniforms?.uIntensity) {
      atmoRimRef.current.material.uniforms.uIntensity.value =
        baseAtmoIntensity * (1 + diveBlend * 0.35);
    }

    if (reducedMotion) return;

    // Slow down surface slightly in close-up while keeping clouds drifting noticeably
    const surfaceRateMult = 1 - diveBlend * 0.45;
    const cloudRateMult = 1 + diveBlend * 0.35;

    if (surfaceRef.current) {
      surfaceRef.current.rotation.y +=
        dt * (config.rotationSpeed || 0.035) * surfaceRateMult;

      if (config.isEmissivePulse && surfaceRef.current.material) {
        pulseTimeRef.current += dt;
        const pulse =
          0.85 + 0.38 * (0.5 + 0.5 * Math.sin(pulseTimeRef.current * 1.5));
        surfaceRef.current.material.emissiveIntensity =
          baseEmissiveIntensity * pulse;
      }
    }

    clouds.forEach((cloud, idx) => {
      const mesh = cloudRefs.current[idx];
      if (mesh) {
        mesh.rotation.y += dt * cloud.speed * cloudRateMult;
      }
    });
  });

  if (!surfaceGeo) {
    return null;
  }

  const activeSurfaceGeo = diveAssets?.surfaceGeo || surfaceGeo;
  const activeSurfaceMat = diveAssets?.surfaceMat || surfaceMat;
  const activeAtmoGeo = diveAssets?.surfaceGeo || atmoGeo;

  return (
    <group position={config.position} scale={PLANET_SCALE}>
      <group rotation={[0, 0, config.axialTilt || 0]}>
        <group ref={diveYawGroupRef}>
          <mesh
            ref={surfaceRef}
            geometry={activeSurfaceGeo}
            material={activeSurfaceMat}
            renderOrder={0}
          />

          {clouds.map((cloud, idx) => (
            <mesh
              key={cloud.key}
              ref={(el) => {
                cloudRefs.current[idx] = el;
              }}
              geometry={diveAssets?.cloudGeo || cloud.geometry}
              material={cloud.material}
              scale={cloud.radius}
              renderOrder={cloud.renderOrder}
            />
          ))}
        </group>

        {/* Soft Fresnel rim + outer atmosphere halo */}
        <mesh
          ref={atmoRimRef}
          geometry={activeAtmoGeo}
          material={atmoRimMat}
          scale={isDiving ? 1.0008 : 1.008}
          renderOrder={3}
        />
        <mesh
          ref={atmoBackRef}
          geometry={activeAtmoGeo}
          material={atmoBackMat}
          scale={isDiving ? 1.065 : 1.12}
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
