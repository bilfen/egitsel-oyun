'use client';

import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import type { ReactNode } from 'react';
import { FirstPersonRig, type FirstPersonView } from './FirstPersonRig';
import { SceneEnvironment } from './SceneEnvironment';

interface SceneCanvasProps {
  children: ReactNode;
  cameraPosition?: [number, number, number];
  className?: string;
  /** Verilirse sahne 1. şahıs bakış + WASD ile gezilir. */
  firstPerson?: FirstPersonView;
}

const BACKGROUND = '#05070f';

/** Fare kilidi açıkken gösterilen ipucu. */
function LookHint() {
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const update = () => setLocked(Boolean(document.pointerLockElement));
    document.addEventListener('pointerlockchange', update);
    update();
    return () => document.removeEventListener('pointerlockchange', update);
  }, [setLocked]);

  if (locked) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 hidden justify-center px-3 sm:flex">
      <span className="rounded-full border border-white/10 bg-space-900/85 px-3 py-1 text-[11px] font-semibold text-white/80 backdrop-blur">
        🖱️ Sahneye tıkla → 1. şahıs bakış · WASD yürü · Shift koş · ESC çık
      </span>
    </div>
  );
}

/**
 * R3F, konteynerini ilk anda 0x0 ölçerse renderer'ı hiç başlatmıyor ve canvas
 * 300x150 varsayılanında kalıyor. Konteynerimizin gerçek ölçüsünü kendimiz
 * izleyip R3F'nin ölçümünü pencere resize olayı ile tazeliyoruz.
 */
export function SceneCanvas({
  children,
  cameraPosition = [0, 4, 9],
  className = 'h-[360px] w-full',
  firstPerson,
}: SceneCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const nudge = () => window.dispatchEvent(new Event('resize'));

    const frame = requestAnimationFrame(nudge);
    const timers = [setTimeout(nudge, 120), setTimeout(nudge, 400)];

    const element = containerRef.current;
    let observer: ResizeObserver | undefined;
    if (element && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => nudge());
      observer.observe(element);
    }

    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      observer?.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <Canvas
        camera={firstPerson ? { fov: 70 } : { position: cameraPosition, fov: 46 }}
        dpr={[1, 2]}
        shadows
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={[BACKGROUND]} />
        <fog attach="fog" args={[BACKGROUND, 14, 38]} />
        <ambientLight intensity={0.5} />
        <hemisphereLight args={['#9fd8ff', '#050a14', 0.65]} />
        <directionalLight
          position={[6, 12, 6]}
          intensity={1.9}
          color="#ffffff"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-14}
          shadow-camera-right={14}
          shadow-camera-top={14}
          shadow-camera-bottom={-14}
        />
        <spotLight
          position={[0, 10, 0]}
          angle={0.6}
          penumbra={0.9}
          intensity={40}
          color="#bfeaff"
          distance={26}
        />
        <pointLight position={[-6, 4, -4]} intensity={28} color="#8b7bff" distance={22} />
        <pointLight position={[6, 3, 4]} intensity={26} color="#37d5ff" distance={22} />
        <SceneEnvironment />
        {firstPerson ? <FirstPersonRig spawn={firstPerson.spawn} lookAt={firstPerson.lookAt} /> : null}
        {children}
      </Canvas>
      {firstPerson ? <LookHint /> : null}
    </div>
  );
}
