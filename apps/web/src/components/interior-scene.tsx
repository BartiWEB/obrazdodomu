import { useId } from 'react';

export type InteriorVariant = 'sofa' | 'sideboard' | 'dining';
export type ArtworkShape = 'PORTRAIT' | 'LANDSCAPE' | 'SQUARE';

interface InteriorSceneProps {
  variant: InteriorVariant;
  artworkUrl: string;
  shape: ArtworkShape;
  /** Szerokość obrazu jako ułamek szerokości sceny (0–1). */
  artworkWidth?: number;
  /** dark = ciemne wnętrze (końcowe CTA), light = jasne. */
  tone?: 'light' | 'dark';
  /** Przesunięcie środka obrazu w poziomie (0–1000). */
  artworkX?: number;
  label: string;
  className?: string;
}

const RATIO: Record<ArtworkShape, number> = { PORTRAIT: 7 / 5, LANDSCAPE: 5 / 7, SQUARE: 1 };
const FLOOR = 600;

/**
 * Wnętrze z obrazem — kompozycja SVG (1000 × 750), skalowana do dowolnego kontenera (slice).
 * Zastępuje zdjęcia aranżacji, dopóki sklep nie ma własnej sesji zdjęciowej:
 * zawsze pokazuje prawdziwy obraz z katalogu i nie waży nic poza samą grafiką.
 */
