import * as THREE from 'three';

/**
 * What the halls are drawn into: light far brighter than white with four samples to a dot, in four bytes each. Eight
 * bytes would only store finer steps than the grain of the film leaves of them, and cost 0.4 ms a picture to move.
 * Shaders are made ready for one format: whatever warms them up has to draw into a target like this.
 */
export function sceneTarget(size: number, depth?: THREE.DepthTexture): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(size, size, {
    type: THREE.HalfFloatType,
    format: THREE.RGBFormat,
    internalFormat: 'R11F_G11F_B10F',
    samples: 4,
    ...(depth && { depthTexture: depth }),
  });
}
