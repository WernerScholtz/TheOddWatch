import type * as THREE from 'three';

/** Height of what is drawn into right now, in dots. Not always that of the screen, see `Relief`. */
export function pictureHeight(renderer: THREE.WebGLRenderer): number {
  return renderer.getRenderTarget()?.height ?? renderer.domElement.height;
}
