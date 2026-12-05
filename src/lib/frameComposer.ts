import {
  FRAME_COLOR_OPTIONS,
  PRINT_SIZE_OPTIONS,
  type FrameThemeId,
  type PhotoboxConfig,
  type PlacedSticker,
  type PrintSizeId,
  type ShotCount,
} from '../types/photobox';
import {
  drawFilterEffectsOnCanvas,
  drawPlacedStickerOnCanvas,
  getFilterById,
} from './filtersAndStickers';

export interface SlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SlotRectPct {
  index: number;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => {
      reject(new Error(`Waktu muat gambar habis: ${src}`));
    }, 10000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error(`Gagal memuat gambar: ${src}`));
    };
    img.src = src;
  });
}

function getLayoutMetrics(
  width: number,
  height: number,
  printSize: PrintSizeId,
  frameTheme: FrameThemeId
) {
  const isFilm = frameTheme === 'film35mm';
  const isPolaroid = frameTheme === 'polaroid';
  const padX = isFilm
    ? Math.round(width * 0.088)
    : Math.round(width * 0.065);
  const padTop = Math.round(height * 0.045);
  const footerHeight = Math.round(
    isPolaroid
      ? height * 0.19
      : printSize === 'strip-2x6'
        ? height * 0.125
        : height * 0.14
  );
  const padBottom = Math.round(height * 0.032);
  const gap = Math.round(Math.min(width, height) * 0.024);

  return {
    isFilm,
    padX,
    padTop,
    footerHeight,
    padBottom,
    gap,
    contentX: padX,
    contentY: padTop,
    contentW: width - padX * 2,
    contentH: height - padTop - footerHeight - padBottom,
  };
}

function getLayoutGrid(
  printSize: PrintSizeId,
  shotCount: ShotCount,
  contentX: number,
  contentY: number,
  contentW: number,
  contentH: number,
  gap: number
): SlotRect[] {
  const rects: SlotRect[] = [];

  if (printSize === 'strip-2x6') {
    const rows = shotCount;
    const slotH = (contentH - gap * (rows - 1)) / rows;
    for (let i = 0; i < rows; i++) {
      rects.push({
        x: contentX,
        y: contentY + i * (slotH + gap),
        w: contentW,
        h: slotH,
      });
    }
    return rects;
  }

  if (printSize === 'square-1x1') {
    if (shotCount === 1) {
      rects.push({ x: contentX, y: contentY, w: contentW, h: contentH });
      return rects;
    }
    if (shotCount === 2) {
      const w = (contentW - gap) / 2;
      rects.push({ x: contentX, y: contentY, w, h: contentH });
      rects.push({ x: contentX + w + gap, y: contentY, w, h: contentH });
      return rects;
    }
    if (shotCount === 3) {
      const topH = (contentH - gap) * 0.52;
      const botH = contentH - gap - topH;
      const halfW = (contentW - gap) / 2;
      rects.push({ x: contentX, y: contentY, w: contentW, h: topH });
      rects.push({ x: contentX, y: contentY + topH + gap, w: halfW, h: botH });
      rects.push({
        x: contentX + halfW + gap,
        y: contentY + topH + gap,
        w: halfW,
        h: botH,
      });
      return rects;
    }
    if (shotCount === 4) {
      const w = (contentW - gap) / 2;
      const h = (contentH - gap) / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          rects.push({
            x: contentX + c * (w + gap),
            y: contentY + r * (h + gap),
            w,
            h,
          });
        }
      }
      return rects;
    }
    const w = (contentW - gap * 2) / 3;
    const h = (contentH - gap) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        rects.push({
          x: contentX + c * (w + gap),
          y: contentY + r * (h + gap),
          w,
          h,
        });
      }
    }
    return rects;
  }

  if (shotCount === 1) {
    rects.push({ x: contentX, y: contentY, w: contentW, h: contentH });
    return rects;
  }
  if (shotCount === 2) {
    const h = (contentH - gap) / 2;
    rects.push({ x: contentX, y: contentY, w: contentW, h });
    rects.push({ x: contentX, y: contentY + h + gap, w: contentW, h });
    return rects;
  }
  if (shotCount === 3) {
    const h = (contentH - gap * 2) / 3;
    for (let i = 0; i < 3; i++) {
      rects.push({ x: contentX, y: contentY + i * (h + gap), w: contentW, h });
    }
    return rects;
  }
  if (shotCount === 4) {
    const w = (contentW - gap) / 2;
    const h = (contentH - gap) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        rects.push({
          x: contentX + c * (w + gap),
          y: contentY + r * (h + gap),
          w,
          h,
        });
      }
    }
    return rects;
  }
  const w = (contentW - gap) / 2;
  const h = (contentH - gap * 2) / 3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      rects.push({
        x: contentX + c * (w + gap),
        y: contentY + r * (h + gap),
        w,
        h,
      });
    }
  }
  return rects;
}

