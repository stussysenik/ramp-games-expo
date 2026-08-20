/**
 * PingScene.tsx — the table-tennis world on react-three-fiber (Expo r3f/native +
 * expo-gl), in the arcade's shared 2.5D poster look (same rig, fog, cel-shaded
 * toon materials and warm rim lights as the other cabinets).
 *
 * THE PERFORMANCE SHAPE matches the rest of the arcade: one `useFrame` ticks
 * the sim (`ping.update`) and then drives the ball, both paddles and the camera
 * through refs — the HUD re-renders only on discrete snapshots.
 */
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber/native';
import * as THREE from 'three';
import { ping, PING_GEOM } from '../lib/game/pingStore';
import { RIG, damp, frameDt } from './rig';
import { toonGradient } from './toon';

const BALL_TINT = '#fffdf7';
const CAM_BASE = new THREE.Vector3(0, 13, 23);

function PosterStage() {
  return (
    <>
      <color attach="background" args={[RIG.sky]} />
      <fogExp2 attach="fog" args={[RIG.fog, 0.006]} />
      <ambientLight intensity={1.05} color="#ffffff" />
      <hemisphereLight intensity={0.9} color="#fff7e6" groundColor="#bcd0ff" />
      <directionalLight
        position={[10, 28, 14]}
        intensity={2.1}
        color="#fff4e0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0004}
      />
      <pointLight position={[-14, 8, 6]} intensity={70} color="#ff2d87" distance={60} />
      <pointLight position={[14, 8, 6]} intensity={70} color="#1d8fe1" distance={60} />
      <mesh position={[0, -2.5, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#cfe0ff" roughness={1} />
      </mesh>
    </>
  );
}

function Table() {
  const grad = toonGradient();
  const { TABLE_HALF, PLAYER_Z, AI_Z } = PING_GEOM;
  const len = PLAYER_Z - AI_Z + 4;
  return (
    <>
      {/* table top */}
      <mesh position={[0, 0, 0]} receiveShadow castShadow>
        <boxGeometry args={[TABLE_HALF * 2 + 1.5, 0.6, len]} />
        <meshToonMaterial color="#1d6fb8" gradientMap={grad} />
      </mesh>
      {/* center + edge lines */}
      <mesh position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.18, len]} />
        <meshBasicMaterial color="#fffdf7" />
      </mesh>
      <mesh position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[TABLE_HALF * 2 + 1.5, 0.18]} />
        <meshBasicMaterial color="#fffdf7" />
      </mesh>
      {/* net */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <boxGeometry args={[TABLE_HALF * 2 + 1.5, 1.2, 0.12]} />
        <meshBasicMaterial color="#fffdf7" transparent opacity={0.55} />
      </mesh>
    </>
  );
}

function Paddle({ refObj, color }: { refObj: React.MutableRefObject<THREE.Group | null>; color: string }) {
  const grad = toonGradient();
  return (
    <group ref={(r) => (refObj.current = r)}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[1.5, 1.5, 0.3, 24]} />
        <meshToonMaterial color={color} gradientMap={grad} />
      </mesh>
      <mesh position={[0, -1.9, 0]} castShadow>
        <boxGeometry args={[0.5, 1.4, 0.3]} />
        <meshToonMaterial color="#3a2a1a" gradientMap={grad} />
      </mesh>
    </group>
  );
}

function Ball({ mesh }: { mesh: React.MutableRefObject<THREE.Mesh | null> }) {
  return (
    <mesh ref={(r) => (mesh.current = r)} castShadow>
      <sphereGeometry args={[0.5, 18, 18]} />
      <meshToonMaterial color={BALL_TINT} gradientMap={toonGradient()} />
    </mesh>
  );
}

export default function PingScene() {
  const ball = useRef<THREE.Mesh | null>(null);
  const player = useRef<THREE.Group | null>(null);
  const ai = useRef<THREE.Group | null>(null);
  const camPos = useRef(CAM_BASE.clone());
  const look = useRef(new THREE.Vector3(0, 1, 0));
  const desired = useRef(new THREE.Vector3());

  useFrame((state, delta) => {
    ping.update(delta);
    const dt = frameDt(delta);
    const pose = ping.pose;

    const cam = state.camera as THREE.PerspectiveCamera;
    desired.current.set(pose.x * 0.1, CAM_BASE.y, CAM_BASE.z);
    damp(camPos.current, desired.current, 3.0, dt);
    cam.position.copy(camPos.current);
    look.current.set(pose.x * 0.08, 1.2, -1);
    cam.lookAt(look.current);

    const targetFov = RIG.fov + ping.slowmo * 1.4;
    cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-4 * dt));

    const sh = ping.shake;
    if (sh > 0.001) {
      const k = sh * sh;
      const rt = ping.realClock;
      cam.rotation.z += Math.sin(rt * 60) * k * 0.014;
      cam.rotation.x += Math.sin(rt * 52 + 1.7) * k * 0.011;
    }
    cam.updateProjectionMatrix();

    if (ball.current) ball.current.position.set(pose.x, pose.y, pose.z);
    if (player.current) player.current.position.set(pose.playerX, 2.2, PING_GEOM.PLAYER_Z);
    if (ai.current) ai.current.position.set(pose.aiX, 2.2, PING_GEOM.AI_Z);
  });

  return (
    <>
      <PosterStage />
      <Table />
      <Paddle refObj={player} color="#ff2d87" />
      <Paddle refObj={ai} color="#1d8fe1" />
      <Ball mesh={ball} />
    </>
  );
}
