/**
 * theme.ts — the design tokens, ported from the web arcade's app.css.
 *
 * One palette, one type scale, one spacing rhythm — "poster-paint": matte
 * brights, crisp ink edges, hard offset shadows, restrained. Ramp lime is the
 * hero accent (the energy); pink is combo heat. Mobile-first.
 */
export const C = {
  ink: '#14131a',
  inkSoft: 'rgba(20, 19, 26, 0.62)',
  paper: '#fffdf7',
  glass: 'rgba(255, 253, 247, 0.88)',
  glassInk: 'rgba(20, 19, 26, 0.72)',
  lime: '#d6fb51',
  limeDeep: '#b6e02a',
  pink: '#ff2d87',
  line: 'rgba(20, 19, 26, 0.12)',
  sky: '#dfeaff',
  // trick heat ladder (mirrors tricks.ts)
  blue: '#1d8fe1',
  orange: '#f58426',
  flame: '#ff5a1f',
} as const;

export const S = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32 } as const;
export const R = { r2: 11, r3: 14, r4: 20, pill: 999 } as const;

// Type: weight carries hierarchy (survives the black-and-white test).
export const FW = {
  display: '800' as const,
  bold: '700' as const,
  med: '500' as const,
};

export const TRACK_WIDE = 2; // letterSpacing for small tracked caps
