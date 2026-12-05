import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, RefreshCw, X } from 'lucide-react';
import {
  APPS_SCRIPT_CODE_TEMPLATE,
  DEFAULT_DRIVE_FOLDER_ID,
  FALLBACK_APPS_SCRIPT_URL,
  getStoredAppsScriptUrl,
  listPhotosViaAppsScript,
  parseDriveFolderId,
  setStoredAppsScriptUrl,
} from '../lib/appsScriptDrive';

interface AppsScriptModalProps {
  open: boolean;
  onClose: () => void;
  folderId: string;
  onChangeFolderId: (nextId: string) => void;
  onSaved: () => void;
}

export const AppsScriptModal: React.FC<AppsScriptModalProps> = ({
  open,
  onClose,
  folderId,
  onChangeFolderId,
  onSaved,
}) => {
  const [scriptUrl, setScriptUrl] = useState(getStoredAppsScriptUrl());
  const [folderInput, setFolderInput] = useState(folderId);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    if (!open) return;
    setScriptUrl(getStoredAppsScriptUrl());
    setFolderInput(folderId);
    setTestResult(null);
  }, [open, folderId]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanScript = scriptUrl.trim();
    if (!cleanScript.startsWith('https://script.google.com/')) {
      setTestResult({
        ok: false,
        message:
          'URL harus diawali https://script.google.com/macros/s/.../exec',
      });
      return;
    }

    const parsedFolder = folderInput.trim()
      ? parseDriveFolderId(folderInput)
      : '';

    setTesting(true);
    setTestResult(null);
    try {
      const res = await listPhotosViaAppsScript(parsedFolder, cleanScript);
      setStoredAppsScriptUrl(cleanScript);
      const finalFolderId = res.folderId || parsedFolder || DEFAULT_DRIVE_FOLDER_ID;
      onChangeFolderId(finalFolderId);
      setFolderInput(finalFolderId);
      setTestResult({
        ok: true,
        message: `Terhubung ke folder "${res.folderName}" (${res.files.length} foto).`,
      });
      onSaved();
    } catch (err) {
      setTestResult({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Gagal terhubung ke Google Apps Script.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE_TEMPLATE);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setShowCode(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              className="text-xl font-bold text-[#111113]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Pengaturan Koneksi Google Drive
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Terhubung via Google Apps Script tanpa login akun Google.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveAndTest} className="space-y-4">
          <div>
            <label
              htmlFor="apps-script-url-input"
              className="text-xs font-semibold text-zinc-700 block mb-1"
            >
              URL Web App Google Apps Script (/exec)
            </label>
            <input
              id="apps-script-url-input"
              type="url"
              required
              value={scriptUrl}
              onChange={(e) => setScriptUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
            />
          </div>

          <div>
            <label
              htmlFor="apps-script-folder-input"
              className="text-xs font-semibold text-zinc-700 block mb-1"
            >
              Link atau ID Folder Google Drive (kosongkan agar otomatis buat folder &quot;Suci Box Galeri&quot;)
            </label>
            <input
              id="apps-script-folder-input"
              type="text"
              value={folderInput}
              onChange={(e) => setFolderInput(e.target.value)}
              placeholder="Tempel link folder Drive atau kosongkan"
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
            />
          </div>

          {testResult && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {testResult.message}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setScriptUrl(FALLBACK_APPS_SCRIPT_URL);
                setFolderInput(DEFAULT_DRIVE_FOLDER_ID);
                setTestResult(null);
              }}
              className="px-3 py-2 text-xs font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
            >
              Reset Default
            </button>
            <button
              type="submit"
              disabled={testing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {testing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{testing ? 'Mengetes Koneksi...' : 'Tes & Simpan Koneksi'}</span>
            </button>
          </div>
        </form>

        <div className="border-t border-zinc-200 pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-zinc-900">
                Jika muncul error 403 / akses ditolak di Apps Script:
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Buat proyek baru di script.google.com, tempel kode di bawah, lalu Deploy → Web app (Execute as: Me, Who has access: Anyone).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedCode ? 'Kode Disalin' : 'Salin Code.gs'}</span>
              </button>
              <a
                href="https://script.google.com/home/start"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Apps Script</span>
              </a>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCode((v) => !v)}
            className="text-xs font-medium text-zinc-600 underline underline-offset-2 cursor-pointer"
          >
            {showCode ? 'Sembunyikan kode Code.gs' : 'Lihat kode Code.gs'}
          </button>

          {showCode && (
            <pre className="p-3 bg-zinc-950 text-zinc-100 text-[11px] font-mono rounded-xl overflow-x-auto max-h-56 leading-relaxed">
              {APPS_SCRIPT_CODE_TEMPLATE}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
