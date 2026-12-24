import { REEL_NOTE } from '../game/recordings';
import * as THREE from 'three';
import { type CrewNote, type NoteKind, findNote, isFound, notesOf } from '../game/notes';
import type { MapId } from '../types';
import type { NoteSpot } from '../world/noteSpots';

/**
 * The notes as they lie about in the world: a sheet with a curl in it, a yellow sticky, a datapad with its
 * screen still on. One that has not been read yet catches the light now and then, and the one F would open
 * is rimmed with a soft amber light.
 */

/** Width and height in metres. A little larger than life, like everything Patch can use */
const SIZE: Record<NoteKind, [number, number]> = {
  paper: [0.46, 0.62],
  sticky: [0.34, 0.34],
  drawing: [0.64, 0.48],
  printout: [0.5, 0.74],
  datapad: [0.38, 0.52],
  recording: [0.44, 0.28],
};
const SHOW_WITHIN = 48;
const GLINT_WITHIN = 26;

interface Placed {
  spot: NoteSpot;
  note: CrewNote;
  root: THREE.Group;
  rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  glint: THREE.Sprite;
  lit: number;
  /** Seconds until it next catches the light */
  next: number;
}

export class CrewNotes {
  public readonly group = new THREE.Group();
  private placed: Placed[] = [];
  private map: MapId | null = null;
  private readonly sheets = new Map<NoteKind, THREE.Object3D>();
  private readonly rimTex = canvasTexture(128, 128, drawRim);
  private readonly glintTex = canvasTexture(128, 128, drawGlint);

  public get spots(): NoteSpot[] {
    return this.placed.map((p) => p.spot);
  }

  public place(map: MapId, spots: NoteSpot[]): void {
    this.clear();
    this.map = map;
    for (const spot of spots) {
      const note = findNote(map, spot.id);
      if (note) this.placed.push(this.build(spot, note));
      else console.warn(`Note spot '${spot.id}' on ${map} has no text in game/notes/${map}.ts`);
    }
    for (const n of notesOf(map)) if (n.id !== REEL_NOTE && !spots.some((s) => s.id === n.id)) console.warn(`Note '${n.id}' of ${map} lies nowhere, so nobody can find it`);
  }

