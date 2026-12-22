import * as THREE from 'three';
import { createSoftBeamMaterial } from '../graphics/softLight';
import type { TextureLibrary } from '../graphics/textures';
import { Kit, placeAt, seededRandom } from './kit';

type HullMat = 'hull' | 'dark' | 'window' | 'lamp';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 20);
const DISH = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);

/** Ship length in metres, along X; the bow points to +X */
export const SHIP_LENGTH = 420;

/**
 * The USV Aegis-IX seen from outside, drifting past a gas giant. A scene of its own, so it
 * costs nothing until a cinematic cuts to it.
 */
export class ExteriorSet {
  public readonly scene = new THREE.Scene();
  private readonly trash: Array<{ dispose(): void }> = [];
  private readonly drums: THREE.Object3D[] = [];
  private readonly planetUniforms = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.62, 0.3, -0.72).normalize() } };
  private readonly plumeMats: THREE.ShaderMaterial[] = [];
  private readonly beacons: THREE.Sprite[] = [];

  constructor(tex: TextureLibrary, env: THREE.Texture | null) {
    this.scene.background = new THREE.Color(0x010204);
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.1;
    const sun = new THREE.DirectionalLight(0xfff0dc, 6.5);
    sun.position.copy(this.planetUniforms.uSun.value).multiplyScalar(500);
    const bounce = new THREE.DirectionalLight(0x5a7fb0, 1.1);
    bounce.position.set(-60, -200, 160);
    this.scene.add(sun, bounce, new THREE.AmbientLight(0x2a3c5a, 0.6));
    this.buildSky();
    this.buildPlanet();
    this.buildShip(tex);
  }

  private keep<T extends { dispose(): void }>(x: T): T {
    this.trash.push(x);
    return x;
  }

  private buildSky(): void {
    const rnd = seededRandom(91);
    const pos: number[] = [];
    const col: number[] = [];
    for (let i = 0; i < 5200; i++) {
      const u = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      // Denser along a galactic band
      const y = rnd() < 0.5 ? u * 0.22 + (rnd() - 0.5) * 0.1 : u;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      pos.push(Math.cos(a) * r * 4000, y * 4000, Math.sin(a) * r * 4000);
      const b = Math.pow(rnd(), 5) * 3.2 + 0.22;
      const warm = rnd();
      col.push(b * (0.8 + warm * 0.3), b * 0.92, b * (1.15 - warm * 0.35));
    }
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.scene.add(new THREE.Points(g, this.keep(new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, depthWrite: false }))));

    const nebula = this.keep(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `varying vec3 vD;
          float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
          float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
          float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.07+3.1; a*=.5; } return s; }
          void main(){
            vec3 d = normalize(vD);
            float band = exp(-pow((d.y + 0.18*sin(d.x*2.0)) / 0.34, 2.0));
            float f = fbm(d*3.2) , g = fbm(d*7.0 + 11.0);
            float dust = smoothstep(.42,.72,f)*band;
            vec3 c = mix(vec3(.03,.05,.11), vec3(.16,.07,.05), g) * dust * 1.1;
            c *= 1.0 - .7*smoothstep(.5,.75,g)*band;
            gl_FragColor = vec4(c,1.0);
          }`,
      })
    );
    this.scene.add(new THREE.Mesh(this.keep(new THREE.SphereGeometry(4200, 32, 20)), nebula));
  }

  private buildPlanet(): void {
    const surface = this.keep(
      new THREE.ShaderMaterial({
        uniforms: this.planetUniforms,
        vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vN = normalize(mat3(modelMatrix)*normal); vP = position; vec4 w = modelMatrix*vec4(position,1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: `uniform float uTime; uniform vec3 uSun; varying vec3 vN; varying vec3 vP; varying vec3 vV;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.1+1.7; a*=.5; } return s; }
          void main(){
            vec3 p = normalize(vP);
            float lon = atan(p.z,p.x), lat = p.y;
            vec2 uv = vec2(lon*3.0 + uTime*.004, lat*16.0);
            float w = fbm(uv*vec2(1.2,.5)) ;
            float bands = fbm(vec2(lon*1.2 + w*1.4 + uTime*.003, lat*11.0 + w*1.8));
            vec3 a = vec3(.09,.16,.21), b = vec3(.42,.47,.44), c = vec3(.60,.38,.22);
            vec3 col = mix(a,b,smoothstep(.25,.7,bands)); col = mix(col,c,smoothstep(.55,.85,fbm(vec2(lat*7.0, w*3.0)))*.65);
            float storm = smoothstep(.16,.0,length(vec2((lon-2.35)*.55,(lat-.16)*1.6)));
            col = mix(col, vec3(.72,.44,.28), storm*.7);
            float l = dot(normalize(vN),uSun);
            float day = smoothstep(-.12,.5,l);
            float rim = pow(1.0-max(0.0,dot(normalize(vN),normalize(vV))),3.0);
            vec3 o = col*day*1.35 + vec3(.25,.55,.85)*rim*smoothstep(-.3,.4,l)*1.3;
            gl_FragColor = vec4(o,1.0);
          }`,
      })
    );
    const planet = new THREE.Mesh(this.keep(new THREE.SphereGeometry(1500, 96, 64)), surface);
    planet.position.set(300, -1720, -1500);
    planet.rotation.z = 0.35;
    this.scene.add(planet);
  }

  private buildShip(tex: TextureLibrary): void {
    const rnd = seededRandom(4);
    const kit = new Kit<HullMat>(100000);
    const L = SHIP_LENGTH;
    const plate = (x: number, y: number, z: number, sx: number, sy: number, sz: number, dim: number, dark = false): void =>
      kit.add(dark ? 'dark' : 'hull', BOX, placeAt(x, y, z, sx, sy, sz), 0xffffff, dim);

    // Spine: a long box girder that thickens toward the engines
    for (let x = -L / 2; x < L / 2; x += 7) {
      const t = (x + L / 2) / L;
      const h = 26 - t * 12 + (rnd() - 0.5) * 3;
      const w = 34 - t * 15 + (rnd() - 0.5) * 4;
      plate(x, 0, 0, 6.6, h, w, 0.75 + rnd() * 0.3);
      // Greebles on all four faces, small ones in clusters
      for (let k = 0; k < 16; k++) {
        const s = 0.5 + Math.pow(rnd(), 2.4) * 4.5;
        const len = s * (0.5 + rnd() * 2);
        const gx = x + (rnd() - 0.5) * 7;
        const side = Math.floor(rnd() * 4);
        const lift = 0.3 + rnd() * 1.6;
        const dark = rnd() < 0.35;
        const dim = 0.5 + rnd() * 0.6;
        if (side < 2) plate(gx, (side ? 1 : -1) * (h / 2 + lift / 2), (rnd() - 0.5) * w, len, lift, s, dim, dark);
        else plate(gx, (rnd() - 0.5) * h, (side === 2 ? 1 : -1) * (w / 2 + lift / 2), len, s, lift, dim, dark);
      }
      // Portholes: rows of tiny lit windows, many dark, because most of the crew is asleep
      for (const s of [-1, 1]) {
        for (let k = 0; k < 14; k++) {
          if (rnd() < 0.62) continue;
          const row = Math.floor(rnd() * 5);
          kit.add('window', BOX, placeAt(x + (k % 7) - 3, h * 0.36 - row * h * 0.17, s * (w / 2 + 0.12), 0.42, 0.55, 0.12), rnd() < 0.8 ? 0xffc98a : 0x9fd8ff, 0.5 + rnd() * 0.9);
        }
      }
    }
    // Pipes and cable trunks down the back
    for (let k = 0; k < 9; k++) {
      const z = (k - 4) * 2.6;
      kit.add('dark', CYL, placeAt(-20, 13.5 + rnd() * 2, z, 0.5 + rnd() * 0.6, L * (0.55 + rnd() * 0.25), 0.5 + rnd() * 0.6, 0, 0, Math.PI / 2), 0xffffff, 0.8);
    }
    // Bridge tower, set back from the bow
    for (let i = 0; i < 6; i++) plate(112 - i * 2.2, 12 + i * 5, 0, 34 - i * 4, 5.2, 24 - i * 2.6, 0.9 - i * 0.04);
    for (let k = 0; k < 26; k++) kit.add('window', BOX, placeAt(112 + 6.6, 37.2 + (k % 2) * 1.3, (Math.floor(k / 2) - 6) * 0.78, 0.3, 0.6, 0.5), 0xffdca8, 1.6);
    for (let k = 0; k < 14; k++) {
      const h = 4 + rnd() * 16;
      kit.add('dark', CYL, placeAt(98 + rnd() * 22, 40 + h / 2, (rnd() - 0.5) * 12, 0.12, h, 0.12), 0xffffff, 0.9);
    }
    kit.add('hull', DISH, placeAt(96, 46, 4, 6, 3, 6, 0.6, 0, 0.8), 0xffffff, 0.95);
    // Chin and ventral refinery stacks: silhouettes hanging under the hull
    for (let i = 0; i < 17; i++) {
      const x = -96 + i * 12 + rnd() * 4;
      const h = 10 + rnd() * 30;
      const r = 2.2 + rnd() * 3.4;
      kit.add('hull', CYL, placeAt(x, -12 - h / 2, (rnd() - 0.5) * 18, r, h, r), 0xffffff, 0.75 + rnd() * 0.3);
      kit.add('dark', CYL, placeAt(x, -12 - h, 0, r * 1.25, 1.4, r * 1.25), 0xffffff, 0.8);
      if (rnd() < 0.7) kit.add('lamp', BOX, placeAt(x, -12 - h - 1, 0, 0.7, 0.4, 0.7), 0xff5a30, 2.4);
    }
    // Engine block
    plate(-L / 2 - 14, 0, 0, 36, 44, 62, 0.8);
    for (let k = 0; k < 190; k++) {
      const s = 1 + rnd() * 6;
      const f = Math.floor(rnd() * 3);
      const x = -L / 2 - 14 + (rnd() - 0.5) * 36;
      if (f === 0) plate(x, (rnd() < 0.5 ? 1 : -1) * 22.6, (rnd() - 0.5) * 60, s * 1.6, 1.4 + rnd() * 3, s, 0.6 + rnd() * 0.5, rnd() < 0.4);
      else plate(x, (rnd() - 0.5) * 42, (f === 1 ? 1 : -1) * 31.6, s * 1.6, s, 1.4 + rnd() * 3, 0.6 + rnd() * 0.5, rnd() < 0.4);
    }
    // Bow ram and docking arms
    for (let i = 0; i < 5; i++) plate(L / 2 + i * 6, -1 + i * 0.5, 0, 7, 12 - i * 2, 20 - i * 3.4, 0.9);
    for (const s of [-1, 1]) {
      plate(L / 2 - 30, 0, s * 26, 5, 5, 30, 0.8);
      kit.add('hull', CYL, placeAt(L / 2 - 30, 0, s * 42, 6, 9, 6, 0, 0, Math.PI / 2), 0xffffff, 0.85);
    }

    const hull = this.keep(
      new THREE.MeshStandardMaterial({ map: tex.deckPlate.map, normalMap: tex.deckPlate.normalMap, color: 0x9aa2a6, roughness: 0.62, metalness: 0.45, vertexColors: true })
    );
    const dark = this.keep(new THREE.MeshStandardMaterial({ color: 0x3c4248, roughness: 0.55, metalness: 0.6, vertexColors: true }));
    const glow = this.keep(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const mats: Record<HullMat, THREE.Material> = { hull, dark, window: glow, lamp: glow };
    kit.build(mats, this.scene, (g) => this.trash.push(g));

    // Cryo drums: three slowly turning rings that hold the sleepers
    for (let d = 0; d < 3; d++) {
      const drum = new THREE.Group();
      drum.position.set(-96 + d * 62, 0, 0);
      const dk = new Kit<HullMat>(100000);
      const R = 46;
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const m = new THREE.Matrix4().makeRotationX(a);
        const put = (mat: HullMat, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, dim: number): void =>
          dk.add(mat, BOX, m.clone().multiply(placeAt(x, y, z, sx, sy, sz)), color, dim);
        put('hull', 0, R, 0, 24, 7, 7.4, 0xffffff, 0.7 + rnd() * 0.35);
        for (let k = 0; k < 4; k++) put(rnd() < 0.5 ? 'dark' : 'hull', (rnd() - 0.5) * 20, R + 3.6, (rnd() - 0.5) * 6, 1 + rnd() * 5, 0.6 + rnd() * 2, 1 + rnd() * 3, 0xffffff, 0.8);
        for (let k = 0; k < 6; k++) if (rnd() < 0.5) put('window', -7.5 + k * 3, R + 0.6, 3.75, 1.2, 0.5, 0.12, 0x86e6ff, 0.35 + rnd() * 0.8);
        for (const s of [-1, 1]) if (rnd() < 0.6) put('window', s * 12.1, R + (rnd() - 0.5) * 4, 0, 0.12, 0.6, 1.6, 0x86e6ff, 0.8);
        if (i % 10 === 0) put('hull', 0, R / 2, 0, 5, R, 5, 0xffffff, 0.8);
      }
      dk.build(mats, drum, (g) => this.trash.push(g));
      drum.children.forEach((c) => (c.matrixAutoUpdate = true));
      this.scene.add(drum);
      this.drums.push(drum);
    }

    // Engine glow: soft beams, never hard cones
    const plume = this.keep(new THREE.CylinderGeometry(3.4, 7.4, 70, 28, 1, true));
    const halo = this.keep(this.glowTexture());
    for (const [y, z] of [[9, -17], [9, 17], [-10, -17], [-10, 17], [0, 0]]) {
      const mat = this.keep(createSoftBeamMaterial({ color: 0x6fb8ff, opacity: 0.85, source: 'top', tailLevel: 0.02 }));
      this.plumeMats.push(mat);
      const p = new THREE.Mesh(plume, mat);
      p.rotation.z = -Math.PI / 2;
      p.position.set(-L / 2 - 67, y, z);
      const s = new THREE.Sprite(this.keep(new THREE.SpriteMaterial({ map: halo, color: 0x8fc8ff, blending: THREE.AdditiveBlending, depthWrite: false })));
      s.scale.setScalar(26);
      s.position.set(-L / 2 - 34, y, z);
      this.scene.add(p, s);
    }
    // Navigation beacons
    for (const [x, y, z, c] of [[L / 2 + 26, 4, 0, 0xffffff], [104, 58, 0, 0xff3020], [-L / 2 - 10, 26, 0, 0xff3020], [L / 2 - 30, 0, 48, 0x40ff70], [L / 2 - 30, 0, -48, 0xff3020]] as Array<[number, number, number, number]>) {
      const s = new THREE.Sprite(this.keep(new THREE.SpriteMaterial({ map: halo, color: c, blending: THREE.AdditiveBlending, depthWrite: false })));
      s.position.set(x, y, z);
      this.scene.add(s);
      this.beacons.push(s);
    }
  }

  private glowTexture(): THREE.CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.18, 'rgba(255,255,255,0.7)');
    r.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  }

  public update(t: number): void {
    this.planetUniforms.uTime.value = t;
    this.drums.forEach((d, i) => (d.rotation.x = t * 0.06 * (i % 2 ? -1 : 1)));
    this.beacons.forEach((b, i) => b.scale.setScalar(2 + 9 * Math.pow(Math.max(0, Math.sin(t * 2.1 + i * 1.3)), 12)));
    for (const m of this.plumeMats) if (m.uniforms.uTime) m.uniforms.uTime.value = t;
  }

  public dispose(): void {
    for (const x of this.trash) x.dispose();
  }
}
