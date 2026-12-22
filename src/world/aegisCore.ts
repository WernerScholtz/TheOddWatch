import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return noise(p) * 0.5 + noise(p * 2.1) * 0.27 + noise(p * 4.3) * 0.15 + noise(p * 8.7) * 0.08; }`;

const VERTEX = /* glsl */ `
  varying vec3 vPos; varying vec3 vN; varying vec3 vView;
  void main() {
    vPos = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

export interface AegisCore {
  group: THREE.Group;
  /** Parts that turn, kept for callers that scale or shake the core */
  rings: THREE.Object3D[];
  shield: THREE.Mesh;
  light: THREE.PointLight;
  update: (t: number, shieldRatio: number, hpRatio: number) => void;
}

/**
 * The machine that sings to the sleepers: a captive star between two electrode claws,
 * inside a glass vessel held by three arms. Its colour and unrest follow the core's health.
 */
export function buildAegisCore(opts: {
  scale: number;
  color: THREE.ColorRepresentation;
  deck: THREE.Material;
  steel: THREE.Material;
  brass: THREE.Material;
  particle: THREE.Texture;
  geo: <T extends THREE.BufferGeometry>(g: T) => T;
  mat: <T extends THREE.Material>(m: T) => T;
}): AegisCore {
  const { scale: S, deck, steel, brass, geo, mat } = opts;
  const group = new THREE.Group();
  const machine = new THREE.Group();
  machine.scale.setScalar(S);
  group.add(machine);
  const MID = 3.75;

  const add = (parts: THREE.BufferGeometry[], material: THREE.Material): THREE.Mesh => {
    const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
    const mesh = new THREE.Mesh(geo(mergeGeometries(flat, false) as THREE.BufferGeometry), material);
    for (const p of parts) p.dispose();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    machine.add(mesh);
    return mesh;
  };
  const lathe = (pts: Array<[number, number]>, seg = 48): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const around = (n: number, make: (a: number) => THREE.BufferGeometry, offset = 0): THREE.BufferGeometry[] =>
    Array.from({ length: n }, (_, i) => make(offset + (i / n) * Math.PI * 2));
  const spun = (g: THREE.BufferGeometry, r: number, y: number, a: number): THREE.BufferGeometry => g.translate(r, y, 0).rotateY(a);

  // Stepped plinth
  add([lathe([[4.6, 0], [4.35, 0.3], [4.05, 0.3], [3.95, 0.42], [3.95, 0.68], [2.5, 0.72], [0, 0.72]], 12)], deck);
  // Machined drum, its buttresses and the lower claw
  add(
    [
      lathe([[2.35, 0.7], [2.35, 0.95], [2.1, 1.05], [2.1, 1.35], [1.72, 1.5], [1.2, 1.62], [1.05, 1.95], [0.52, 2.16], [0.3, 2.42], [0, 2.46]]),
      ...around(9, (a) => spun(new THREE.BoxGeometry(0.62, 0.5, 0.26), 2.42, 0.95, a)),
      ...around(6, (a) => {
        const claw = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([new THREE.Vector3(0.95, 1.7, 0), new THREE.Vector3(1.22, 2.2, 0), new THREE.Vector3(1.02, 2.72, 0), new THREE.Vector3(0.62, 2.98, 0)]),
          10, 0.085, 6
        );
        return claw.rotateY(a);
      }, 0.26),
      // Crown and upper claw
      lathe([[0, 5.02], [0.3, 5.06], [0.5, 5.34], [1.06, 5.56], [1.42, 5.72], [1.5, 6.05], [1.18, 6.3], [0.55, 6.42], [0.42, 6.85], [0, 6.9]]),
      ...around(6, (a) => {
        const claw = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([new THREE.Vector3(0.95, 5.8, 0), new THREE.Vector3(1.2, 5.3, 0), new THREE.Vector3(1.0, 4.8, 0), new THREE.Vector3(0.62, 4.52, 0)]),
          10, 0.085, 6
        );
        return claw.rotateY(a);
      }, 0.26),
      // Three arms carrying the crown
      ...around(3, (a) => {
        const arm = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(3.35, 0.66, 0), new THREE.Vector3(3.42, 1.7, 0), new THREE.Vector3(3.2, 3.5, 0),
            new THREE.Vector3(2.7, 5.1, 0), new THREE.Vector3(1.4, 5.95, 0),
          ]),
          26, 0.2, 8
        );
        return arm.rotateY(a);
      }),
      ...around(3, (a) => spun(new THREE.BoxGeometry(0.95, 0.55, 0.85), 3.3, 0.92, a)),
    ],
    steel
  );
  // Brass collars, bolts and the pipes that feed the drum
  add(
    [
      new THREE.TorusGeometry(2.12, 0.07, 8, 60).rotateX(Math.PI / 2).translate(0, 1.36, 0),
      new THREE.TorusGeometry(1.52, 0.08, 8, 48).rotateX(Math.PI / 2).translate(0, 5.9, 0),
      ...around(3, (a) => spun(new THREE.TorusGeometry(0.26, 0.07, 6, 18).rotateX(Math.PI / 2), 3.4, 1.55, a)),
      ...around(3, (a) => spun(new THREE.TorusGeometry(0.26, 0.07, 6, 18).rotateX(Math.PI / 2), 3.22, 3.4, a)),
      ...around(18, (a) => spun(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 6), 3.72, 0.74, a)),
      ...around(9, (a) => {
        const pipe = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([new THREE.Vector3(1.95, 1.2, 0), new THREE.Vector3(2.75, 1.16, 0.1), new THREE.Vector3(3.05, 0.86, 0.1), new THREE.Vector3(3.1, 0.6, 0.1)]),
          10, 0.07, 6
        );
        return pipe.rotateY(a);
      }, 0.35),
    ],
    brass
  );

  // Light trapped in the plinth's groove
  const grooveMat = mat(new THREE.MeshBasicMaterial({ color: opts.color }));
  add([new THREE.TorusGeometry(3.98, 0.035, 6, 90).rotateX(Math.PI / 2).translate(0, 0.55, 0), new THREE.TorusGeometry(1.74, 0.03, 6, 60).rotateX(Math.PI / 2).translate(0, 1.5, 0)], grooveMat).castShadow = false;

  // The star
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(opts.color) },
    uUnrest: { value: 0 },
  };
  const star = new THREE.Mesh(
    geo(new THREE.IcosahedronGeometry(0.92, 5)),
    mat(
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: VERTEX,
        fragmentShader: /* glsl */ `
          uniform float uTime, uUnrest; uniform vec3 uColor;
          varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          ${NOISE}
          void main() {
            float t = uTime * (0.22 + uUnrest * 0.7);
            vec3 q = vPos * 2.1 + vec3(fbm(vPos * 1.7 + t), fbm(vPos * 1.7 - t * 0.8 + 4.0), t * 0.5) * 1.6;
            float n = fbm(q + t * 0.4);
            float cells = pow(1.0 - abs(n * 2.0 - 1.0), 5.0);
            float rim = 1.0 - max(0.0, dot(vN, vView));
            vec3 deep = uColor * 0.22;
            vec3 col = mix(deep, uColor * 1.25, smoothstep(0.28, 0.72, n));
            col += mix(uColor, vec3(1.0), 0.65) * cells * (1.0 + uUnrest);
            col += uColor * pow(rim, 2.2) * 1.3;
            gl_FragColor = vec4(col, 1.0);
          }`,
      })
    )
  );
  star.position.y = MID;
  machine.add(star);

  const haloMat = mat(
    new THREE.SpriteMaterial({ map: opts.particle, color: opts.color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(5.4);
  halo.position.y = MID;
  machine.add(halo);

  // Glass vessel: only its edges and a sliding highlight are visible
  const glass = new THREE.Mesh(
    geo(lathe([[1.36, 1.5], [1.62, 2.1], [1.86, 3.0], [1.92, 3.75], [1.86, 4.5], [1.66, 5.3], [1.46, 5.75]], 56)),
    mat(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: VERTEX,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          void main() {
            float f = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 3.2);
            float shine = smoothstep(0.93, 0.99, dot(normalize(vN), normalize(vec3(-0.55, 0.35, 0.75)))) * 0.35;
            gl_FragColor = vec4(mix(uColor, vec3(0.9, 0.97, 1.0), 0.45), f * 0.5 + shine);
          }`,
      })
    )
  );
  machine.add(glass);

  // Two gimbal rings with stator blocks
  const rings: THREE.Object3D[] = [star];
  for (const [r, n] of [[2.28, 14], [2.62, 9]] as const) {
    const parts = [
      new THREE.TorusGeometry(r, 0.06, 8, 72),
      ...Array.from({ length: n }, (_, i) => new THREE.BoxGeometry(0.2, 0.34, 0.24).translate(r, 0, 0).rotateZ((i / n) * Math.PI * 2)),
    ].map((p) => p.toNonIndexed());
    const ring = new THREE.Mesh(geo(mergeGeometries(parts, false) as THREE.BufferGeometry), brass);
    ring.position.y = MID;
    ring.castShadow = true;
    machine.add(ring);
    rings.push(ring);
  }

  // Shield: a skin of hexes that only shows at grazing angles
  const shieldUniforms = { uTime: uniforms.uTime, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0x7fdcff) } };
  const shield = new THREE.Mesh(
    geo(new THREE.SphereGeometry(5.1 * S, 48, 28, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    mat(
      new THREE.ShaderMaterial({
        uniforms: shieldUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: VERTEX,
        fragmentShader: /* glsl */ `
          uniform float uTime, uOpacity; uniform vec3 uColor;
          varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          float hex(vec2 p) { p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
          void main() {
            vec3 d = normalize(vPos);
            vec2 uv = vec2(atan(d.z, d.x) * 7.0, d.y * 9.0);
            vec2 r = vec2(1.0, 1.7320508), h = r * 0.5;
            vec2 a = mod(uv, r) - h, b = mod(uv - h, r) - h;
            vec2 g = dot(a, a) < dot(b, b) ? a : b;
            float edge = smoothstep(0.42, 0.5, hex(g));
            float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.6);
            float sweep = pow(0.5 + 0.5 * sin(d.y * 9.0 - uTime * 1.7), 8.0);
            float foot = smoothstep(0.0, 0.1, d.y);
            gl_FragColor = vec4(uColor, (rim * 0.6 + edge * (0.1 + rim * 0.7 + sweep * 0.35)) * uOpacity * foot);
          }`,
      })
    )
  );
  shield.position.y = 0.25;
  group.add(shield);

  const light = new THREE.PointLight(opts.color, 46, 40, 1.4);

  const healthy = new THREE.Color(opts.color);
  const danger = new THREE.Color(0xff3018);
  const now = new THREE.Color();
  return {
    group,
    rings,
    shield,
    light,
    update: (t, shieldRatio, hpRatio) => {
      const unrest = 1 - hpRatio;
      now.lerpColors(danger, healthy, THREE.MathUtils.smoothstep(hpRatio, 0.15, 0.75));
      const beat = Math.sin(t * (1.6 + unrest * 6));
      uniforms.uTime.value = t;
      uniforms.uUnrest.value = unrest;
      uniforms.uColor.value.copy(now);
      grooveMat.color.copy(now);
      haloMat.color.copy(now);
      haloMat.opacity = 0.46 + beat * 0.08;
      light.color.copy(now);
      light.intensity = 46 + beat * (3 + unrest * 12);
      star.scale.setScalar(1 + beat * (0.018 + unrest * 0.05));
      star.rotation.y = t * 0.15;
      rings[1].rotation.set(Math.PI / 2 + Math.sin(t * 0.31) * 0.7, t * 0.42, 0);
      rings[2].rotation.set(Math.PI / 2 + Math.cos(t * 0.24) * 0.5, -t * 0.3, 0.3);
      shieldUniforms.uOpacity.value = shieldRatio > 0.01 ? 0.35 + shieldRatio * 0.4 : 0;
      shield.visible = shieldRatio > 0.01;
    },
  };
}
