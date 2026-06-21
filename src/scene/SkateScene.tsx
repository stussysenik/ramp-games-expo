/**
 * SkateScene.tsx — the skate world on react-three-fiber (Expo's r3f/native +
 * expo-gl), porting the Threlte scene 1:1: the shared 2.5D poster rig, the
 * cel-shaded half-pipe + skater, and the neon ghost-trail.
 *
 * THE PERFORMANCE SHAPE: all per-frame work lives in ONE `useFrame` in the root
 * component. It ticks the sim (`skate.update`) exactly once, then drives the
 * camera and mutates the skater/​trail through refs — never through React state.
 * So the 60fps animation does zero React work; React only re-renders when the
 * HUD (a sibling of the Canvas) gets a new discrete snapshot.
 */
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber/native';
import * as THREE from 'three';
import { skate } from '../lib/game/skateStore';
import { buildRampGeometry, LIP_X, LIP_Y, WIDTH } from '../lib/game/halfpipe';
import { RIG, damp, frameDt } from './rig';
import { toonGradient } from './toon';

const BASE = { y: 10.5, z: 43 };
const TRAIL_TINT = '#ff2d87';
const SKATER_TINT = '#ff3d8b';

function PosterStage() {
  return (
    <>
      <color attach="background" args={[RIG.sky]} />
      <fogExp2 attach="fog" args={[RIG.fog, 0.006]} />

      <ambientLight intensity={1.05} color="#ffffff" />
      <hemisphereLight intensity={0.9} color="#fff7e6" groundColor="#bcd0ff" />
      <directionalLight
        position={[12, 26, 16]}
        intensity={2.1}
        color="#fff4e0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-bias={-0.0004}
      />
      {/* skate's warm accent rim lights */}
      <pointLight position={[-16, 7, 9]} intensity={90} color="#ff3d8b" distance={60} />
      <pointLight position={[16, 7, 9]} intensity={80} color="#14e0e0" distance={60} />

      <mesh position={[0, -3.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#cfe0ff" roughness={1} />
      </mesh>
    </>
  );
}

function Ramp() {
  const grad = toonGradient();
  const rampGeo = useMemo(() => buildRampGeometry(), []);
  return (
    <>
      <mesh geometry={rampGeo} receiveShadow castShadow>
        <meshToonMaterial color="#eceadf" gradientMap={grad} />
      </mesh>

      {([
        [-1, '#ff3d8b'],
        [1, '#14e0e0'],
      ] as const).map(([side, color]) => (
        <mesh key={side} position={[side * LIP_X, LIP_Y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, WIDTH, 22]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} roughness={0.3} />
        </mesh>
      ))}

      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, WIDTH - 1]} />
        <meshToonMaterial color="#ffd400" gradientMap={grad} />
      </mesh>
      <mesh position={[0, 0.021, -WIDTH / 2 + 2.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10, 1.6]} />
        <meshToonMaterial color="#ff3d8b" gradientMap={grad} />
      </mesh>
      <mesh position={[0, 0.021, WIDTH / 2 - 2.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10, 1.6]} />
        <meshToonMaterial color="#14e0e0" gradientMap={grad} />
      </mesh>
    </>
  );
}

/** Imperative handles the root frame loop mutates each tick. */
export interface SkaterHandles {
  root: THREE.Group | null;
  slope: THREE.Group | null;
  face: THREE.Group | null;
  trick: THREE.Group | null;
  deckMat: THREE.MeshStandardMaterial | null;
  helmetMat: THREE.MeshStandardMaterial | null;
}

