import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BreakawayRings, CORE_MID, CoreLeaks } from './coreDamage';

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
  /** The star's colour at its present health, without the flare of an alien going in */
  tint: THREE.Color;
  update: (t: number, shieldRatio: number, hpRatio: number) => void;
  /**
   * An alien went in: the star swells and burns red for a moment, and the harm it did shows from
   * here on. Returns how many pieces of the machine that broke loose.
   */
  absorb: (weight: number) => number;
  /** Meets the health it is told next as if for the first time */
  forget: () => void;
}

/**
 * The machine that sings to the sleepers: a captive star between two electrode claws,
 * inside a glass vessel held by three arms. Its colour and unrest follow the core's health, and so
 * does the wreckage: scars on the star, cracks and holes in the glass, rings shedding pieces, a burnt
 * plinth and dead lights. All of it is a function of health, so it lasts and survives a reload.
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
  const MID = CORE_MID;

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

  // Shared by everything that shows the core's state
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(opts.color) },
    uUnrest: { value: 0 },
    uFlare: { value: 0 },
    /** 0 whole to 1 lost */
    uDamage: { value: 0 },
  };

  // Light trapped in the plinth's groove. Stretches of it flicker and die as the core is hurt.
  const grooveMat = mat(
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform float uTime, uDamage; uniform vec3 uColor; varying vec3 vPos;
        ${NOISE}
        void main() {
          float part = floor((atan(vPos.z, vPos.x) / 6.2831853 + 0.5) * 34.0);
          float holds = 0.06 + 0.98 * hash(vec3(part, floor(vPos.y * 3.0), 3.0));
          float failing = smoothstep(holds - 0.14, holds, uDamage);
          float flicker = step(0.45, hash(vec3(part, floor(uTime * 14.0), 7.0)));
          float lit = uDamage > holds ? 0.04 : mix(1.0, 0.25 + 0.75 * flicker, failing);
          gl_FragColor = vec4(uColor * lit, 1.0);
        }`,
    })
  );
  add([new THREE.TorusGeometry(3.98, 0.035, 6, 90).rotateX(Math.PI / 2).translate(0, 0.55, 0), new THREE.TorusGeometry(1.74, 0.03, 6, 60).rotateX(Math.PI / 2).translate(0, 1.5, 0)], grooveMat).castShadow = false;

  // Burns spreading over the top of the plinth, with embers still alive in them
  const scorch = new THREE.Mesh(
    geo(new THREE.RingGeometry(2.1, 3.8, 72, 1).rotateX(-Math.PI / 2)),
    mat(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: VERTEX,
        fragmentShader: /* glsl */ `
          uniform float uTime, uDamage; uniform vec3 uColor; varying vec3 vPos;
          ${NOISE}
          void main() {
            float n = fbm(vec3(vPos.xz * 1.35, 5.0));
            float need = mix(0.7, 0.16, uDamage);
            float r = length(vPos.xz);
            float edges = smoothstep(3.8, 3.45, r);
            float char_ = smoothstep(need, need + 0.16, n) * edges * smoothstep(0.0, 0.05, uDamage);
            float vein = pow(1.0 - abs(noise(vec3(vPos.xz * 4.2, 1.0)) * 2.0 - 1.0), 14.0);
            float breath = 0.55 + 0.45 * sin(uTime * 1.3 + n * 30.0);
            vec3 ember = mix(uColor, vec3(1.0, 0.3, 0.06), 0.7) * vein * breath * smoothstep(0.55, 1.0, char_) * uDamage * 0.9;
            gl_FragColor = vec4(vec3(0.012, 0.011, 0.012) + ember, char_ * 0.93);
          }`,
      })
    )
  );
  scorch.position.y = 0.732;
  machine.add(scorch);

  // The star. Hurt, it crusts over: dead patches sink in and spread, molten along their edges.
  const SCAR = /* glsl */ `
    uniform float uDamage;
    float scar(vec3 p) { return (fbm(p * 2.3 + 11.0) - mix(0.66, 0.36, pow(uDamage, 0.6))) * smoothstep(0.0, 0.02, uDamage); }`;
  const star = new THREE.Mesh(
    geo(new THREE.IcosahedronGeometry(0.92, 12)),
    mat(
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
          varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          ${NOISE}
          ${SCAR}
          void main() {
            vPos = position;
            float sunk = smoothstep(0.0, 0.06, scar(position)) * (0.05 + 0.09 * uDamage);
            vec4 mv = modelViewMatrix * vec4(position * (1.0 - sunk), 1.0);
            vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime, uUnrest, uFlare; uniform vec3 uColor;
          varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          ${NOISE}
          ${SCAR}
          void main() {
            float t = uTime * (0.22 + uUnrest * 0.7);
            vec3 q = vPos * 2.1 + vec3(fbm(vPos * 1.7 + t), fbm(vPos * 1.7 - t * 0.8 + 4.0), t * 0.5) * 1.6;
            float n = fbm(q + t * 0.4);
            float cells = pow(max(0.0, 1.0 - abs(n * 2.0 - 1.0)), 5.0);
            // Clamped: interpolated normals can push the dot past 1, and pow() of a negative is NaN
            float rim = 1.0 - clamp(dot(normalize(vN), normalize(vView)), 0.0, 1.0);
            vec3 deep = uColor * 0.22;
            vec3 col = mix(deep, uColor * 1.25, smoothstep(0.28, 0.72, n));
            // A dying star burns cooler: less white in it, and less of everything
            col += mix(uColor, vec3(1.0), 0.65 - 0.5 * uDamage) * cells * (1.0 + uUnrest * 0.4);
            col *= 1.0 - 0.35 * uDamage;
            col += uColor * pow(rim, 2.2) * 1.3;
            float s = scar(vPos);
            float dead = smoothstep(0.0, 0.03, s);
            float vein = pow(1.0 - abs(noise(vPos * 7.0 + 3.0) * 2.0 - 1.0), 9.0);
            vec3 molten = mix(uColor, vec3(1.0, 0.42, 0.12), 0.55);
            vec3 crust = vec3(0.02, 0.016, 0.018) + uColor * 0.05 * rim + molten * vein * (0.5 + 0.35 * sin(uTime * 2.1 + n * 20.0));
            col = mix(col, crust, dead);
            col += mix(molten, vec3(1.0, 0.85, 0.6), 0.4) * exp(-pow((s - 0.004) / 0.012, 2.0)) * 1.5 * smoothstep(0.0, 0.05, uDamage);
            gl_FragColor = vec4(col * (1.0 + uFlare * 1.3), 1.0);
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

  // Glass vessel: only its edges and a sliding highlight are visible, until it cracks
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
          uniform vec3 uColor; uniform float uDamage; varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          ${NOISE}
          const float TAU = 6.2831853;
          void main() {
            // Hits star the glass one after another; each star spreads, then its middle falls out
            float px = clamp(length(fwidth(vPos)), 0.0, 0.08);
            float cracks = 0.0;
            float turn = atan(vPos.z, vPos.x);
            for (int i = 0; i < 7; i++) {
              float fi = float(i);
              float grown = clamp((uDamage - fi * 0.115) / 0.34, 0.0, 1.0);
              if (grown <= 0.0) break;
              vec2 p = vec2((mod(turn - fi * 2.4 - 0.9 + TAU * 0.5, TAU) - TAU * 0.5) * 1.85, vPos.y - 2.35 - fract(fi * 0.618 + 0.45) * 2.7);
              float d = length(p);
              float reach = 1.75 * sqrt(grown);
              if (d > reach * 1.2) continue;
              float along = atan(p.y, p.x) / TAU * 11.0 + (noise(vec3(p * 2.6, fi * 5.0)) - 0.5) * 1.1;
              float spoke = floor(along + 0.5);
              float id = mod(spoke, 11.0);
              float ends = reach * (0.45 + 0.75 * hash(vec3(id, fi, 1.0)));
              float line = (1.0 - smoothstep(0.008, 0.012 + px * 1.3, abs(along - spoke) * d * TAU / 11.0)) * smoothstep(ends, ends * 0.7, d);
              // Short cracks joining the spokes, at a different distance in each wedge
              float wedge = mod(floor(along), 11.0);
              float shell = d * 2.7 + hash(vec3(wedge, fi, 2.0)) + fract(along) * 0.35;
              float ring = (1.0 - smoothstep(0.008, 0.012 + px * 1.3, abs(fract(shell) - 0.5) / 2.7)) * smoothstep(reach * 0.8, reach * 0.35, d);
              float gone = 0.85 * smoothstep(0.4, 1.0, grown) + (hash(vec3(wedge, fi, 4.0)) - 0.5) * 0.4 * smoothstep(0.4, 0.7, grown);
              if (grown > 0.4 && d < gone) discard;
              float lip = grown > 0.4 ? 1.0 - smoothstep(0.0, 0.03 + px, d - gone) : 0.0;
              cracks = max(cracks, max(max(line, ring * 0.75), lip));
            }
            float f = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vView)))), 3.2);
            float shine = smoothstep(0.93, 0.99, dot(normalize(vN), normalize(vec3(-0.55, 0.35, 0.75)))) * 0.35;
            gl_FragColor = vec4(mix(uColor, vec3(0.9, 0.97, 1.0), 0.45 + cracks * 0.25), f * 0.5 + shine + cracks * 0.6);
          }`,
      })
    )
  );
  machine.add(glass);

  const leaks = new CoreLeaks(machine, geo, mat, uniforms.uColor, S);
  const gimbals = new BreakawayRings(machine, brass, geo, (at) => leaks.burst(at));
  const rings: THREE.Object3D[] = [star, ...gimbals.pivots];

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
            float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vView)))), 2.6);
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
  // Blue turns to red by way of violet and amber by way of orange; mixed straight, both pass through grey
  const hsl = healthy.getHSL({ h: 0, s: 0, l: 0 });
  const hurt = new THREE.Color(hsl.h > 0.4 ? 0xa45cff : 0xff7a22);
  const tint = new THREE.Color().copy(healthy);
  const now = new THREE.Color();
  let flare = 0;
  let lastT = -1;
  /** Damage the machine has taken, the part of it that shows by now, and the last health heard of */
  let harm = 0;
  let shown = 0;
  let health = 1;
  let overdue = 0;

  const settle = (): number => {
    harm = 1 - health;
    overdue = 0;
    return gimbals.breakTo(harm, false);
  };

  return {
    group,
    rings,
    shield,
    light,
    tint,
    absorb: (weight) => {
      flare = Math.min(1.4, Math.max(flare, 0.55 + weight * 0.3));
      return settle();
    },
    forget: () => {
      lastT = -1;
    },
    update: (t, shieldRatio, hpRatio) => {
      const dt = lastT < 0 ? 0 : THREE.MathUtils.clamp(t - lastT, 0, 0.1);
      // A core met for the first time, or one that was mended, is simply as it is
      if (lastT < 0 || hpRatio > health + 0.001) {
        shown = harm = 1 - hpRatio;
        gimbals.breakTo(harm, true);
      }
      lastT = t;
      health = hpRatio;
      // Harm shows as the alien reaches the star, not as it steps on the dais. Losing the core does not wait.
      if (1 - health > harm + 0.001) {
        overdue += dt;
        if (health <= 0 || overdue > 6) settle();
      }
      shown += (harm - shown) * (1 - Math.exp(-dt * 3.5));

      if (shown < 0.45) tint.lerpColors(healthy, hurt, THREE.MathUtils.smoothstep(shown, 0.04, 0.45));
      else tint.lerpColors(hurt, danger, THREE.MathUtils.smoothstep(shown, 0.45, 0.8));
      flare = Math.max(0, flare - dt * 1.7);
      now.copy(tint).lerp(danger, Math.min(0.75, flare * 0.7));
      uniforms.uFlare.value = flare;
      uniforms.uDamage.value = shown;
      // Badly hurt, the star gutters like a flame short of air
      const gutter = 1 - THREE.MathUtils.smoothstep(shown, 0.4, 1) * 0.5 * Math.pow(0.5 + 0.5 * Math.sin(t * 7.3 + Math.sin(t * 3.1) * 4), 3);
      const beat = Math.sin(t * (1.6 + harm * 6));
      uniforms.uTime.value = t;
      uniforms.uUnrest.value = shown;
      uniforms.uColor.value.copy(now);
      haloMat.color.copy(now);
      haloMat.opacity = (0.46 + beat * 0.08) * (1 - shown * 0.45) * gutter + flare * 0.3;
      halo.scale.setScalar(5.4 + flare * 2.4);
      light.color.copy(now);
      light.intensity = (46 + beat * (3 + shown * 12)) * gutter + flare * 70;
      star.scale.setScalar(1 + beat * (0.018 + shown * 0.05) + flare * 0.22);
      star.rotation.y = t * 0.15;
      gimbals.update(t, dt, shown);
      leaks.update(dt, shown);
      shieldUniforms.uOpacity.value = shieldRatio > 0.01 ? 0.35 + shieldRatio * 0.4 : 0;
      shield.visible = shieldRatio > 0.01;
    },
  };
}
