'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { getSkin } from '@/lib/skins';

interface SkinCharacterProps {
  skin: string;
  position?: [number, number, number];
  scale?: number;
  /** Yerinde süzülme animasyonu */
  bob?: boolean;
  /** Kendi ekseninde yavaş dönüş (podyum) */
  spin?: boolean;
  phase?: number;
}

/**
 * Prosedürel düşük poligonlu karakter. Harici model dosyası yoktur;
 * renk ve siluet seçilen skinden gelir.
 */
export function SkinCharacter({
  skin,
  position = [0, 0, 0],
  scale = 1,
  bob = true,
  spin = false,
  phase = 0,
}: SkinCharacterProps) {
  const def = getSkin(skin);
  const group = useRef<Group>(null);
  const baseY = position[1];

  const eyes = useMemo(() => [-0.14, 0.14], []);
  const bodyY = 0.58;

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    if (bob) group.current.position.y = baseY + Math.sin(t * 2 + phase) * 0.07;
    if (spin) group.current.rotation.y = t * 0.7 + phase;
  });

  return (
    <group ref={group} position={position} scale={scale}>
      {/* Gövde */}
      {def.shape === 'capsule' && (
        <mesh position={[0, bodyY, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.3, 0.45, 12, 24]} />
          <meshStandardMaterial
            color={def.color}
            roughness={0.32}
            metalness={0.35}
            envMapIntensity={0.6}
          />
        </mesh>
      )}
      {def.shape === 'orb' && (
        <mesh position={[0, bodyY, 0]} castShadow receiveShadow>
          <sphereGeometry args={[0.42, 32, 32]} />
          <meshStandardMaterial color={def.color} roughness={0.22} metalness={0.55} />
        </mesh>
      )}
      {def.shape === 'crystal' && (
        <mesh position={[0, bodyY + 0.05, 0]} castShadow receiveShadow>
          <octahedronGeometry args={[0.46, 0]} />
          <meshStandardMaterial
            color={def.color}
            roughness={0.15}
            metalness={0.65}
            emissive={def.color}
            emissiveIntensity={0.22}
            flatShading
          />
        </mesh>
      )}
      {def.shape === 'blob' && (
        <mesh position={[0, bodyY - 0.03, 0]} scale={[1, 0.92, 1]} castShadow receiveShadow>
          <sphereGeometry args={[0.44, 28, 28]} />
          <meshStandardMaterial color={def.color} roughness={0.55} metalness={0.15} />
        </mesh>
      )}

      {/* Göğüs amblemi: karaktere derinlik ve ışık katar */}
      <mesh position={[0, bodyY + 0.02, 0.31]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.11, 0.018, 8, 32]} />
        <meshStandardMaterial
          color={def.accent}
          emissive={def.color}
          emissiveIntensity={0.5}
          metalness={0.7}
          roughness={0.25}
        />
      </mesh>

      {/* Gözler */}
      {eyes.map((x) => (
        <group key={x} position={[x, 0.7, 0.32]}>
          <mesh>
            <sphereGeometry args={[0.058, 16, 16]} />
            <meshStandardMaterial color="#060b16" roughness={0.1} metalness={0.1} />
          </mesh>
          <mesh position={[0.018, 0.02, 0.045]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}

      {/* Aksesuar */}
      {def.hat === 'antenna' && (
        <>
          <mesh position={[0, 1.03, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.2, 10]} />
            <meshStandardMaterial color={def.accent} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.16, 0]}>
            <sphereGeometry args={[0.078, 16, 16]} />
            <meshStandardMaterial color={def.color} emissive={def.color} emissiveIntensity={1.4} />
          </mesh>
        </>
      )}
      {def.hat === 'crown' && (
        <group position={[0, 1.0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.19, 0.16, 0.1, 12]} />
            <meshStandardMaterial color="#ffc247" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <coneGeometry args={[0.09, 0.16, 4]} />
            <meshStandardMaterial color="#ffe08a" metalness={0.9} roughness={0.15} />
          </mesh>
        </group>
      )}
      {def.hat === 'ears' && (
        <>
          <mesh position={[-0.22, 0.96, 0]} rotation={[0, 0, -0.25]} castShadow>
            <coneGeometry args={[0.1, 0.26, 12]} />
            <meshStandardMaterial color={def.accent} roughness={0.5} />
          </mesh>
          <mesh position={[0.22, 0.96, 0]} rotation={[0, 0, 0.25]} castShadow>
            <coneGeometry args={[0.1, 0.26, 12]} />
            <meshStandardMaterial color={def.accent} roughness={0.5} />
          </mesh>
        </>
      )}

      {/* Zemin ışık halkası */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry args={[0.32, 0.44, 32]} />
        <meshBasicMaterial color={def.color} transparent opacity={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
        <circleGeometry args={[0.3, 32]} />
        <meshBasicMaterial color={def.color} transparent opacity={0.1} />
      </mesh>
    </group>
  );
}
