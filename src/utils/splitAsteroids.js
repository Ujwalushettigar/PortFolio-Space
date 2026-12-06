import * as THREE from 'three';

function extractRockIslandsFromMesh(mesh, maxCount) {
  const geo = mesh?.geometry;
  if (!geo?.attributes?.position || !geo?.index) return [];

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const idxAttr = geo.index;
  const vertCount = posAttr.count;
  const triCount = idxAttr.count / 3;

  // Union-find across shared quantized positions & triangle edges
  const parent = new Int32Array(vertCount);
  for (let i = 0; i < vertCount; i++) parent[i] = i;

  const find = (x) => {
    let curr = x;
    while (parent[curr] !== curr) {
      parent[curr] = parent[parent[curr]];
      curr = parent[curr];
    }
    return curr;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  const posMap = new Map();
  for (let i = 0; i < vertCount; i++) {
    const key = `${posAttr.getX(i).toFixed(4)},${posAttr.getY(i).toFixed(4)},${posAttr.getZ(i).toFixed(4)}`;
    const existing = posMap.get(key);
    if (existing !== undefined) {
      union(i, existing);
    } else {
      posMap.set(key, i);
    }
  }

  for (let t = 0; t < triCount; t++) {
    const a = idxAttr.getX(t * 3);
    const b = idxAttr.getX(t * 3 + 1);
    const c = idxAttr.getX(t * 3 + 2);
    union(a, b);
    union(b, c);
  }

  const islands = new Map();
  for (let t = 0; t < triCount; t++) {
    const a = idxAttr.getX(t * 3);
    const b = idxAttr.getX(t * 3 + 1);
    const c = idxAttr.getX(t * 3 + 2);
    const root = find(a);
    let list = islands.get(root);
    if (!list) {
      list = [];
      islands.set(root, list);
    }
    list.push(a, b, c);
  }

  // Keep largest non-degenerate islands
  const sorted = [...islands.values()]
    .filter((tris) => tris.length >= 150)
    .sort((a, b) => b.length - a.length)
    .slice(0, maxCount);

  return sorted.map((triIndices) => {
    const remap = new Map();
    const outPositions = [];
    const outNormals = [];
    const outIndices = [];

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (const origIdx of triIndices) {
      let newIdx = remap.get(origIdx);
      if (newIdx === undefined) {
        newIdx = outPositions.length / 3;
        remap.set(origIdx, newIdx);
        const x = posAttr.getX(origIdx);
        const y = posAttr.getY(origIdx);
        const z = posAttr.getZ(origIdx);
        outPositions.push(x, y, z);

        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;

        if (normAttr) {
          outNormals.push(
            normAttr.getX(origIdx),
            normAttr.getY(origIdx),
            normAttr.getZ(origIdx)
          );
        }
      }
      outIndices.push(newIdx);
    }

    // Center rock at (0,0,0) and normalize to unit radius
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    let maxR = 0.0001;
    for (let i = 0; i < outPositions.length; i += 3) {
      outPositions[i] -= cx;
      outPositions[i + 1] -= cy;
      outPositions[i + 2] -= cz;
      const r = Math.hypot(outPositions[i], outPositions[i + 1], outPositions[i + 2]);
      if (r > maxR) maxR = r;
    }
    for (let i = 0; i < outPositions.length; i++) {
      outPositions[i] /= maxR;
    }

    const rockGeo = new THREE.BufferGeometry();
    rockGeo.setAttribute('position', new THREE.Float32BufferAttribute(outPositions, 3));
    if (outNormals.length === outPositions.length) {
      rockGeo.setAttribute('normal', new THREE.Float32BufferAttribute(outNormals, 3));
    } else {
      rockGeo.computeVertexNormals();
    }
    rockGeo.setIndex(outIndices);
    rockGeo.computeBoundingSphere();
    return rockGeo;
  });
}

function buildFallbackIcosahedron(seedOffset) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const noise =
      0.82 +
      0.24 * Math.sin(x * 3.1 + seedOffset) * Math.cos(y * 2.7 - z * 2.3);
    pos.setXYZ(i, x * noise, y * noise, z * noise);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Splits asteroid-field.glb's merged regolith & metallic meshes into normalized
 * individual rock geometries for GPU InstancedMesh rendering.
 */
export function buildAsteroidVariants(scene) {
  const meshes = [];
  scene?.traverse((obj) => {
    if (obj.isMesh) meshes.push(obj);
  });

  const variants = [];
  if (meshes.length > 0) {
    meshes.forEach((mesh, meshIdx) => {
      const targetCount = meshIdx === 0 ? 4 : 2;
      const geos = extractRockIslandsFromMesh(mesh, targetCount);
      if (geos.length > 0) {
        const baseMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const mat = baseMat.clone();
        mat.side = THREE.FrontSide;
        geos.forEach((geometry) => {
          variants.push({ geometry, material: mat });
        });
      }
    });
  }

  if (variants.length > 0) {
    return { variants, usedFallback: false };
  }

  // Fallback to noisy icosahedrons if GLB extraction finds no islands
  const fallbackMat = new THREE.MeshStandardMaterial({
    color: '#57534e',
    roughness: 0.9,
    metalness: 0.15,
  });
  return {
    variants: [0, 1, 2].map((i) => ({
      geometry: buildFallbackIcosahedron(i * 1.7),
      material: fallbackMat,
    })),
    usedFallback: true,
  };
}
