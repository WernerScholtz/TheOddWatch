import * as THREE from 'three';
import type { PatchGround } from './patchGait';
import { LEG } from './patchGait';

/** Whoever casts it: size of a sole, and how wide the body is, in metres */
export interface ShadowCaster {
  soleHalfW: number;
  soleHalfL: number;
  /** 1 = Patch */
  size: number;
}

/** What it needs of a foot: the sole, the height of the boot and the way it points */
export interface ShadowFoot {
  sole: THREE.Vector3;
  pos: THREE.Vector3;
  yaw: number;
}

const CELLS = 14;
const SIZE = 2.6;

/**
 * Soft occlusion under Patch: a tight dark edge around each boot and a wide smudge below the
 * body. It is laid over the deck itself, so it bends over stairs and ramps, and it does not
 * come from a light, so it grounds him in the darkest sector as well. It thins as he jumps.
 */
export class ContactShadow {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly heights = new Float32Array((CELLS + 1) ** 2);
  private readonly invRoot = new THREE.Matrix4();

  constructor(private readonly of: ShadowCaster = { ...LEG, size: 1 }) {
    const geo = new THREE.BufferGeometry();
    const n = CELLS + 1;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const index: number[] = [];
    for (let r = 0; r < CELLS; r++) {
      for (let c = 0; c < CELLS; c++) {
        const a = r * n + c;
        index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }
    geo.setIndex(index);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uBody: { value: new THREE.Vector4() },
        uBootA: { value: new THREE.Vector4() },
        uBootB: { value: new THREE.Vector4() },
        uCentre: { value: new THREE.Vector2() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vAt;
        void main() {
          vAt = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vAt;
        uniform vec4 uBody;  // x, z, height of the hull over the deck, unused
        uniform vec4 uBootA; // x, height of the sole, z, yaw
        uniform vec4 uBootB;
        uniform vec2 uCentre;
        float boot(vec4 b) {
          vec2 d = vAt.xz - b.xz;
          float s = sin(b.w), c = cos(b.w);
          vec2 q = abs(vec2(d.x * c - d.y * s, d.x * s + d.y * c)) - vec2(${of.soleHalfW.toFixed(3)}, ${of.soleHalfL.toFixed(3)});
          float out_ = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
          float gap = max(0.0, b.y - vAt.y);
          float spread = 0.09 + gap * 0.55;
          float edge = max(0.0, out_ + gap * 0.12);
          return 0.92 * exp(-edge * edge / (spread * spread)) / (1.0 + gap * 9.0);
        }
        void main() {
          vec2 d = vAt.xz - uBody.xy;
          float lift = max(0.0, uBody.z);
          float wide = ${(0.42 * of.size).toFixed(3)} + lift * 0.18;
          float hull = 0.72 * exp(-dot(d, d) / (wide * wide)) / (1.0 + lift * lift * 1.6 + lift * 0.9);
          float dark = 1.0 - (1.0 - hull) * (1.0 - boot(uBootA)) * (1.0 - boot(uBootB));
          float rim = 1.0 - smoothstep(${(0.8 * of.size).toFixed(3)}, ${(1.25 * of.size).toFixed(3)}, length(vAt.xz - uCentre));
          gl_FragColor = vec4(0.0, 0.0, 0.0, dark * rim);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'patch_contact_shadow';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.raycast = () => {};
  }

  /** `hull` is the middle of the body and `lift` its height above where it hangs when standing */
  update(ground: PatchGround | null, root: THREE.Object3D, hull: THREE.Vector3, lift: number, left: ShadowFoot, right: ShadowFoot, hop: number): void {
    const u = this.mesh.material.uniforms;
    const near = root.position.y;
    const x0 = hull.x;
    const z0 = hull.z;
    const n = CELLS + 1;
    const h = this.heights;
    const wide = SIZE * this.of.size;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const y = ground ? ground.treadHeightAt(x0 + (c / CELLS - 0.5) * wide, z0 + (r / CELLS - 0.5) * wide) : near;
        // Walls have no top to lie on
        h[r * n + c] = y > near + 0.8 || !Number.isFinite(y) ? near - 40 : y;
      }
    }
    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        let y = h[i];
        // Carry each tread out past its riser, so the edge of a step is not left bare
        for (const j of [c > 0 ? i - 1 : i, c < CELLS ? i + 1 : i, r > 0 ? i - n : i, r < CELLS ? i + n : i]) {
          if (h[j] - h[i] > 0.12) y = Math.max(y, h[j]);
        }
        pos.setXYZ(i, x0 + (c / CELLS - 0.5) * wide, y + 0.012, z0 + (r / CELLS - 0.5) * wide);
      }
    }
    pos.needsUpdate = true;
    u.uBody.value.set(hull.x, hull.z, lift, 0);
    u.uCentre.value.set(hull.x, hull.z);
    u.uBootA.value.set(left.sole.x, left.pos.y + hop, left.sole.z, left.yaw);
    u.uBootB.value.set(right.sole.x, right.pos.y + hop, right.sole.z, right.yaw);
    // The mesh hangs off the rig, so it hides with him, but its points are world points
    root.updateMatrixWorld();
    this.mesh.matrix.copy(this.invRoot.copy(root.matrixWorld).invert());
    this.mesh.matrixWorldNeedsUpdate = true;
  }
}
