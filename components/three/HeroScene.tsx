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
    [2.4, 0.35, 0, '#ffc800', 0.1],
    [-1.6, 1.15, 1.4, '#1fc8d8', 0.08],
    [0.9, -1.05, 2.3, '#ff3b5c', 0.075],
    [-2.2, -0.5, -1.2, '#7ed321', 0.065],
    [1.5, 1.6, -1.6, '#ffe98a', 0.07],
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

/** Bilgi çekirdeği: kırmızı metalik gövde + altın tel kafes kabuk + altın ve turkuaz halkalar. */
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
          color="#8f0e1f"
          emissive="#ffc800"
          emissiveIntensity={0.4}
          metalness={0.5}
          roughness={0.3}
          envMapIntensity={1.4}
          flatShading
        />
      </mesh>

      {/* İç ışık çekirdeği: yüzeylerin arasından sızar */}
      <mesh scale={0.72}>
        <icosahedronGeometry args={[1.02, 1]} />
        <meshBasicMaterial color="#ffe066" transparent opacity={0.24} />
      </mesh>

      <mesh ref={shell} scale={1.5}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color="#ffd94d" wireframe transparent opacity={0.16} />
      </mesh>

      <mesh ref={ringA} rotation={[Math.PI / 2.1, 0, 0]}>
        <torusGeometry args={[1.78, 0.016, 8, 128]} />
        <meshStandardMaterial color="#ffe98a" emissive="#ffc800" emissiveIntensity={2.6} toneMapped={false} />
      </mesh>

      <mesh ref={ringB} rotation={[Math.PI / 1.6, 0.5, 0]}>
        <torusGeometry args={[2.05, 0.012, 8, 128]} />
        <meshStandardMaterial color="#8ff0f8" emissive="#1fc8d8" emissiveIntensity={2.2} toneMapped={false} />
      </mesh>

      <pointLight position={[0, 0, 0]} intensity={6} color="#ffc800" distance={6} />
    </group>
  );
}

/** Sahne zemini: koyu bordo disk + ızgara + altın/turkuaz ışık halkaları. */
function Stage() {
  return (
    <group position={[0, -1.85, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[7.5, 64]} />
        <meshStandardMaterial color="#2f040c" roughness={0.4} metalness={0.55} />
      </mesh>
      <gridHelper args={[15, 30, '#6b1220', '#3d0712']} position={[0, 0.01, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[1.55, 1.68, 96]} />
        <meshBasicMaterial color="#ffc800" transparent opacity={0.55} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[2.9, 3.0, 96]} />
        <meshBasicMaterial color="#1fc8d8" transparent opacity={0.28} />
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
        <color attach="background" args={['#36050e']} />
        <fog attach="fog" args={['#36050e', 9, 22]} />

        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 8, 4]} intensity={1.6} color="#fff4dc" />
        <spotLight position={[0, 7, 2]} angle={0.5} penumbra={0.9} intensity={45} color="#ffe066" distance={22} />
        <pointLight position={[-5, 1, 2]} intensity={22} color="#1fc8d8" distance={16} />

        <Float speed={1.1} rotationIntensity={0.15} floatIntensity={0.55}>
          <Core />
        </Float>
        <OrbitNodes />
        <Stage />
        <Sparkles count={70} scale={[13, 6, 13]} size={2.2} speed={0.32} color="#ffd94d" opacity={0.55} />

        {/* Prosedürel ortam haritası: metalik yüzeyler bu ışığı yansıtır. */}
        <Environment resolution={128} frames={1}>
          <Lightformer intensity={2.4} color="#ffffff" position={[0, 6, 2]} rotation={[-Math.PI / 3, 0, 0]} scale={[8, 8, 1]} />
          <Lightformer intensity={2.2} color="#ffc800" position={[-6, 1, 2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 4, 1]} />
          <Lightformer intensity={2} color="#1fc8d8" position={[6, 0, 2]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 4, 1]} />
          <Lightformer intensity={1.2} color="#ff3b5c" position={[0, -3, 3]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 3, 1]} />
        </Environment>
      </Canvas>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_60%,transparent_35%,rgba(54,5,14,0.85)_100%)]" />
    </div>
  );
}
