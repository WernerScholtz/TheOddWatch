import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** The depth of a picture is kept in tiles, and those again in blocks of 4 x 4 */
const W = 160;
const H = 96;
const BW = W / 4;
const BH = H / 4;
/** Pictures on their way back from the graphics card at the same time */
const UNDERWAY = 4;
/** Frames until the list of still things is made anew: something may have been built or torn down */
const RECOUNT = 90;

/** Somebody who walks about: what stands behind them now may be in plain sight in a moment */
export interface Mover {
  root: THREE.Object3D;
}

interface Look {
  sync: WebGLSync | null;
  buffer: WebGLBuffer | null;
  view: THREE.Matrix4;
  eye: THREE.Vector3;
  near: number;
  far: number;
  /** Tiles for a slope of one, across and up */
  lens: number;
  tall: number;
  /** x, y, z and reach of everybody who walks about */
  movers: number[];
  /** Height of the water one can look through, if there is any */
  water: number;
  /** How far its waves go up and down */
  waves: number;
  /** How much higher a line of sight ends for every metre: in the middle of the picture, and more for each tile above it */
  rise: number;
  tilt: number;
}

/** How far a body reaches from its root: half its width, and from its lowest to its highest point */
interface Reach {
  wide: number;
  low: number;
  high: number;
}

const BOUNDLESS: Reach = { wide: Infinity, low: 0, high: 0 };

/**
 * Leaves out of a picture what stands behind walls and other things. In the halls of the ship that is about half of
 * everything in front of the camera, and the graphics card would work out every corner of it before it finds out.
 *
 * The depth of every finished picture is shrunk to 160 x 96 tiles, each with the depth of the farthest dot in it, and
 * comes back from the card before the next one is drawn, or a few later, without anybody waiting for it. A box is out of sight when it
 * was behind all the tiles it covers in THAT picture, seen from where the camera stood then. So turning the camera does
 * no harm: what was not in the old picture is drawn. How far the camera has moved since is made up for by a margin
 * round the box: a wall two metres away shifts more than one at the far end of the hall.
 */
export class OutOfSight {
  /** For measurements: draws everything */
  public off = false;
  /** How many things were left out of the last picture */
  public count = 0;

  private readonly gl: WebGL2RenderingContext;
  private readonly tiles = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private readonly shrink: THREE.RawShaderMaterial;
  private readonly quad: FullScreenQuad;
  private readonly looks: Look[] = [];
  private readonly waiting: Look[] = [];
  private timer = 0;
  private quiet = 0;
  private readonly bytes = new Uint8Array(W * H * 4);
  /** Metres to the farthest dot of each tile, and of each block */
  private readonly dist = new Float32Array(W * H);
  private readonly blockFar = new Float32Array(BW * BH);
  private readonly blockNear = new Float32Array(BW * BH);
  /** The picture that lies in `dist` */
  private last: Look | null = null;

  private stillOf: THREE.Object3D | null = null;
  private still: THREE.Mesh[] = [];
  /** A level sheet of clear water, which is in the depth of a picture although one sees what lies below */
  private water: THREE.Mesh | null = null;
  /** Where each was when its box was worked out, and the box */
  private at = new Float32Array(0);
  private boxes = new Float32Array(0);
  private recount = 0;
  private readonly reaches = new WeakMap<THREE.Object3D, Reach>();
  private readonly body: Reach = { wide: 0, low: 0, high: 0 };
  private readonly hidden: THREE.Object3D[] = [];

