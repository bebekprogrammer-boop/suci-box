import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Download,
  ExternalLink,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  PRINT_SIZE_OPTIONS,
  type DriveFolderInfo,
  type DrivePhotoItem,
  type PrintSizeId,
} from '../types/photobox';
import {
  DEFAULT_DRIVE_FOLDER_ID,
  deleteViaAppsScript,
  fetchImageViaAppsScript,
  getDriveFolderUrl,
  listPhotosViaAppsScript,
  parseDriveFolderId,
} from '../lib/appsScriptDrive';

interface GalleryPageProps {
  folderId: string;
  onChangeFolderId: (nextId: string) => void;
  onGoToStudio: () => void;
  onOpenScriptSettings: () => void;
  refreshSignal: number;
}

type SizeFilter = 'all' | PrintSizeId;

interface DriveImageCardProps {
  item: DrivePhotoItem;
  onSelect: (item: DrivePhotoItem, blobUrl: string | null) => void;
}

const DriveImageCard: React.FC<DriveImageCardProps> = ({
  item,
  onSelect,
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    fetchImageViaAppsScript(item.id)
      .then((url) => {
        if (active) setBlobUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [item.id]);

  const dateText = useMemo(() => {
    if (!item.createdTime) return '';
    return new Date(item.createdTime).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, [item.createdTime]);

  const metaParts = useMemo(() => {
    const parts: string[] = [];
    if (item.appProperties?.shotCount) {
      parts.push(`${item.appProperties.shotCount} Foto`);
    }
    if (item.appProperties?.filterLabel) {
      parts.push(item.appProperties.filterLabel);
    }
    if (dateText) parts.push(dateText);
    return parts;
  }, [item.appProperties, dateText]);

  return (
    <article className="group bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(item, blobUrl)}
        className="w-full studio-mat-bg p-4 flex items-center justify-center min-h-[260px] max-h-[380px] overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E11D48]"
      >
        {blobUrl ? (
          <img
            src={blobUrl}
            alt={item.description || item.name}
            referrerPolicy="no-referrer"
            className="max-h-[340px] w-auto max-w-full object-contain rounded shadow-sm transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : failed ? (
          <div className="w-full h-56 rounded-lg bg-zinc-100 border border-zinc-200 flex flex-col items-center justify-center p-4 text-center">
            <Camera className="w-6 h-6 text-zinc-400 mb-2" />
            <span className="text-xs font-medium text-zinc-600 truncate max-w-full">
              {item.name}
            </span>
          </div>
        ) : (
          <div className="w-40 h-56 rounded-lg bg-zinc-200 animate-pulse" />
        )}
      </button>

      <div className="px-4 py-3 border-t border-zinc-100 space-y-1">
        <h3 className="text-sm font-semibold text-[#111113] truncate">
          {item.appProperties?.frameTitle ||
            item.appProperties?.birthdayTitle ||
            item.name}
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 truncate">
          {metaParts.length > 0 ? (
            metaParts.map((part, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span aria-hidden="true">·</span>}
                <span className="truncate">{part}</span>
              </React.Fragment>
            ))
          ) : (
            <span className="truncate">{item.name}</span>
          )}
        </div>
      </div>
    </article>
  );
};

export const GalleryPage: React.FC<GalleryPageProps> = ({
  folderId,
  onChangeFolderId,
  onGoToStudio,
  onOpenScriptSettings,
  refreshSignal,
}) => {
  const [photos, setPhotos] = useState<DrivePhotoItem[]>([]);
  const [folderInfo, setFolderInfo] = useState<DriveFolderInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('all');

  const [editingFolder, setEditingFolder] = useState(false);
  const [folderInput, setFolderInput] = useState(folderId);

  const [lightbox, setLightbox] = useState<{
    item: DrivePhotoItem;
    blobUrl: string | null;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DrivePhotoItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setFolderInput(folderId);
  }, [folderId]);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listPhotosViaAppsScript(folderId);
      setFolderInfo({
        id: folderId,
        name: res.folderName,
        webViewLink: getDriveFolderUrl(folderId),
      });
      setPhotos(res.files);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat foto dari folder Google Drive.'
      );
    } finally {
      setLoading(false);
    }
  }, [folderId]);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery, refreshSignal]);

  useEffect(() => {
    if (!lightbox) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleteTarget) setLightbox(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [lightbox, deleteTarget]);

  const filteredPhotos = useMemo(() => {
    if (sizeFilter === 'all') return photos;
    return photos.filter(
      (p) =>
        p.appProperties?.printSize === sizeFilter ||
        p.name.includes(sizeFilter)
    );
  }, [photos, sizeFilter]);

  const handleApplyFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseDriveFolderId(folderInput);
    onChangeFolderId(parsed);
    setEditingFolder(false);
  };

  const handleDownloadItem = (item: DrivePhotoItem, blobUrl: string | null) => {
    if (!blobUrl) return;
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = item.name || 'sucibox.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteViaAppsScript(deleteTarget.id);
      setPhotos((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      if (lightbox?.item.id === deleteTarget.id) {
        setLightbox(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menghapus foto dari Google Drive.'
      );
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Gallery Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>Google Drive</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{folderId}</span>
          </div>
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111113]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {folderInfo?.name || 'Galeri Suci Box'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadGallery()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>

          <a
            href={folderInfo?.webViewLink || getDriveFolderUrl(folderId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka di Drive</span>
          </a>

          <button
            type="button"
            onClick={() => setEditingFolder((p) => !p)}
            className="px-3.5 py-2 text-xs font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Ganti Folder
          </button>

          <button
            type="button"
            onClick={onOpenScriptSettings}
            className="px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Atur Apps Script
          </button>

          <button
            type="button"
            onClick={onGoToStudio}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Ambil Foto Baru</span>
          </button>
        </div>
      </div>

      {/* Folder URL / ID Editor */}
      {editingFolder && (
        <form
          onSubmit={handleApplyFolder}
          className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-end gap-3"
        >
          <div className="flex-1">
            <label
              htmlFor="drive-folder-input"
              className="text-xs font-semibold text-zinc-700 block mb-1"
            >
              Link atau ID Folder Google Drive
            </label>
            <input
              id="drive-folder-input"
              type="text"
              value={folderInput}
              onChange={(e) => setFolderInput(e.target.value)}
              placeholder="Tempel link folder Google Drive atau ID folder"
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFolderInput(DEFAULT_DRIVE_FOLDER_ID);
                onChangeFolderId(DEFAULT_DRIVE_FOLDER_ID);
                setEditingFolder(false);
              }}
              className="px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg whitespace-nowrap cursor-pointer"
            >
              Default
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg whitespace-nowrap cursor-pointer"
            >
              Terapkan
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar & Count */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => setSizeFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              sizeFilter === 'all'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Semua
          </button>
          {PRINT_SIZE_OPTIONS.map((size) => (
            <button
              key={size.id}
              type="button"
              onClick={() => setSizeFilter(size.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                sizeFilter === size.id
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {size.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-zinc-500 tabular-nums">
          {filteredPhotos.length} foto tersimpan
        </span>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-red-800">{error}</p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenScriptSettings}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap cursor-pointer"
            >
              Perbaiki Koneksi
            </button>
            <button
              type="button"
              onClick={() => void loadGallery()}
              className="px-3.5 py-2 text-xs font-semibold text-red-900 bg-white border border-red-300 rounded-lg hover:bg-red-100 whitespace-nowrap cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        </div>
      )}

      {/* Loading Grid */}
      {loading && photos.length === 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3"
            >
              <div className="h-64 bg-zinc-100 rounded-xl animate-pulse" />
              <div className="h-4 w-2/3 bg-zinc-100 rounded animate-pulse" />
              <div className="h-3 w-1/2 bg-zinc-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredPhotos.length === 0 && (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-4">
          <p
            className="text-xl font-semibold text-[#111113]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Belum ada foto di galeri ini
          </p>
          <p className="text-sm text-zinc-600 max-w-md mx-auto">
            {sizeFilter === 'all'
              ? 'Ambil foto pertama di Studio Suci Box lalu simpan ke Google Drive agar muncul di sini.'
              : 'Tidak ada foto dengan ukuran bingkai ini. Coba pilih tab Semua.'}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onGoToStudio}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Buka Studio Suci Box</span>
            </button>
          </div>
        </div>
      )}

      {/* Responsive Photo Grid */}
      {filteredPhotos.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredPhotos.map((item) => (
            <DriveImageCard
              key={item.id}
              item={item}
              onSelect={(selectedItem, url) =>
                setLightbox({ item: selectedItem, blobUrl: url })
              }
            />
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col md:flex-row shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex-1 studio-mat-bg p-6 flex items-center justify-center min-h-[280px] max-h-[65vh] md:max-h-[92vh]">
              {lightbox.blobUrl ? (
                <img
                  src={lightbox.blobUrl}
                  alt={lightbox.item.description || lightbox.item.name}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain rounded shadow-md"
                />
              ) : (
                <div className="w-56 h-72 bg-zinc-200 rounded animate-pulse" />
              )}
            </div>

            <div className="w-full md:w-80 p-6 flex flex-col justify-between border-t md:border-t-0 md:border-l border-zinc-200 bg-white space-y-6">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <h2
                    className="text-lg font-bold text-[#111113] break-words"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {lightbox.item.appProperties?.frameTitle ||
                      lightbox.item.appProperties?.birthdayTitle ||
                      lightbox.item.name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setLightbox(null)}
                    aria-label="Tutup tampilan penuh"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 text-xs text-zinc-600">
                  {lightbox.item.description && (
                    <p className="leading-relaxed text-zinc-700">
                      {lightbox.item.description}
                    </p>
                  )}
                  <p>
                    Nama file: <span className="font-mono">{lightbox.item.name}</span>
                  </p>
                  {lightbox.item.createdTime && (
                    <p>
                      Diambil pada:{' '}
                      {new Date(lightbox.item.createdTime).toLocaleString('id-ID')}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadItem(lightbox.item, lightbox.blobUrl)
                  }
                  disabled={!lightbox.blobUrl}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Foto PNG</span>
                </button>

                {lightbox.item.webViewLink && (
                  <a
                    href={lightbox.item.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Buka di Google Drive</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setDeleteTarget(lightbox.item)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus dari Google Drive</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
          onClick={() => !isDeleting && setDeleteTarget(null)}
        >
          <div
            className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              className="text-lg font-bold text-[#111113]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Hapus foto dari Google Drive?
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Foto <span className="font-mono font-medium text-zinc-900">{deleteTarget.name}</span> akan dihapus permanen dari folder Google Drive dan tidak dapat dikembalikan.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Foto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
