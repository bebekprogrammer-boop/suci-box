import type { FilterId, PlacedSticker, StickerTypeId } from '../types/photobox';

export interface PhotoboxFilter {
  id: FilterId;
  label: string;
  cssFilter: string;
  tintColor?: string;
  tintBlend?: GlobalCompositeOperation;
  vignetteOpacity?: number;
  grainOpacity?: number;
  swatchGradient: string;
}

export const PHOTOBOX_FILTERS: PhotoboxFilter[] = [
  {
    id: 'original',
    label: 'Asli Studio',
    cssFilter: 'none',
    swatchGradient: 'linear-gradient(135deg, #f4f4f5 0%, #d4d4d8 100%)',
  },
  {
    id: 'peach',
    label: 'Peach Glow',
    cssFilter: 'brightness(1.07) contrast(0.96) saturate(1.16) sepia(0.12)',
    tintColor: 'rgba(255, 198, 175, 0.16)',
    tintBlend: 'soft-light',
    swatchGradient: 'linear-gradient(135deg, #fed7aa 0%, #fda4af 100%)',
  },
  {
    id: 'sakura',
    label: 'Sakura Pink',
    cssFilter: 'brightness(1.06) contrast(0.94) saturate(1.12) hue-rotate(-6deg)',
    tintColor: 'rgba(251, 182, 206, 0.18)',
    tintBlend: 'screen',
    swatchGradient: 'linear-gradient(135deg, #fbcfe8 0%, #f472b6 100%)',
  },
  {
    id: 'matcha',
    label: 'Matcha Film',
    cssFilter: 'brightness(1.02) contrast(1.04) saturate(0.88) hue-rotate(8deg)',
    tintColor: 'rgba(187, 224, 194, 0.14)',
    tintBlend: 'soft-light',
    vignetteOpacity: 0.14,
    swatchGradient: 'linear-gradient(135deg, #dcfce7 0%, #86efac 100%)',
  },
  {
    id: 'butter',
    label: 'Butter Cream',
    cssFilter: 'brightness(1.08) contrast(0.92) saturate(1.08) sepia(0.14)',
    tintColor: 'rgba(254, 240, 138, 0.16)',
    tintBlend: 'soft-light',
    swatchGradient: 'linear-gradient(135deg, #fef9c3 0%, #fde047 100%)',
  },
  {
    id: 'retro90s',
    label: 'Retro 90s',
    cssFilter: 'contrast(1.1) saturate(1.18) sepia(0.22) brightness(0.99)',
    tintColor: 'rgba(245, 158, 11, 0.12)',
    tintBlend: 'overlay',
    vignetteOpacity: 0.28,
    grainOpacity: 0.08,
    swatchGradient: 'linear-gradient(135deg, #fde68a 0%, #d97706 100%)',
  },
  {
    id: 'bluehour',
    label: 'Blue Hour',
    cssFilter: 'brightness(1.02) contrast(1.08) saturate(0.94) hue-rotate(12deg)',
    tintColor: 'rgba(147, 197, 253, 0.16)',
    tintBlend: 'soft-light',
    vignetteOpacity: 0.18,
    swatchGradient: 'linear-gradient(135deg, #dbeafe 0%, #60a5fa 100%)',
  },
  {
    id: 'bw',
    label: 'Klasik B&W',
    cssFilter: 'grayscale(1) contrast(1.22) brightness(1.02)',
    vignetteOpacity: 0.25,
    grainOpacity: 0.07,
    swatchGradient: 'linear-gradient(135deg, #f4f4f5 0%, #18181b 100%)',
  },
];

export const STICKER_CATALOG: Array<{
  id: StickerTypeId;
  label: string;
}> = [
  { id: 'crown', label: 'Mahkota' },
  { id: 'cake', label: 'Kue Mini' },
  { id: 'bow', label: 'Pita Pink' },
  { id: 'sparkle', label: 'Bintang' },
  { id: 'heart', label: 'Hati Lucu' },
  { id: 'cat', label: 'Kucing' },
  { id: 'sunglasses', label: 'Kacamata' },
  { id: 'flower', label: 'Daisy' },
  { id: 'cherry', label: 'Ceri' },
  { id: 'camera', label: 'Kamera' },
  { id: 'partyhat', label: 'Topi Pesta' },
  { id: 'datestamp', label: 'Cap Tanggal' },
];

export function getFilterById(id: FilterId): PhotoboxFilter {
  return PHOTOBOX_FILTERS.find((f) => f.id === id) ?? PHOTOBOX_FILTERS[0];
}

