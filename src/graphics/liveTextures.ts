import type * as THREE from 'three';

/**
 * Pictures that are drawn anew during play, such as the face of Patch. They have to reach the graphics card before a
 * frame is begun: an upload in the middle makes the card put the half finished picture away and fetch it back, which
 * takes over a millisecond.
 */
const live = new Set<THREE.Texture>();

export function keepLive<T extends THREE.Texture>(texture: T): T {
  live.add(texture);
  texture.addEventListener('dispose', () => live.delete(texture));
  return texture;
}

/** Sends on whatever changed since the last frame */
export function uploadLive(renderer: THREE.WebGLRenderer): void {
  for (const texture of live) renderer.initTexture(texture);
}
