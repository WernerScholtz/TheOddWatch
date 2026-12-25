import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { seededRandom } from './kit';

/**
 * The sky between the stars, and the stars: the Milky Way as a long exposure shows it, with its dark lanes of dust.
 *
 * The clouds are worked out once, when the game starts (`bakeNightSky`), into a cube that every window and every film
 * shares. The stars are points: round, each with a brightness and a temperature of its own, many faint ones for every
 * bright one, crowded along the band and dimmed where dust lies before them. All of it stands at infinity.
 */

const FACE = 1024;
const STARS = 38000;

/**
 * The band is no great circle: it swings up and down twice on the way round, so that it runs slantwise across the
 * windows on every side of the ship instead of passing over one half and under the other. Radians.
 */
const HEIGHT = 0.22;
const SWING = 0.25;
/** Where its bright middle stands: a little to the left of north, beside the planet */
const HEART = -0.3;

const bandAt = (lon: number): number => HEIGHT - SWING * Math.sin(2 * (lon - HEART));

const BAKE = /* glsl */ `
  varying vec2 vUv;
  uniform int uFace;
  float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6. - 15.) + 10.);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  const mat3 TURN = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
  float fbm(vec3 p) {
    float s = 0., a = .5;
    for (int i = 0; i < 8; i++) { s += a * noise(p); p = TURN * p * 2.03 + 11.7; a *= .52; }
    return s;
  }
  float near(float lon, float at, float wide) { float d = atan(sin(lon - at), cos(lon - at)) / wide; return exp(-d * d); }
  void main() {
    vec2 q = vUv * 2. - 1.;
    vec3 d = uFace == 0 ? vec3(1., -q.y, -q.x) : uFace == 1 ? vec3(-1., -q.y, q.x) : uFace == 2 ? vec3(q.x, 1., q.y)
      : uFace == 3 ? vec3(q.x, -1., -q.y) : uFace == 4 ? vec3(q.x, -q.y, 1.) : vec3(-q.x, -q.y, -1.);
    d = normalize(d);
    float lon = atan(d.x, -d.z);
    float turn = 2. * (lon - (${HEART.toFixed(3)}));
    float slope = 2. * ${SWING.toFixed(3)} * cos(turn);
    float b = (asin(d.y) - ${HEIGHT.toFixed(3)} + ${SWING.toFixed(3)} * sin(turn)) / sqrt(1. + slope * slope);
    // Along the band and across it
    vec3 p = vec3(sin(lon), cos(lon), b);
    vec3 warp = vec3(fbm(p * 3.1), fbm(p * 3.1 + 17.), fbm(p * 3.1 + 41.)) - .5;

    float heart = near(lon, ${HEART.toFixed(3)}, .5);
    float bright = .5 + .62 * heart + .52 * near(lon, 1.35, .5) + .42 * near(lon, 3.0, .55) + .52 * near(lon, -1.75, .55);
    float wide = mix(.105, .165, heart);
    float edge = b + warp.x * .16;
    float disc = exp(-edge * edge / (wide * wide));
    float veil = exp(-abs(b + warp.y * .1) / .24);
    // Clouds of stars too far to tell apart
    float clouds = smoothstep(.3, .74, fbm(p * vec3(6., 6., 8.) + warp * 2.6));
    float knots = smoothstep(.46, .8, fbm(p * 15. + warp * 5. + 5.));
    float light = disc * (.16 + .75 * clouds + .55 * knots * clouds) * bright + veil * (.03 + .05 * clouds) * bright;
    light += heart * exp(-b * b / .006) * .5;

    // Dust before them: the great rift down the middle, and threads that fray out of it
    float mid = b + .012 + warp.z * .17;
    float rift = exp(-mid * mid / .0016);
    float smoke = fbm(p * vec3(8., 8., 13.) + warp * 4.5 + 23.);
    float thread = 1. - abs(2. * fbm(p * vec3(5., 5., 8.) + warp * 3.4 + 61.) - 1.);
    float dust = rift * (.5 + 3.4 * smoothstep(.36, .66, smoke)) + disc * (1.9 * smoothstep(.5, .72, smoke) + 1.3 * smoothstep(.86, .99, thread));
    // It swallows blue before red, so whatever shines through is warm
    vec3 through = exp(-dust * vec3(.78, 1.05, 1.4));

    vec3 hue = mix(vec3(.55, .72, 1.), vec3(1., .83, .62), clamp(heart * exp(-b * b / .016) * 1.1 + .18 * disc, 0., 1.));
    vec3 c = hue * light * through;
    // Gas that glows by itself: small red clouds in the band, and a breath of blue beside it
    float gas = smoothstep(.6, .78, fbm(p * 9. + warp * 2. + 83.)) * disc;
    c += vec3(.62, .13, .22) * gas * .2 * (.4 + .6 * through.r);
    float breath = smoothstep(.45, .85, fbm(d * 2.3 + warp + 7.));
    c += vec3(.035, .07, .15) * (.05 + .42 * veil + .16 * breath);
    // A small neighbour high up, for the round windows in the roofs
    // (what is measured along the band runs together up there, so this keeps to plain directions)
    vec3 curl = vec3(fbm(d * 4. + 5.), fbm(d * 4. + 29.), fbm(d * 4. + 53.)) - .5;
    vec3 off = d - normalize(vec3(-.1, 1., -.32)) + curl * .22;
    float isle = exp(-dot(off, off) / .035);
    float core = exp(-dot(off * vec3(1., 1., 2.4), off * vec3(1., 1., 2.4)) / .008);
    c += mix(vec3(.5, .68, 1.), vec3(1., .84, .7), core) * (isle * (.04 + .34 * smoothstep(.36, .7, fbm(d * 11. + curl * 3.))) + core * .22);
    // The grain of stars just below what an eye can part
    float grain = hash(floor(vec3(gl_FragCoord.xy, float(uFace) * 7. + 3.)));
    c *= .86 + .5 * grain * grain * grain;
    // Bright places roll off softly, or the middle would be one white patch
    c = c * .5 / (1. + .55 * dot(c, vec3(.33)));
    gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), exp(-dust));
  }
`;

