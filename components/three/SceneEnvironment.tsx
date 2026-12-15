'use client';

import { Environment, Lightformer } from '@react-three/drei';

/**
 * Dosya indirmeyen ortam haritası: sahne kendi ışıklarını küçük yüzeylerden
 * üretir. Metal ve cam yüzeyler böylece gerçekçi yansıma alır.
 */
export function SceneEnvironment({ intensity = 0.55 }: { intensity?: number }) {
  return (
    <Environment resolution={128} frames={1} environmentIntensity={intensity}>
      <Lightformer intensity={2} color="#ffffff" position={[0, 6, 2]} rotation={[-Math.PI / 3, 0, 0]} scale={[10, 6, 1]} />
      <Lightformer intensity={1.6} color="#ffc800" position={[-7, 2, 1]} rotation={[0, Math.PI / 2, 0]} scale={[8, 4, 1]} />
      <Lightformer intensity={1.4} color="#1fc8d8" position={[7, 1, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 4, 1]} />
      <Lightformer intensity={0.8} color="#ff3b5c" position={[0, -4, 3]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 4, 1]} />
    </Environment>
  );
}
