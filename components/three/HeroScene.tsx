'use client';

import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Lightformer, Sparkles } from '@react-three/drei';
import type { Group, Mesh } from 'three';

/** Yörüngedeki küçük düğümler. */
function OrbitNodes() {
  const group = useRef<Group>(null);
  useFrame((state) => {
    if (group.current) group.current.rotation.y = state.clock.elapsedTime * 0.35;
  });

  const nodes: Array<[number, number, number, string, number]> = [
    [2.4, 0.35, 0, '#37d5ff', 0.1],
    [-1.6, 1.15, 1.4, '#8b7bff', 0.08],
    [0.9, -1.05, 2.3, '#ff3d8b', 0.075],
    [-2.2, -0.5, -1.2, '#9ef01a', 0.065],
    [1.5, 1.6, -1.6, '#ffc247', 0.07],
  ];

  return (
    <group ref={group}>
      {nodes.map(([x, y, z, color, size], index) => (
        <mesh key={index} position={[x, y, z]}>
          <icosahedronGeometry args={[size, 0]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.85} roughness={0.25} metalness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/** Bilgi çekirdeği: metalik gövde + tel kafes kabuk + iki halka. */
function Core() {
  const core = useRef<Group>(null);
  const shell = useRef<Mesh>(null);
  const ringA = useRef<Mesh>(null);
  const ringB = useRef<Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (core.current) core.current.rotation.y += delta * 0.16;
    if (shell.current) {
      shell.current.rotation.y -= delta * 0.24;
      shell.current.rotation.x += delta * 0.06;
    }
    if (ringA.current) ringA.current.rotation.z = t * 0.45;
    if (ringB.current) ringB.current.rotation.z = -t * 0.3;
  });

  return (
    <group ref={core}>
      <mesh castShadow>
        <icosahedronGeometry args={[1.02, 1]} />
        <meshStandardMaterial
          color="#16456f"
          emissive="#0b6f9e"
          emissiveIntensity={0.55}
          metalness={0.55}
          roughness={0.28}
          envMapIntensity={1.4}
          flatShading
        />
      </mesh>

      {/* İç ışık çekirdeği: yüzeylerin arasından sızar */}
      <mesh scale={0.72}>
        <icosahedronGeometry args={[1.02, 1]} />
        <meshBasicMaterial color="#7fe6ff" transparent opacity={0.22} />
      </mesh>

      <mesh ref={shell} scale={1.5}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color="#5ee5ff" wireframe transparent opacity={0.16} />
      </mesh>

      <mesh ref={ringA} rotation={[Math.PI / 2.1, 0, 0]}>
        <torusGeometry args={[1.78, 0.016, 8, 128]} />
        <meshStandardMaterial color="#9fefff" emissive="#37d5ff" emissiveIntensity={2.6} toneMapped={false} />
      </mesh>

      <mesh ref={ringB} rotation={[Math.PI / 1.6, 0.5, 0]}>
        <torusGeometry args={[2.05, 0.012, 8, 128]} />
        <meshStandardMaterial color="#c9c2ff" emissive="#8b7bff" emissiveIntensity={2.2} toneMapped={false} />
      </mesh>

      <pointLight position={[0, 0, 0]} intensity={6} color="#37d5ff" distance={6} />
    </group>
  );
}

/** Sahne zemini: metal disk + ızgara + ışık halkası. */
function Stage() {
  return (
    <group position={[0, -1.85, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[7.5, 64]} />
        <meshStandardMaterial color="#070b18" roughness={0.4} metalness={0.55} />
      </mesh>
      <gridHelper args={[15, 30, '#123049', '#0b1a2c']} position={[0, 0.01, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[1.55, 1.68, 96]} />
        <meshBasicMaterial color="#37d5ff" transparent opacity={0.5} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[2.9, 3.0, 96]} />
        <meshBasicMaterial color="#8b7bff" transparent opacity={0.22} />
      </mesh>
    </group>
  );
}

export function HeroScene() {
  return (
    <div className="relative h-[300px] w-full sm:h-[380px] lg:h-[460px]">
      <Canvas
        camera={{ position: [0, 1.4, 6.6], fov: 42 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#05070f']} />
        <fog attach="fog" args={['#05070f', 9, 22]} />

        <ambientLight intensity={0.42} />
        <directionalLight position={[5, 8, 4]} intensity={1.5} color="#eaf4ff" />
        <spotLight position={[0, 7, 2]} angle={0.5} penumbra={0.9} intensity={45} color="#5ee5ff" distance={22} />
        <pointLight position={[-5, 1, 2]} intensity={22} color="#8b7bff" distance={16} />

        <Float speed={1.1} rotationIntensity={0.15} floatIntensity={0.55}>
          <Core />
        </Float>
        <OrbitNodes />
        <Stage />
        <Sparkles count={70} scale={[13, 6, 13]} size={2.2} speed={0.32} color="#9fd8ff" opacity={0.55} />

        {/* Prosedürel ortam haritası: metalik yüzeyler bu ışığı yansıtır. */}
        <Environment resolution={128} frames={1}>
          <Lightformer intensity={2.4} color="#ffffff" position={[0, 6, 2]} rotation={[-Math.PI / 3, 0, 0]} scale={[8, 8, 1]} />
          <Lightformer intensity={2.2} color="#37d5ff" position={[-6, 1, 2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 4, 1]} />
          <Lightformer intensity={2} color="#8b7bff" position={[6, 0, 2]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 4, 1]} />
          <Lightformer intensity={1.2} color="#ff3d8b" position={[0, -3, 3]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 3, 1]} />
        </Environment>
      </Canvas>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_60%,transparent_35%,rgba(5,7,15,0.85)_100%)]" />
    </div>
  );
}
