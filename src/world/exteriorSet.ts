import * as THREE from 'three';
import { giveShadowMap } from '../graphics/sectorLight';
import { ArkShip } from './arkShip';
import { Biscuit } from './biscuit';
import { NightSky } from './nightSky';

/**
 * The USV Aegis-IX seen from outside, drifting past a gas giant. A scene of its own, so it
 * costs nothing until a cinematic cuts to it.
 */
export class ExteriorSet {
  public readonly scene = new THREE.Scene();
  /** Throws the shadows out here */
  public readonly sun: THREE.DirectionalLight;
  private readonly trash: Array<{ dispose(): void }> = [];
  private readonly ark = new ArkShip();
  private sky!: NightSky;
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
    this.sun = sun;
    sun.shadow.normalBias = 0.35;
    sun.shadow.bias = -0.0004;
    const lens = sun.shadow.camera;
    lens.left = lens.bottom = -250;
    lens.right = lens.top = 250;
    lens.near = 80;
    lens.far = 760;
    giveShadowMap(sun, 4096);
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
    this.sky = this.keep(new NightSky({ tint: 0x6f8cb8, lean: 0.15, clouds: 0.72, order: -10 }));
    // The films and the title look past the ship to the north-west, a little down: that is where the band is brightest
    this.sky.group.rotation.set(-0.12, 0.7, 0, 'YXZ');
    this.scene.add(this.sky.group);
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
    this.sky.update(t);
  }

  public dispose(): void {
    for (const x of this.trash) x.dispose();
  }
}
