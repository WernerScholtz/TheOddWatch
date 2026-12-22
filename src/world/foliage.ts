import * as THREE from 'three';

let leafTexture: THREE.CanvasTexture | null = null;

/** A sprig of leaves on transparent ground, shared by every tree and planter */
export function leafSprigTexture(): THREE.CanvasTexture {
  if (leafTexture) return leafTexture;
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  let seed = 11;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const leaf = (x: number, y: number, a: number, l: number): void => {
    const shade = 0.55 + rnd() * 0.6;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const grad = g.createLinearGradient(0, 0, l, 0);
    grad.addColorStop(0, `rgb(${34 * shade},${78 * shade},${40 * shade})`);
    grad.addColorStop(1, `rgb(${104 * shade},${158 * shade},${70 * shade})`);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(l * 0.4, -l * 0.34, l, 0);
    g.quadraticCurveTo(l * 0.4, l * 0.34, 0, 0);
    g.fill();
    g.strokeStyle = `rgba(190,214,140,${0.35 * shade})`;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(l * 0.92, 0);
    g.stroke();
    g.restore();
  };
  g.strokeStyle = '#4b3a28';
  g.lineCap = 'round';
  for (let twig = 0; twig < 5; twig++) {
    const a0 = -Math.PI / 2 + (twig - 2) * 0.52;
    let x = S / 2;
    let y = S * 0.93;
    for (let i = 0; i < 9; i++) {
      const a = a0 + Math.sin(i * 0.8 + twig) * 0.16;
      const nx = x + Math.cos(a) * 21;
      const ny = y + Math.sin(a) * 21;
      g.lineWidth = 4 - i * 0.38;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      if (i > 0) {
        leaf(nx, ny, a - 0.85 - rnd() * 0.4, 32 + rnd() * 18);
        leaf(nx, ny, a + 0.85 + rnd() * 0.4, 32 + rnd() * 18);
      }
      x = nx;
      y = ny;
    }
    leaf(x, y, a0, 40);
  }
  leafTexture = new THREE.CanvasTexture(canvas);
  leafTexture.colorSpace = THREE.SRGBColorSpace;
  leafTexture.anisotropy = 4;
  return leafTexture;
}

/**
 * Leaf cards scattered through ellipsoid clumps. Normals point away from each clump's
 * centre, so the canopy shades as soft volumes instead of flat cards.
 */
export function leafCloud(clumps: Array<[x: number, y: number, z: number, rx: number, ry: number]>, perClump: number, size: number, seed = 5): THREE.BufferGeometry {
  let s = seed;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const n = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const twist = new THREE.Quaternion();
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const [cx, cy, cz, rx, ry] of clumps) {
    for (let i = 0; i < perClump; i++) {
      const h = 1 - 1.75 * ((i + 0.5) / perClump);
      const a = i * 2.39996 + rnd() * 0.5;
      const r = Math.sqrt(Math.max(0, 1 - h * h));
      n.set(Math.cos(a) * r, h, Math.sin(a) * r).normalize();
      const k = 0.62 + rnd() * 0.38;
      c.set(cx + n.x * rx * k, cy + n.y * ry * k, cz + n.z * rx * k);
      // The sprig grows outward and droops a little
      const grow = v.copy(n).addScaledVector(up, 0.15 - rnd() * 0.5).normalize();
      q.setFromUnitVectors(up, grow);
      twist.setFromAxisAngle(up, rnd() * Math.PI * 2);
      q.multiply(twist);
      const w = size * (0.75 + rnd() * 0.5);
      const base = pos.length / 3;
      for (const [px, py] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]] as const) {
        v.set(px * w, (py - 0.25) * w, 0).applyQuaternion(q).add(c);
        pos.push(v.x, v.y, v.z);
        nor.push(n.x, n.y * 0.7 + 0.3, n.z);
        uv.push(px + 0.5, py);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Bent, tapering limbs: each entry runs along its points from the first radius to the last */
export function limb(points: Array<[number, number, number]>, r0: number, r1: number, sides = 8): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = points.length * 4;
  const geo = new THREE.TubeGeometry(curve, steps, 1, sides);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, c);
    const r = THREE.MathUtils.lerp(r0, r1, i / steps);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      const knot = 1 + 0.14 * Math.sin(j * 2.7 + i * 0.9);
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r * knot).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
