'use client';

import type { CanvasFinish, FrameCode, PrintProductType } from '@odd/shared';
import { FRAME_OPTIONS, PASSE_PARTOUT_WIDTH_CM } from '@odd/shared';
import { motion, useReducedMotion } from 'framer-motion';
import { useId } from 'react';

export type RoomScene = 'LIVING' | 'BEDROOM' | 'OFFICE';

export const ROOM_SCENES: ReadonlyArray<{ id: RoomScene; label: string }> = [
  { id: 'LIVING', label: 'Salon' },
  { id: 'BEDROOM', label: 'Sypialnia' },
  { id: 'OFFICE', label: 'Biuro' },
];

export interface RoomPreviewProps {
  scene: RoomScene;
  imageUrl: string;
  imageAlt: string;
  productType: PrintProductType;
  finish: CanvasFinish | null;
  frame: FrameCode;
  passePartout: boolean;
  /** Wymiary samego wydruku w cm. */
  artworkWidthCm: number;
  artworkHeightCm: number;
  className?: string;
}

/**
 * Podgląd w RZECZYWISTEJ SKALI. Układ współrzędnych SVG jest w centymetrach (1 jednostka = 1 cm),
 * więc obraz, meble i sylwetka (172 cm) są zawsze we właściwych proporcjach — niezależnie od ekranu.
 */
const VIEW_W = 440; // szerokość widocznej ściany, cm
const WALL_H = 270; // widoczna wysokość ściany, cm
const FLOOR_H = 26;
const VIEW_H = WALL_H + FLOOR_H;
const FLOOR_Y = WALL_H; // y podłogi w układzie SVG
const PERSON_CM = 172;
/** Odstęp dolnej krawędzi obrazu od mebla (zasada aranżacyjna: 15–25 cm). */
const GAP_ABOVE_FURNITURE = 22;

interface Furniture {
  topCm: number; // wysokość mebla od podłogi
  centerX: number;
}

const FURNITURE: Record<RoomScene, Furniture> = {
  LIVING: { topCm: 84, centerX: 200 },
  BEDROOM: { topCm: 112, centerX: 200 },
  OFFICE: { topCm: 76, centerX: 200 },
};

const spring = { type: 'spring', stiffness: 140, damping: 22, mass: 0.9 } as const;

function y(cmFromFloor: number): number {
  return FLOOR_Y - cmFromFloor;
}

