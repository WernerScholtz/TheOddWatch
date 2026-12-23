import * as THREE from 'three';
import { placeAt } from './kit';

export type GateLook = 'sealed' | 'next' | 'active' | 'quiet';

const LOOKS: Record<GateLook, { word: string; ink: string; lamp: number }> = {
  sealed: { word: 'Sealed', ink: '#7fe6a8', lamp: 0x3fd07c },
  next: { word: 'Next wave', ink: '#ffc14a', lamp: 0xffa524 },
  active: { word: 'Open', ink: '#ff6a55', lamp: 0xff3a22 },
  quiet: { word: 'Quiet', ink: '#b58a4c', lamp: 0x7a5320 },
};

const FONT = "'DIN Condensed', 'Bahnschrift Condensed', 'Bahnschrift', 'Oswald', 'Roboto Condensed', 'Arial Narrow', sans-serif";
const W = 384;
const H = 256;

/** Warning post beside a breach: its number, what it is doing in words, and a lamp */
export class BreachSign {
  public readonly group = new THREE.Group();
  private readonly ctx: CanvasRenderingContext2D;
  private readonly map: THREE.CanvasTexture;
  private readonly lamp: THREE.MeshBasicMaterial;
  private readonly halo: THREE.SpriteMaterial;
  private look: GateLook | null = null;

  constructor(
    private readonly number: number,
    steel: THREE.Material,
    particle: THREE.Texture,
    track: { geo: (g: THREE.BufferGeometry) => void; mat: (m: THREE.Material) => void; tex: (t: THREE.Texture) => void }
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d')!;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    track.tex(this.map);

    const part = (geo: THREE.BufferGeometry, m: THREE.Matrix4, mat: THREE.Material) => {
      track.geo(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.applyMatrix4(m);
      mesh.castShadow = mesh.receiveShadow = mat === steel;
      this.group.add(mesh);
    };
    const chamfered = (w: number, h: number, d: number, cut: number): THREE.BufferGeometry => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2 + cut, -h / 2);
      s.lineTo(w / 2 - cut, -h / 2);
      s.lineTo(w / 2, -h / 2 + cut);
      s.lineTo(w / 2, h / 2 - cut);
      s.lineTo(w / 2 - cut, h / 2);
      s.lineTo(-w / 2 + cut, h / 2);
      s.lineTo(-w / 2, h / 2 - cut);
      s.lineTo(-w / 2, -h / 2 + cut);
      return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    };
    part(new THREE.CylinderGeometry(0.3, 0.38, 0.12, 20), placeAt(0, 0.06, 0), steel);
    part(new THREE.CylinderGeometry(0.06, 0.075, 2.9, 14), placeAt(0, 1.5, 0), steel);
    part(chamfered(1.62, 1.12, 0.08, 0.1), placeAt(0, 2.62, 0.05), steel);
    const face = new THREE.MeshBasicMaterial({ map: this.map });
    track.mat(face);
    part(new THREE.PlaneGeometry(1.5, 1), placeAt(0, 2.62, 0.158), face);

    this.lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.halo = new THREE.SpriteMaterial({ map: particle, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    track.mat(this.lamp);
    track.mat(this.halo);
    part(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 16), placeAt(0, 3.26, 0.08), steel);
    part(new THREE.SphereGeometry(0.1, 16, 10), placeAt(0, 3.36, 0.08, 1, 1.15, 1), this.lamp);
    const glow = new THREE.Sprite(this.halo);
    glow.position.set(0, 3.38, 0.1);
    glow.scale.setScalar(1.3);
    this.group.add(glow);
  }

  public set(look: GateLook): void {
    if (look === this.look) return;
    this.look = look;
    const { word, ink } = LOOKS[look];
    const c = this.ctx;
    c.fillStyle = '#0c0d0c';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.strokeRect(11, 11, W - 22, H - 22);
    c.textBaseline = 'middle';
    c.fillStyle = '#e9dfc6';
    c.textAlign = 'left';
    c.font = `600 74px ${FONT}`;
    c.fillText('Breach', 34, 92);
    c.textAlign = 'right';
    c.font = `700 128px ${FONT}`;
    c.fillText(String(this.number), W - 36, 92);
    // The bar says it a second time: filled while they come, hollow while they do not
    c.fillStyle = ink;
    if (look === 'active' || look === 'next') {
      c.fillRect(26, 160, W - 52, 70);
      c.fillStyle = '#120c06';
    } else {
      c.lineWidth = 3;
      c.strokeRect(27, 161, W - 54, 68);
    }
    c.textAlign = 'center';
    c.font = `700 58px ${FONT}`;
    c.fillText(word, W / 2, 200);
    this.map.needsUpdate = true;
  }

  public update(t: number): void {
    if (!this.look) return;
    // Slow blink before a wave, steady while one runs
    const on = this.look === 'next' ? 0.25 + 0.75 * THREE.MathUtils.smoothstep(Math.sin(t * 3.4), -0.3, 0.3) : this.look === 'quiet' ? 0.4 : 1;
    const { lamp } = LOOKS[this.look];
    this.lamp.color.setHex(lamp).multiplyScalar(0.25 + on * 1.4);
    this.halo.color.setHex(lamp);
    this.halo.opacity = 0.5 * on;
  }
}