let cube: THREE.WebGLCubeRenderTarget | null = null;
/** For any other shader that looks out: `sqrt` of the light in `rgb`, how much of it the dust lets through in `a` */
export const uSky: { value: THREE.CubeTexture | null } = { value: null };
/** Dots of the picture for every dot of a screen 900 high: a star is as wide in every picture, however fine that is */
export const uDot = { value: 1 };

/** Works out the clouds of the sky. Once per start, a few milliseconds of the graphics card */
export function bakeNightSky(renderer: THREE.WebGLRenderer): void {
  if (cube) return;
  cube = new THREE.WebGLCubeRenderTarget(FACE, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const mat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uFace: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: BAKE,
  });
  const quad = new FullScreenQuad(mat);
  const before = renderer.getRenderTarget();
  for (let face = 0; face < 6; face++) {
    // The small copies are made once, after the last side
    cube.texture.generateMipmaps = face === 5;
    mat.uniforms.uFace.value = face;
    renderer.setRenderTarget(cube, face);
    quad.render(renderer);
  }
  renderer.setRenderTarget(before);
  quad.dispose();
  mat.dispose();
  uSky.value = cube.texture;
}

/** From the red of an old star to the blue of a young one, linear */
const HEAT: Array<[number, number, number]> = [
  [1, 0.55, 0.3],
  [1, 0.76, 0.52],
  [1, 0.92, 0.82],
  [0.9, 0.95, 1],
  [0.68, 0.81, 1],
  [0.52, 0.69, 1],
];

let field: THREE.BufferGeometry | null = null;
function starField(): THREE.BufferGeometry {
  if (field) return field;
  const rnd = seededRandom(212);
  const at = new Float32Array(STARS * 3);
  const hue = new Float32Array(STARS * 3);
  const power = new Float32Array(STARS);
  const bell = (): number => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(rnd() * Math.PI * 2);
  for (let i = 0; i < STARS; i++) {
    const lon = (rnd() * 2 - 1) * Math.PI;
    const inBand = rnd() < 0.52;
    const lat = inBand ? bandAt(lon) + bell() * 0.13 : Math.asin(rnd() * 2 - 1);
    at.set([Math.sin(lon) * Math.cos(lat), Math.sin(lat), -Math.cos(lon) * Math.cos(lat)], i * 3);
    // As in a real sky: three times fainter, some four times as many
    power[i] = Math.min(60, 0.08 * Math.pow(1 - rnd(), -1 / 1.2));
    const heat = Math.min(4.999, Math.pow(rnd(), 0.75) * 5);
    const k = Math.floor(heat);
    for (let c = 0; c < 3; c++) hue[i * 3 + c] = THREE.MathUtils.lerp(HEAT[k][c], HEAT[k + 1][c], heat - k);
  }
  field = new THREE.BufferGeometry();
  field.setAttribute('position', new THREE.BufferAttribute(at, 3));
  field.setAttribute('aHue', new THREE.BufferAttribute(hue, 3));
  field.setAttribute('aPower', new THREE.BufferAttribute(power, 1));
  return field;
}