export function RoomPreview(props: RoomPreviewProps) {
  const uid = useId().replace(/:/g, '');
  const reduce = useReducedMotion();
  const transition = reduce ? { duration: 0 } : spring;

  const frameInfo = FRAME_OPTIONS.find((f) => f.code === props.frame);
  const profile = frameInfo?.profileWidthCm ?? 0;
  const pp = props.passePartout ? PASSE_PARTOUT_WIDTH_CM : 0;
  const outerW = props.artworkWidthCm + 2 * pp + 2 * profile;
  const outerH = props.artworkHeightCm + 2 * pp + 2 * profile;

  const furniture = FURNITURE[props.scene];
  let bottom = furniture.topCm + GAP_ABOVE_FURNITURE;
  // Bardzo duże formaty wieszamy niżej, by nie dotykały sufitu
  const maxTop = WALL_H - 14;
  if (bottom + outerH > maxTop) bottom = Math.max(furniture.topCm + 6, maxTop - outerH);

  const ox = furniture.centerX - outerW / 2;
  const oy = y(bottom + outerH);
  const ix = ox + profile + pp;
  const iy = oy + profile + pp;
  const isCanvasNoFrame = props.productType === 'CANVAS' && props.frame === 'NONE';
  const dimY = y(bottom) + 7;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={props.className}
      role="img"
      aria-label={`${props.imageAlt} — podgląd ${props.artworkWidthCm} × ${props.artworkHeightCm} cm na ścianie, obok sylwetka człowieka ${PERSON_CM} cm`}
    >
      <defs>
        <filter id={`shadow-${uid}`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0.6" dy="1.6" stdDeviation={isCanvasNoFrame ? 1.6 : 1.1} floodColor="#2B2926" floodOpacity="0.28" />
        </filter>
        <linearGradient id={`wall-${uid}`} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor="#EFEBE3" />
          <stop offset="1" stopColor="#E6E1D7" />
        </linearGradient>
        <clipPath id={`art-${uid}`}>
          <motion.rect initial={false} animate={{ x: ix, y: iy, width: props.artworkWidthCm, height: props.artworkHeightCm }} transition={transition} />
        </clipPath>
      </defs>

      {/* Ściana i podłoga */}
      <rect width={VIEW_W} height={WALL_H} fill={`url(#wall-${uid})`} />
      <rect y={FLOOR_Y} width={VIEW_W} height={FLOOR_H} fill="#D6CCBC" />
      <rect y={FLOOR_Y - 8} width={VIEW_W} height={8} fill="#F6F3EE" />
      <line x1="0" x2={VIEW_W} y1={FLOOR_Y} y2={FLOOR_Y} stroke="#C9BEAC" strokeWidth="0.4" />

      <SceneFurniture scene={props.scene} />
      <Person x={372} />

      {/* Obraz */}
      <g filter={`url(#shadow-${uid})`}>
        {profile > 0 && (
          <motion.rect
            initial={false}
            animate={{ x: ox, y: oy, width: outerW, height: outerH }}
            transition={transition}
            fill={frameInfo?.previewColor}
          />
        )}
        {pp > 0 && (
          <motion.rect
            initial={false}
            animate={{ x: ox + profile, y: oy + profile, width: outerW - 2 * profile, height: outerH - 2 * profile }}
            transition={transition}
            fill="#FBFAF7"
          />
        )}
        <g clipPath={`url(#art-${uid})`}>
          <motion.image
            href={props.imageUrl}
            preserveAspectRatio="xMidYMid slice"
            initial={false}
            animate={{ x: ix, y: iy, width: props.artworkWidthCm, height: props.artworkHeightCm }}
            transition={transition}
          />
        </g>
        {props.productType === 'CANVAS' && props.frame === 'NONE' && props.finish === 'WHITE_SIDES' && (
          <motion.rect
            initial={false}
            animate={{ x: ix, y: iy, width: props.artworkWidthCm, height: props.artworkHeightCm }}
            transition={transition}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="0.6"
          />
        )}
      </g>

      {/* Wymiar — jak miara na metryczce galeryjnej */}
      <motion.g initial={false} animate={{ opacity: 1 }} transition={transition}>
        <motion.line initial={false} animate={{ x1: ox, x2: ox + outerW, y1: dimY, y2: dimY }} transition={transition} stroke="#6E6A62" strokeWidth="0.35" />
        <motion.line initial={false} animate={{ x1: ox, x2: ox, y1: dimY - 2, y2: dimY + 2 }} transition={transition} stroke="#6E6A62" strokeWidth="0.35" />
        <motion.line initial={false} animate={{ x1: ox + outerW, x2: ox + outerW, y1: dimY - 2, y2: dimY + 2 }} transition={transition} stroke="#6E6A62" strokeWidth="0.35" />
      </motion.g>
      <text x={furniture.centerX} y={dimY + 6.5} textAnchor="middle" fontSize="5" fill="#2B2926" fontFamily="Instrument Sans Variable, system-ui" className="tabular">
        {formatCm(outerW)} cm
      </text>
    </svg>
  );
}

function formatCm(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',');
}

