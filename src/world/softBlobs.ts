import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const dq = new THREE.Quaternion();
const m4 = new THREE.Matrix4();
const at = new THREE.Vector3();
const size = new THREE.Vector3();

/** Soft smudges under small things, so that they stand on the deck and do not hover over it */
export class SoftBlobs {
  readonly mesh: THREE.InstancedMesh;
  private readonly fade: THREE.InstancedBufferAttribute;
  private n = 0;

  constructor(max: number) {
    const quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, max)), 1);
    quad.setAttribute('aFade', this.fade);
    this.mesh = new THREE.InstancedMesh(quad, material(), Math.max(1, max));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  begin(): void {
    this.n = 0;
  }

  /** On a deck that slopes along `normal`; `dark` is 0 to 1 */
  add(x: number, y: number, z: number, normal: THREE.Vector3, r: number, dark: number): void {
    dq.setFromUnitVectors(UP, normal);
    m4.compose(at.set(x, y + 0.012, z), dq, size.set(r, 1, r));
    this.mesh.setMatrixAt(this.n, m4);
    this.fade.setX(this.n++, dark);
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.fade.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

function material(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      attribute float aFade;
      varying vec2 vAt;
      varying float vFade;
      void main() {
        vAt = position.xz;
        vFade = aFade;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying float vFade;
      void main() {
        float k = 1.0 - smoothstep( 0.25, 1.0, length( vAt ) );
        gl_FragColor = vec4( 0.0, 0.0, 0.0, k * k * vFade );
      }`,
  });
}
