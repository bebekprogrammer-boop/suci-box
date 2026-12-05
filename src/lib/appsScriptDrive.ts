import type { DrivePhotoItem } from '../types/photobox';

export const DEFAULT_DRIVE_FOLDER_ID = '1O9t00OWOFCa1nbDgnB0nu5xcAAzskBu9';

export const FALLBACK_APPS_SCRIPT_URL =
  (import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined)?.trim() ||
  'https://script.google.com/macros/s/AKfycbz74XYy0dzC4_y_y0bb86Qkzo35Q0kZ6qwTtYP4X42FfuVyt85kkunLfWkkBeg1K3pPJQ/exec';

const STORAGE_SCRIPT_URL_KEY = 'sucibox_apps_script_url';
const STORAGE_FOLDER_ID_KEY = 'sucibox_drive_folder_id';

export function getStoredAppsScriptUrl(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_SCRIPT_URL_KEY)?.trim();
    if (saved) return saved;
  } catch {
    // Ignore storage errors
  }
  return FALLBACK_APPS_SCRIPT_URL;
}

export function setStoredAppsScriptUrl(url: string): void {
  try {
    const clean = url.trim();
    if (!clean || clean === FALLBACK_APPS_SCRIPT_URL) {
      window.localStorage.removeItem(STORAGE_SCRIPT_URL_KEY);
    } else {
      window.localStorage.setItem(STORAGE_SCRIPT_URL_KEY, clean);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getStoredFolderId(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_FOLDER_ID_KEY)?.trim();
    if (saved) return saved;
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_DRIVE_FOLDER_ID;
}

export function setStoredFolderId(folderId: string): void {
  try {
    const clean = folderId.trim();
    if (!clean || clean === DEFAULT_DRIVE_FOLDER_ID) {
      window.localStorage.removeItem(STORAGE_FOLDER_ID_KEY);
    } else {
      window.localStorage.setItem(STORAGE_FOLDER_ID_KEY, clean);
    }
  } catch {
    // Ignore storage errors
  }
}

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

async function fetchJsonSafely<T>(
  input: string,
  init?: RequestInit
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      /failed to fetch|load failed|networkerror|cors/i.test(rawMsg)
    ) {
      throw new Error(
        'Koneksi ke Google Apps Script gagal atau diblokir oleh Google (403/CORS). Pastikan Web App Apps Script masih aktif dan disetel ke "Who has access: Anyone".'
      );
    }
    throw new Error(`Gagal menghubungi Google Apps Script: ${rawMsg}`);
  }

  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();

  if (!res.ok) {
    throw new Error(
      `Google Apps Script merespons error (${res.status}). Pastikan Web App sudah di-deploy ulang dengan akses "Anyone / Siapa saja".`
    );
  }

  if (
    !contentType.includes('application/json') &&
    text.trim().startsWith('<')
  ) {
    throw new Error(
      'Google Apps Script mengembalikan halaman HTML, bukan data JSON. Periksa izin akses Web App ("Anyone / Siapa saja") atau deploy ulang URL baru.'
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Respons dari Google Apps Script tidak valid.');
  }
}

export async function listPhotosViaAppsScript(
  folderId: string = getStoredFolderId(),
  scriptUrl: string = getStoredAppsScriptUrl()
): Promise<{ folderName: string; folderId?: string; files: DrivePhotoItem[] }> {
  const url = `${scriptUrl}?action=list&folderId=${encodeURIComponent(folderId)}`;
  const data = await fetchJsonSafely<{
    ok: boolean;
    folderName?: string;
    folderId?: string;
    files?: DrivePhotoItem[];
    error?: string;
  }>(url);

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
    folderId: data.folderId,
    files: normalized,
  };
}

const bridgeImageCache = new Map<string, string>();

