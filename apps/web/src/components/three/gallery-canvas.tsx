'use client';

import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState } from 'react';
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

export interface HeroGalleryCanvasProps extends Omit<ArtworkObjectProps, 'smooth'> {
  ariaLabel: string;
}

/** Gdy przeglądarka nie obsługuje WebGL — zwykły obraz zamiast sceny. */
function NoWebGL({ src }: { src: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="mx-auto h-full max-h-full w-auto object-contain p-10" />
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
        <color attach="background" args={['#EAE1D5']} />
        <ambientLight intensity={0.35} color="#FFF1DE" />
        <spotLight position={[1.4, 3, 3]} angle={0.5} penumbra={0.9} intensity={70} color="#FFE4BD" />
        <directionalLight position={[-2.5, 1, -2]} intensity={0.6} color="#AFBBD0" />
        <directionalLight position={[0, -1, 3]} intensity={0.2} />
        <group position={[0, 0, -0.01]}>
          <Suspense fallback={null}>
            <ArtworkObject {...artwork} smooth={!reduced} />
          </Suspense>
        </group>
        <ContactShadows position={[0, -maxDim / 2 - 0.08, 0]} opacity={0.35} scale={maxDim * 3} blur={2.6} far={1.2} color="#000000" />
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
