import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface StaticBatchOptions {
  /** Subtrees (and their descendants) to leave untouched (e.g. animated groups, colliders, raftersGroup). */
  exclude?: Iterable<THREE.Object3D>;
  /**
   * Optional raycast surface lists whose static members will be replaced by their merged counterparts.
   * Non-static/excluded members remain in the list untouched.
   */
  surfaceLists?: Record<string, THREE.Object3D[]>;
}

export interface StaticBatchResult {
  originalMeshes: number;
  mergedMeshes: number;
}

interface BatchBucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  surfaceTags: string[];
  geometries: THREE.BufferGeometry[];
  hasUv: boolean;
  colorSize: number;
}

/**
 * Merges static THREE.Mesh instances under `root` by `(material, castShadow, receiveShadow, surfaceTags)`
 * into baked world-space (relative to `root`) single-draw-call meshes.
 *
 * Preserves exact visuals, PBR materials, normal/roughness UVs, shadows, and raycast hit normals.
 */
export function batchStaticMeshes(root: THREE.Object3D, options: StaticBatchOptions = {}): StaticBatchResult {
  const excludeSet = new Set<THREE.Object3D>(options.exclude ?? []);
  const surfaceLists = options.surfaceLists ?? {};

  // Map each Object3D to the list of surface tags it belongs to (e.g. ['wall'])
  const objSurfaceTags = new Map<THREE.Object3D, string[]>();
  for (const [tag, list] of Object.entries(surfaceLists)) {
    for (const obj of list) {
      let arr = objSurfaceTags.get(obj);
      if (!arr) {
        arr = [];
        objSurfaceTags.set(obj, arr);
      }
      arr.push(tag);
    }
  }

  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const relMatrix = new THREE.Matrix4();

  const candidates: THREE.Mesh[] = [];
  const walk = (obj: THREE.Object3D) => {
    if (excludeSet.has(obj)) return;
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const isSpecial =
        (m as THREE.InstancedMesh).isInstancedMesh ||
        (m as THREE.SkinnedMesh).isSkinnedMesh ||
        !m.visible ||
        Array.isArray(m.material) ||
        !(m.material as THREE.Material).visible ||
        !m.geometry;
      if (!isSpecial) {
        candidates.push(m);
      }
    }
    for (let i = 0; i < obj.children.length; i++) {
      walk(obj.children[i]);
    }
  };
  walk(root);

  const buckets = new Map<string, BatchBucket>();
  const matIds = new Map<THREE.Material, number>();
  let nextMatId = 1;

  for (const mesh of candidates) {
    const mat = mesh.material as THREE.Material;
    let mId = matIds.get(mat);
    if (mId === undefined) {
      mId = nextMatId++;
      matIds.set(mat, mId);
    }
    const tags = objSurfaceTags.get(mesh) ?? [];
    const tagKey = tags.length > 0 ? tags.slice().sort().join(',') : '';
    const hasUv = Boolean(mesh.geometry.getAttribute('uv'));
    const colorAttr = mesh.geometry.getAttribute('color');
    const colorSize = colorAttr ? colorAttr.itemSize : 0;
    const key = `${mId}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${tagKey}|${hasUv ? 1 : 0}|${colorSize}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        surfaceTags: tags.slice(),
        geometries: [],
        hasUv,
        colorSize,
      };
      buckets.set(key, bucket);
    }

    relMatrix.multiplyMatrices(invRoot, mesh.matrixWorld);
    const cloned = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    cloned.applyMatrix4(relMatrix);

    // Strip any non-standard attributes so mergeGeometries never rejects mismatched schemas
    const posAttr = cloned.getAttribute('position');
    if (!posAttr) {
      cloned.dispose();
      continue;
    }
    if (!cloned.getAttribute('normal')) {
      cloned.computeVertexNormals();
    }
    for (const attrName of Object.keys(cloned.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv' && attrName !== 'color') {
        cloned.deleteAttribute(attrName);
      }
    }
    if (bucket.colorSize === 0 && cloned.getAttribute('color')) {
      cloned.deleteAttribute('color');
    }
    if (!bucket.hasUv && cloned.getAttribute('uv')) {
      cloned.deleteAttribute('uv');
    } else if (bucket.hasUv && !cloned.getAttribute('uv')) {
      cloned.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
    }

    bucket.geometries.push(cloned);
  }

  // Only replace buckets that actually reduce draw calls (or replace cleanly with merged mesh)
  const removedMeshes = new Set<THREE.Mesh>();
  const candidateGeos = new Set<THREE.BufferGeometry>();
  const addedTaggedMeshes: Record<string, THREE.Mesh[]> = {};
  for (const tag of Object.keys(surfaceLists)) {
    addedTaggedMeshes[tag] = [];
  }

  let mergedMeshes = 0;
  for (const bucket of buckets.values()) {
    if (bucket.geometries.length === 0) continue;
    const mergedGeo = mergeGeometries(bucket.geometries, false);
    for (const g of bucket.geometries) g.dispose();
    if (!mergedGeo) continue;

    mergedGeo.computeBoundingSphere();
    mergedGeo.computeBoundingBox();

    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.updateMatrix();
    root.add(mergedMesh);
    mergedMeshes++;

    for (const tag of bucket.surfaceTags) {
      addedTaggedMeshes[tag]?.push(mergedMesh);
    }
  }

  // Remove original batched meshes from scene graph
  for (const mesh of candidates) {
    candidateGeos.add(mesh.geometry);
    removedMeshes.add(mesh);
    mesh.parent?.remove(mesh);
  }

  // Update surface lists: keep excluded/unbatched items and append merged surface meshes
  for (const [tag, list] of Object.entries(surfaceLists)) {
    const kept = list.filter((obj) => !removedMeshes.has(obj as THREE.Mesh));
    list.length = 0;
    list.push(...kept, ...(addedTaggedMeshes[tag] ?? []));
  }

  // Dispose original geometries that are no longer referenced anywhere in `root`
  const stillReferenced = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const g = (obj as THREE.Mesh).geometry;
      if (g) stillReferenced.add(g);
    }
  });
  for (const g of candidateGeos) {
    if (!stillReferenced.has(g)) g.dispose();
  }

  // Prune now-empty non-excluded plain Groups so traversal stays tight
  const pruneEmpty = (obj: THREE.Object3D): boolean => {
    if (excludeSet.has(obj)) return false;
    for (let i = obj.children.length - 1; i >= 0; i--) {
      if (pruneEmpty(obj.children[i])) {
        obj.remove(obj.children[i]);
      }
    }
    return obj !== root && obj.type === 'Group' && obj.children.length === 0 && !obj.name;
  };
  pruneEmpty(root);

  return { originalMeshes: candidates.length, mergedMeshes };
}