export async function fetchImageViaAppsScript(
  fileId: string,
  scriptUrl: string = getStoredAppsScriptUrl()
): Promise<string> {
  const cached = bridgeImageCache.get(fileId);
  if (cached) return cached;

  const url = `${scriptUrl}?action=image&id=${encodeURIComponent(fileId)}`;
  const data = await fetchJsonSafely<{
    ok: boolean;
    dataUrl?: string;
    error?: string;
  }>(url);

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
  folderId: string = getStoredFolderId(),
  meta: {
    description: string;
    appProperties: Record<string, string>;
  },
  scriptUrl: string = getStoredAppsScriptUrl()
): Promise<DrivePhotoItem> {
  const base64 = await blobToBase64(blob);
  const packedDescription = JSON.stringify({
    text: meta.description,
    appProperties: meta.appProperties,
  });

  const data = await fetchJsonSafely<{
    ok: boolean;
    file?: DrivePhotoItem;
    error?: string;
  }>(scriptUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'upload',
      folderId,
      filename,
      mimeType: blob.type || 'image/png',
      base64,
      description: packedDescription,
    }),
  });

  if (!data.ok || !data.file) {
    throw new Error(data.error || 'Gagal menyimpan foto ke Google Drive.');
  }
  return data.file;
}

export async function deleteViaAppsScript(
  fileId: string,
  scriptUrl: string = getStoredAppsScriptUrl()
): Promise<void> {
  const data = await fetchJsonSafely<{ ok: boolean; error?: string }>(
    scriptUrl,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'delete',
        fileId,
      }),
    }
  );

  if (!data.ok) {
    throw new Error(data.error || 'Gagal menghapus foto di Google Drive.');
  }
  bridgeImageCache.delete(fileId);
}

export const APPS_SCRIPT_CODE_TEMPLATE = `function getTargetFolder(folderId) {
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (err) {
      // Jika ID folder tidak ditemukan / bukan milik akun ini, buat atau pakai folder Suci Box Galeri
    }
  }
  var folders = DriveApp.getFoldersByName('Suci Box Galeri');
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder('Suci Box Galeri');
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'list';
    if (action === 'image') {
      var id = e.parameter.id;
      var file = DriveApp.getFileById(id);
      var blob = file.getBlob();
      var base64 = Utilities.base64Encode(blob.getBytes());
      return jsonOut({
        ok: true,
        dataUrl: 'data:' + blob.getContentType() + ';base64,' + base64
      });
    }

    var folder = getTargetFolder(e && e.parameter && e.parameter.folderId);
    var filesIter = folder.getFiles();
    var files = [];
    while (filesIter.hasNext()) {
      var f = filesIter.next();
      if (f.isTrashed()) continue;
      if (f.getMimeType().indexOf('image/') !== 0) continue;
      files.push({
        id: f.getId(),
        name: f.getName(),
        mimeType: f.getMimeType(),
        createdTime: f.getDateCreated().toISOString(),
        webViewLink: f.getUrl(),
        description: f.getDescription() || ''
      });
    }
    files.sort(function(a, b) {
      return a.createdTime < b.createdTime ? 1 : -1;
    });
    return jsonOut({
      ok: true,
      folderId: folder.getId(),
      folderName: folder.getName(),
      files: files
    });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || '{}');
    if (body.action === 'delete') {
      DriveApp.getFileById(body.fileId).setTrashed(true);
      return jsonOut({ ok: true });
    }
    if (body.action === 'upload') {
      var folder = getTargetFolder(body.folderId);
      var bytes = Utilities.base64Decode(body.base64);
      var blob = Utilities.newBlob(bytes, body.mimeType || 'image/png', body.filename || 'sucibox.png');
      var created = folder.createFile(blob);
      if (body.description) created.setDescription(body.description);
      return jsonOut({
        ok: true,
        file: {
          id: created.getId(),
          name: created.getName(),
          mimeType: created.getMimeType(),
          createdTime: created.getDateCreated().toISOString(),
          webViewLink: created.getUrl(),
          description: created.getDescription() || ''
        }
      });
    }
    return jsonOut({ ok: false, error: 'Aksi tidak dikenal.' });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}`;