  private build(spot: NoteSpot, note: CrewNote): Placed {
    const root = new THREE.Group();
    const pinned = spot.nx !== undefined && spot.nz !== undefined;
    const face = new THREE.Group();
    if (pinned) {
      root.position.set(spot.x + (spot.nx ?? 0) * 0.05, spot.y, spot.z + (spot.nz ?? 0) * 0.05);
      root.rotation.y = Math.atan2(spot.nx ?? 0, spot.nz ?? 1);
      // Nobody hangs a note straight
      face.rotation.z = (hash(spot.id) - 0.5) * 0.16;
    } else {
      root.position.set(spot.x, spot.y + 0.02, spot.z);
      root.rotation.y = spot.yaw ?? hash(spot.id) * Math.PI * 2;
      face.rotation.x = -Math.PI / 2;
    }
    root.add(face);
    if (!spot.drawn) face.add(this.sheet(note.kind).clone());

    const [w, h] = SIZE[note.kind];
    const rim = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.34, h + 0.34),
      new THREE.MeshBasicMaterial({ map: this.rimTex, color: '#ffb45a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    rim.position.z = 0.012;
    rim.visible = false;
    face.add(rim);

    const glint = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glintTex, color: new THREE.Color('#fff1d6').multiplyScalar(1.8), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    // On the corner, half off the sheet: on the paper itself nobody would see it
    glint.position.set(w * 0.47, h * 0.45, 0.07);
    glint.visible = false;
    face.add(glint);

    this.group.add(root);
    return { spot, note, root, rim, glint, lit: 0, next: 0.8 + hash(spot.id) * 3 };
  }

  public update(dt: number, elapsed: number, eye: THREE.Vector3, target: string | null): void {
    for (const p of this.placed) {
      const d = p.root.position.distanceTo(eye);
      p.root.visible = d < SHOW_WITHIN;
      if (!p.root.visible) continue;

      const want = p.spot.id === target ? 1 : 0;
      p.lit += (want - p.lit) * (1 - Math.exp(-dt * 9));
      p.rim.visible = p.lit > 0.01;
      p.rim.material.opacity = p.lit * (0.5 + 0.07 * Math.sin(elapsed * 2.4));

      p.next -= dt;
      const life = -p.next / 0.95;
      const shine = life > 0 && life < 1 && d < GLINT_WITHIN && want === 0 && this.map !== null && !isFound(this.map, p.spot.id);
      p.glint.visible = shine;
      if (shine) {
        const k = Math.sin(life * Math.PI) ** 2;
        p.glint.material.opacity = k * 0.85;
        p.glint.material.rotation = life * 0.5;
        // Far away it would shrink to nothing: let it grow a little with the distance
        p.glint.scale.setScalar((0.5 + d * 0.03) * (0.6 + 0.4 * k));
      }
      if (life >= 1) p.next = 3.4 + Math.random() * 2.6;
    }
  }

  private clear(): void {
    for (const p of this.placed) {
      this.group.remove(p.root);
      p.rim.geometry.dispose();
      p.rim.material.dispose();
      p.glint.material.dispose();
    }
    this.placed = [];
  }

  /** One of each kind is made, the first time it is needed, and copied from then on */
  private sheet(kind: NoteKind): THREE.Object3D {
    let made = this.sheets.get(kind);
    if (!made) {
      made = kind === 'datapad' ? datapad() : kind === 'recording' ? cassette() : leaf(kind);
      this.sheets.set(kind, made);
    }
    return made;
  }
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** A soft band of light round the edge that is nowhere a line */
function drawRim(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = '#fff';
  for (const [blur, width, alpha] of [[16, 10, 0.55], [7, 4, 0.5]]) {
    g.filter = `blur(${blur * 0.5}px)`;
    g.lineWidth = width;
    g.globalAlpha = alpha;
    g.beginPath();
    g.roundRect(w * 0.18, h * 0.18, w * 0.64, h * 0.64, 6);
    g.stroke();
  }
}

/** Light catching on an edge: a soft point with four faint rays */
function drawGlint(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  g.translate(w / 2, h / 2);
  const glow = (rx: number, ry: number, a: number): void => {
    g.save();
    g.scale(rx, ry);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.25, `rgba(255,255,255,${a * 0.42})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  glow(w * 0.2, h * 0.2, 0.9);
  glow(w * 0.48, h * 0.03, 0.8);
  glow(w * 0.03, h * 0.4, 0.6);
}

/** Lines of writing nobody can read from here */
function scrawl(g: CanvasRenderingContext2D, x: number, y: number, w: number, lines: number, gap: number, ink: string): void {
  g.strokeStyle = ink;
  g.lineWidth = 2;
  g.lineJoin = 'round';
  for (let i = 0; i < lines; i++) {
    const end = x + w * (i === lines - 1 ? 0.45 : 0.82 + Math.random() * 0.18);
    g.beginPath();
    g.moveTo(x, y + i * gap);
    for (let px = x; px < end; px += 3) {
      if (Math.random() < 0.13) g.moveTo(px + 6, y + i * gap);
      else g.lineTo(px, y + i * gap + (Math.random() - 0.5) * gap * 0.42);
    }
    g.stroke();
  }
}

const LEAF: Record<'paper' | 'sticky' | 'drawing' | 'printout', (g: CanvasRenderingContext2D, w: number, h: number) => void> = {
  paper: (g, w, h) => {
    g.fillStyle = '#e9dfc6';
    g.fillRect(0, 0, w, h);
    for (const t of [1 / 3, 2 / 3]) {
      g.fillStyle = 'rgba(90,70,40,0.28)';
      g.fillRect(0, h * t, w, 2);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fillRect(0, h * t - 2, w, 2);
    }
    scrawl(g, w * 0.12, h * 0.12, w * 0.5, 1, 20, '#25304a');
    scrawl(g, w * 0.12, h * 0.22, w * 0.76, 11, h * 0.058, '#25304a');
  },
  sticky: (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#d8bd3a');
    grad.addColorStop(0.2, '#f3d955');
    grad.addColorStop(1, '#f7e477');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    scrawl(g, w * 0.14, h * 0.26, w * 0.7, 5, h * 0.13, '#2a2a38');
  },
  drawing: (g, w, h) => {
    g.fillStyle = '#f2f0e6';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,140,200,0.35)';
    for (let i = 0; i < w; i += 16) g.strokeRect(i, -1, 16, h + 2);
    for (let i = 0; i < h; i += 16) g.strokeRect(-1, i, w + 2, 16);
    g.lineCap = 'round';
    g.lineWidth = 7;
    g.strokeStyle = '#e5a91c';
    g.strokeRect(w * 0.38, h * 0.2, w * 0.24, h * 0.2);
    g.strokeRect(w * 0.35, h * 0.44, w * 0.3, h * 0.26);
    g.strokeStyle = '#3f8f46';
    g.beginPath();
    g.moveTo(w * 0.06, h * 0.86);
    g.quadraticCurveTo(w * 0.5, h * 0.78, w * 0.94, h * 0.88);
    g.stroke();
    g.strokeStyle = '#d8482f';
    g.beginPath();
    g.arc(w * 0.84, h * 0.2, w * 0.07, 0, 7);
    g.stroke();
    g.strokeStyle = '#3568b8';
    g.beginPath();
    g.moveTo(w * 0.66, h * 0.5);
    g.lineTo(w * 0.78, h * 0.84);
    g.stroke();
  },
  printout: (g, w, h) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#d5e3cf' : '#eef0e6';
      g.fillRect(0, (h / 16) * i, w, h / 16);
    }
    g.fillStyle = '#4a4d46';
    for (let i = 0; i < 16; i++) {
      for (const x of [0.04, 0.96]) {
        g.beginPath();
        g.arc(w * x, (h / 16) * (i + 0.5), 4, 0, 7);
        g.fill();
      }
      if (i > 0 && i < 15) for (let x = 0.12; x < (i % 5 === 4 ? 0.4 : 0.86); x += 0.03) if (Math.random() < 0.82) g.fillRect(w * x, (h / 16) * (i + 0.35), w * 0.018, 6);
    }
  },
};

/** Paper that has lain there a while: the corners have come up */
function leaf(kind: 'paper' | 'sticky' | 'drawing' | 'printout'): THREE.Object3D {
  const [w, h] = SIZE[kind];
  const geo = new THREE.PlaneGeometry(w, h, 10, 12);
  const at = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i) / w;
    const v = at.getY(i) / h;
    const corner = Math.max(0, Math.hypot(u - 0.5, v + 0.5) < 0.6 ? 0.6 - Math.hypot(u - 0.5, v + 0.5) : 0);
    const other = Math.max(0, 0.42 - Math.hypot(u + 0.5, v - 0.5));
    const lift = kind === 'sticky' ? Math.max(0, 0.15 - v) ** 2 * 0.28 : corner ** 2 * 0.3 + other ** 2 * 0.22 + Math.abs(Math.sin(v * Math.PI * 3)) * 0.006;
    at.setZ(i, lift);
  }
  geo.computeVertexNormals();
  const map = canvasTexture(256, Math.round((256 * h) / w), LEAF[kind]);
  const mesh = new THREE.Mesh(
    geo,
    // Paper lets some light through, so it never goes quite dark
    new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.1 })
  );
  mesh.receiveShadow = true;
  return mesh;
}

function slab(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
}

function datapad(): THREE.Object3D {
  const [w, h] = SIZE.datapad;
  const root = new THREE.Group();
  const shell = new THREE.Mesh(slab(w, h, 0.03, 0.04), new THREE.MeshStandardMaterial({ color: '#23282a', roughness: 0.55, metalness: 0.35 }));
  const screen = canvasTexture(256, 320, (g, cw, ch) => {
    g.fillStyle = '#1a0f03';
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#ffb45a';
    g.fillRect(20, 22, 120, 14);
    for (let i = 0; i < 13; i++) for (let x = 20; x < (i % 5 === 4 ? 110 : 226); x += 11) if (Math.random() < 0.8) g.fillRect(x, 62 + i * 18, 8, 7);
  });
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.86, h * 0.8),
    new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: screen, emissiveIntensity: 0.9, roughness: 0.25 })
  );
  glass.position.set(0, h * 0.04, 0.04);
  root.add(shell, glass);
  return root;
}

function cassette(): THREE.Object3D {
  const [w, h] = SIZE.recording;
  const root = new THREE.Group();
  const label = canvasTexture(256, Math.round((256 * h) / w), (g, cw, ch) => {
    g.fillStyle = '#2c3033';
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#efe4c8';
    g.fillRect(22, 14, cw - 44, ch * 0.62);
    g.fillStyle = '#d0672e';
    g.fillRect(22, ch * 0.5, cw - 44, 10);
    scrawl(g, 36, 34, cw - 80, 1, 18, '#25304a');
    g.fillStyle = '#16191b';
    g.beginPath();
    g.roundRect(cw * 0.26, ch * 0.34, cw * 0.48, ch * 0.24, 14);
    g.fill();
    for (const x of [0.36, 0.64]) {
      g.fillStyle = '#e8e4da';
      g.beginPath();
      g.arc(cw * x, ch * 0.46, 11, 0, 7);
      g.fill();
      g.fillStyle = '#16191b';
      g.beginPath();
      g.arc(cw * x, ch * 0.46, 5, 0, 7);
      g.fill();
    }
  });
  const shell = new THREE.Mesh(slab(w, h, 0.045, 0.018), new THREE.MeshStandardMaterial({ color: '#2c3033', roughness: 0.4 }));
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.97, h * 0.96),
    new THREE.MeshStandardMaterial({ map: label, roughness: 0.5, emissive: '#ffffff', emissiveMap: label, emissiveIntensity: 0.08 })
  );
  face.position.z = 0.055;
  root.add(shell, face);
  return root;
}
