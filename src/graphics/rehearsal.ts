import * as THREE from 'three';
import { sceneTarget } from './sceneTarget';

/** Something that will be drawn for the first time in the middle of a fight, unless it is drawn here before */
export interface Act {
  /** Builds it, or lends it. It is only borrowed while it is drawn and goes back to where it was */
  set(): THREE.Object3D;
  /** Throws it away again, once all of it has been drawn */
  strike?(): void;
  /** For what is only there while somebody needs it, such as the copies of an instanced mesh */
  enter?(): void;
  leave?(): void;
  /** It is about to come up. Only then it is worth the stutter while somebody plays */
  soon?(): boolean;
}

interface Piece {
  act: Act;
  root: THREE.Object3D;
  parts: THREE.Mesh[];
  ready: boolean;
}

/** `free`: nobody would notice. `calm`: somebody plays, but nothing is going on. `busy`: a fight */
export type Mood = 'free' | 'calm' | 'busy';

const breath = (ms: number): Promise<void> => new Promise((r) => window.setTimeout(r, ms));

/**
 * The first time the graphics card draws something with a new shader costs up to a fifth of a second twice over: the
 * shader has to be compiled, and then fitted to the way it is used, which only happens when something is really drawn.
 * So everything a fight may bring is compiled in the background, all at once, and then drawn one shader at a time into
 * a picture of 16 x 16 dots that nobody sees. While somebody plays only the first half goes on, and of the second what
 * is needed next.
 *
 * Browsers remember what they compiled, so all this only matters the first time after a new version.
 */
export class Rehearsal {
  private readonly pieces: Piece[] = [];
  /** Shaders that have been drawn with, each in the way it was used */
  private readonly drawn = new Set<string>();
  private readonly cam = new THREE.PerspectiveCamera(60, 1, 0.25, 200);

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    /** Shaders differ between the screen and the picture everything is drawn into first */
    private readonly target: () => THREE.WebGLRenderTarget | null,
    private readonly mood: () => Mood
  ) {}

  /** Goes through all of them, the most urgent first */
  async run(acts: Act[]): Promise<void> {
    let more = true;
    void this.compile(acts).then(() => (more = false));
    const target = sceneTarget(16);
    while (more || this.pieces.length > 0) {
      const mood = this.mood();
      const at = mood === 'busy' ? -1 : this.pieces.findIndex((p) => p.ready && (mood === 'free' || p.act.soon?.()));
      if (at < 0) {
        await breath(mood === 'free' ? 20 : 500);
        continue;
      }
      const piece = this.pieces[at];
      if (this.drawNext(piece, target)) await breath(mood === 'free' ? 16 : 250);
      else {
        this.pieces.splice(at, 1);
        piece.act.strike?.();
      }
    }
    target.dispose();
  }

  /** Hands everything to the driver, which has threads of its own for it */
  private async compile(acts: Act[]): Promise<void> {
    for (const act of acts) {
      while (this.mood() === 'busy') await breath(500);
      const root = act.set();
      const parts: THREE.Mesh[] = [];
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.material) parts.push(mesh);
      });
      const piece: Piece = { act, root, parts, ready: false };
      this.pieces.push(piece);
      this.renderer.setRenderTarget(this.target());
      void this.renderer.compileAsync(root, this.cam, this.scene).then(() => (piece.ready = true));
      this.renderer.setRenderTarget(null);
      await breath(this.mood() === 'free' ? 8 : 60);
    }
  }

  /** Draws the first part whose shader is new. False if there is none left */
  private drawNext(piece: Piece, target: THREE.WebGLRenderTarget): boolean {
    const { parts, root, act } = piece;
    let next: THREE.Mesh | undefined;
    while (!next && parts.length > 0) {
      const part = parts.shift()!;
      const key = this.use(part);
      if (this.drawn.has(key)) continue;
      this.drawn.add(key);
      next = part;
    }
    if (!next) return false;
    const { renderer, scene, cam } = this;
    const { parent, visible } = root;
    const others = scene.children.filter((o) => o !== root && o.visible && !(o as THREE.Light).isLight);
    const masks: Array<[THREE.Object3D, number]> = [];
    for (const o of others) o.visible = false;
    root.traverse((o) => {
      if (o === next || !(o as THREE.Mesh).material) return;
      masks.push([o, o.layers.mask]);
      o.layers.mask = 0;
    });
    // In the middle of the map, where the key light throws a shadow
    act.enter?.();
    scene.add(root);
    root.visible = true;
    root.updateWorldMatrix(true, true);
    const culled = next.frustumCulled;
    next.frustumCulled = false;
    cam.position.set(0, 9, 26).add(root.position);
    cam.lookAt(root.position);
    cam.updateMatrixWorld();
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    renderer.setRenderTarget(before);
    next.frustumCulled = culled;
    act.leave?.();
    for (const [o, mask] of masks) o.layers.mask = mask;
    for (const o of others) o.visible = true;
    root.visible = visible;
    if (parent) parent.add(root);
    else scene.remove(root);
    return true;
  }

  /** The shader of a thing, and all else the driver fits it to */
  private use(mesh: THREE.Mesh): string {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const { attributes } = mesh.geometry;
    const shape = Object.keys(attributes).map((k) => `${k}${attributes[k].itemSize}${attributes[k].normalized ? 'n' : ''}`).join();
    const kind = `${(mesh as THREE.InstancedMesh).isInstancedMesh ? 'i' : ''}${mesh.castShadow ? 's' : ''}${mesh.type}`;
    return mats
      .map((m) => {
        const { currentProgram } = this.renderer.properties.get(m) as { currentProgram?: { id: number } };
        return [currentProgram?.id, m.blending, m.side, m.transparent, m.depthWrite, m.colorWrite, m.alphaTest > 0, kind, shape].join('|');
      })
      .join('/');
  }
}