export function getCompositeSlotRectsPct(config: PhotoboxConfig): SlotRectPct[] {
  const sizeDef =
    PRINT_SIZE_OPTIONS.find((s) => s.id === config.printSize) ??
    PRINT_SIZE_OPTIONS[0];
  const { width, height } = sizeDef;
  const m = getLayoutMetrics(width, height, config.printSize, config.frameTheme);
  const slots = getLayoutGrid(
    config.printSize,
    config.shotCount,
    m.contentX,
    m.contentY,
    m.contentW,
    m.contentH,
    m.gap
  );

  return slots.map((s, index) => ({
    index,
    xPct: (s.x / width) * 100,
    yPct: (s.y / height) * 100,
    wPct: (s.w / width) * 100,
    hPct: (s.h / height) * 100,
  }));
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  cssFilter: string
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = dw / dh;

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.save();
  ctx.filter = cssFilter;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
}

function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.78);
  ctx.bezierCurveTo(-s * 1.15, s * 0.15, -s * 0.95, -s * 0.85, 0, -s * 0.25);
  ctx.bezierCurveTo(s * 0.95, -s * 0.85, s * 1.15, s * 0.15, 0, s * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniDaisy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  petalColor: string,
  centerColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = petalColor;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = centerColor;
  ctx.fill();
  ctx.restore();
}

function drawFrameThemeBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: PhotoboxConfig,
  palette: { bg: string; ink: string; accent: string; pattern: string }
) {
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  const minSide = Math.min(width, height);

  if (config.frameTheme === 'gingham') {
    const cell = Math.round(minSide * 0.036);
    ctx.save();
    ctx.fillStyle = palette.pattern;
    ctx.globalAlpha = 0.65;
    for (let y = 0; y < height; y += cell * 2) {
      ctx.fillRect(0, y, width, cell);
    }
    for (let x = 0; x < width; x += cell * 2) {
      ctx.fillRect(x, 0, cell, height);
    }
    ctx.restore();
  } else if (config.frameTheme === 'polkadot') {
    const step = Math.round(minSide * 0.065);
    const radius = Math.max(4, Math.round(step * 0.19));
    ctx.save();
    ctx.fillStyle = palette.accent;
    ctx.globalAlpha = 0.22;
    let row = 0;
    for (let y = step * 0.5; y < height; y += step) {
      const offset = row % 2 === 0 ? 0 : step * 0.5;
      for (let x = offset + step * 0.35; x < width; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      row++;
    }
    ctx.restore();
  } else if (config.frameTheme === 'striped') {
    const stripeW = Math.round(minSide * 0.032);
    ctx.save();
    ctx.fillStyle = palette.pattern;
    ctx.globalAlpha = 0.72;
    for (let x = 0; x < width; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, height);
    }
    ctx.restore();
  } else if (config.frameTheme === 'hearts') {
    const step = Math.round(minSide * 0.09);
    const s = Math.max(5, Math.round(minSide * 0.014));
    ctx.save();
    ctx.globalAlpha = 0.34;
    let row = 0;
    for (let y = step * 0.45; y < height; y += step) {
      const offset = row % 2 === 0 ? 0 : step * 0.5;
      for (let x = offset + step * 0.4; x < width; x += step) {
        drawMiniHeart(ctx, x, y, s, palette.accent);
      }
      row++;
    }
    ctx.restore();
  } else if (config.frameTheme === 'daisy') {
    const step = Math.round(minSide * 0.105);
    const r = Math.max(8, Math.round(minSide * 0.022));
    ctx.save();
    ctx.globalAlpha = 0.75;
    let row = 0;
    for (let y = step * 0.4; y < height; y += step) {
      const offset = row % 2 === 0 ? 0 : step * 0.5;
      for (let x = offset + step * 0.4; x < width; x += step) {
        drawMiniDaisy(ctx, x, y, r, '#FFFFFF', '#FACC15');
      }
      row++;
    }
    ctx.restore();
  } else if (config.frameTheme === 'stars') {
    ctx.save();
    for (let i = 0; i < 48; i++) {
      const px = (((i * 211 + 31) % 1000) / 1000) * width;
      const py = (((i * 349 + 73) % 1000) / 1000) * height;
      const r = Math.max(5, minSide * (0.01 + (i % 3) * 0.004));
      ctx.fillStyle = i % 2 === 0 ? '#FACC15' : palette.accent;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const rad = k % 2 === 0 ? r : r * 0.38;
        const x = px + Math.cos(ang) * rad;
        const y = py + Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (config.frameTheme === 'confetti') {
    const colors = [palette.accent, '#FACC15', '#60A5FA', '#34D399', '#FB7185'];
    ctx.save();
    for (let i = 0; i < 64; i++) {
      const px = (((i * 193 + 47) % 1000) / 1000) * width;
      const py = (((i * 317 + 89) % 1000) / 1000) * height;
      const size = Math.max(6, minSide * (0.008 + (i % 4) * 0.003));
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.62;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((i * 42 * Math.PI) / 180);
      if (i % 3 === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-size / 2, -size * 0.28, size, size * 0.56);
      }
      ctx.restore();
    }
    ctx.restore();
  } else if (config.frameTheme === 'ribbon') {
    const pad = Math.round(minSide * 0.028);
    ctx.save();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = Math.max(2, minSide * 0.004);
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    ctx.restore();
  } else if (config.frameTheme === 'film35mm') {
    const holeW = Math.round(width * 0.032);
    const holeH = Math.round(holeW * 1.35);
    const gap = Math.round(holeH * 1.85);
    const marginX = Math.round(width * 0.022);

    ctx.save();
    ctx.fillStyle = '#F4F4F5';
    for (let y = gap * 0.45; y < height - holeH; y += gap) {
      ctx.beginPath();
      ctx.roundRect(marginX, y, holeW, holeH, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(width - marginX - holeW, y, holeW, holeH, 4);
      ctx.fill();
    }
    ctx.restore();
  }
}

export async function renderCompositePhotobox(
  photoSources: string[],
  config: PhotoboxConfig,
  placedStickers: PlacedSticker[],
  scale = 1
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, 650)),
    ]);
  }

  const sizeDef =
    PRINT_SIZE_OPTIONS.find((s) => s.id === config.printSize) ??
    PRINT_SIZE_OPTIONS[0];
  const width = Math.round(sizeDef.width * scale);
  const height = Math.round(sizeDef.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia di browser ini.');

  const colorDef =
    FRAME_COLOR_OPTIONS.find((c) => c.id === config.frameColor) ??
    FRAME_COLOR_OPTIONS[0];

  const isDarkTheme =
    config.frameTheme === 'darkroom' || config.frameTheme === 'film35mm';
  const palette = isDarkTheme
    ? {
        bg: '#131316',
        ink: '#FAFAFA',
        accent: colorDef.accent,
        pattern: '#27272A',
      }
    : {
        bg: colorDef.bg,
        ink: colorDef.ink,
        accent: colorDef.accent,
        pattern: colorDef.pattern,
      };

  drawFrameThemeBackground(ctx, width, height, config, palette);

  const m = getLayoutMetrics(width, height, config.printSize, config.frameTheme);
  const slots = getLayoutGrid(
    config.printSize,
    config.shotCount,
    m.contentX,
    m.contentY,
    m.contentW,
    m.contentH,
    m.gap
  );

  const filter = getFilterById(config.filterId);
  const loadedImages = await Promise.all(
    slots.map((_, idx) => {
      const src = photoSources[idx];
      return src ? loadImage(src).catch(() => null) : Promise.resolve(null);
    })
  );

  const now = new Date();
  const shortDateStamp = `${String(now.getDate()).padStart(2, '0')}.${String(
    now.getMonth() + 1
  ).padStart(2, '0')}.${String(now.getFullYear()).slice(-2)}`;

  const cornerRadius = m.isFilm ? 4 : Math.round(Math.min(width, height) * 0.012);

  slots.forEach((slot, idx) => {
    const img = loadedImages[idx];
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, cornerRadius);
    ctx.clip();

    if (img) {
      drawCoverImage(
        ctx,
        img,
        slot.x,
        slot.y,
        slot.w,
        slot.h,
        filter.cssFilter
      );
      drawFilterEffectsOnCanvas(ctx, filter, slot.x, slot.y, slot.w, slot.h);
    } else {
      ctx.fillStyle = isDarkTheme ? '#202024' : '#F1F0EC';
      ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
      ctx.fillStyle = isDarkTheme ? '#71717A' : '#A1A1AA';
      const numSize = Math.round(Math.min(slot.w, slot.h) * 0.14);
      ctx.font = `500 ${numSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `0${idx + 1}`,
        slot.x + slot.w / 2,
        slot.y + slot.h / 2
      );
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = isDarkTheme
      ? 'rgba(255,255,255,0.12)'
      : 'rgba(24,24,27,0.1)';
    ctx.lineWidth = Math.max(1, scale * 1.5);
    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, cornerRadius);
    ctx.stroke();
    ctx.restore();

    if (m.isFilm) {
      ctx.save();
      ctx.fillStyle = '#F59E0B';
      ctx.font = `600 ${Math.max(10, Math.round(width * 0.018))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(`0${idx + 1}A`, slot.x + 6, slot.y - 6);
      ctx.restore();
    }
  });

  // Footer editorial typography block
  const footerTop = m.contentY + m.contentH + Math.round(m.gap * 0.7);
  const footerCenterY = footerTop + m.footerHeight * 0.48;
  const centerX = width / 2;

  const patternedThemes: FrameThemeId[] = [
    'gingham',
    'confetti',
    'polkadot',
    'hearts',
    'daisy',
    'stars',
    'striped',
  ];
  if (patternedThemes.includes(config.frameTheme)) {
    ctx.save();
    ctx.fillStyle = palette.bg;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.roundRect(
      m.contentX,
      footerTop,
      m.contentW,
      m.footerHeight - Math.round(m.gap * 0.3),
      10
    );
    ctx.fill();
    ctx.restore();
  }

  const title = config.frameTitle.trim() || 'Momen Spesial';
  const subtitle = config.frameSubtitle.trim();
  const formattedDate = now.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const titleSize = Math.round(
    config.printSize === 'strip-2x6' ? width * 0.068 : width * 0.044
  );
  const subSize = Math.round(
    config.printSize === 'strip-2x6' ? width * 0.032 : width * 0.022
  );

  ctx.save();
  ctx.fillStyle = palette.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${titleSize}px "Fraunces", Georgia, serif`;

  const hasSub = Boolean(subtitle || config.showDate);
  const titleY = hasSub ? footerCenterY - titleSize * 0.34 : footerCenterY;

  ctx.fillText(title, centerX, titleY, m.contentW * 0.92);

  if (hasSub) {
    const subParts: string[] = [];
    if (subtitle) subParts.push(subtitle);
    if (config.showDate) subParts.push(formattedDate);
    ctx.font = `500 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.globalAlpha = 0.72;
    ctx.fillText(
      subParts.join('  ·  '),
      centerX,
      titleY + titleSize * 0.95,
      m.contentW * 0.92
    );
  }
  ctx.restore();

  // Render user-placed draggable stickers on top of composite
  for (const sticker of placedStickers) {
    drawPlacedStickerOnCanvas(ctx, sticker, width, height, shortDateStamp);
  }

  return canvas;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const fallbackFromDataUrl = () => {
      try {
        const dataUrl = canvas.toDataURL('image/png');
        const parts = dataUrl.split(',');
        const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bin = atob(parts[1] || '');
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          bytes[i] = bin.charCodeAt(i);
        }
        resolve(new Blob([bytes], { type: mime }));
      } catch {
        reject(new Error('Gagal membuat file gambar PNG.'));
      }
    };

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else fallbackFromDataUrl();
        },
        'image/png',
        0.92
      );
    } else {
      fallbackFromDataUrl();
    }
  });
}
