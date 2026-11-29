'use client';

import { ContactShadows, Html, MeshReflectorMaterial } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { ArtworkObject } from './artwork-object';

/**
 * Hero „Zobacz, jak powstaje obraz”: farba → krosno → płótno → gotowy obraz.
 * Skala rzeczywista (1 jednostka = 1 m), podłoga na y = 0, ściana na z = 0.
 */

const LEAN = -0.07; // obrazy oparte o ścianę — górna krawędź lekko odchylona do tyłu
const WOOD = '#D2AC7E';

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

function useCanvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 512): THREE.CanvasTexture | null {
  return useMemo(() => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    draw(ctx, size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);
}

/** Faktura płótna: drobny splot nici. */
function useCanvasWeave() {
  return useCanvasTexture((ctx, s) => {
    ctx.fillStyle = '#F4F1EA';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 3) {
      ctx.fillStyle = `rgba(120,105,85,${0.05 + Math.random() * 0.05})`;
      ctx.fillRect(0, y, s, 1);
    }
    for (let x = 0; x < s; x += 3) {
      ctx.fillStyle = `rgba(120,105,85,${0.04 + Math.random() * 0.05})`;
      ctx.fillRect(x, 0, 1, s);
    }
  });
}

/** Smugi światła z okna na ścianie (jak na mockupie). */
function useWindowLight() {
  return useCanvasTexture((ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.filter = 'blur(10px)';
    ctx.translate(s / 2, s / 2);
    ctx.rotate(-0.55);
    ctx.translate(-s / 2, -s / 2);
    const bars = [
      [0.18, 0.1],
      [0.33, 0.12],
      [0.5, 0.1],
      [0.65, 0.12],
    ] as const;
    for (const [x, w] of bars) {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, 'rgba(255,226,180,0)');
      g.addColorStop(0.35, 'rgba(255,226,180,0.85)');
      g.addColorStop(1, 'rgba(255,226,180,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x * s, -s * 0.2, w * s, s * 1.4);
    }
  });
}

function PaintCan({ reduced }: { reduced: boolean }) {
  const brush = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!brush.current || reduced) return;
    const t = clock.getElapsedTime();
    brush.current.position.y = 0.31 + Math.sin(t * 1.4) * 0.01;
    brush.current.rotation.z = -0.75 + Math.sin(t * 1.1) * 0.03;
  });
  return (
    <group position={[0.2, 0, 0.36]} scale={1.35}>
      {/* puszka */}
      <mesh position={[0, 0.095, 0]}>
        <cylinderGeometry args={[0.085, 0.085, 0.19, 48]} />
        <meshStandardMaterial color="#E4E0D9" metalness={0.25} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.19, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.085, 0.006, 12, 48]} />
        <meshStandardMaterial color="#D8D4CD" metalness={0.3} roughness={0.38} />
      </mesh>
      {/* farba */}
      <mesh position={[0, 0.186, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.08, 48]} />
        <meshStandardMaterial color="#E8D7BC" roughness={0.25} />
      </mesh>
      {/* zacieki farby */}
      {[
        [0.07, 0.15, 0.045, 0.06],
        [-0.04, 0.16, 0.074, 0.045],
        [0.02, 0.17, 0.083, 0.035],
      ].map(([x, y, z, len], i) => (
        <mesh key={i} position={[x ?? 0, (y ?? 0) - (len ?? 0) / 2, z ?? 0]}>
          <capsuleGeometry args={[0.007, len ?? 0.04, 4, 8]} />
          <meshStandardMaterial color="#E8D7BC" roughness={0.25} />
        </mesh>
      ))}
      {/* kałuża farby */}
      <mesh position={[0.11, 0.002, 0.06]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.4, 0.8, 1]}>
        <circleGeometry args={[0.05, 32]} />
        <meshStandardMaterial color="#E8D7BC" roughness={0.2} />
      </mesh>
      {/* pędzel */}
      <group ref={brush} position={[0.03, 0.31, 0]} rotation={[0, 0, -0.75]}>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.011, 0.014, 0.2, 16]} />
          <meshStandardMaterial color="#9A6B43" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.015, 0]}>
          <boxGeometry args={[0.055, 0.045, 0.02]} />
          <meshStandardMaterial color="#D2CEC7" metalness={0.5} roughness={0.32} />
        </mesh>
        <mesh position={[0, -0.035, 0]}>
          <boxGeometry args={[0.05, 0.06, 0.016]} />
          <meshStandardMaterial color="#D9C29E" roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.07, 0]}>
          <boxGeometry args={[0.05, 0.016, 0.017]} />
          <meshStandardMaterial color="#E8D7BC" roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/** Krosno malarskie: cztery listwy z sosny (bez płótna). */
function Stretcher({ w, h }: { w: number; h: number }) {
  const bar = 0.04;
  const depth = 0.02;
  const mat = <meshStandardMaterial color={WOOD} roughness={0.7} />;
  return (
    <group>
      <mesh position={[0, h / 2 - bar / 2, 0]}>
        <boxGeometry args={[w, bar, depth]} />
        {mat}
      </mesh>
      <mesh position={[0, -h / 2 + bar / 2, 0]}>
        <boxGeometry args={[w, bar, depth]} />
        {mat}
      </mesh>
      <mesh position={[-w / 2 + bar / 2, 0, 0]}>
        <boxGeometry args={[bar, h - 2 * bar, depth]} />
        {mat}
      </mesh>
      <mesh position={[w / 2 - bar / 2, 0, 0]}>
        <boxGeometry args={[bar, h - 2 * bar, depth]} />
        {mat}
      </mesh>
    </group>
  );
}

