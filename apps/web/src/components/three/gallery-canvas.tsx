'use client';

import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type * as THREE from 'three';
import { ArtworkObject, type ArtworkObjectProps } from './artwork-object';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** Renderujemy tylko, gdy scena jest na ekranie — oszczędza baterię i GPU. */
function useInView<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView];
}

/** Gdy przeglądarka nie obsługuje WebGL — zwykły obraz zamiast sceny. */
function NoWebGL({ src }: { src: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="mx-auto h-full max-h-full w-auto object-contain p-10" />
  );
}

// ---------------------------------------------------------------------------
// Hero: obraz na ścianie galerii, w świetle reflektora, z ławką jako odniesieniem skali
// ---------------------------------------------------------------------------

/** Środek obrazu na wysokości 150 cm — standard ekspozycji galeryjnej. */
const HANG_CENTER_Y = 1.5;
/** Duże formaty wieszamy niżej, by górna krawędź nie przekraczała ~205 cm (i mieściła się w kadrze). */
const MAX_TOP_Y = 2.05;

function Hang({ outerHeightM, reduced, children }: { outerHeightM: number; reduced: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const targetY = Math.min(HANG_CENTER_Y, MAX_TOP_Y - outerHeightM / 2) - 1;
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 7);
    g.position.y += (targetY - g.position.y) * k;
  });
  return (
    <group ref={ref} position={[0, targetY, 0]}>
      {children}
    </group>
  );
}

