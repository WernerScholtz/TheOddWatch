import type * as THREE from 'three';

interface Program {
  usedTimes: number;
  isReady(): boolean;
  getUniforms(): unknown;
}

/**
 * three.js throws a shader away as soon as the last material that used it is gone, and compiles it again for the next
 * one like it. In a fight that is every other explosion, a stop of 20 to 50 ms each. This holds on to every shader the
 * renderer has ever made; there are a few hundred, and they are small.
 *
 * It also takes delivery of them. A shader compiled in the background is only waited for when something is drawn with
 * it for the first time, which again tends to be in the middle of a fight. So each is asked for its uniforms as soon
 * as the driver says it is done, one per frame.
 */
export class ShaderKeep {
  private readonly held = new WeakSet<object>();
  private readonly waiting: Program[] = [];
  private seen = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  /** Once per frame, after drawing */
  hold(): void {
    const programs = this.renderer.info.programs as unknown as Program[] | null;
    if (programs && programs.length !== this.seen) {
      for (const p of programs) {
        if (this.held.has(p)) continue;
        this.held.add(p);
        p.usedTimes++;
        this.waiting.push(p);
      }
      this.seen = programs.length;
    }
    const ready = this.waiting.findIndex((p) => p.isReady());
    if (ready >= 0) this.waiting.splice(ready, 1)[0].getUniforms();
  }
}
