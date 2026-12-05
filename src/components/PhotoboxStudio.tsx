import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  CloudUpload,
  Download,
  FlipHorizontal2,
  GripVertical,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SwitchCamera,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FRAME_COLOR_OPTIONS,
  FRAME_THEME_OPTIONS,
  PRINT_SIZE_OPTIONS,
  SAMPLE_BOOTH_PHOTOS,
  SHOT_COUNT_OPTIONS,
  type CapturedPhoto,
  type PhotoboxConfig,
  type PlacedSticker,
  type StickerTypeId,
} from '../types/photobox';
import {
  PHOTOBOX_FILTERS,
  STICKER_CATALOG,
  getFilterById,
  playCountdownBeep,
  playShutterClick,
} from '../lib/filtersAndStickers';
import { canvasToPngBlob, renderCompositePhotobox } from '../lib/frameComposer';
import { uploadViaAppsScript } from '../lib/appsScriptDrive';
import { InteractiveFramePreview } from './InteractiveFramePreview';
import { StickerSvg } from './StickerSvg';

interface PhotoboxStudioProps {
  config: PhotoboxConfig;
  onChangeConfig: React.Dispatch<React.SetStateAction<PhotoboxConfig>>;
  folderId: string;
  onGoToGallery: () => void;
  onPhotoUploaded: () => void;
  onOpenScriptSettings: () => void;
  customizerRef: React.RefObject<HTMLDivElement | null>;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const PhotoboxStudio: React.FC<PhotoboxStudioProps> = ({
  config,
  onChangeConfig,
  folderId,
  onGoToGallery,
  onPhotoUploaded,
  onOpenScriptSettings,
  customizerRef,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sessionAbortRef = useRef<boolean>(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');

  // Pool of all captured/uploaded photos (retained even when changing shotCount/size/model!)
  const [capturedPool, setCapturedPool] = useState<CapturedPhoto[]>([]);
  // Maps each frame slot index -> CapturedPhoto.id (or null)
  const [slotAssignments, setSlotAssignments] = useState<(string | null)[]>(() =>
    Array.from({ length: config.shotCount }, () => null)
  );
  const [activeSlot, setActiveSlot] = useState<number>(0);

  // Free-placed draggable stickers on the frame composite
  const [placedStickers, setPlacedStickers] = useState<PlacedSticker[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);

  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [isSessionRunning, setIsSessionRunning] = useState(false);
  const [flashVisible, setFlashVisible] = useState(false);

  const [basePreviewUrl, setBasePreviewUrl] = useState<string>('');
  const [previewRendering, setPreviewRendering] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [uploadSuccessName, setUploadSuccessName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Keep slotAssignments synced when shotCount changes (auto-fill new slots from capturedPool if available!)
  useEffect(() => {
    setSlotAssignments((prev) => {
      const next: (string | null)[] = Array.from(
        { length: config.shotCount },
        (_, idx) => {
          if (prev[idx]) return prev[idx];
          if (capturedPool.length > 0 && idx < capturedPool.length) {
            return capturedPool[idx].id;
          }
          return null;
        }
      );
      return next;
    });
    setActiveSlot((prev) => (prev >= config.shotCount ? 0 : prev));
  }, [config.shotCount, capturedPool]);

  const photoMap = useMemo(() => {
    const map = new Map<string, CapturedPhoto>();
    for (const item of capturedPool) {
      map.set(item.id, item);
    }
    return map;
  }, [capturedPool]);

  const slotUrls = useMemo(
    () =>
      slotAssignments.map((id) => (id ? photoMap.get(id)?.dataUrl ?? '' : '')),
    [slotAssignments, photoMap]
  );

  const filledSlotsCount = useMemo(
    () => slotUrls.filter((u) => Boolean(u)).length,
    [slotUrls]
  );

  const hasAnyAssignedPhoto = filledSlotsCount > 0;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (targetFacing: 'user' | 'environment' = facingMode) => {
      setCameraLoading(true);
      setCameraError(null);
      stopCamera();
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Browser tidak mendukung akses kamera.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: targetFacing,
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Izinkan akses kamera di browser atau unggah foto langsung.'
            : 'Kamera tidak terdeteksi. Anda tetap bisa unggah foto atau coba foto contoh.';
        setCameraError(msg);
        setCameraActive(false);
      } finally {
        setCameraLoading(false);
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    return () => {
      sessionAbortRef.current = true;
      stopCamera();
    };
  }, [stopCamera]);

  const handleToggleFacing = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    onChangeConfig((prev) => ({
      ...prev,
      mirrored: nextFacing === 'user',
    }));
    if (cameraActive) {
      await startCamera(nextFacing);
    }
  };

  const activeFilter = useMemo(
    () => getFilterById(config.filterId),
    [config.filterId]
  );

  const previewSources = useMemo(() => {
    if (hasAnyAssignedPhoto) {
      return slotUrls;
    }
    return Array.from(
      { length: config.shotCount },
      (_, i) => SAMPLE_BOOTH_PHOTOS[i % SAMPLE_BOOTH_PHOTOS.length]
    );
  }, [hasAnyAssignedPhoto, slotUrls, config.shotCount]);

  // Render live base preview (without placedStickers since InteractiveFramePreview renders them interactively on top!)
  useEffect(() => {
    let cancelled = false;
    setPreviewRendering(true);
    const timer = window.setTimeout(async () => {
      try {
        const canvas = await renderCompositePhotobox(
          previewSources,
          config,
          [],
          0.45
        );
        if (!cancelled) {
          setBasePreviewUrl(canvas.toDataURL('image/png'));
        }
      } catch {
        // Ignore transient render failure
      } finally {
        if (!cancelled) setPreviewRendering(false);
      }
    }, 55);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [previewSources, config]);

  const captureSingleRawFrame = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || !cameraActive || video.videoWidth === 0) return null;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.save();
    if (config.mirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    return canvas.toDataURL('image/jpeg', 0.92);
  }, [cameraActive, config.mirrored]);

  const triggerFlashAndShutter = useCallback(() => {
    if (config.soundEnabled) {
      playShutterClick();
    }
    setFlashVisible(true);
    window.setTimeout(() => setFlashVisible(false), 180);
  }, [config.soundEnabled]);

  const runCountdown = useCallback(
    async (seconds: number): Promise<boolean> => {
      for (let s = seconds; s >= 1; s--) {
        if (sessionAbortRef.current) {
          setCountdownValue(null);
          return false;
        }
        setCountdownValue(s);
        if (config.soundEnabled) {
          playCountdownBeep(s === 1);
        }
        await new Promise((r) => window.setTimeout(r, 950));
      }
      setCountdownValue(null);
      return !sessionAbortRef.current;
    },
    [config.soundEnabled]
  );

  const pushPhotoToPoolAndSlot = useCallback(
    (dataUrl: string, targetSlot: number, labelPrefix = 'Jepretan') => {
      const id = makeId('foto');
      setCapturedPool((prev) => {
        const nextNum = prev.length + 1;
        return [
          ...prev,
          {
            id,
            dataUrl,
            label: `${labelPrefix} ${nextNum}`,
            createdAt: new Date().toISOString(),
          },
        ];
      });
      setSlotAssignments((prev) => {
        const next = [...prev];
        if (targetSlot >= 0 && targetSlot < next.length) {
          next[targetSlot] = id;
        }
        return next;
      });
      return id;
    },
    []
  );

  const handleStartAutoSession = async () => {
    if (!cameraActive) {
      await startCamera(facingMode);
      await new Promise((r) => window.setTimeout(r, 450));
    }
    if (!videoRef.current || !streamRef.current) return;

    sessionAbortRef.current = false;
    setIsSessionRunning(true);
    setUploadSuccessName(null);
    setUploadError(null);

    const startFromFull = filledSlotsCount === config.shotCount;
    const workingSlots = startFromFull
      ? Array.from({ length: config.shotCount }, () => null as string | null)
      : [...slotAssignments];

    if (startFromFull) {
      setSlotAssignments(workingSlots);
    }

    for (let idx = 0; idx < config.shotCount; idx++) {
      if (workingSlots[idx]) continue;
      if (sessionAbortRef.current) break;

      setActiveSlot(idx);
      const completed = await runCountdown(config.countdownSec);
      if (!completed) break;

      const raw = captureSingleRawFrame();
      if (raw) {
        triggerFlashAndShutter();
        const newId = pushPhotoToPoolAndSlot(raw, idx, 'Jepretan');
        workingSlots[idx] = newId;
      }

      if (idx < config.shotCount - 1 && !sessionAbortRef.current) {
        await new Promise((r) => window.setTimeout(r, 850));
      }
    }

    setIsSessionRunning(false);
    setCountdownValue(null);
  };

  const handleCaptureSingleSlot = async (targetSlot = activeSlot) => {
    if (!cameraActive) {
      await startCamera(facingMode);
      await new Promise((r) => window.setTimeout(r, 450));
    }
    if (!videoRef.current || !streamRef.current) return;

    sessionAbortRef.current = false;
    setIsSessionRunning(true);
    setActiveSlot(targetSlot);
    setUploadSuccessName(null);
    setUploadError(null);

    const ok = await runCountdown(config.countdownSec);
    if (ok) {
      const raw = captureSingleRawFrame();
      if (raw) {
        triggerFlashAndShutter();
        pushPhotoToPoolAndSlot(raw, targetSlot, 'Jepretan');
        setActiveSlot((prev) => (prev + 1) % config.shotCount);
      }
    }
    setIsSessionRunning(false);
  };

  const handleCancelSession = () => {
    sessionAbortRef.current = true;
    setIsSessionRunning(false);
    setCountdownValue(null);
  };

  const handleUseSamplePhotos = () => {
    setUploadSuccessName(null);
    setUploadError(null);
    const created: CapturedPhoto[] = SAMPLE_BOOTH_PHOTOS.map((url, idx) => ({
      id: makeId(`sample_${idx}`),
      dataUrl: url,
      label: `Contoh ${idx + 1}`,
      createdAt: new Date().toISOString(),
    }));
    setCapturedPool((prev) => [...prev, ...created]);
    setSlotAssignments(
      Array.from(
        { length: config.shotCount },
        (_, idx) => created[idx % created.length].id
      )
    );
    setActiveSlot(0);
  };

  const handleResetSlots = () => {
    setUploadSuccessName(null);
    setUploadError(null);
    setSlotAssignments(Array.from({ length: config.shotCount }, () => null));
    setActiveSlot(0);
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Gagal membaca file.'));
      reader.readAsDataURL(file);
    });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadSuccessName(null);
    setUploadError(null);

