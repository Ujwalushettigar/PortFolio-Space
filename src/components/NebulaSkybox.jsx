import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const DEFAULT_SKYBOX_PATH = '/models/nebula-skybox-4k.glb';

const SKYBOX_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKYBOX_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uIntensity;
  uniform float uContrast;
  varying vec2 vUv;

  void main() {
    vec4 texel = texture2D(uMap, vUv);
    // Apply subtle power contrast curve before ACESFilmic so dark space stays deep
    // and bright filaments do not wash out.
    vec3 color = pow(max(texel.rgb, vec3(0.0)), vec3(uContrast)) * uIntensity;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Deep-space nebula skybox built from nebula-skybox-4k.glb (desktop) or
 * nebula-skybox.glb (mobile/low-memory).
 * Configures mipmapped anisotropic SRGB sampling, applies subtle contrast/emissive
 * tuning, and syncs world position inside onBeforeRender.
 */
export default function NebulaSkybox({
  modelPath = DEFAULT_SKYBOX_PATH,
  emissiveIntensity = 0.62,
  contrast = 1.2,
}) {
  const meshRef = useRef(null);
  const matRef = useRef(null);
  const { gl } = useThree();
  const { nodes } = useGLTF(modelPath);

  const { geometry, nebulaTexture, baseRotation, baseScale } = useMemo(() => {
    const sphereNode = nodes?.Sphere_Material_0;
    const sourceMesh = sphereNode?.isMesh
      ? sphereNode
      : Object.values(nodes || {}).find((n) => n?.isMesh);

    if (!sourceMesh) {
      return {
        geometry: null,
        nebulaTexture: null,
        baseRotation: [0, 0, 0],
        baseScale: 58.9421,
      };
    }

    const sourceMat = Array.isArray(sourceMesh.material)
      ? sourceMesh.material[0]
      : sourceMesh.material;

    return {
      geometry: sourceMesh.geometry,
      nebulaTexture: sourceMat?.emissiveMap || sourceMat?.map || null,
      baseRotation: [
        sourceMesh.rotation.x,
        sourceMesh.rotation.y,
        sourceMesh.rotation.z,
      ],
      baseScale: sourceMesh.scale.x || 58.9421,
    };
  }, [nodes]);

  const uniforms = useMemo(
    () => ({
      uMap: { value: nebulaTexture },
      uIntensity: { value: emissiveIntensity },
      uContrast: { value: contrast },
    }),
    [nebulaTexture, emissiveIntensity, contrast]
  );

  // Enforce optimal texture filtering, anisotropy, and SRGB colorSpace
  useEffect(() => {
    const tex = matRef.current?.uniforms?.uMap?.value;
    if (!tex) return;

    const maxAniso = gl.capabilities.getMaxAnisotropy();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
  }, [gl, nebulaTexture]);

  const handleBeforeRender = useCallback((_renderer, _scene, camera) => {
    if (meshRef.current) {
      meshRef.current.matrixWorld.copyPosition(camera.matrixWorld);
    }
  }, []);

  if (!geometry || !nebulaTexture) {
    return null;
  }

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      rotation={baseRotation}
      scale={baseScale}
      renderOrder={-1000}
      frustumCulled={false}
      onBeforeRender={handleBeforeRender}
    >
      <shaderMaterial
        ref={matRef}
        vertexShader={SKYBOX_VERTEX_SHADER}
        fragmentShader={SKYBOX_FRAGMENT_SHADER}
        uniforms={uniforms}
        side={THREE.BackSide}
        transparent={false}
        depthWrite={false}
        depthTest={false}
        toneMapped
      />
    </mesh>
  );
}