function Tilt({ children, reduced }: { children: ReactNode; reduced: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const scroll = useRef(0);
  useEffect(() => {
    if (reduced) return;
    const on = () => {
      scroll.current = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [reduced]);

  useFrame(({ pointer }, dt) => {
    const g = ref.current;
    if (!g) return;
    if (reduced) {
      g.rotation.set(0, -0.18, 0);
      return;
    }
    // Obraz lekko podąża za kursorem; przy przewijaniu obraca się bokiem, pokazując krosno
    const targetY = -0.18 + pointer.x * 0.32 - scroll.current * 0.55;
    const targetX = -pointer.y * 0.1;
    const k = 1 - Math.exp(-dt * 4);
    g.rotation.y += (targetY - g.rotation.y) * k;
    g.rotation.x += (targetX - g.rotation.x) * k;
  });
  return <group ref={ref}>{children}</group>;
}

function GalleryRoom() {
  return (
    <group>
      {/* ściana */}
      <mesh position={[0, 2, 0]} receiveShadow>
        <planeGeometry args={[14, 6]} />
        <meshStandardMaterial color="#3B3631" roughness={0.94} />
      </mesh>
      {/* podłoga — ciemny beton */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 3]} receiveShadow>
        <planeGeometry args={[14, 8]} />
        <meshStandardMaterial color="#141210" roughness={0.75} metalness={0.05} />
      </mesh>
      {/* listwa przypodłogowa */}
      <mesh position={[0, -0.96, 0.01]}>
        <boxGeometry args={[14, 0.08, 0.02]} />
        <meshStandardMaterial color="#1B1916" roughness={0.9} />
      </mesh>
      {/* ławka galeryjna 160 × 45 cm — punkt odniesienia skali */}
      <group position={[0.15, -1, 0.34]}>
        <mesh position={[0, 0.43, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.05, 0.42]} />
          <meshStandardMaterial color="#4E3B2A" roughness={0.7} />
        </mesh>
        {[-0.68, 0.68].map((x) => (
          <mesh key={x} position={[x, 0.2, 0]} castShadow>
            <boxGeometry args={[0.05, 0.4, 0.38]} />
            <meshStandardMaterial color="#121110" roughness={0.6} metalness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export interface HeroGalleryCanvasProps extends Omit<ArtworkObjectProps, 'smooth'> {
  ariaLabel: string;
}

export default function HeroGalleryCanvas(props: HeroGalleryCanvasProps) {
  const reduced = usePrefersReducedMotion();
  const [wrapRef, inView] = useInView<HTMLDivElement>();
  const { ariaLabel, ...artwork } = props;
  const frameProfileCm = artwork.frame === 'NONE' ? 0 : 2.5;
  const outerHeightM = (artwork.heightCm + 2 * frameProfileCm + (artwork.passePartout ? 10 : 0)) / 100;

  return (
    <div ref={wrapRef} role="img" aria-label={ariaLabel} className="h-full w-full">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={inView ? 'always' : 'never'}
        camera={{ position: [0.25, 0.05, 3.05], fov: 42, near: 0.1, far: 30 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        fallback={<NoWebGL src={artwork.textureUrl} />}
        onCreated={({ camera }) => camera.lookAt(0.1, -0.42, 0)}
      >
        <color attach="background" args={['#0E0D0C']} />
        <fog attach="fog" args={['#0E0D0C', 4.5, 10]} />
        <ambientLight intensity={0.16} color="#FFE9CC" />
        {/* reflektor galeryjny nad obrazem — celuje w środek obrazu (0, 0, 0) */}
        <spotLight
          position={[0.35, 3.4, 2.4]}
          angle={0.36}
          penumbra={0.7}
          intensity={85}
          decay={2}
          color="#FFE4BD"
        />
        <directionalLight position={[-3, 2, 4]} intensity={0.25} color="#B9C4D6" />
        <group position={[0, -0.5, 0]}>
          <GalleryRoom />
          {/* cień ławki na podłodze */}
          <ContactShadows position={[0.15, -0.999, 0.34]} opacity={0.7} scale={2.4} blur={2} far={0.6} resolution={256} frames={1} />
          <Hang outerHeightM={outerHeightM} reduced={reduced}>
            <Tilt reduced={reduced}>
              <Suspense fallback={null}>
                <ArtworkObject {...artwork} smooth={!reduced} wallShadow />
              </Suspense>
            </Tilt>
          </Hang>
        </group>
      </Canvas>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Widok produktu: obiekt do obracania (mysz / palec), bez przechwytywania przewijania strony
// ---------------------------------------------------------------------------

export function ProductViewerCanvas(props: HeroGalleryCanvasProps) {
  const reduced = usePrefersReducedMotion();
  const [wrapRef, inView] = useInView<HTMLDivElement>();
  const { ariaLabel, ...artwork } = props;
  const maxDim = Math.max(artwork.widthCm, artwork.heightCm) / 100 + 0.12;
  // Dystans kamery tak, by obiekt zajmował ~70% kadru (FOV 42°)
  const distance = Math.max(1.1, (maxDim / 2 / Math.tan((42 / 2) * (Math.PI / 180))) * 1.45);

  return (
    <div ref={wrapRef} role="img" aria-label={ariaLabel} className="h-full w-full cursor-grab active:cursor-grabbing">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        frameloop={inView ? 'always' : 'never'}
        camera={{ position: [distance * 0.42, 0.05, distance], fov: 42, near: 0.05, far: 40 }}
        gl={{ antialias: true }}
        fallback={<NoWebGL src={artwork.textureUrl} />}
      >
        <color attach="background" args={['#171513']} />
        <ambientLight intensity={0.35} color="#FFF1DE" />
        <spotLight position={[1.4, 3, 3]} angle={0.5} penumbra={0.9} intensity={70} color="#FFE4BD" />
        <directionalLight position={[-2.5, 1, -2]} intensity={0.6} color="#AFBBD0" />
        <directionalLight position={[0, -1, 3]} intensity={0.2} />
        <group position={[0, 0, -0.01]}>
          <Suspense fallback={null}>
            <ArtworkObject {...artwork} smooth={!reduced} />
          </Suspense>
        </group>
        <ContactShadows position={[0, -maxDim / 2 - 0.08, 0]} opacity={0.55} scale={maxDim * 3} blur={2.6} far={1.2} color="#000000" />
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={Math.PI * 0.32}
          maxPolarAngle={Math.PI * 0.62}
          autoRotate={!reduced}
          autoRotateSpeed={0.6}
          target={[0, 0, 0]}
        />
      </Canvas>
    </div>
  );
}
