import type { HudSnapshot } from '../types';

const W = 200;
const H = 132;
const RANGE = 46;

/** Hand-held motion tracker: a fan of range arcs, a sweep, and blips that fade between sweeps */
export class MotionTracker {
  public readonly el: HTMLDivElement;
  private readonly canvas = document.createElement('canvas');
  private readonly read = document.createElement('div');
  private readonly ctx: CanvasRenderingContext2D;
  private last = performance.now();
  private sweep = 0;
  private blips: Array<{ x: number; y: number; big: boolean; life: number }> = [];

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'ph-tracker';
    this.canvas.width = W * 2;
    this.canvas.height = H * 2;
    this.read.className = 'ph-tracker-read';
    this.el.append(this.canvas, this.read);
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
  }

  public update(snap: HudSnapshot): void {
    const now = performance.now();
    const dt = Math.min(0.2, (now - this.last) / 1000);
    this.last = now;
    const near = snap.trackerNearest;
    const hot = near !== null && near < RANGE;
    this.sweep += dt * (hot ? 1.5 : 0.7);
    const scale = (H - 16) / RANGE;
    if (this.sweep >= 1) {
      this.sweep %= 1;
      this.blips = snap.tracker
        .filter((b) => b.z > -4)
        .map((b) => ({ x: W / 2 + b.x * scale, y: H - 10 - b.z * scale, big: b.big, life: 1 }));
    }
    for (const b of this.blips) b.life = Math.max(0, b.life - dt * 0.9);

    const c = this.ctx;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, W, H);
    const ox = W / 2;
    const oy = H - 10;
    c.strokeStyle = 'rgba(120,255,170,0.3)';
    c.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      c.beginPath();
      c.arc(ox, oy, (i / 4) * RANGE * scale, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
    }
    for (const a of [-0.8, -0.4, 0, 0.4, 0.8]) {
      c.beginPath();
      c.moveTo(ox + Math.sin(a) * 12, oy - Math.cos(a) * 12);
      c.lineTo(ox + Math.sin(a) * RANGE * scale, oy - Math.cos(a) * RANGE * scale);
      c.stroke();
    }
    const r = this.sweep * RANGE * scale;
    const g = c.createRadialGradient(ox, oy, Math.max(0, r - 26), ox, oy, r + 1);
    g.addColorStop(0, 'rgba(120,255,170,0)');
    g.addColorStop(1, 'rgba(150,255,190,0.4)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(ox, oy);
    c.arc(ox, oy, r + 1, Math.PI * 1.1, Math.PI * 1.9);
    c.fill();
    for (const b of this.blips) {
      if (b.life <= 0) continue;
      const s = b.big ? 9 : 5;
      const f = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, s);
      f.addColorStop(0, `rgba(235,255,240,${b.life})`);
      f.addColorStop(0.45, `rgba(130,255,175,${b.life * 0.8})`);
      f.addColorStop(1, 'rgba(90,255,150,0)');
      c.fillStyle = f;
      c.fillRect(b.x - s, b.y - s, s * 2, s * 2);
    }
    const text = hot ? `${near.toFixed(1)} m` : 'No contact';
    if (this.read.textContent !== text) this.read.textContent = text;
    this.el.classList.toggle('hot', hot && near < 14);
  }
}