/** At infinity, whatever the camera does: only where it looks counts */
const AFAR = 'gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position, 1.)).xyww; gl_Position.z *= .999995;';

export interface NightSkyLook {
  /** Colour the clouds lean towards, and how far */
  tint: THREE.ColorRepresentation;
  lean?: number;
  /** Brightness of the clouds and of the stars. Default 1 */
  clouds?: number;
  stars?: number;
  /** Place in the order of drawing. After everything solid if that writes depth, before it if not */
  order?: number;
}

export class NightSky {
  readonly group = new THREE.Group();
  private readonly dome: THREE.ShaderMaterial;
  private readonly points: THREE.ShaderMaterial;
  private readonly shell = new THREE.SphereGeometry(1, 32, 20);

  constructor(look: NightSkyLook) {
    this.group.name = 'NightSky';
    this.dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uSky, uTint: { value: new THREE.Color(look.tint) }, uLean: { value: look.lean ?? 0.3 }, uGain: { value: look.clouds ?? 1 } },
      vertexShader: `varying vec3 vD; void main(){ vD = position; ${AFAR} }`,
      fragmentShader: `
        uniform samplerCube uSky; uniform vec3 uTint; uniform float uLean, uGain; varying vec3 vD;
        void main() {
          vec3 c = textureCube(uSky, vD).rgb;
          c *= c;
          float l = dot(c, vec3(.3, .5, .2));
          c = mix(c, uTint / max(.05, dot(uTint, vec3(.3, .5, .2))) * l, uLean * (1. - smoothstep(.1, .6, l)));
          gl_FragColor = vec4(c * uGain, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    // Added to the picture, but among the solid things: whatever is drawn after them covers them
    this.points = new THREE.ShaderMaterial({
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uSky, uTime: { value: 0 }, uDot, uGain: { value: look.stars ?? 1 } },
      vertexShader: `
        attribute vec3 aHue; attribute float aPower;
        uniform samplerCube uSky; uniform float uTime, uDot, uGain;
        varying vec3 vC; varying float vWide, vCore, vHalo;
        void main() {
          ${AFAR}
          float far = 1. - smoothstep(1.5, 8., aPower);
          vec4 sky = textureLod(uSky, position, 1.);
          float p = aPower * mix(1., sky.a, far * .9);
          p *= 1. + .16 * sin(uTime * (.5 + fract(aPower * 71.) * 1.6) + aPower * 900.);
          // Brighter than white is only a little wider, and has a glow round it
          float over = log2(1. + max(0., p - .7));
          vCore = (.92 + .2 * over) * uDot;
          vHalo = .1 * smoothstep(.4, 3.5, over);
          vWide = max(2., (4. + 2.6 * over) * uDot);
          gl_PointSize = vWide;
          vC = mix(aHue, aHue * aHue, .5 * smoothstep(0., 3., over));
          // Kept just under what the bloom picks up: it would draw a square round something this small
          const vec3 EYE = vec3(.2126, .7152, .0722);
          vC *= min(p * uGain, (.86 - dot(sky.rgb * sky.rgb, EYE)) / dot(vC, EYE));
        }`,
      fragmentShader: `
        varying vec3 vC; varying float vWide, vCore, vHalo;
        void main() {
          float r = length(gl_PointCoord - .5) * 2.;
          float dots = r * vWide * .5 / vCore;
          gl_FragColor = vec4(vC * (exp(-dots * dots) + vHalo * exp(-r * 3.4)) * (1. - smoothstep(.65, 1., r)), 1.);
        }`,
    });
    const order = look.order ?? -100;
    const sky = new THREE.Mesh(this.shell, this.dome);
    const stars = new THREE.Points(starField(), this.points);
    [sky, stars].forEach((o, i) => {
      o.frustumCulled = false;
      o.renderOrder = order + i;
      this.group.add(o);
    });
    stars.onBeforeRender = (renderer) => {
      const high = renderer.getRenderTarget()?.height ?? renderer.domElement.height;
      uDot.value = Math.max(0.8, high / 900);
    };
  }

  setTint(tint: THREE.ColorRepresentation): void {
    this.dome.uniforms.uTint.value.set(tint);
  }

  update(t: number): void {
    this.points.uniforms.uTime.value = t;
  }

  /** The clouds and the places of the stars are shared, and stay */
  dispose(): void {
    this.shell.dispose();
    this.dome.dispose();
    this.points.dispose();
  }
}
