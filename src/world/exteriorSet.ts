import * as THREE from 'three';
import { ArkShip } from './arkShip';
import { Biscuit } from './biscuit';
import { seededRandom } from './kit';

/** Pins the sky to the far plane round the camera: the play camera's range is far too short for real distances */
const SKY_POSITION = 'gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; gl_Position.z *= .999995;';

/**
 * The USV Aegis-IX seen from outside, drifting past a gas giant. A scene of its own, so it
 * costs nothing until a cinematic cuts to it.
 */
export class ExteriorSet {
  public readonly scene = new THREE.Scene();
  private readonly trash: Array<{ dispose(): void }> = [];
  private readonly ark = new ArkShip();
  private readonly planetUniforms = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.9, 0.3, -0.26).normalize() } };

  constructor(env: THREE.Texture | null) {
    this.scene.background = new THREE.Color(0x010204);
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.16;
    // The planet's own sun sits lower, which leaves it a crescent instead of a bright wall behind the ship.
    // Raking sun: it skims the near flank, so every curve and seam reads
    const sun = new THREE.DirectionalLight(0xfff1e2, 4.4);
    sun.position.set(0.62, 0.62, 0.24).setLength(420);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.normalBias = 0.35;
    sun.shadow.bias = -0.0004;
    const lens = sun.shadow.camera;
    lens.left = lens.bottom = -250;
    lens.right = lens.top = 250;
    lens.near = 80;
    lens.far = 760;
    // Blue light coming back up off the planet
    const bounce = new THREE.DirectionalLight(0x6f93b8, 0.6);
    bounce.position.set(-60, -200, 120);
    this.scene.add(sun, bounce, new THREE.AmbientLight(0x36424f, 0.45));
    this.buildSky();
    this.buildPlanet();
    this.scene.add(this.ark.group);
    this.trash.push(this.ark);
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
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const b = Math.pow(rnd(), 5) * 1.1 + 0.16;
      const warm = rnd();
      col.push(b * (0.8 + warm * 0.3), b * 0.92, b * (1.15 - warm * 0.35));
    }
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const dots = this.keep(
      new THREE.ShaderMaterial({
        vertexColors: true,
        depthWrite: false,
        vertexShader: `varying vec3 vC; void main(){ vC = color; ${SKY_POSITION} gl_PointSize = 2.6; }`,
        fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC * (1. - smoothstep(.12, .5, length(gl_PointCoord - .5))), 1.0); }',
      })
    );
    const stars = new THREE.Points(g, dots);

    const nebula = this.keep(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); ${SKY_POSITION} }`,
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
            gl_FragColor = vec4(c * .3,1.0);
          }`,
      })
    );
    const sky = new THREE.Mesh(this.keep(new THREE.SphereGeometry(1, 32, 20)), nebula);
    [sky, stars].forEach((o, i) => {
      o.frustumCulled = false;
      o.renderOrder = -10 + i;
      this.scene.add(o);
    });
  }

  private buildPlanet(): void {
    const surface = this.keep(
      new THREE.ShaderMaterial({
        uniforms: this.planetUniforms,
        depthWrite: false,
        vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vN = normalize(mat3(modelMatrix)*normal); vP = position; vec4 w = modelMatrix*vec4(position,1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = min(gl_Position.z, gl_Position.w * .99999); }',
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
            float rim = pow(1.0-clamp(dot(normalize(vN),normalize(vV)),0.0,1.0),3.0);
            vec3 o = col*col*day*1.25 + vec3(.25,.55,.85)*rim*smoothstep(-.3,.4,l)*1.3;
            gl_FragColor = vec4(o,1.0);
          }`,
      })
    );
    const planet = new THREE.Mesh(this.keep(new THREE.SphereGeometry(1500, 96, 64)), surface);
    planet.position.set(300, -1720, -1500);
    planet.rotation.z = 0.35;
    planet.renderOrder = -5;
    this.scene.add(planet);
  }

  /** The living ship under the keel, for the scenes of chapter two. Built when first asked for */
  public guest(): Biscuit {
    if (!this.biscuit) {
      const b = this.keep(new Biscuit());
      this.biscuit = b;
      this.scene.add(b.group);
      this.ark.group.updateWorldMatrix(true, true);
      // Hangs so that its arms just reach the keel, wherever that is
      const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 0, 600);
      const hull: THREE.Object3D[] = [];
      this.ark.group.traverse((o) => void ((o as THREE.Mesh).isMesh && hull.push(o)));
      let keel = 0;
      for (const [x, z] of [[-40, 12], [-15, -14], [5, 14], [20, -12]]) {
        ray.ray.origin.set(x, -300, z);
        keel += (ray.intersectObjects(hull, false)[0]?.point.y ?? -30) / 4;
      }
      this.berth.set(0, keel - 53, 0);
      b.group.position.copy(this.berth);
    }
    this.biscuit.group.visible = true;
    return this.biscuit;
  }

  /** Where it hangs while it holds on */
  public readonly berth = new THREE.Vector3();
  private biscuit: Biscuit | null = null;

  public hideGuest(): void {
    if (this.biscuit) this.biscuit.group.visible = false;
  }

  public update(t: number): void {
    this.biscuit?.update(t);
    this.planetUniforms.uTime.value = t;
    this.ark.update(t);
  }

  public dispose(): void {
    for (const x of this.trash) x.dispose();
  }
}