  private readonly now = new THREE.Matrix4();
  private readonly tmp = new THREE.Vector3();
  private readonly tmp4 = new THREE.Vector4();
  private readonly box = new THREE.Box3();
  private readonly frustum = new THREE.Frustum();
  /** What of the old picture the camera sees now, in tiles */
  private u0 = 0;
  private u1 = 0;
  private v0 = 0;
  private v1 = 0;
  /** How far the camera has moved since, times `lens` */
  private drift = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.shrink = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { tDepth: { value: null } },
      vertexShader: 'in vec3 position; void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `
        precision highp float;
        uniform highp sampler2D tDepth;
        out vec4 packed;
        void main() {
          vec2 step = vec2( textureSize( tDepth, 0 ) ) / vec2( ${W}.0, ${H}.0 );
          vec2 at = floor( gl_FragCoord.xy );
          ivec2 from = ivec2( floor( at * step ) );
          ivec2 to = ivec2( ceil( ( at + 1.0 ) * step ) );
          float d = 0.0;
          // Every other dot both ways: nobody misses what shows through a gap that narrow
          for ( int y = from.y; y < to.y; y += 2 ) for ( int x = from.x; x < to.x; x += 2 ) d = max( d, texelFetch( tDepth, ivec2( x, y ), 0 ).x );
          // Three bytes, rounded away from the eye
          float n = min( ceil( d * 16777215.0 ), 16777215.0 );
          packed = vec4( floor( n / 65536.0 ), floor( mod( n, 65536.0 ) / 256.0 ), mod( n, 256.0 ), 255.0 ) / 255.0;
        }
      `,
    });
    this.quad = new FullScreenQuad(this.shrink);
    for (let i = 0; i < UNDERWAY; i++) this.looks.push({ sync: null, buffer: null, view: new THREE.Matrix4(), eye: new THREE.Vector3(), near: 0.25, far: 1600, lens: 1, tall: 1, movers: [], water: NaN, waves: 0, rise: 0, tilt: 0 });
  }

  /**
   * Takes everything out of the scene that cannot be seen. `still` holds the map; `bodies` are aliens, towers and the
   * like, which throw a shadow the way `sun` shines, so they stay as long as that might be seen.
   */
  hide(camera: THREE.PerspectiveCamera, still: THREE.Object3D, bodies: Iterable<Mover>, sun: THREE.Vector3): void {
    this.count = 0;
    if (still !== this.stillOf || --this.recount <= 0) this.gather(still);
    if (this.off) return;
    camera.updateMatrixWorld();
    this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.now);
    const known = this.last !== null && this.compare(camera);
    if (known) {
      const b = this.boxes;
      for (let i = 0; i < this.still.length; i++) {
        const o = this.still[i];
        if (!o.visible) continue;
        this.follow(i);
        const k = i * 6;
        if (this.covered(b[k], b[k + 1], b[k + 2], b[k + 3], b[k + 4], b[k + 5])) this.put(o);
      }
    }
    const slantX = -sun.x / sun.y;
    const slantZ = -sun.z / sun.y;
    for (const { root } of bodies) {
      if (!root.visible) continue;
      const r = this.reach(root);
      if (r.wide === Infinity) continue;
      const { x, y, z } = root.position;
      const y1 = y + r.high;
      // Down to the deck and as far aside as the shadow falls. In the air it falls farther.
      const drop = r.high - r.low + 2.5;
      const sx = slantX * drop;
      const sz = slantZ * drop;
      const { min, max } = this.box;
      min.set(x - r.wide + Math.min(0, sx), y1 - drop, z - r.wide + Math.min(0, sz));
      max.set(x + r.wide + Math.max(0, sx), y1, z + r.wide + Math.max(0, sz));
      if (!this.frustum.intersectsBox(this.box) || (known && this.covered(min.x, min.y, min.z, max.x, max.y, max.z))) this.put(root);
    }
    this.count = this.hidden.length;
  }

  /** Puts everything back, so that nobody else has to know */
  show(): void {
    for (const o of this.hidden) o.visible = true;
    this.hidden.length = 0;
  }

  /** Remembers how deep the finished picture is */
  look(camera: THREE.PerspectiveCamera, depth: THREE.Texture | null, movers: Iterable<Mover>): void {
    const free = this.looks.find((l) => !this.waiting.includes(l) && l !== this.last);
    if (!depth || !free || this.off) return;
    const { gl, renderer } = this;
    free.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    free.eye.setFromMatrixPosition(camera.matrixWorld);
    free.near = camera.near;
    free.far = camera.far;
    free.lens = (camera.projectionMatrix.elements[0] * W) / 2;
    free.tall = (camera.projectionMatrix.elements[5] * H) / 2;
    free.water = this.water?.visible ? this.water.matrixWorld.elements[13] : NaN;
    free.waves = this.water ? Number((this.water.material as THREE.Material).userData.clearSheet) : 0;
    free.rise = -camera.matrixWorld.elements[9];
    free.tilt = camera.matrixWorld.elements[5] / free.tall;
    free.movers.length = 0;
    for (const { root } of movers) {
      if (!root.visible) continue;
      const r = this.reach(root);
      const { x, y, z } = root.position;
      if (r.wide < 20) free.movers.push(x, y + (r.low + r.high) / 2, z, Math.max(r.wide, (r.high - r.low) / 2));
    }
    const before = renderer.getRenderTarget();
    this.shrink.uniforms.tDepth.value = depth;
    renderer.setRenderTarget(this.tiles);
    this.quad.render(renderer);
    if (!free.buffer) {
      free.buffer = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, free.buffer);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, this.bytes.byteLength, gl.STREAM_READ);
    } else gl.bindBuffer(gl.PIXEL_PACK_BUFFER, free.buffer);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    free.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this.waiting.push(free);
    if (!this.timer) this.timer = window.setTimeout(this.collect, 2);
    renderer.setRenderTarget(before);
  }

  /** The browser has a lot to draw itself, such as an interface that has just come back: asks nothing of it for a moment */
  rest(): void {
    this.quiet = performance.now() + 350;
  }

  /** Nothing of what was seen so far holds any more */
  forget(): void {
    this.drop(this.waiting.length);
    this.last = null;
    this.stillOf = null;
    this.still.length = 0;
    this.water = null;
  }

  private put(o: THREE.Object3D): void {
    o.visible = false;
    this.hidden.push(o);
  }

  /**
   * Reads the newest picture once the card is done with everything it was given. That is asked between two frames, and
   * not at the start of one: browsers only hand over the bytes when the process that talks to the card gets round to
   * it, and while a picture is on its way to the screen that can take most of a frame.
   */
  private readonly collect = (): void => {
    this.timer = 0;
    const { gl, waiting } = this;
    if (waiting.length === 0) return;
    if (performance.now() < this.quiet) {
      this.timer = window.setTimeout(this.collect, 50);
      return;
    }
    let n = waiting.length;
    while (n > 0 && gl.getSyncParameter(waiting[n - 1].sync!, gl.SYNC_STATUS) !== gl.SIGNALED) n--;
    if (n < waiting.length) this.timer = window.setTimeout(this.collect, 2);
    if (n === 0) return;
    const ready = waiting[n - 1];
    this.drop(n);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, ready.buffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.bytes);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.last = ready;
    this.unpack(ready);
  };

  /** Asks no more after the oldest pictures under way */
  private drop(n: number): void {
    for (const l of this.waiting.splice(0, n)) {
      this.gl.deleteSync(l.sync);
      l.sync = null;
    }
  }

  private unpack(look: Look): void {
    const { bytes, dist, blockFar, blockNear } = this;
    const { near, far } = look;
    const a = near * far;
    const b = (far - near) / 16777215;
    for (let i = 0, k = 0; i < dist.length; i++, k += 4) {
      const n = bytes[k] * 65536 + bytes[k + 1] * 256 + bytes[k + 2];
      dist[i] = n > 16777200 ? Infinity : a / (far - n * b);
    }
    if (look.water === look.water) this.drain(look);
    for (let i = 0; i < look.movers.length; i += 4) this.lift(look, look.movers[i], look.movers[i + 1], look.movers[i + 2], look.movers[i + 3]);
    for (let by = 0; by < BH; by++) {
      for (let bx = 0; bx < BW; bx++) {
        let most = 0;
        let least = Infinity;
        for (let y = 0; y < 4; y++) {
          for (let x = 0, i = (by * 4 + y) * W + bx * 4; x < 4; x++, i++) {
            const d = dist[i];
            if (d > most) most = d;
            if (d < least) least = d;
          }
        }
        blockFar[by * BW + bx] = most;
        blockNear[by * BW + bx] = least;
      }
    }
  }

  /** Water hides nothing either: takes every tile out of the picture that ends on it */
  private drain(look: Look): void {
    const { dist } = this;
    const deep = look.water - look.eye.y;
    for (let y = 0, i = 0; y < H; y++) {
      const slope = look.rise + (y + 0.5 - H / 2) * look.tilt;
      for (let x = 0; x < W; x++, i++) {
        const d = dist[i];
        if (Math.abs(d * slope - deep) < 0.1 + look.waves + d * look.tilt * 0.6) dist[i] = Infinity;
      }
    }
  }

  /** Whoever walks about hides nothing: takes them out of the picture */
  private lift(look: Look, x: number, y: number, z: number, r: number): void {
    const c = this.tmp4.set(x, y, z, 1).applyMatrix4(look.view);
    const d = c.w;
    if (d < -r) return;
    const from = d - r - 0.2;
    const to = d + r + 0.2;
    let x0 = 0;
    let x1 = W - 1;
    let y0 = 0;
    let y1 = H - 1;
    if (from > 0.5) {
      const across = (look.lens * r) / from;
      const up = (look.tall * r) / from;
      const u = ((c.x / d) * 0.5 + 0.5) * W;
      const v = ((c.y / d) * 0.5 + 0.5) * H;
      x0 = Math.max(0, Math.floor(u - across));
      x1 = Math.min(W - 1, Math.ceil(u + across));
      y0 = Math.max(0, Math.floor(v - up));
      y1 = Math.min(H - 1, Math.ceil(v + up));
    }
    const { dist } = this;
    for (let j = y0; j <= y1; j++) for (let i = j * W + x0, end = j * W + x1; i <= end; i++) if (dist[i] >= from && dist[i] <= to) dist[i] = Infinity;
  }

  /** What part of the old picture the camera sees now. False if it looks another way altogether */
  private compare(camera: THREE.PerspectiveCamera): boolean {
    const { last, tmp4, tmp } = this;
    this.drift = tmp.setFromMatrixPosition(camera.matrixWorld).distanceTo(last!.eye) * last!.lens;
    this.u0 = this.v0 = Infinity;
    this.u1 = this.v1 = -Infinity;
    for (let i = 0; i < 4; i++) {
      tmp.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 1).applyMatrix4(camera.projectionMatrixInverse).applyMatrix4(camera.matrixWorld);
      tmp4.set(tmp.x, tmp.y, tmp.z, 1).applyMatrix4(last!.view);
      if (tmp4.w <= 0) return false;
      const u = ((tmp4.x / tmp4.w) * 0.5 + 0.5) * W;
      const v = ((tmp4.y / tmp4.w) * 0.5 + 0.5) * H;
      this.u0 = Math.min(this.u0, u);
      this.u1 = Math.max(this.u1, u);
      this.v0 = Math.min(this.v0, v);
      this.v1 = Math.max(this.v1, v);
    }
    return this.u1 > 0 && this.u0 < W && this.v1 > 0 && this.v0 < H;
  }

  /** Whether a box stands behind what was seen */
  private covered(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    const m = this.last!.view.elements;
    let u0 = Infinity;
    let u1 = -Infinity;
    let v0 = Infinity;
    let v1 = -Infinity;
    let close = Infinity;
    for (let i = 0; i < 8; i++) {
      const x = i & 1 ? x1 : x0;
      const y = i & 2 ? y1 : y0;
      const z = i & 4 ? z1 : z0;
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w < 0.4) return false;
      const u = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
      const v = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
      if (w < close) close = w;
    }
    u0 = (u0 * 0.5 + 0.5) * W;
    u1 = (u1 * 0.5 + 0.5) * W;
    v0 = (v0 * 0.5 + 0.5) * H;
    v1 = (v1 * 0.5 + 0.5) * H;
    const { drift } = this;
    const limit = close - 0.1;
    const front = this.scan(u0, u1, v0, v1, limit, drift / close);
    if (front <= 0) return false;
    // The nearer that which hides it, the more of it comes round the edge with every step
    const more = drift / Math.max(0.5, front);
    return more < 0.2 || this.scan(u0 - more, u1 + more, v0 - more, v1 + more, limit, more) > 0;
  }

  /** Distance of the nearest thing in front of a box, or 0 if some of the box can be seen or nobody knows */
  private scan(u0: number, u1: number, v0: number, v1: number, limit: number, more: number): number {
    // Only the part that is in the picture now matters. It has to have been in the old one too, give or take a tile
    u0 = Math.max(u0, this.u0 - more);
    u1 = Math.min(u1, this.u1 + more);
    v0 = Math.max(v0, this.v0 - more);
    v1 = Math.min(v1, this.v1 + more);
    if (u0 > u1 || v0 > v1) return 0;
    if (u0 < -1.5 || v0 < -1.5 || u1 > W + 1.5 || v1 > H + 1.5) return 0;
    const x0 = Math.max(0, Math.min(W - 1, Math.floor(u0)));
    const x1 = Math.max(0, Math.min(W - 1, Math.floor(u1)));
    const y0 = Math.max(0, Math.min(H - 1, Math.floor(v0)));
    const y1 = Math.max(0, Math.min(H - 1, Math.floor(v1)));
    const { dist, blockFar, blockNear } = this;
    let front = Infinity;
    for (let by = y0 >> 2; by <= y1 >> 2; by++) {
      for (let bx = x0 >> 2; bx <= x1 >> 2; bx++) {
        const b = by * BW + bx;
        if (blockFar[b] < limit) {
          if (blockNear[b] < front) front = blockNear[b];
          continue;
        }
        const ex = Math.min(x1, bx * 4 + 3);
        const ey = Math.min(y1, by * 4 + 3);
        for (let y = Math.max(y0, by * 4); y <= ey; y++) {
          for (let x = Math.max(x0, bx * 4); x <= ex; x++) {
            const d = dist[y * W + x];
            if (!(d < limit)) return 0;
            if (d < front) front = d;
          }
        }
      }
    }
    return front;
  }

  /** Lists what a map consists of: everything that throws no shadow and has its place */
  private gather(root: THREE.Object3D): void {
    this.stillOf = root;
    this.recount = RECOUNT;
    const before = this.still.length;
    let n = 0;
    let same = true;
    this.water = null;
    const add = (o: THREE.Object3D): void => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && m.frustumCulled && !m.castShadow && m.children.length === 0) {
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (mat.userData.clearSheet) this.water = m;
        if (mat.depthTest) {
          if (this.still[n] !== m) {
            this.still[n] = m;
            same = false;
          }
          n++;
        }
      }
      for (const c of o.children) add(c);
    };
    add(root);
    if (same && n === before) return;
    this.still.length = n;
    this.at = new Float32Array(n * 16).fill(NaN);
    this.boxes = new Float32Array(n * 6);
  }

  /** Works the box out again if the thing has moved */
  private follow(i: number): void {
    const o = this.still[i];
    const m = o.matrixWorld.elements;
    const { at } = this;
    const k = i * 16;
    let moved = false;
    for (let j = 0; j < 16; j++) {
      const v = Math.fround(m[j]);
      if (at[k + j] !== v) {
        at[k + j] = v;
        moved = true;
      }
    }
    if (!moved) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    this.box.copy(g.boundingBox!).applyMatrix4(o.matrixWorld);
    // Flags and leaves stir a little, and whatever moves has moved on by the time it is drawn
    this.box.expandByScalar(0.15);
    this.box.min.toArray(this.boxes, i * 6);
    this.box.max.toArray(this.boxes, i * 6 + 3);
  }

  private reach(root: THREE.Object3D): Reach {
    const size = root.scale.x;
    const known = this.reaches.get(root);
    if (known) return this.sized(known, size);
    // Still growing out of the ground
    if (size < 0.05) return this.sized(BOUNDLESS, 1);
    let wide = 0;
    let low = 0;
    let high = 0;
    const { box, tmp } = this;
    root.updateWorldMatrix(true, true);
    const { x, y, z } = root.position;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.geometry) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (!m.frustumCulled || (m as THREE.InstancedMesh).isInstancedMesh || !m.geometry.boundingBox) {
        wide = Infinity;
        return;
      }
      box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      const c = box.getCenter(tmp);
      const half = Math.hypot(box.max.x - c.x, box.max.z - c.z);
      wide = Math.max(wide, Math.hypot(c.x - x, c.z - z) + half);
      low = Math.min(low, box.min.y - y);
      high = Math.max(high, box.max.y - y);
    });
    // Limbs reach out, tails swing
    const r = { wide: (wide * 1.35 + 0.3) / size, low: (low * 1.2 - 0.3) / size, high: (high * 1.35 + 0.3) / size };
    this.reaches.set(root, r);
    return this.sized(r, size);
  }

  private sized(r: Reach, size: number): Reach {
    this.body.wide = r.wide * size;
    this.body.low = r.low * size;
    this.body.high = r.high * size;
    return this.body;
  }

  dispose(): void {
    this.forget();
    for (const l of this.looks) if (l.buffer) this.gl.deleteBuffer(l.buffer);
    this.tiles.dispose();
    this.shrink.dispose();
    this.quad.dispose();
  }
}