function Skater({ handles }: { handles: React.MutableRefObject<SkaterHandles> }) {
  const grad = toonGradient();
  const wheels: [number, number][] = [
    [-1.15, 0.34],
    [1.15, 0.34],
    [-1.15, -0.34],
    [1.15, -0.34],
  ];
  return (
    <group ref={(r) => (handles.current.root = r)}>
      <group ref={(r) => (handles.current.slope = r)}>
        <group ref={(r) => (handles.current.face = r)}>
          <group ref={(r) => (handles.current.trick = r)}>
            {/* skateboard */}
            <mesh position={[0, 0.32, 0]} castShadow>
              <boxGeometry args={[3.2, 0.16, 0.92]} />
              <meshToonMaterial color="#1b1b22" gradientMap={grad} />
            </mesh>
            <mesh position={[0, 0.41, 0]}>
              <boxGeometry args={[3.0, 0.03, 0.74]} />
              <meshStandardMaterial
                ref={(r) => (handles.current.deckMat = r)}
                color={SKATER_TINT}
                emissive={SKATER_TINT}
                emissiveIntensity={0.8}
                roughness={0.5}
              />
            </mesh>
            {wheels.map(([wx, wz]) => (
              <mesh key={`${wx}:${wz}`} position={[wx, 0.12, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.2, 0.2, 0.16, 14]} />
                <meshToonMaterial color="#ffd400" gradientMap={grad} />
              </mesh>
            ))}

            {/* legs */}
            <mesh position={[-0.7, 0.95, 0.22]} rotation={[0, 0, 0.25]} castShadow>
              <boxGeometry args={[0.34, 1.1, 0.34]} />
              <meshToonMaterial color="#14b8b8" gradientMap={grad} />
            </mesh>
            <mesh position={[0.75, 0.95, -0.22]} rotation={[0, 0, -0.2]} castShadow>
              <boxGeometry args={[0.34, 1.1, 0.34]} />
              <meshToonMaterial color="#14b8b8" gradientMap={grad} />
            </mesh>
            {/* torso */}
            <mesh position={[0.05, 1.85, 0]} rotation={[0, 0, 0.06]} castShadow>
              <boxGeometry args={[0.95, 1.15, 0.66]} />
              <meshToonMaterial color="#ff7a1a" gradientMap={grad} />
            </mesh>
            {/* arms */}
            <mesh position={[-0.75, 1.95, 0.35]} rotation={[0.3, 0, 0.9]} castShadow>
              <boxGeometry args={[0.26, 1.0, 0.26]} />
              <meshToonMaterial color="#ff7a1a" gradientMap={grad} />
            </mesh>
            <mesh position={[0.85, 1.95, -0.35]} rotation={[-0.3, 0, -0.9]} castShadow>
              <boxGeometry args={[0.26, 1.0, 0.26]} />
              <meshToonMaterial color="#ff7a1a" gradientMap={grad} />
            </mesh>
            {/* head */}
            <mesh position={[0.1, 2.7, 0]} castShadow>
              <sphereGeometry args={[0.38, 18, 18]} />
              <meshToonMaterial color="#f0c9a0" gradientMap={grad} />
            </mesh>
            {/* helmet (lit by the active trick color) */}
            <mesh position={[0.1, 2.82, 0]} castShadow>
              <sphereGeometry args={[0.46, 18, 18, 0, Math.PI * 2, 0, Math.PI / 1.7]} />
              <meshStandardMaterial
                ref={(r) => (handles.current.helmetMat = r)}
                color={SKATER_TINT}
                emissive={SKATER_TINT}
                emissiveIntensity={0.4}
                roughness={0.4}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

function GhostTrail({ refs }: { refs: React.MutableRefObject<{ core: THREE.Mesh | null; glow: THREE.Mesh | null }> }) {
  return (
    <>
      <mesh ref={(r) => (refs.current.glow = r)} frustumCulled={false}>
        <tubeGeometry />
        <meshBasicMaterial color={TRAIL_TINT} transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <mesh ref={(r) => (refs.current.core = r)} frustumCulled={false}>
        <tubeGeometry />
        <meshBasicMaterial color={TRAIL_TINT} transparent opacity={0.95} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}

export default function SkateScene() {
  const skater = useRef<SkaterHandles>({
    root: null, slope: null, face: null, trick: null, deckMat: null, helmetMat: null,
  });
  const trail = useRef<{ core: THREE.Mesh | null; glow: THREE.Mesh | null }>({ core: null, glow: null });

  // Persisted camera-rig scratch vectors + the reusable trail curve.
  const camPos = useRef(new THREE.Vector3(0, BASE.y, BASE.z));
  const look = useRef(new THREE.Vector3(0, 5, 0));
  const desired = useRef(new THREE.Vector3());
  const curve = useRef(new THREE.CatmullRomCurve3([new THREE.Vector3()], false, 'catmullrom', 0.5));
  const tintColor = useRef(new THREE.Color());

  useFrame((state, delta) => {
    // 1) tick the sim exactly once
    skate.update(delta);
    const dt = frameDt(delta);
    const pose = skate.pose;

    // 2) camera — calm hold on the 2.5D lens, slight drift toward the skater
    const cam = state.camera as THREE.PerspectiveCamera;
    desired.current.set(pose.x * 0.16, BASE.y + pose.y * 0.12, BASE.z);
    damp(camPos.current, desired.current, 3.0, dt);
    cam.position.copy(camPos.current);
    look.current.set(pose.x * 0.14, 5.2 + pose.y * 0.16, 0);
    cam.lookAt(look.current);

    const targetFov = RIG.fov + (pose.airing ? 1.0 : 0) + skate.slowmo * 1.0;
    cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-4 * dt));

    const sh = skate.shake;
    if (sh > 0.001) {
      const k = sh * sh;
      const rt = skate.realClock;
      cam.rotation.z += Math.sin(rt * 60) * k * 0.018;
      cam.rotation.x += Math.sin(rt * 52 + 1.7) * k * 0.014;
    }
    cam.updateProjectionMatrix();

    // 3) skater — mutate the nested groups from pose (no React)
    const s = skater.current;
    if (s.root && s.slope && s.face && s.trick) {
      s.root.position.set(pose.x, pose.y, pose.z);
      s.root.scale.set(1, pose.squash, 1);
      s.slope.rotation.set(0, 0, pose.slope);
      s.face.rotation.set(0, pose.facing > 0 ? 0 : Math.PI, 0);
      s.trick.rotation.set(pose.roll, pose.yaw + pose.shuv, 0);
    }
    const tint = skate.activeTrick?.color ?? SKATER_TINT;
    tintColor.current.set(tint);
    s.deckMat?.color.set(tintColor.current);
    s.deckMat?.emissive.set(tintColor.current);
    s.helmetMat?.color.set(tintColor.current);
    s.helmetMat?.emissive.set(tintColor.current);

    // 4) ghost trail — rebuild a smooth tube through the recent board positions
    rebuildTrail(trail.current.core, 0.2, curve.current);
    rebuildTrail(trail.current.glow, 0.6, curve.current);
    const trailTint = skate.activeTrick?.color ?? TRAIL_TINT;
    setTrailColor(trail.current.core, trailTint);
    setTrailColor(trail.current.glow, trailTint);
  });

  return (
    <>
      <PosterStage />
      <Ramp />
      <Skater handles={skater} />
      <GhostTrail refs={trail} />
    </>
  );
}

function rebuildTrail(mesh: THREE.Mesh | null, radius: number, curve: THREE.CatmullRomCurve3) {
  if (!mesh) return;
  const pts = skate.orderedTrail();
  const distinct: THREE.Vector3[] = [];
  for (const p of pts) {
    const last = distinct[distinct.length - 1];
    if (!last || last.distanceToSquared(p) > 1e-4) distinct.push(p);
  }
  if (distinct.length < 4) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  curve.points = distinct;
  const next = new THREE.TubeGeometry(curve, distinct.length * 2, radius, 8, false);
  mesh.geometry.dispose();
  mesh.geometry = next;
}

function setTrailColor(mesh: THREE.Mesh | null, hex: string) {
  if (!mesh) return;
  ((mesh.material as THREE.MeshBasicMaterial).color as THREE.Color).set(hex);
}