export function drawFilterEffectsOnCanvas(
  ctx: CanvasRenderingContext2D,
  filter: PhotoboxFilter,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (filter.tintColor) {
    ctx.save();
    ctx.globalCompositeOperation = filter.tintBlend ?? 'soft-light';
    ctx.fillStyle = filter.tintColor;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  if (filter.vignetteOpacity) {
    ctx.save();
    const cx = x + w / 2;
    const cy = y + h / 2;
    const radius = Math.max(w, h) * 0.72;
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.45, cx, cy, radius);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(12,10,9,${filter.vignetteOpacity})`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  if (filter.grainOpacity) {
    ctx.save();
    ctx.globalAlpha = filter.grainOpacity;
    const step = 4;
    for (let gx = x; gx < x + w; gx += step * 3) {
      for (let gy = y; gy < y + h; gy += step * 3) {
        const luma = (gx * 73 + gy * 137) % 255;
        ctx.fillStyle = luma > 128 ? '#ffffff' : '#000000';
        ctx.fillRect(gx, gy, 2, 2);
      }
    }
    ctx.restore();
  }
}

export function drawPlacedStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  sticker: PlacedSticker,
  canvasWidth: number,
  canvasHeight: number,
  dateStamp: string
) {
  const cx = (sticker.xPct / 100) * canvasWidth;
  const cy = (sticker.yPct / 100) * canvasHeight;
  const size = (sticker.sizePct / 100) * canvasWidth;
  const half = size / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((sticker.rotationDeg * Math.PI) / 180);

  const lw = Math.max(2, size * 0.045);
  ctx.lineWidth = lw;
  ctx.strokeStyle = '#18181B';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (sticker.type) {
    case 'crown': {
      const h = size * 0.72;
      ctx.translate(-half, -h / 2);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.92);
      ctx.lineTo(size * 0.08, h * 0.24);
      ctx.lineTo(size * 0.3, h * 0.6);
      ctx.lineTo(size * 0.5, h * 0.04);
      ctx.lineTo(size * 0.7, h * 0.6);
      ctx.lineTo(size * 0.92, h * 0.24);
      ctx.lineTo(size, h * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const gems = [
        { x: size * 0.26, y: h * 0.72, c: '#E11D48' },
        { x: size * 0.5, y: h * 0.68, c: '#2563EB' },
        { x: size * 0.74, y: h * 0.72, c: '#E11D48' },
      ];
      for (const g of gems) {
        ctx.beginPath();
        ctx.arc(g.x, g.y, size * 0.055, 0, Math.PI * 2);
        ctx.fillStyle = g.c;
        ctx.fill();
      }
      break;
    }

    case 'cake': {
      ctx.translate(-half, -half);
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.roundRect(size * 0.12, size * 0.44, size * 0.76, size * 0.44, size * 0.08);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.roundRect(size * 0.12, size * 0.44, size * 0.76, size * 0.16, size * 0.06);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(size * 0.44, size * 0.22, size * 0.12, size * 0.22);
      ctx.strokeRect(size * 0.44, size * 0.22, size * 0.12, size * 0.22);

      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(size * 0.5, size * 0.13, size * 0.06, size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bow': {
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-half * 0.9, -half * 0.65, -half * 0.85, 0);
      ctx.quadraticCurveTo(-half * 0.9, half * 0.65, 0, 0);
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(half * 0.9, -half * 0.65, half * 0.85, 0);
      ctx.quadraticCurveTo(half * 0.9, half * 0.65, 0, 0);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-half * 0.12, half * 0.1);
      ctx.lineTo(-half * 0.42, half * 0.75);
      ctx.lineTo(-half * 0.08, half * 0.62);
      ctx.closePath();
      ctx.moveTo(half * 0.12, half * 0.1);
      ctx.lineTo(half * 0.42, half * 0.75);
      ctx.lineTo(half * 0.08, half * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, size * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#FFE4E6';
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sparkle': {
      const drawStar = (sx: number, sy: number, r: number, color: string) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          const rad = i % 2 === 0 ? r : r * 0.36;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawStar(-half * 0.15, 0, half * 0.65, '#FDE047');
      drawStar(half * 0.52, -half * 0.42, half * 0.34, '#FDA4AF');
      break;
    }

    case 'heart': {
      const s = size * 0.44;
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.78);
      ctx.bezierCurveTo(-s * 1.15, s * 0.15, -s * 0.95, -s * 0.85, 0, -s * 0.25);
      ctx.bezierCurveTo(s * 0.95, -s * 0.85, s * 1.15, s * 0.15, 0, s * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cat': {
      ctx.translate(-half, -half);
      // Left ear
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(size * 0.12, size * 0.68);
      ctx.lineTo(size * 0.22, size * 0.16);
      ctx.lineTo(size * 0.44, size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right ear
      ctx.beginPath();
      ctx.moveTo(size * 0.88, size * 0.68);
      ctx.lineTo(size * 0.78, size * 0.16);
      ctx.lineTo(size * 0.56, size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner pink ears
      ctx.fillStyle = '#FDA4AF';
      ctx.beginPath();
      ctx.moveTo(size * 0.18, size * 0.6);
      ctx.lineTo(size * 0.24, size * 0.28);
      ctx.lineTo(size * 0.38, size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(size * 0.82, size * 0.6);
      ctx.lineTo(size * 0.76, size * 0.28);
      ctx.lineTo(size * 0.62, size * 0.5);
      ctx.closePath();
      ctx.fill();
      // Whiskers
      ctx.beginPath();
      ctx.moveTo(size * 0.06, size * 0.72);
      ctx.lineTo(size * 0.26, size * 0.75);
      ctx.moveTo(size * 0.08, size * 0.84);
      ctx.lineTo(size * 0.26, size * 0.82);
      ctx.moveTo(size * 0.94, size * 0.72);
      ctx.lineTo(size * 0.74, size * 0.75);
      ctx.moveTo(size * 0.92, size * 0.84);
      ctx.lineTo(size * 0.74, size * 0.82);
      ctx.stroke();
      break;
    }

    case 'sunglasses': {
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.roundRect(-half * 0.92, -half * 0.3, half * 0.78, half * 0.54, half * 0.18);
      ctx.roundRect(half * 0.14, -half * 0.3, half * 0.78, half * 0.54, half * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-half * 0.14, -half * 0.1);
      ctx.lineTo(half * 0.14, -half * 0.1);
      ctx.stroke();
      // Glint lines
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, lw * 0.6);
      ctx.beginPath();
      ctx.moveTo(-half * 0.72, -half * 0.12);
      ctx.lineTo(-half * 0.52, half * 0.08);
      ctx.moveTo(half * 0.34, -half * 0.12);
      ctx.lineTo(half * 0.54, half * 0.08);
      ctx.stroke();
      break;
    }

    case 'flower': {
      const petalR = size * 0.17;
      const dist = size * 0.22;
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, petalR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cherry': {
      // Stems
      ctx.strokeStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(-half * 0.38, half * 0.22);
      ctx.quadraticCurveTo(-half * 0.1, -half * 0.55, half * 0.08, -half * 0.72);
      ctx.quadraticCurveTo(half * 0.24, -half * 0.35, half * 0.38, half * 0.28);
      ctx.stroke();

      // Leaf
      ctx.fillStyle = '#4ADE80';
      ctx.strokeStyle = '#18181B';
      ctx.beginPath();
      ctx.ellipse(half * 0.25, -half * 0.66, half * 0.24, half * 0.11, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Two cherries
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(-half * 0.38, half * 0.35, size * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(half * 0.38, half * 0.4, size * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'camera': {
      ctx.fillStyle = '#F4F4F5';
      ctx.beginPath();
      ctx.roundRect(-half * 0.85, -half * 0.45, size * 0.85, size * 0.58, size * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E11D48';
      ctx.fillRect(-half * 0.55, -half * 0.62, size * 0.28, size * 0.12);
      ctx.strokeRect(-half * 0.55, -half * 0.62, size * 0.28, size * 0.12);
      ctx.beginPath();
      ctx.arc(0, half * 0.08, size * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = '#60A5FA';
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'partyhat': {
      ctx.fillStyle = '#A78BFA';
      ctx.beginPath();
      ctx.moveTo(0, -half * 0.8);
      ctx.lineTo(-half * 0.62, half * 0.65);
      ctx.lineTo(half * 0.62, half * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, -half * 0.8, size * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(-half * 0.14, half * 0.18, size * 0.06, 0, Math.PI * 2);
      ctx.arc(half * 0.16, -half * 0.05, size * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'datestamp': {
      const fontSize = Math.max(12, Math.round(size * 0.26));
      ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(249, 115, 22, 0.85)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#FB923C';
      ctx.fillText(dateStamp, 0, 0);
      break;
    }
  }

  ctx.restore();
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playCountdownBeep(isFinal: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isFinal ? 980 : 660, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      ctx.currentTime + (isFinal ? 0.18 : 0.11)
    );
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (isFinal ? 0.2 : 0.12));
  } catch {
    // Ignore audio errors
  }
}

export function playShutterClick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const bufferSize = Math.floor(ctx.sampleRate * 0.07);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.exp(-i / (ctx.sampleRate * 0.012));
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;

    const gain = ctx.createGain();
    gain.gain.value = 0.35;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  } catch {
    // Ignore audio errors
  }
}
