import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              className="text-xl font-bold text-[#111113]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Panduan Suci Box
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Cara cepat memotret, menata bingkai, dan menyimpan ke Google Drive.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ol className="space-y-3.5 text-sm text-zinc-700 leading-relaxed">
          <li>
            <span className="font-semibold text-[#111113]">01. Potret atau Unggah Foto:</span>{' '}
            Nyalakan kamera untuk sesi hitung mundur otomatis, atau unggah beberapa foto pilihan langsung ke koleksi jepretan.
          </li>
          <li>
            <span className="font-semibold text-[#111113]">02. Drag &amp; Drop Foto ke Bingkai:</span>{' '}
            Setelah selesai memotret, seret foto mana saja dari koleksi jepretan ke slot bingkai, atau tukar posisi antar slot dengan bebas.
          </li>
          <li>
            <span className="font-semibold text-[#111113]">03. Ubah Ukuran, Model &amp; Stiker:</span>{' '}
            Kamu tetap bisa mengganti jumlah foto (1–6), ukuran cetak, tema bingkai lucu, dan menyeret stiker langsung ke atas gambar kapan saja.
          </li>
          <li>
            <span className="font-semibold text-[#111113]">04. Simpan Langsung ke Google Drive:</span>{' '}
            Klik Simpan ke Google Drive tanpa perlu login — hasilnya otomatis tersimpan di folder Google Drive dan bisa langsung dilihat di halaman Galeri.
          </li>
        </ol>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
};