function BlankCanvas({ w, h }: { w: number; h: number }) {
  const weave = useCanvasWeave();
  return (
    <mesh>
      <boxGeometry args={[w, h, 0.02]} />
      <meshStandardMaterial map={weave ?? undefined} color="#FFFFFF" emissive="#4A4238" emissiveIntensity={0.55} roughness={0.95} />
    </mesh>
  );
}

/** Ustawia obiekt na podłodze, oparty o ścianę. */
function Leaning({ x, h, children, yaw = 0 }: { x: number; h: number; children: ReactNode; yaw?: number }) {
  const z = 0.03 + Math.sin(-LEAN) * h * 0.5;
  return (
    <group position={[x, (h / 2) * Math.cos(LEAN), z]} rotation={[LEAN, yaw, 0]}>
      {children}
    </group>
  );
}

function Arrow({ x }: { x: number }) {
  return (
    <Html position={[x, 0.42, 0.25]} center zIndexRange={[10, 0]}>
      <span aria-hidden className="block select-none text-2xl font-light text-ground/75">
        →
      </span>
    </Html>
  );
}

/** Kamera dopasowana do proporcji ekranu: na wąskich ekranach cofa się, by objąć cały proces. */
function Rig({ reduced }: { reduced: boolean }) {
  const { camera, size } = useThree();
  const persp = camera as THREE.PerspectiveCamera;
  const aspect = size.width / Math.max(1, size.height);
  const narrow = aspect < 1.25;
  const fov = narrow ? 42 : 34;
  const target = useMemo(() => (narrow ? new THREE.Vector3(1.32, 0.4, 0) : new THREE.Vector3(0.78, 0.42, 0)), [narrow]);
  // Szerokość sceny do objęcia (m) -> dystans kamery
  const need = narrow ? 3.25 : 4.35;
  const hFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect);
  const dist = Math.max(2.0, need / 2 / Math.tan(hFov / 2));
  const base = useMemo(() => new THREE.Vector3(target.x, narrow ? 0.85 : 0.72, dist), [target, narrow, dist]);

  useEffect(() => {
    persp.fov = fov;
    persp.position.copy(base);
    persp.lookAt(target);
    persp.updateProjectionMatrix();
  }, [persp, fov, base, target]);

  useFrame(({ pointer }, dt) => {
    if (reduced || narrow) return;
    const k = 1 - Math.exp(-dt * 2.5);
    persp.position.x += (base.x + pointer.x * 0.18 - persp.position.x) * k;
    persp.position.y += (base.y + pointer.y * 0.08 - persp.position.y) * k;
    persp.lookAt(target);
  });
  return null;
}

function Room() {
  const light = useWindowLight();
  return (
    <group>
      <mesh position={[1.2, 2, 0]}>
        <planeGeometry args={[14, 5]} />
        <meshStandardMaterial color="#76614F" roughness={0.95} />
      </mesh>
      {light && (
        <mesh position={[1.6, 1.25, 0.004]}>
          <planeGeometry args={[4.6, 2.6]} />
          <meshBasicMaterial map={light} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.2, 0, 3]}>
        <planeGeometry args={[14, 7]} />
        <MeshReflectorMaterial
          resolution={512}
          blur={[400, 120]}
          mixBlur={1}
          mixStrength={1.2}
          mirror={0.35}
          roughness={0.75}
          depthScale={0.6}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.2}
          color="#8C7765"
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

export interface ProcessSceneProps {
  artworkUrl: string;
  ariaLabel: string;
}

export default function ProcessScene({ artworkUrl, ariaLabel }: ProcessSceneProps) {
  const reduced = usePrefersReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), { rootMargin: '100px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} role="img" aria-label={ariaLabel} className="h-full w-full">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={inView ? 'always' : 'never'}
        camera={{ position: [0.6, 0.95, 3.2], fov: 34, near: 0.05, far: 30 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        fallback={null}
      >
        <color attach="background" args={['#3A2E26']} />
        <fog attach="fog" args={['#3A2E26', 4.5, 11]} />
        <Rig reduced={reduced} />
        <ambientLight intensity={0.75} color="#FFE7CC" />
        <spotLight position={[-1.6, 3.8, 3.2]} angle={0.75} penumbra={0.9} intensity={65} decay={2} color="#FFDDB0" />
        <directionalLight position={[3, 2, 2]} intensity={0.35} color="#FFE9D2" />
        <Room />
        <Suspense fallback={null}>
          <PaintCan reduced={reduced} />
          <Arrow x={0.5} />
          <Leaning x={0.86} h={0.7}>
            <Stretcher w={0.5} h={0.7} />
          </Leaning>
          <Arrow x={1.22} />
          <Leaning x={1.6} h={0.7}>
            <BlankCanvas w={0.5} h={0.7} />
          </Leaning>
          <Arrow x={1.98} />
          <Leaning x={2.4} h={0.9}>
            <group position={[0, 0, -0.012]}>
              <ArtworkObject textureUrl={artworkUrl} widthCm={60} heightCm={90} productType="CANVAS" finish="GALLERY_WRAP" frame="NONE" passePartout={false} smooth={false} />
            </group>
          </Leaning>
          {/* cienie kontaktowe liczone raz, po wczytaniu tekstur (wewnątrz Suspense) */}
          <ContactShadows position={[1.3, 0.002, 0.2]} opacity={0.6} scale={5} blur={2.4} far={1} resolution={512} frames={1} color="#1A120C" />
        </Suspense>
      </Canvas>
    </div>
  );
}
