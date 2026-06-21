/**
 * toon.ts — a tiny cel-shading gradient for the Jet Set Radio poster look.
 *
 * MeshToonMaterial quantizes lighting through a `gradientMap` — a 1D texture of
 * a few brightness steps — giving a flat, poster-paint, early-'90s graphic look
 * instead of smooth PBR shading. (Ported verbatim; pure three.)
 */
import * as THREE from 'three';

let cached: THREE.DataTexture | null = null;

export function toonGradient(): THREE.DataTexture {
  if (cached) return cached;
  const steps = new Uint8Array([90, 160, 215, 255]);
  const tex = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cached = tex;
  return tex;
}
