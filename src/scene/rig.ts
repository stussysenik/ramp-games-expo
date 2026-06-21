/**
 * rig.ts — the arcade's shared 2.5D camera language (ported verbatim).
 *
 * Both games render through one shallow, locked, low-FOV framing so they read
 * as siblings. A low field of view flattens perspective convergence: depth
 * becomes stacked parallax (a poster diorama you look across) rather than a deep
 * hall you look into. That flattened, legible depth is what "2.5D" means here.
 */
import * as THREE from 'three';

export const RIG = {
  fov: 34,
  sky: '#dfeaff',
  fog: '#e7f0ff',
} as const;

/** Critically-damped smoothing toward a moving target (frame-rate independent). */
export function damp(current: THREE.Vector3, goal: THREE.Vector3, lambda: number, dt: number) {
  current.lerp(goal, 1 - Math.exp(-lambda * dt));
}

/** Clamp a raw frame delta so a stutter can't teleport the sim/camera. */
export function frameDt(delta: number): number {
  return Math.min(delta, 1 / 20);
}
