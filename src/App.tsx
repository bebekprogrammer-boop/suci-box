import { useRef, useState } from 'react';
import type { PhotoboxConfig } from './types/photobox';
import { getStoredFolderId, setStoredFolderId } from './lib/appsScriptDrive';
import { TopBar, type ActivePage } from './components/TopBar';
import { PhotoboxStudio } from './components/PhotoboxStudio';
import { GalleryPage } from './components/GalleryPage';
import { GuideModal } from './components/GuideModal';
import { AppsScriptModal } from './components/AppsScriptModal';

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('studio');
  const [guideOpen, setGuideOpen] = useState(false);
  const [scriptSettingsOpen, setScriptSettingsOpen] = useState(false);

  const [folderId, setFolderIdState] = useState<string>(() => getStoredFolderId());
  const [galleryRefreshSignal, setGalleryRefreshSignal] = useState(0);

  const customizerRef = useRef<HTMLDivElement | null>(null);

  const handleChangeFolderId = (nextId: string) => {
    setFolderIdState(nextId);
    setStoredFolderId(nextId);
  };

  const [config, setConfig] = useState<PhotoboxConfig>({
    shotCount: 4,
    printSize: 'strip-2x6',
    frameTheme: 'paper',
    frameColor: 'white',
    filterId: 'peach',
    frameTitle: 'Momen Spesial',
    frameSubtitle: 'Suci Box',
    showDate: true,
    countdownSec: 3,
    mirrored: true,
    soundEnabled: true,
  });

  const handleJumpToCustomizer = () => {
    setActivePage('studio');
    window.setTimeout(() => {
      customizerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111113]">
      <TopBar
        activePage={activePage}
        onNavigate={setActivePage}
        onJumpToCustomizer={handleJumpToCustomizer}
        onOpenGuide={() => setGuideOpen(true)}
      />

      <main className="flex-1">
        {activePage === 'studio' ? (
          <PhotoboxStudio
            config={config}
            onChangeConfig={setConfig}
            folderId={folderId}
            onGoToGallery={() => setActivePage('gallery')}
            onPhotoUploaded={() => setGalleryRefreshSignal((n) => n + 1)}
            onOpenScriptSettings={() => setScriptSettingsOpen(true)}
            customizerRef={customizerRef}
          />
        ) : (
          <GalleryPage
            folderId={folderId}
            onChangeFolderId={handleChangeFolderId}
            onGoToStudio={() => setActivePage('studio')}
            onOpenScriptSettings={() => setScriptSettingsOpen(true)}
            refreshSignal={galleryRefreshSignal}
          />
        )}
      </main>

      <footer className="border-t border-zinc-200 bg-white mt-12">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
          <span>Suci Box — Studio Photobox &amp; Galeri Foto</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActivePage('studio')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => setActivePage('gallery')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Galeri Drive
            </button>
            <button
              type="button"
              onClick={() => setScriptSettingsOpen(true)}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Koneksi Drive
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Panduan
            </button>
          </div>
        </div>
      </footer>

      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      <AppsScriptModal
        open={scriptSettingsOpen}
        onClose={() => setScriptSettingsOpen(false)}
        folderId={folderId}
        onChangeFolderId={handleChangeFolderId}
        onSaved={() => setGalleryRefreshSignal((n) => n + 1)}
      />
    </div>
  );
}
