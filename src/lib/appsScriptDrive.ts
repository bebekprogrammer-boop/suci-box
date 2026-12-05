import type { DrivePhotoItem } from '../types/photobox';

export const DEFAULT_DRIVE_FOLDER_ID = '1O9t00OWOFCa1nbDgnB0nu5xcAAzskBu9';

export const DEFAULT_APPS_SCRIPT_URL =
  (import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined)?.trim() ||
  'https://script.google.com/macros/s/AKfycbz74XYy0dzC4_y_y0bb86Qkzo35Q0kZ6qwTtYP4X42FfuVyt85kkunLfWkkBeg1K3pPJQ/exec';

export function parseDriveFolderId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return DEFAULT_DRIVE_FOLDER_ID;
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch?.[1]) return folderMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch?.[1]) return idMatch[1];
  return trimmed;
}

export function getDriveFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${folderId}`;
}

function parseBridgeDescription(raw?: string): {
  description: string;
  appProperties?: Record<string, string>;
} {
  if (!raw) return { description: '' };
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as {
        text?: string;
        appProperties?: Record<string, string>;
      };
      return {
        description: parsed.text || '',
        appProperties: parsed.appProperties,
      };
    } catch {
      return { description: raw };
    }
  }
  return { description: raw };
}

export async function listPhotosViaAppsScript(
  folderId: string = DEFAULT_DRIVE_FOLDER_ID,
  scriptUrl: string = DEFAULT_APPS_SCRIPT_URL
): Promise<{ folderName: string; files: DrivePhotoItem[] }> {
  const url = `${scriptUrl}?action=list&folderId=${encodeURIComponent(folderId)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Gagal memuat galeri dari Google Drive (${res.status}).`);
  }
  const data = (await res.json()) as {
    ok: boolean;
    folderName?: string;
    files?: DrivePhotoItem[];
    error?: string;
  };
  if (!data.ok) {
    throw new Error(data.error || 'Gagal membaca isi folder Google Drive.');
  }
  const normalized = (data.files ?? []).map((item) => {
    const parsed = parseBridgeDescription(item.description);
    return {
      ...item,
      description: parsed.description,
      appProperties: item.appProperties || parsed.appProperties,
    };
  });
  return {
    folderName: data.folderName || 'Galeri Suci Box',
    files: normalized,
  };
}

const bridgeImageCache = new Map<string, string>();

export async function fetchImageViaAppsScript(
  fileId: string,
  scriptUrl: string = DEFAULT_APPS_SCRIPT_URL
): Promise<string> {
  const cached = bridgeImageCache.get(fileId);
  if (cached) return cached;

  const url = `${scriptUrl}?action=image&id=${encodeURIComponent(fileId)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Gagal memuat gambar (${res.status})`);
  }
  const data = (await res.json()) as {
    ok: boolean;
    dataUrl?: string;
    error?: string;
  };
  if (!data.ok || !data.dataUrl) {
    throw new Error(data.error || 'Data gambar tidak tersedia.');
  }
  bridgeImageCache.set(fileId, data.dataUrl);
  return data.dataUrl;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal mengonversi gambar.'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadViaAppsScript(
  blob: Blob,
  filename: string,
  folderId: string,
  meta: {
    description: string;
    appProperties: Record<string, string>;
  },
  scriptUrl: string = DEFAULT_APPS_SCRIPT_URL
): Promise<DrivePhotoItem> {
  const base64 = await blobToBase64(blob);
  const packedDescription = JSON.stringify({
    text: meta.description,
    appProperties: meta.appProperties,
  });

  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'upload',
      folderId,
      filename,
      base64,
      description: packedDescription,
    }),
  });

  if (!res.ok) {
    throw new Error(`Gagal mengunggah foto ke Google Drive (${res.status}).`);
  }
  const data = (await res.json()) as {
    ok: boolean;
    file?: DrivePhotoItem;
    error?: string;
  };
  if (!data.ok || !data.file) {
    throw new Error(data.error || 'Gagal menyimpan foto ke Google Drive.');
  }
  return data.file;
}

export async function deleteViaAppsScript(
  fileId: string,
  scriptUrl: string = DEFAULT_APPS_SCRIPT_URL
): Promise<void> {
  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'delete',
      fileId,
    }),
  });
  if (!res.ok) {
    throw new Error(`Gagal menghapus foto (${res.status}).`);
  }
  const data = (await res.json()) as { ok: boolean; error?: string };
  if (!data.ok) {
    throw new Error(data.error || 'Gagal menghapus foto di Google Drive.');
  }
  bridgeImageCache.delete(fileId);
}
