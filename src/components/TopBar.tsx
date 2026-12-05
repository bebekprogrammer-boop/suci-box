import React, { useState } from 'react';
import { Camera, Images, Menu, X } from 'lucide-react';

export type ActivePage = 'studio' | 'gallery';

interface TopBarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  onJumpToCustomizer: () => void;
  onOpenGuide: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  onNavigate,
  onJumpToCustomizer,
  onOpenGuide,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (action: () => void) => {
    action();
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick(() => onNavigate('studio'))}
          className="text-xl font-bold tracking-tight text-[#111113] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E11D48] rounded-sm"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Suci Box
        </button>

        {/* Zone 2: 4 clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
              activePage === 'studio'
                ? 'text-[#111113] border-[#E11D48]'
                : 'border-transparent hover:text-[#111113] hover:border-zinc-300'
            }`}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
              activePage === 'gallery'
                ? 'text-[#111113] border-[#E11D48]'
                : 'border-transparent hover:text-[#111113] hover:border-zinc-300'
            }`}
          >
            Galeri
          </button>
          <button
            type="button"
            onClick={onJumpToCustomizer}
            className="py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 border-transparent hover:text-[#111113] hover:border-zinc-300"
          >
            Bingkai
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            className="py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 border-transparent hover:text-[#111113] hover:border-zinc-300"
          >
            Panduan
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:block">
            {activePage === 'studio' ? (
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Images className="w-3.5 h-3.5" />
                <span>Buka Galeri</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Ambil Foto</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Menu navigasi"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleLinkClick(() => onNavigate('studio'))}
              className={`px-3 py-2.5 text-sm font-medium rounded-lg text-left ${
                activePage === 'studio'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-700'
              }`}
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick(() => onNavigate('gallery'))}
              className={`px-3 py-2.5 text-sm font-medium rounded-lg text-left ${
                activePage === 'gallery'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-700'
              }`}
            >
              Galeri
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick(onJumpToCustomizer)}
              className="px-3 py-2.5 text-sm font-medium rounded-lg text-left bg-zinc-100 text-zinc-700"
            >
              Bingkai
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick(onOpenGuide)}
              className="px-3 py-2.5 text-sm font-medium rounded-lg text-left bg-zinc-100 text-zinc-700"
            >
              Panduan
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
