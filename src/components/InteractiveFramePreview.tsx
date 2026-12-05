import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, RotateCw, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import type {
  PhotoboxConfig,
  PlacedSticker,
  StickerTypeId,
} from '../types/photobox';
import { getCompositeSlotRectsPct } from '../lib/frameComposer';
import { StickerSvg } from './StickerSvg';

interface InteractiveFramePreviewProps {
  basePreviewUrl: string;
  config: PhotoboxConfig;
  slotUrls: string[];
  selectedSlot: number;
  onSelectSlot: (slotIndex: number) => void;
  onAssignPhotoToSlot: (slotIndex: number, photoId: string) => void;
  onSwapSlots: (fromSlot: number, toSlot: number) => void;
  onDropExternalFileToSlot: (slotIndex: number, file: File) => void;
  placedStickers: PlacedSticker[];
  selectedStickerId: string | null;
  onSelectSticker: (id: string | null) => void;
  onAddStickerAt: (type: StickerTypeId, xPct: number, yPct: number) => void;
  onUpdateSticker: (id: string, patch: Partial<PlacedSticker>) => void;
  onRemoveSticker: (id: string) => void;
}

export const InteractiveFramePreview: React.FC<InteractiveFramePreviewProps> = ({
  basePreviewUrl,
  config,
  slotUrls,
  selectedSlot,
  onSelectSlot,
  onAssignPhotoToSlot,
  onSwapSlots,
  onDropExternalFileToSlot,
  placedStickers,
  selectedStickerId,
  onSelectSticker,
  onAddStickerAt,
  onUpdateSticker,
  onRemoveSticker,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const [stickerDropActive, setStickerDropActive] = useState(false);

  const slotRects = useMemo(() => getCompositeSlotRectsPct(config), [config]);

  const draggingStickerRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = draggingStickerRef.current;
      const box = containerRef.current;
      if (!drag || !box) return;
      const rect = box.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;

      onUpdateSticker(drag.id, {
        xPct: Math.max(4, Math.min(96, drag.origXPct + dxPct)),
        yPct: Math.max(4, Math.min(96, drag.origYPct + dyPct)),
      });
    };

    const handlePointerUp = () => {
      draggingStickerRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onUpdateSticker]);

  const selectedSticker = useMemo(
    () => placedStickers.find((s) => s.id === selectedStickerId) ?? null,
    [placedStickers, selectedStickerId]
  );

  const handleContainerDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('application/x-sucibox-sticker')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setStickerDropActive(true);
    }
  };

  const handleContainerDragLeave = () => {
    setStickerDropActive(false);
  };

  const handleContainerDrop = (e: React.DragEvent<HTMLDivElement>) => {
    setStickerDropActive(false);
    const stickerType = e.dataTransfer.getData(
      'application/x-sucibox-sticker'
    ) as StickerTypeId;
    if (!stickerType || !containerRef.current) return;

    e.preventDefault();
    e.stopPropagation();
    const rect = containerRef.current.getBoundingClientRect();
    const xPct = Math.max(
      6,
      Math.min(94, ((e.clientX - rect.left) / rect.width) * 100)
    );
    const yPct = Math.max(
      6,
      Math.min(94, ((e.clientY - rect.top) / rect.height) * 100)
    );
    onAddStickerAt(stickerType, xPct, yPct);
  };

  return (
    <div className="space-y-3">
      <div className="studio-mat-bg rounded-xl p-4 sm:p-5 flex items-center justify-center min-h-[310px]">
        {basePreviewUrl ? (
          <div
            ref={containerRef}
            onClick={() => onSelectSticker(null)}
            onDragOver={handleContainerDragOver}
            onDragLeave={handleContainerDragLeave}
            onDrop={handleContainerDrop}
            className={`relative inline-block select-none rounded shadow-md transition-shadow ${
              stickerDropActive ? 'ring-2 ring-[#E11D48] ring-offset-2' : ''
            }`}
          >
            <img
              src={basePreviewUrl}
              alt="Pratinjau bingkai Suci Box"
              referrerPolicy="no-referrer"
              draggable={false}
              className="max-h-[430px] w-auto max-w-full block rounded pointer-events-none"
            />

            {/* Interactive Slot Drop Zones */}
            {slotRects.map((slot) => {
              const hasPhoto = Boolean(slotUrls[slot.index]);
              const isHovered = hoveredSlot === slot.index;
              const isSelected = selectedSlot === slot.index;

              return (
                <div
                  key={slot.index}
                  draggable={hasPhoto}
                  onDragStart={(e) => {
                    if (!hasPhoto) return;
                    e.dataTransfer.setData(
                      'application/x-sucibox-slot',
                      String(slot.index)
                    );
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    const types = e.dataTransfer.types;
                    if (
                      types.includes('application/x-sucibox-photo') ||
                      types.includes('application/x-sucibox-slot') ||
                      types.includes('Files')
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = types.includes(
                        'application/x-sucibox-slot'
                      )
                        ? 'move'
                        : 'copy';
                      setHoveredSlot(slot.index);
                    }
                  }}
                  onDragLeave={() => {
                    setHoveredSlot((prev) =>
                      prev === slot.index ? null : prev
                    );
                  }}
                  onDrop={(e) => {
                    const stickerType = e.dataTransfer.getData(
                      'application/x-sucibox-sticker'
                    );
                    if (stickerType) {
                      // Let container handle sticker drop
                      return;
                    }

                    e.preventDefault();
                    e.stopPropagation();
                    setHoveredSlot(null);

                    const photoId = e.dataTransfer.getData(
                      'application/x-sucibox-photo'
                    );
                    if (photoId) {
                      onAssignPhotoToSlot(slot.index, photoId);
                      return;
                    }

                    const sourceSlotRaw = e.dataTransfer.getData(
                      'application/x-sucibox-slot'
                    );
                    if (sourceSlotRaw !== '') {
                      const from = Number(sourceSlotRaw);
                      if (!Number.isNaN(from) && from !== slot.index) {
                        onSwapSlots(from, slot.index);
                      }
                      return;
                    }

                    const file = e.dataTransfer.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      onDropExternalFileToSlot(slot.index, file);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSticker(null);
                    onSelectSlot(slot.index);
                  }}
                  title={
                    hasPhoto
                      ? `Slot ${slot.index + 1} (seret untuk tukar posisi atau lepas foto baru di sini)`
                      : `Slot ${slot.index + 1} (lepas foto di sini)`
                  }
                  style={{
                    left: `${slot.xPct}%`,
                    top: `${slot.yPct}%`,
                    width: `${slot.wPct}%`,
                    height: `${slot.hPct}%`,
                  }}
                  className={`absolute rounded-sm transition-colors cursor-pointer ${
                    isHovered
                      ? 'bg-[#E11D48]/20 ring-2 ring-[#E11D48]'
                      : isSelected
                        ? 'ring-2 ring-[#E11D48]/60 hover:bg-black/5'
                        : 'hover:ring-1 hover:ring-zinc-900/35'
                  }`}
                />
              );
            })}

            {/* Placed Draggable Stickers Layer */}
            {placedStickers.map((sticker) => {
              const isSelected = selectedStickerId === sticker.id;
              return (
                <div
                  key={sticker.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectSticker(sticker.id);
                    draggingStickerRef.current = {
                      id: sticker.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origXPct: sticker.xPct,
                      origYPct: sticker.yPct,
                    };
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: `${sticker.xPct}%`,
                    top: `${sticker.yPct}%`,
                    width: `${sticker.sizePct}%`,
                    transform: `translate(-50%, -50%) rotate(${sticker.rotationDeg}deg)`,
                  }}
                  className={`absolute z-20 cursor-grab active:cursor-grabbing touch-none transition-shadow ${
                    isSelected
                      ? 'ring-2 ring-[#E11D48] ring-offset-2 rounded-md bg-white/10'
                      : ''
                  }`}
                >
                  <StickerSvg
                    type={sticker.type}
                    className="w-full h-auto drop-shadow pointer-events-none"
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="w-44 h-64 rounded bg-zinc-200 animate-pulse" />
        )}
      </div>

      {/* Selected Sticker Quick Controls */}
      {selectedSticker ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs">
          <span className="font-medium text-zinc-700">
            Atur stiker terpilih
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateSticker(selectedSticker.id, {
                  sizePct: Math.max(7, selectedSticker.sizePct - 2.5),
                })
              }
              title="Perkecil stiker"
              className="p-1.5 rounded-md bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-700 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSticker(selectedSticker.id, {
                  sizePct: Math.min(36, selectedSticker.sizePct + 2.5),
                })
              }
              title="Perbesar stiker"
              className="p-1.5 rounded-md bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-700 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSticker(selectedSticker.id, {
                  rotationDeg: selectedSticker.rotationDeg - 15,
                })
              }
              title="Putar kiri"
              className="p-1.5 rounded-md bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSticker(selectedSticker.id, {
                  rotationDeg: selectedSticker.rotationDeg + 15,
                })
              }
              title="Putar kanan"
              className="p-1.5 rounded-md bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-700 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onRemoveSticker(selectedSticker.id)}
              title="Hapus stiker"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 font-medium cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-zinc-500 text-center">
          Seret foto ke slot bingkai untuk mengatur posisi, atau seret stiker lucu ke atas bingkai.
        </p>
      )}
    </div>
  );
};
