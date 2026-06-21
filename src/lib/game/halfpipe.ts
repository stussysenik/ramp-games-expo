/**
 * halfpipe.ts — the geometry of the ramp, expressed twice (ported verbatim from
 * the web arcade; pure math + three, so it runs unchanged on react-three-fiber):
 *
 *   1. `surfacePoint(p)` — analytic riding surface used to place the skater,
 *      camera and trail. Pure math, no three.
 *   2. `buildRampGeometry()` — a three BufferGeometry for the visible ramp.
 *
 * Cross-section lives in the X (left↔right) / Y (up) plane and is extruded
 * along Z (the width you skate across): a flat bottom of half-width FLAT_HALF,
 * then a quarter-circle transition of radius R up to a vertical lip.
 */

import * as THREE from 'three';

export const R = 7; //          transition (quarter-pipe) radius
export const FLAT_HALF = 6; //  half-width of the flat bottom
export const WIDTH = 20; //     how deep the ramp is along Z
export const LIP_X = FLAT_HALF + R; //   x of the coping (top of each wall)
export const LIP_Y = R; //               height of the coping

/** Total arc length from center bottom out to one lip (flat + quarter arc). */
const HALF_ARC = FLAT_HALF + (R * Math.PI) / 2;

export interface SurfaceSample {
  x: number; //     horizontal position
  y: number; //     height on the surface
  slope: number; // surface tangent angle (rad); 0 flat, ±π/2 at the lips
}

/**
 * Map a normalized ride parameter `p` ∈ [-1, 1] to a point on the surface.
 * p = 0 is the center of the flat; p = ±1 are the left/right coping lips.
 */
export function surfacePoint(p: number): SurfaceSample {
  const arc = p * HALF_ARC;
  const sign = Math.sign(arc) || 1;
  const a = Math.abs(arc);

  if (a <= FLAT_HALF) {
    return { x: arc, y: 0, slope: 0 };
  }
  const ang = (a - FLAT_HALF) / R;
  return {
    x: sign * (FLAT_HALF + R * Math.sin(ang)),
    y: R * (1 - Math.cos(ang)),
    slope: sign * ang,
  };
}

/**
 * Build the solid ramp mesh by tracing the U surface as the top edge of a
 * closed 2D shape, then extruding it along Z.
 */
export function buildRampGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const deck = 1.4; //  flat platform width past each lip
  const floor = -3; //  how far the solid block drops below the bottom

  const N = 60;
  for (let i = 0; i <= N; i++) {
    const p = -1 + (2 * i) / N;
    const s = surfacePoint(p);
    if (i === 0) shape.moveTo(s.x, s.y);
    else shape.lineTo(s.x, s.y);
  }
  shape.lineTo(LIP_X + deck, LIP_Y);
  shape.lineTo(LIP_X + deck, floor);
  shape.lineTo(-(LIP_X + deck), floor);
  shape.lineTo(-(LIP_X + deck), LIP_Y);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: WIDTH,
    bevelEnabled: false,
    curveSegments: 24,
  });
  geo.translate(0, 0, -WIDTH / 2);
  geo.computeVertexNormals();
  return geo;
}
