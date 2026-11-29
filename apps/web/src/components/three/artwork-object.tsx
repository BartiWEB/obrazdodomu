'use client';

import { FRAME_OPTIONS, PASSE_PARTOUT_WIDTH_CM, type CanvasFinish, type FrameCode, type PrintProductType } from '@odd/shared';
import { useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

export interface ArtworkObjectProps {
  textureUrl: string;
  widthCm: number;
  heightCm: number;
  productType: PrintProductType;
  finish: CanvasFinish | null;
  frame: FrameCode;
  passePartout: boolean;
  /** Płynne przejście wymiarów przy zmianie formatu (wyłączone przy prefers-reduced-motion). */
  smooth?: boolean;
  /** Miękki cień rzucany na ścianę (światło z góry) — dla sceny z obrazem zawieszonym na ścianie. */
  wallShadow?: boolean;
}

/** Rozmyta tekstura cienia generowana raz w przeglądarce — tańsza i ładniejsza niż shadow mapy. */
function useSoftShadowTexture(): THREE.CanvasTexture | null {
  return useMemo(() => {
    if (typeof document === 'undefined') return null;
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    // Prostokąt rysujemy poza płótnem, a do środka trafia tylko jego rozmyty cień
    ctx.shadowColor = 'rgba(0,0,0,0.95)';
    ctx.shadowBlur = 38;
    ctx.shadowOffsetX = size * 2;
    ctx.fillStyle = '#000';
    ctx.fillRect(56 - size * 2, 52, size - 112, size - 104);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

/** Wymiary fizyczne w metrach — scena 3D jest w prawdziwej skali (1 jednostka = 1 m). */
const CANVAS_DEPTH = 0.02; // krosno 2 cm
const POSTER_DEPTH = 0.0025;
const PP_THICKNESS = 0.003;

const FRAME_MATERIAL: Record<Exclude<FrameCode, 'NONE'>, { color: string; roughness: number; metalness: number }> = {
  OAK_NATURAL: { color: '#B98E62', roughness: 0.72, metalness: 0 },
  BLACK_MATTE: { color: '#151413', roughness: 0.9, metalness: 0.05 },
  GOLD: { color: '#B8975A', roughness: 0.32, metalness: 0.85 },
  WHITE_MATTE: { color: '#EEEBE5', roughness: 0.85, metalness: 0 },
};

interface Layout {
  artW: number;
  artH: number;
}

function stripTexture(base: THREE.Texture, repeat: [number, number], offset: [number, number]): THREE.Texture {
  const t = base.clone();
  // Ujemne powtórzenie odwraca pasek krawędzi = efekt lustrzanego odbicia (gallery wrap)
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.offset.set(offset[0], offset[1]);
  t.needsUpdate = true;
  return t;
}

/**
 * Obraz jako obiekt fizyczny: płótno na krośnie z bokami (lustrzane / zadrukowane / białe),
 * plakat na passe-partout, rama o realnym profilu. Tył obiektu stoi na płaszczyźnie z = 0 (ściana).
 */
export function ArtworkObject(props: ArtworkObjectProps) {
  const texture = useTexture(props.textureUrl);
  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
  }, [texture]);

  const isCanvas = props.productType === 'CANVAS';
  const depth = isCanvas ? CANVAS_DEPTH : POSTER_DEPTH;
  const hasFrame = props.frame !== 'NONE';
  const profile = hasFrame ? (FRAME_OPTIONS.find((f) => f.code === props.frame)?.profileWidthCm ?? 2.5) / 100 : 0;
  const pp = props.passePartout ? PASSE_PARTOUT_WIDTH_CM / 100 : 0;
  const frameDepth = isCanvas ? CANVAS_DEPTH + 0.015 : 0.022;

  const target: Layout = { artW: props.widthCm / 100, artH: props.heightCm / 100 };
  const current = useRef<Layout>({ ...target });

  const artRef = useRef<THREE.Mesh>(null);
  const ppRef = useRef<THREE.Mesh>(null);
  const backRef = useRef<THREE.Mesh>(null);
  const barRefs = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];

  // Materiały boków płótna: pasek krawędzi grafiki (zadrukowane), jej lustro (gallery wrap) lub biel
  const materials = useMemo(() => {
    const front = new THREE.MeshStandardMaterial({ map: texture, roughness: isCanvas ? 0.86 : 0.6, metalness: 0 });
    const back = new THREE.MeshStandardMaterial({ color: '#5B4A37', roughness: 1 });
    if (!isCanvas || props.finish === 'WHITE_SIDES') {
      const side = new THREE.MeshStandardMaterial({ color: isCanvas ? '#ECE8E1' : '#F4F1EA', roughness: 0.9 });
      return [side, side, side, side, front, back];
    }
    const mirror = props.finish === 'GALLERY_WRAP';
    const rw = depth / target.artW;
    const rh = depth / target.artH;
    const mk = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
    return [
      mk(stripTexture(texture, [mirror ? -rw : rw, 1], [mirror ? 1 : 1 - rw, 0])),
      mk(stripTexture(texture, [mirror ? -rw : rw, 1], [mirror ? rw : 0, 0])),
      mk(stripTexture(texture, [1, mirror ? -rh : rh], [0, mirror ? 1 : 1 - rh])),
      mk(stripTexture(texture, [1, mirror ? -rh : rh], [0, mirror ? rh : 0])),
      front,
      back,
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texture, isCanvas, props.finish, depth, target.artW, target.artH]);

  useEffect(() => () => materials.forEach((m) => { m.map?.dispose(); m.dispose(); }), [materials]);

  const frameMaterial = useMemo(() => {
    if (props.frame === 'NONE') return null;
    const spec = FRAME_MATERIAL[props.frame];
    return new THREE.MeshStandardMaterial(spec);
  }, [props.frame]);

  const ppMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#F3F0E9', roughness: 1 }), []);
  const shadowTexture = useSoftShadowTexture();
  const shadowRef = useRef<THREE.Mesh>(null);

  useFrame((_, dt) => {
    const c = current.current;
    const k = props.smooth === false ? 1 : 1 - Math.exp(-dt * 7);
    c.artW += (target.artW - c.artW) * k;
    c.artH += (target.artH - c.artH) * k;

    const innerW = c.artW + 2 * pp;
    const innerH = c.artH + 2 * pp;
    // z: obraz wysunięty od ściany — przy ramie siedzi w jej wnętrzu
    const artBackZ = hasFrame ? frameDepth - depth - 0.004 : 0.004;

    artRef.current?.scale.set(c.artW, c.artH, depth);
    artRef.current?.position.set(0, 0, artBackZ + depth / 2);

    if (ppRef.current) {
      ppRef.current.visible = pp > 0;
      ppRef.current.scale.set(innerW, innerH, PP_THICKNESS);
      ppRef.current.position.set(0, 0, artBackZ - PP_THICKNESS / 2);
    }
    if (backRef.current) {
      backRef.current.visible = hasFrame;
      backRef.current.scale.set(innerW, innerH, 0.004);
      backRef.current.position.set(0, 0, 0.002);
    }

    const outerW = innerW + 2 * profile;
    const outerH = innerH + 2 * profile;
    if (shadowRef.current) {
      // Cień ~ 1/3 większy od obiektu i przesunięty w dół, bo reflektor świeci z góry
      shadowRef.current.scale.set(outerW * 1.5, outerH * 1.36, 1);
      shadowRef.current.position.set(0.012, -0.035 - outerH * 0.03, 0.0008);
    }
    const bars: Array<[number, number, number, number]> = [
      [outerW, profile, 0, innerH / 2 + profile / 2],
      [outerW, profile, 0, -(innerH / 2 + profile / 2)],
      [profile, innerH, -(innerW / 2 + profile / 2), 0],
      [profile, innerH, innerW / 2 + profile / 2, 0],
    ];
    bars.forEach(([w, h, x, y], i) => {
      const m = barRefs[i]?.current;
      if (!m) return;
      m.visible = hasFrame;
      m.scale.set(w, h, frameDepth);
      m.position.set(x, y, frameDepth / 2);
    });
  });

  return (
    <group>
      {props.wallShadow && shadowTexture && (
        <mesh ref={shadowRef} renderOrder={-1}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={shadowTexture} transparent depthWrite={false} opacity={0.75} />
        </mesh>
      )}
      <mesh ref={artRef} material={materials} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh ref={ppRef} material={ppMaterial} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh ref={backRef} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#2A2520" roughness={1} />
      </mesh>
      {barRefs.map((ref, i) => (
        <mesh key={i} ref={ref} material={frameMaterial ?? undefined} castShadow receiveShadow visible={hasFrame}>
          <boxGeometry args={[1, 1, 1]} />
        </mesh>
      ))}
    </group>
  );
}