export function InteriorScene({ variant, artworkUrl, shape, artworkWidth = 0.34, tone = 'light', artworkX, label, className }: InteriorSceneProps) {
  const id = useId().replace(/:/g, '');
  const dark = tone === 'dark';
  const w = artworkWidth * 1000;
  const h = w * RATIO[shape];
  const furnitureTop = variant === 'sofa' ? 470 : variant === 'sideboard' ? 500 : 420;
  const cx = artworkX ?? (variant === 'dining' ? 630 : 500);
  const bottom = variant === 'dining' ? Math.min(furnitureTop - 30, 470) : furnitureTop - 40;
  const top = Math.max(60, bottom - h);
  const x = cx - w / 2;

  const wallA = dark ? '#4A3B31' : '#E8DED1';
  const wallB = dark ? '#2B231D' : '#D6C8B6';
  const floorA = dark ? '#3A2F27' : '#CDBDA8';
  const floorB = dark ? '#211A15' : '#B9A790';

  return (
    <svg viewBox="0 0 1000 750" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label} className={className}>
      <defs>
        <linearGradient id={`wall-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={wallA} />
          <stop offset="1" stopColor={wallB} />
        </linearGradient>
        <linearGradient id={`floor-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={floorA} />
          <stop offset="1" stopColor={floorB} />
        </linearGradient>
        <filter id={`blur-${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <filter id={`shadow-${id}`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="6" dy="14" stdDeviation="12" floodColor="#1A120C" floodOpacity={dark ? 0.6 : 0.32} />
        </filter>
        <filter id={`soft-${id}`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <clipPath id={`art-${id}`}>
          <rect x={x} y={top} width={w} height={h} />
        </clipPath>
      </defs>

      <rect width="1000" height={FLOOR} fill={`url(#wall-${id})`} />
      {/* światło z okna */}
      <g filter={`url(#blur-${id})`} opacity={dark ? 0.16 : 0.5}>
        {[120, 260, 400, 540].map((sx) => (
          <polygon key={sx} points={`${sx},-40 ${sx + 70},-40 ${sx + 420},${FLOOR} ${sx + 350},${FLOOR}`} fill={dark ? '#FFD7A3' : '#FFF6E8'} />
        ))}
      </g>
      <rect y={FLOOR} width="1000" height="150" fill={`url(#floor-${id})`} />
      <rect y={FLOOR - 10} width="1000" height="10" fill={dark ? '#2A211B' : '#EEE6DB'} />

      {variant === 'dining' && dark && (
        <g>
          {Array.from({ length: 11 }, (_, i) => (
            <rect key={i} x={70 + i * 22} y="0" width="14" height={FLOOR} fill="#5A4436" opacity="0.9" />
          ))}
        </g>
      )}

      {/* obraz */}
      <g filter={`url(#shadow-${id})`}>
        <rect x={x} y={top} width={w} height={h} fill="#E9E1D4" />
        <image href={artworkUrl} x={x} y={top} width={w} height={h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#art-${id})`} />
      </g>
      <rect x={x + w} y={top + 3} width="5" height={h - 3} fill="#000" opacity="0.18" />

      {variant === 'sofa' && <Sofa id={id} />}
      {variant === 'sideboard' && <Sideboard id={id} />}
      {variant === 'dining' && <Dining id={id} dark={dark} />}
    </svg>
  );
}

function Plant({ x, scale = 1 }: { x: number; scale?: number }) {
  const leaves = [
    [-38, -150, -35],
    [30, -170, 30],
    [-10, -210, -8],
    [48, -120, 55],
    [-55, -100, -60],
    [12, -250, 10],
    [-28, -240, -25],
  ] as const;
  return (
    <g transform={`translate(${x} ${FLOOR}) scale(${scale})`}>
      <path d="M-34 0 L-28 -70 L28 -70 L34 0 Z" fill="#B7A48E" />
      <rect x="-30" y="-74" width="60" height="6" fill="#A8947D" />
      <line x1="0" y1="-72" x2="0" y2="-230" stroke="#4E5B3E" strokeWidth="3" />
      {leaves.map(([lx, ly, r], i) => (
        <ellipse key={i} cx={lx} cy={ly} rx="15" ry="38" fill={i % 2 ? '#56663F' : '#6E7F52'} transform={`rotate(${r} ${lx} ${ly})`} />
      ))}
    </g>
  );
}

function Sofa({ id }: { id: string }) {
  return (
    <g>
      <ellipse cx="500" cy={FLOOR + 8} rx="320" ry="16" fill="#1A120C" opacity="0.22" filter={`url(#soft-${id})`} />
      <rect x="215" y="440" width="570" height="110" rx="26" fill="#E6DCCD" />
      <rect x="195" y="480" width="70" height="115" rx="22" fill="#DCD0BF" />
      <rect x="735" y="480" width="70" height="115" rx="22" fill="#DCD0BF" />
      <rect x="250" y="525" width="500" height="58" rx="14" fill="#EFE7DB" />
      <line x1="500" y1="528" x2="500" y2="580" stroke="#D4C7B5" strokeWidth="2" />
      <rect x="270" y="456" width="110" height="80" rx="18" fill="#C9B79F" transform="rotate(-6 325 496)" />
      <rect x="600" y="458" width="115" height="82" rx="18" fill="#3A332D" transform="rotate(5 657 499)" />
      <rect x="520" y="470" width="90" height="66" rx="16" fill="#D8CAB6" />
      <rect x="240" y="590" width="10" height="14" fill="#5A4436" />
      <rect x="750" y="590" width="10" height="14" fill="#5A4436" />
      <Plant x={110} />
      {/* stolik z wazonem */}
      <rect x="840" y="520" width="90" height="8" fill="#6B4E37" />
      <rect x="880" y="528" width="8" height="72" fill="#6B4E37" />
      <path d="M868 520 C860 500 864 480 884 476 C904 480 908 500 900 520 Z" fill="#EDE5D9" />
    </g>
  );
}

function Sideboard({ id }: { id: string }) {
  return (
    <g>
      <ellipse cx="500" cy={FLOOR + 6} rx="240" ry="12" fill="#1A120C" opacity="0.22" filter={`url(#soft-${id})`} />
      <rect x="280" y="500" width="440" height="88" fill="#8A6545" />
      {[390, 500, 610].map((lx) => (
        <line key={lx} x1={lx} y1="506" x2={lx} y2="582" stroke="#6F4F35" strokeWidth="3" />
      ))}
      <rect x="295" y="588" width="8" height="14" fill="#3A2B20" />
      <rect x="697" y="588" width="8" height="14" fill="#3A2B20" />
      <path d="M330 500 C318 470 322 440 345 434 C368 440 372 470 360 500 Z" fill="#E9E1D4" />
      <path d="M640 500 L648 470 L672 470 L680 500 Z" fill="#2E2925" />
      <rect x="560" y="486" width="60" height="14" fill="#C9B79F" />
      <Plant x={830} scale={1.15} />
    </g>
  );
}

function Dining({ id, dark }: { id: string; dark: boolean }) {
  const wood = dark ? '#6B4E37' : '#8A6545';
  return (
    <g>
      {/* lampy wiszące */}
      {[380, 470].map((lx, i) => (
        <g key={lx}>
          <line x1={lx} y1="0" x2={lx} y2={200 + i * 30} stroke="#1A1410" strokeWidth="2" />
          <path d={`M${lx - 34} ${236 + i * 30} Q${lx} ${190 + i * 30} ${lx + 34} ${236 + i * 30} Z`} fill="#B07A4F" />
          <ellipse cx={lx} cy={240 + i * 30} rx="26" ry="8" fill="#FFD9A0" opacity="0.85" filter={`url(#soft-${id})`} />
        </g>
      ))}
      <ellipse cx="560" cy={FLOOR + 10} rx="330" ry="18" fill="#000" opacity="0.3" filter={`url(#soft-${id})`} />
      {/* krzesła (tył) */}
      {[320, 470, 640, 790].map((cxp) => (
        <path key={cxp} d={`M${cxp - 40} 600 L${cxp - 36} 470 Q${cxp} 450 ${cxp + 36} 470 L${cxp + 40} 600 Z`} fill={dark ? '#4A4038' : '#B8A894'} />
      ))}
      <rect x="230" y="540" width="660" height="22" fill={wood} />
      <rect x="270" y="562" width="14" height="40" fill={wood} />
      <rect x="836" y="562" width="14" height="40" fill={wood} />
      <path d="M540 540 C528 510 532 486 552 482 C572 486 576 510 564 540 Z" fill="#EDE5D9" />
      {[[-18, -40], [0, -58], [16, -44], [8, -66]].map(([dx, dy], i) => (
        <circle key={i} cx={552 + (dx ?? 0)} cy={482 + (dy ?? 0)} r="10" fill={i % 2 ? '#F2E9DA' : '#E3CFA9'} />
      ))}
    </g>
  );
}
