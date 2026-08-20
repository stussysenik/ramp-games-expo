/**
 * HoopsScene.tsx — the basketball world on react-three-fiber (Expo r3f/native +
 * expo-gl), in the arcade's shared 2.5D poster look (same rig, fog, cel-shaded
 * toon materials and warm rim lights as the skate cabinet, so they read as
 * siblings).
 *
 * THE PERFORMANCE SHAPE matches the rest of the arcade: every per-frame job
 * lives in ONE `useFrame`. It ticks the sim once (`hoops.update`), then drives
 * the ball, the drifting hoop and the camera through refs — never React state.
 * The HUD (a sibling of the Canvas) re-renders only on discrete snapshots.
 */
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber/native';
import * as THREE from 'three';
import { hoops, HOOP_GEOM } from '../lib/game/hoopsStore';
import { RIG, damp, frameDt } from './rig';
import { toonGradient } from './toon';

const BALL_TINT = '#f58426';
const CAM_BASE = new THREE.Vector3(0, 6.5, 30);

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
      <pointLight position={[-16, 9, 12]} intensity={80} color="#f58426" distance={70} />
      <pointLight position={[16, 9, 12]} intensity={70} color="#1d8fe1" distance={70} />

      {/* court floor */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#cfe0ff" roughness={1} />
      </mesh>
      {/* warm hardwood lane under the hoop */}
      <mesh position={[0, 0.0, HOOP_GEOM.HOOP_Z + 6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 28]} />
        <meshToonMaterial color="#ffcf8a" gradientMap={toonGradient()} />
      </mesh>
    </>
  );
}

/** The backboard + rim + net, moved laterally each frame by the drift. */
function Hoop({ group }: { group: React.MutableRefObject<THREE.Group | null> }) {
  const grad = toonGradient();
  return (
    <group ref={(r) => (group.current = r)} position={[0, 0, HOOP_GEOM.HOOP_Z]}>
      {/* pole */}
      <mesh position={[0, 6, -2.2]} castShadow>
        <cylinderGeometry args={[0.35, 0.35, 12, 16]} />
        <meshToonMaterial color="#3a3a44" gradientMap={grad} />
      </mesh>
      {/* backboard */}
      <mesh position={[0, 11, -1.1]} castShadow>
        <boxGeometry args={[7, 4.2, 0.3]} />
        <meshToonMaterial color="#fffdf7" gradientMap={grad} />
      </mesh>
      <mesh position={[0, 10.4, -0.92]}>
        <boxGeometry args={[2.6, 2.0, 0.06]} />
        <meshStandardMaterial color="#f58426" emissive="#f58426" emissiveIntensity={0.5} />
      </mesh>
      {/* rim */}
      <mesh position={[0, HOOP_GEOM.HOOP_Y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[1.6, 0.16, 12, 28]} />
        <meshStandardMaterial color="#ff5a1f" emissive="#ff5a1f" emissiveIntensity={1.3} roughness={0.3} />
      </mesh>
      {/* net — a short open cone in wireframe */}
      <mesh position={[0, HOOP_GEOM.HOOP_Y - 1.0, 0]}>
        <cylinderGeometry args={[1.5, 0.7, 2.0, 14, 1, true]} />
        <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

function Ball({ mesh }: { mesh: React.MutableRefObject<THREE.Mesh | null> }) {
  const grad = toonGradient();
  return (
    <mesh ref={(r) => (mesh.current = r)} position={[0, 2.2, 18]} castShadow>
      <sphereGeometry args={[0.92, 24, 24]} />
      <meshToonMaterial color={BALL_TINT} gradientMap={grad} />
    </mesh>
  );
}

export default function HoopsScene() {
  const ball = useRef<THREE.Mesh | null>(null);
  const hoopGroup = useRef<THREE.Group | null>(null);
  const camPos = useRef(CAM_BASE.clone());
  const look = useRef(new THREE.Vector3(0, 7, HOOP_GEOM.HOOP_Z));
  const desired = useRef(new THREE.Vector3());

  useFrame((state, delta) => {
    hoops.update(delta);
    const dt = frameDt(delta);
    const pose = hoops.pose;

    const cam = state.camera as THREE.PerspectiveCamera;
    desired.current.set(hoops.hoopX * 0.18, CAM_BASE.y, CAM_BASE.z);
    damp(camPos.current, desired.current, 3.0, dt);
    cam.position.copy(camPos.current);
    look.current.set(hoops.hoopX * 0.4, 7, HOOP_GEOM.HOOP_Z);
    cam.lookAt(look.current);

    const targetFov = RIG.fov + hoops.slowmo * 2.0;
    cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-4 * dt));

    const sh = hoops.shake;
    if (sh > 0.001) {
      const k = sh * sh;
      const rt = hoops.realClock;
      cam.rotation.z += Math.sin(rt * 60) * k * 0.016;
      cam.rotation.x += Math.sin(rt * 52 + 1.7) * k * 0.012;
    }
    cam.updateProjectionMatrix();

    if (ball.current) {
      ball.current.position.set(pose.x, pose.y, pose.z);
      ball.current.rotation.x = pose.spin;
      ball.current.rotation.z = pose.spin * 0.5;
    }
    if (hoopGroup.current) hoopGroup.current.position.x = hoops.hoopX;
  });

  return (
    <>
      <PosterStage />
      <Hoop group={hoopGroup} />
      <Ball mesh={ball} />
    </>
  );
}