    const fileList = Array.from(files);
    Promise.all(fileList.map(readFileAsDataUrl))
      .then((dataUrls) => {
        const added: CapturedPhoto[] = dataUrls.map((url, i) => ({
          id: makeId(`upload_${i}`),
          dataUrl: url,
          label: `Unggahan ${capturedPool.length + i + 1}`,
          createdAt: new Date().toISOString(),
        }));
        setCapturedPool((prev) => [...prev, ...added]);
        setSlotAssignments((prev) => {
          const next = [...prev];
          let pointer = activeSlot;
          for (const item of added) {
            if (pointer >= config.shotCount) break;
            next[pointer] = item.id;
            pointer += 1;
          }
          return next;
        });
      })
      .catch(() => {
        setUploadError('Salah satu file foto tidak bisa dibaca.');
      });

    e.target.value = '';
  };

  const handleAssignPhotoToSlot = useCallback(
    (slotIndex: number, photoId: string) => {
      setSlotAssignments((prev) => {
        const next = [...prev];
        if (slotIndex >= 0 && slotIndex < next.length) {
          next[slotIndex] = photoId;
        }
        return next;
      });
      setActiveSlot(slotIndex);
    },
    []
  );

  const handleSwapSlots = useCallback((fromSlot: number, toSlot: number) => {
    setSlotAssignments((prev) => {
      const next = [...prev];
      const temp = next[fromSlot];
      next[fromSlot] = next[toSlot];
      next[toSlot] = temp;
      return next;
    });
    setActiveSlot(toSlot);
  }, []);

  const handleDropExternalFileToSlot = useCallback(
    (slotIndex: number, file: File) => {
      readFileAsDataUrl(file)
        .then((url) => {
          pushPhotoToPoolAndSlot(url, slotIndex, 'Unggahan');
        })
        .catch(() => {
          setUploadError('Gagal memuat foto yang dilepas.');
        });
    },
    [pushPhotoToPoolAndSlot]
  );

  const handleAddStickerAt = useCallback(
    (type: StickerTypeId, xPct: number, yPct: number) => {
      const id = makeId('stiker');
      const newSticker: PlacedSticker = {
        id,
        type,
        xPct,
        yPct,
        sizePct: type === 'datestamp' ? 22 : 14,
        rotationDeg: 0,
      };
      setPlacedStickers((prev) => [...prev, newSticker]);
      setSelectedStickerId(id);
    },
    []
  );

  const handleUpdateSticker = useCallback(
    (id: string, patch: Partial<PlacedSticker>) => {
      setPlacedStickers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
      );
    },
    []
  );

  const handleRemoveSticker = useCallback((id: string) => {
    setPlacedStickers((prev) => prev.filter((s) => s.id !== id));
    setSelectedStickerId((prev) => (prev === id ? null : prev));
  }, []);

  const handleDownloadPng = async () => {
    if (isDownloading) return;
    setUploadError(null);
    setIsDownloading(true);
    try {
      // Allow loading state to paint before heavy canvas composition
      await new Promise<void>((resolve) =>
        window.requestAnimationFrame(() => resolve())
      );
      const sources = hasAnyAssignedPhoto ? slotUrls : previewSources;
      const canvas = await renderCompositePhotobox(
        sources,
        config,
        placedStickers,
        1
      );
      const blob = await canvasToPngBlob(canvas);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = (config.frameTitle || 'suci-box')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      link.href = url;
      link.download = `sucibox-${slug || 'foto'}-${Date.now()}.png`;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      window.setTimeout(() => {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
        URL.revokeObjectURL(url);
      }, 8000);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Gagal menyiapkan file PNG untuk diunduh.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSaveToDrive = async () => {
    setUploadError(null);
    setUploadSuccessName(null);
    setIsUploading(true);
    try {
      const sources = hasAnyAssignedPhoto ? slotUrls : previewSources;
      const canvas = await renderCompositePhotobox(
        sources,
        config,
        placedStickers,
        1
      );
      const blob = await canvasToPngBlob(canvas);
      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, '-')
        .slice(0, 19);
      const filename = `SuciBox_${config.printSize}_${timestamp}.png`;

      const sizeLabel =
        PRINT_SIZE_OPTIONS.find((s) => s.id === config.printSize)?.label ??
        config.printSize;

      const meta = {
        description: `${config.frameTitle} · ${config.shotCount} Foto · ${sizeLabel} · Filter ${activeFilter.label}`,
        appProperties: {
          app: 'suci-box',
          printSize: config.printSize,
          shotCount: String(config.shotCount),
          filterLabel: activeFilter.label,
          frameTheme: config.frameTheme,
          frameTitle: config.frameTitle.slice(0, 80),
        },
      };

      const uploaded = await uploadViaAppsScript(blob, filename, folderId, meta);
      setUploadSuccessName(uploaded.name);
      onPhotoUploaded();
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan foto ke Google Drive.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Studio Intro Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200 mb-6 sm:mb-8">
        <div>
          <p className="text-xs font-medium text-zinc-500 mb-1.5">
            Studio Photobox · Tersimpan ke Google Drive
          </p>
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111113] text-balance"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Abadikan momen spesial dalam bingkai pilihanmu.
          </h1>
        </div>
        <div className="flex items-center gap-3 text-xs text-zinc-500 tabular-nums shrink-0">
          <span>
            {filledSlotsCount}/{config.shotCount} slot terisi
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {PRINT_SIZE_OPTIONS.find((s) => s.id === config.printSize)?.label}
          </span>
          <span aria-hidden="true">·</span>
          <span>{activeFilter.label}</span>
        </div>
      </div>

      {/* Main 2-Column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT / CENTER STAGE: Camera Viewfinder, Filters, Captured Pool & Sticker Tray */}
        <section className="lg:col-span-7 space-y-6">
          {/* Dark Viewfinder Chamber */}
          <div className="relative rounded-2xl overflow-hidden bg-[#111113] aspect-[4/3] border border-zinc-200">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover transition-opacity duration-200 ${
                cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
              style={{
                filter: activeFilter.cssFilter,
                transform: config.mirrored ? 'scaleX(-1)' : 'none',
              }}
            />

            {cameraActive && activeFilter.tintColor && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundColor: activeFilter.tintColor,
                  mixBlendMode:
                    activeFilter.tintBlend === 'screen'
                      ? 'screen'
                      : activeFilter.tintBlend === 'overlay'
                        ? 'overlay'
                        : 'soft-light',
                }}
              />
            )}

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                <img
                  src={SAMPLE_BOOTH_PHOTOS[activeSlot % SAMPLE_BOOTH_PHOTOS.length]}
                  alt="Pratinjau suasana bilik foto"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                  style={{ filter: activeFilter.cssFilter }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/45" />
                <div className="relative z-10 max-w-md space-y-4">
                  <p
                    className="text-xl sm:text-2xl font-semibold text-white text-balance"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {cameraError
                      ? 'Kamera belum aktif'
                      : 'Siap untuk sesi foto bersama?'}
                  </p>
                  <p className="text-sm text-zinc-200 leading-relaxed">
                    {cameraError
                      ? cameraError
                      : 'Nyalakan kamera perangkat atau unggah foto langsung untuk ditata ke bingkai pilihanmu.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      disabled={cameraLoading}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <Camera className="w-4 h-4" />
                      <span>
                        {cameraLoading ? 'Membuka Kamera...' : 'Nyalakan Kamera'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>Upload Foto</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {cameraActive && (
              <div className="pointer-events-none absolute inset-0 border border-white/10">
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/55 text-white text-xs font-mono tabular-nums">
                  Slot {activeSlot + 1} / {config.shotCount}
                </div>
              </div>
            )}

            {countdownValue !== null && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                <span
                  className="text-8xl sm:text-9xl font-bold text-white drop-shadow-lg tabular-nums"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {countdownValue}
                </span>
              </div>
            )}

            <div
              className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-150 ${
                flashVisible ? 'opacity-95' : 'opacity-0'
              }`}
            />
          </div>

          {/* Camera Toolbar & Primary Shutter Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-zinc-200 rounded-xl p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>Matikan</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Kamera</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleFacing}
                title="Ganti kamera depan atau belakang"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <SwitchCamera className="w-3.5 h-3.5" />
                <span>{facingMode === 'user' ? 'Depan' : 'Belakang'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeConfig((p) => ({ ...p, mirrored: !p.mirrored }))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  config.mirrored
                    ? 'bg-zinc-900 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>Mirror</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeConfig((p) => ({
                    ...p,
                    soundEnabled: !p.soundEnabled,
                  }))
                }
                aria-label="Aktifkan atau matikan suara"
                className="inline-flex items-center justify-center w-9 h-9 text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
              >
                {config.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4 text-zinc-400" />
                )}
              </button>

              <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg">
                {([3, 5, 10] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      onChangeConfig((p) => ({ ...p, countdownSec: sec }))
                    }
                    className={`px-2.5 py-1 text-xs font-medium rounded-md tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                      config.countdownSec === sec
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {sec}d
                  </button>
                ))}
              </div>
            </div>

            {/* Shutter Actions */}
            <div className="flex items-center gap-2 shrink-0">
              {isSessionRunning ? (
                <button
                  type="button"
                  onClick={handleCancelSession}
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Batalkan
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleCaptureSingleSlot(activeSlot)}
                    className="px-3.5 py-2.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Jepret 1 Foto
                  </button>
                  <button
                    type="button"
                    onClick={handleStartAutoSession}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {filledSlotsCount === config.shotCount
                        ? 'Foto Ulang Semua'
                        : `Mulai Sesi (${config.shotCount} Foto)`}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Filter Strip */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#111113]">
                Filter Warna Lucu
              </h2>
              <span className="text-xs text-zinc-500">{activeFilter.label}</span>
            </div>
            <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
              {PHOTOBOX_FILTERS.map((flt) => {
                const isSelected = config.filterId === flt.id;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() =>
                      onChangeConfig((p) => ({ ...p, filterId: flt.id }))
                    }
                    className={`group flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-colors shrink-0 min-w-[82px] cursor-pointer ${
                      isSelected
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-lg border border-black/10 block"
                      style={{ background: flt.swatchGradient }}
                    />
                    <span className="text-xs font-medium whitespace-nowrap">
                      {flt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Captured Photo Pool (Drag & Drop into Frame Slots!) */}
          <div className="space-y-3 pt-4 border-t border-zinc-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#111113]">
                  Koleksi Jepretan ({capturedPool.length})
                </h2>
                <p className="text-xs text-zinc-500">
                  Seret foto di bawah ke slot bingkai di kanan, atau klik untuk mengisi Slot {activeSlot + 1}.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Unggah Foto</span>
                </button>
                <button
                  type="button"
                  onClick={handleUseSamplePhotos}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Foto Contoh</span>
                </button>
                {hasAnyAssignedPhoto && (
                  <button
                    type="button"
                    onClick={handleResetSlots}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-red-600 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Kosongkan Bingkai</span>
                  </button>
                )}
              </div>
            </div>

            {capturedPool.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                {capturedPool.map((photo) => {
                  const usedInSlots = slotAssignments
                    .map((id, i) => (id === photo.id ? i + 1 : null))
                    .filter((v): v is number => v !== null);

                  return (
                    <div
                      key={photo.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-sucibox-photo', photo.id);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100 cursor-grab active:cursor-grabbing"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          handleAssignPhotoToSlot(activeSlot, photo.id);
                          setActiveSlot((prev) => (prev + 1) % config.shotCount);
                        }}
                        title="Seret ke bingkai atau klik untuk masukkan ke slot aktif"
                        className="w-full h-full block cursor-grab active:cursor-grabbing"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={photo.label}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-full h-full object-cover"
                          style={{ filter: activeFilter.cssFilter }}
                        />
                      </button>

                      <div className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-mono flex items-center gap-1">
                        <GripVertical className="w-2.5 h-2.5 opacity-80" />
                        <span>
                          {usedInSlots.length > 0
                            ? `Slot ${usedInSlots.join(',')}`
                            : photo.label}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setCapturedPool((prev) =>
                            prev.filter((p) => p.id !== photo.id)
                          );
                          setSlotAssignments((prev) =>
                            prev.map((id) => (id === photo.id ? null : id))
                          );
                        }}
                        aria-label={`Hapus ${photo.label}`}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-black/65 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 flex items-center justify-center hover:bg-black transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-6 text-center text-xs text-zinc-500">
                Belum ada foto tersimpan. Ambil foto pakai kamera, unggah gambar, atau klik Foto Contoh di atas.
              </div>
            )}
          </div>

          {/* Cute Draggable Sticker Tray */}
          <div className="space-y-3 pt-4 border-t border-zinc-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#111113]">
                  Stiker Lucu (Seret &amp; Lepas ke Bingkai)
                </h2>
                <p className="text-xs text-zinc-500">
                  Seret stiker ke posisi mana saja di pratinjau bingkai, atau klik untuk langsung menempel.
                </p>
              </div>
              {placedStickers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPlacedStickers([]);
                    setSelectedStickerId(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-red-600 bg-white border border-zinc-200 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Hapus Semua Stiker ({placedStickers.length})
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
              {STICKER_CATALOG.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-sucibox-sticker', st.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => {
                    const offset = (placedStickers.length % 5) * 6 - 12;
                    handleAddStickerAt(st.id, 50 + offset, 45 + offset);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 p-2.5 bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl transition-colors cursor-grab active:cursor-grabbing"
                >
                  <div className="w-9 h-9 flex items-center justify-center pointer-events-none">
                    <StickerSvg type={st.id} className="max-w-full max-h-full" />
                  </div>
                  <span className="text-[11px] font-medium text-zinc-700 whitespace-nowrap">
                    {st.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* RIGHT STAGE: Interactive Frame Preview + Post-Shoot Frame & Size Customizer */}
        <aside className="lg:col-span-5 space-y-6">
          {/* Interactive Live Print Output Preview */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#111113]">
                  Pratinjau &amp; Tata Bingkai
                </h2>
                <p className="text-xs text-zinc-500">
                  {hasAnyAssignedPhoto
                    ? 'Seret foto atau stiker langsung di atas pratinjau'
                    : 'Pratinjau contoh — kamu bisa ubah ukuran & model kapan saja'}
                </p>
              </div>
              {previewRendering && (
                <RefreshCw className="w-4 h-4 text-zinc-400 animate-spin" />
              )}
            </div>

            <InteractiveFramePreview
              basePreviewUrl={basePreviewUrl}
              config={config}
              slotUrls={slotUrls}
              selectedSlot={activeSlot}
              onSelectSlot={setActiveSlot}
              onAssignPhotoToSlot={handleAssignPhotoToSlot}
              onSwapSlots={handleSwapSlots}
              onDropExternalFileToSlot={handleDropExternalFileToSlot}
              placedStickers={placedStickers}
              selectedStickerId={selectedStickerId}
              onSelectSticker={setSelectedStickerId}
              onAddStickerAt={handleAddStickerAt}
              onUpdateSticker={handleUpdateSticker}
              onRemoveSticker={handleRemoveSticker}
            />

            {/* Save & Download Actions */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleSaveToDrive}
                  disabled={isUploading}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>
                    {isUploading ? 'Menyimpan...' : 'Simpan ke Google Drive'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={isDownloading}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {isDownloading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>{isDownloading ? 'Menyiapkan PNG...' : 'Unduh PNG'}</span>
                </button>
              </div>

              {uploadError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5 space-y-2">
                  <p>{uploadError}</p>
                  <button
                    type="button"
                    onClick={onOpenScriptSettings}
                    className="font-semibold underline underline-offset-2 text-red-900 cursor-pointer"
                  >
                    Atur atau Tes URL Google Apps Script
                  </button>
                </div>
              )}

              {uploadSuccessName && (
                <div className="flex items-center justify-between gap-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Check className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      Tersimpan di Google Drive ({uploadSuccessName})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onGoToGallery}
                    className="font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lihat Galeri
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Frame, Size & Count Customizer (editable anytime, even after shooting!) */}
          <div
            ref={customizerRef}
            id="bingkai-customizer"
            className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-5"
          >
            <div>
              <h2 className="text-base font-semibold text-[#111113]">
                Atur Bingkai, Ukuran &amp; Model
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Bisa diubah bebas sebelum maupun sesudah memotret tanpa menghapus hasil foto.
              </p>
            </div>

            {/* Shot Count */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-700 block">
                Jumlah Foto per Cetak
              </label>
              <div className="grid grid-cols-5 gap-2">
                {SHOT_COUNT_OPTIONS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() =>
                      onChangeConfig((p) => ({ ...p, shotCount: count }))
                    }
                    className={`py-2 text-xs font-semibold rounded-lg border tabular-nums transition-colors cursor-pointer ${
                      config.shotCount === count
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    {count} Foto
                  </button>
                ))}
              </div>
            </div>

            {/* Print Size */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-700 block">
                Ukuran &amp; Rasio Cetak
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PRINT_SIZE_OPTIONS.map((size) => {
                  const active = config.printSize === size.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      onClick={() =>
                        onChangeConfig((p) => ({ ...p, printSize: size.id }))
                      }
                      className={`p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-white text-zinc-800 border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      <div className="text-xs font-semibold whitespace-nowrap">
                        {size.label}
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          active ? 'text-zinc-300' : 'text-zinc-500'
                        }`}
                      >
                        {size.ratioLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 12 Cute Frame Themes */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-700 block">
                Model Bingkai ({FRAME_THEME_OPTIONS.length} Pilihan)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {FRAME_THEME_OPTIONS.map((theme) => {
                  const active = config.frameTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() =>
                        onChangeConfig((p) => ({ ...p, frameTheme: theme.id }))
                      }
                      className={`p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-white text-zinc-800 border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      <div className="text-xs font-semibold whitespace-nowrap">
                        {theme.label}
                      </div>
                      <div
                        className={`text-[11px] truncate mt-0.5 ${
                          active ? 'text-zinc-300' : 'text-zinc-500'
                        }`}
                      >
                        {theme.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Frame Color */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-700 block">
                Warna Latar Bingkai
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                {FRAME_COLOR_OPTIONS.map((color) => {
                  const active = config.frameColor === color.id;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() =>
                        onChangeConfig((p) => ({ ...p, frameColor: color.id }))
                      }
                      title={color.label}
                      aria-label={color.label}
                      className={`w-9 h-9 rounded-full border transition-transform cursor-pointer flex items-center justify-center ${
                        active
                          ? 'ring-2 ring-[#E11D48] ring-offset-2 border-zinc-400 scale-105'
                          : 'border-zinc-300 hover:scale-105'
                      }`}
                      style={{ backgroundColor: color.swatch }}
                    >
                      {active && (
                        <Check
                          className={`w-4 h-4 ${
                            color.id === 'charcoal'
                              ? 'text-white'
                              : 'text-zinc-900'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Frame Caption Text */}
            <div className="space-y-3 pt-2 border-t border-zinc-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="frame-title-input"
                    className="text-xs font-semibold text-zinc-700 block mb-1"
                  >
                    Judul di Bingkai
                  </label>
                  <input
                    id="frame-title-input"
                    type="text"
                    maxLength={40}
                    value={config.frameTitle}
                    onChange={(e) =>
                      onChangeConfig((p) => ({
                        ...p,
                        frameTitle: e.target.value,
                      }))
                    }
                    placeholder="Momen Spesial"
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="frame-subtitle-input"
                    className="text-xs font-semibold text-zinc-700 block mb-1"
                  >
                    Subjudul / Catatan
                  </label>
                  <input
                    id="frame-subtitle-input"
                    type="text"
                    maxLength={40}
                    value={config.frameSubtitle}
                    onChange={(e) =>
                      onChangeConfig((p) => ({
                        ...p,
                        frameSubtitle: e.target.value,
                      }))
                    }
                    placeholder="Suci Box Studio"
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showDate}
                  onChange={(e) =>
                    onChangeConfig((p) => ({
                      ...p,
                      showDate: e.target.checked,
                    }))
                  }
                  className="rounded border-zinc-300 text-[#E11D48] focus:ring-[#E11D48]"
                />
                <span>Tampilkan tanggal hari ini di bawah bingkai</span>
              </label>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
