'use client';

import { Canvas } from '@react-three/fiber';
import { OrbitControls, Sparkles } from '@react-three/drei';
import { SkinCharacter } from './SkinCharacter';
import { SceneEnvironment } from './SceneEnvironment';

/** Katılım ekranında seçilen karakteri döndürerek gösteren küçük sahne. */
export function SkinPreview({ skin, height = 'h-[240px]' }: { skin: string; height?: string }) {
  return (
    <div className={`relative w-full ${height}`}>
      <Canvas camera={{ position: [0, 1.5, 3.6], fov: 40 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
        <fog attach="fog" args={['#05070f', 5, 12]} />
        <ambientLight intensity={0.6} />
        <hemisphereLight args={['#a8e6ff', '#0a1526', 0.8]} />
        <directionalLight position={[3, 5, 3]} intensity={1.8} color="#ffffff" />
        <pointLight position={[-2.4, 1.6, 1.6]} intensity={12} color="#37d5ff" distance={8} />
        <pointLight position={[2.4, 0.8, -1.2]} intensity={10} color="#8b7bff" distance={8} />

        <group position={[0, 0.05, 0]}>
          <SkinCharacter skin={skin} spin phase={0.4} scale={1.05} />
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <circleGeometry args={[1.15, 64]} />
          <meshStandardMaterial color="#0a1a2b" metalness={0.9} roughness={0.25} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
          <ringGeometry args={[0.62, 0.7, 64]} />
          <meshBasicMaterial color="#37d5ff" transparent opacity={0.45} />
        </mesh>

        <SceneEnvironment intensity={0.8} />
        <Sparkles count={26} scale={[3, 2, 3]} size={2} speed={0.25} color="#9fd8ff" opacity={0.5} />
        <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={1.1} maxPolarAngle={1.55} />
      </Canvas>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#05070f] to-transparent" />
    </div>
  );
}