function SceneFurniture({ scene }: { scene: RoomScene }) {
  const ink = '#3A3733';
  if (scene === 'LIVING') {
    // Sofa 210 cm, wys. oparcia 84 cm
    const x0 = 95;
    return (
      <g>
        {/* lampa podłogowa */}
        <line x1="62" x2="62" y1={y(0)} y2={y(150)} stroke={ink} strokeWidth="1.1" />
        <path d={`M48 ${y(150)} L76 ${y(150)} L70 ${y(172)} L54 ${y(172)} Z`} fill="#E9E1D2" stroke={ink} strokeWidth="0.5" />
        <ellipse cx="62" cy={y(0.6)} rx="9" ry="1.2" fill={ink} />
        {/* sofa */}
        <rect x={x0} y={y(84)} width="210" height="40" rx="7" fill="#B5AC9E" />
        <rect x={x0 - 4} y={y(62)} width="20" height="46" rx="6" fill="#A79E8F" />
        <rect x={x0 + 194} y={y(62)} width="20" height="46" rx="6" fill="#A79E8F" />
        <rect x={x0 + 10} y={y(46)} width="190" height="30" rx="4" fill="#C2BAAD" />
        <line x1={x0 + 105} x2={x0 + 105} y1={y(46)} y2={y(16)} stroke="#AFA698" strokeWidth="0.5" />
        <rect x={x0 + 4} y={y(16)} width="202" height="8" fill="#9E9586" />
        <rect x={x0 + 12} y={y(8)} width="3" height="8" fill={ink} />
        <rect x={x0 + 195} y={y(8)} width="3" height="8" fill={ink} />
        {/* poduszka */}
        <rect x={x0 + 150} y={y(70)} width="34" height="28" rx="5" fill="#A8875A" opacity="0.85" />
      </g>
    );
  }
  if (scene === 'BEDROOM') {
    // Łóżko 160 cm, wezgłowie 112 cm
    const x0 = 120;
    return (
      <g>
        <rect x={x0} y={y(112)} width="160" height="112" rx="3" fill="#CFC5B5" />
        <rect x={x0 - 6} y={y(48)} width="172" height="34" rx="3" fill="#EFE9DF" />
        <rect x={x0 + 10} y={y(64)} width="64" height="20" rx="6" fill="#FBF8F2" />
        <rect x={x0 + 86} y={y(64)} width="64" height="20" rx="6" fill="#FBF8F2" />
        <rect x={x0 - 6} y={y(48)} width="172" height="14" fill="#A8875A" opacity="0.55" />
        {/* szafki nocne */}
        <rect x={x0 - 52} y={y(52)} width="40" height="52" fill="#C8A27A" />
        <rect x={x0 + 172} y={y(52)} width="40" height="52" fill="#C8A27A" />
        <rect x={x0 - 42} y={y(78)} width="16" height="26" rx="8" fill="#E9E1D2" />
      </g>
    );
  }
  // Biuro: biurko 140 cm, wys. 76 cm + krzesło
  const x0 = 130;
  return (
    <g>
      <rect x={x0} y={y(76)} width="140" height="4" fill="#C8A27A" />
      <rect x={x0 + 6} y={y(72)} width="2.5" height="72" fill={ink} />
      <rect x={x0 + 131.5} y={y(72)} width="2.5" height="72" fill={ink} />
      <rect x={x0 + 80} y={y(104)} width="44" height="28" rx="1.5" fill={ink} />
      <rect x={x0 + 100} y={y(76)} width="4" height="4" fill={ink} />
      <rect x={x0 + 20} y={y(84)} width="18" height="8" fill="#5E5A43" />
      <path d={`M${x0 + 46} ${y(96)} h28 v40 h-28 z`} fill="#3B3834" />
      <rect x={x0 + 44} y={y(52)} width="32" height="6" fill="#3B3834" />
      <line x1={x0 + 60} x2={x0 + 60} y1={y(46)} y2={y(6)} stroke="#3B3834" strokeWidth="2" />
      <line x1={x0 + 46} x2={x0 + 74} y1={y(3)} y2={y(3)} stroke="#3B3834" strokeWidth="2" />
    </g>
  );
}

/** Sylwetka 172 cm — punkt odniesienia skali. */
function Person({ x }: { x: number }) {
  const s = PERSON_CM / 172;
  const top = y(PERSON_CM);
  return (
    <g transform={`translate(${x} ${top}) scale(${s})`}>
      <g fill="#8C867C" opacity="0.5">
        <circle cx="0" cy="11" r="10" />
        <rect x="-3.5" y="20" width="7" height="6" />
        {/* tułów */}
        <path d="M-18 30 Q-18 25 -13 25 L13 25 Q18 25 18 30 L15 92 L-15 92 Z" />
        {/* ręce */}
        <rect x="-26" y="27" width="7" height="66" rx="3.5" />
        <rect x="19" y="27" width="7" height="66" rx="3.5" />
        {/* nogi */}
        <rect x="-14.5" y="88" width="13" height="84" rx="3" />
        <rect x="1.5" y="88" width="13" height="84" rx="3" />
      </g>
      <text x="0" y="-4" textAnchor="middle" fontSize="5.4" fill="#6E6A62" fontFamily="Instrument Sans Variable, system-ui">
        {PERSON_CM} cm
      </text>
    </g>
  );
}
