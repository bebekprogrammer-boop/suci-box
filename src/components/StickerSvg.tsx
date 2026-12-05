import React from 'react';
import type { StickerTypeId } from '../types/photobox';

interface StickerSvgProps {
  type: StickerTypeId;
  className?: string;
}

export const StickerSvg: React.FC<StickerSvgProps> = ({ type, className = 'w-full h-auto' }) => {
  const now = new Date();
  const dateStamp = `${String(now.getDate()).padStart(2, '0')}.${String(
    now.getMonth() + 1
  ).padStart(2, '0')}.${String(now.getFullYear()).slice(-2)}`;

  switch (type) {
    case 'crown':
      return (
        <svg viewBox="0 0 100 72" className={className}>
          <path
            d="M4 64 L10 18 L31 43 L50 6 L69 43 L90 18 L96 64 Z"
            fill="#FACC15"
            stroke="#18181B"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="51" r="4.5" fill="#E11D48" />
          <circle cx="50" cy="48" r="4.5" fill="#2563EB" />
          <circle cx="74" cy="51" r="4.5" fill="#E11D48" />
        </svg>
      );

    case 'cake':
      return (
        <svg viewBox="0 0 100 100" className={className}>
          <ellipse cx="50" cy="14" rx="5.5" ry="9" fill="#F97316" />
          <rect x="44" y="22" width="12" height="22" fill="#FEF08A" stroke="#18181B" strokeWidth="4" />
          <rect x="12" y="44" width="76" height="44" rx="8" fill="#FFF1F2" stroke="#18181B" strokeWidth="4.5" />
          <rect x="12" y="44" width="76" height="16" rx="6" fill="#FB7185" stroke="#18181B" strokeWidth="4.5" />
        </svg>
      );

    case 'bow':
      return (
        <svg viewBox="0 0 100 84" className={className}>
          <path
            d="M50 38 C16 14 14 60 50 38 C86 14 86 60 50 38 Z"
            fill="#FB7185"
            stroke="#18181B"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <polygon points="44,42 30,74 46,66" fill="#FB7185" stroke="#18181B" strokeWidth="4" strokeLinejoin="round" />
          <polygon points="56,42 70,74 54,66" fill="#FB7185" stroke="#18181B" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="50" cy="38" r="9" fill="#FFE4E6" stroke="#18181B" strokeWidth="4" />
        </svg>
      );

    case 'sparkle':
      return (
        <svg viewBox="0 0 100 100" className={className}>
          <polygon
            points="42,14 49,38 72,46 49,54 42,78 35,54 12,46 35,38"
            fill="#FDE047"
            stroke="#18181B"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <polygon
            points="78,12 82,24 94,28 82,32 78,44 74,32 62,28 74,24"
            fill="#FDA4AF"
            stroke="#18181B"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'heart':
      return (
        <svg viewBox="0 0 100 90" className={className}>
          <path
            d="M50 80 C10 56 12 18 32 14 C42 12 48 20 50 26 C52 20 58 12 68 14 C88 18 90 56 50 80 Z"
            fill="#FB7185"
            stroke="#18181B"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'cat':
      return (
        <svg viewBox="0 0 100 90" className={className}>
          <polygon points="12,68 22,16 44,50" fill="#FFFFFF" stroke="#18181B" strokeWidth="4.2" strokeLinejoin="round" />
          <polygon points="88,68 78,16 56,50" fill="#FFFFFF" stroke="#18181B" strokeWidth="4.2" strokeLinejoin="round" />
          <polygon points="18,60 24,28 38,50" fill="#FDA4AF" />
          <polygon points="82,60 76,28 62,50" fill="#FDA4AF" />
          <line x1="6" y1="68" x2="26" y2="71" stroke="#18181B" strokeWidth="3.8" strokeLinecap="round" />
          <line x1="8" y1="80" x2="26" y2="78" stroke="#18181B" strokeWidth="3.8" strokeLinecap="round" />
          <line x1="94" y1="68" x2="74" y2="71" stroke="#18181B" strokeWidth="3.8" strokeLinecap="round" />
          <line x1="92" y1="80" x2="74" y2="78" stroke="#18181B" strokeWidth="3.8" strokeLinecap="round" />
        </svg>
      );

    case 'sunglasses':
      return (
        <svg viewBox="0 0 100 50" className={className}>
          <rect x="6" y="10" width="38" height="28" rx="9" fill="#18181B" stroke="#18181B" strokeWidth="4" />
          <rect x="56" y="10" width="38" height="28" rx="9" fill="#18181B" stroke="#18181B" strokeWidth="4" />
          <line x1="44" y1="20" x2="56" y2="20" stroke="#18181B" strokeWidth="4.5" />
          <line x1="15" y1="18" x2="25" y2="28" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <line x1="65" y1="18" x2="75" y2="28" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'flower':
      return (
        <svg viewBox="0 0 100 100" className={className}>
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={50 + Math.cos(rad) * 22}
                cy={50 + Math.sin(rad) * 22}
                r="16"
                fill="#FFFFFF"
                stroke="#18181B"
                strokeWidth="4"
              />
            );
          })}
          <circle cx="50" cy="50" r="15" fill="#FACC15" stroke="#18181B" strokeWidth="4" />
        </svg>
      );

    case 'cherry':
      return (
        <svg viewBox="0 0 100 100" className={className}>
          <path d="M32 62 Q45 26 54 14 Q62 34 68 64" fill="none" stroke="#15803D" strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="64" cy="20" rx="12" ry="6" transform="rotate(-24 64 20)" fill="#4ADE80" stroke="#18181B" strokeWidth="3.5" />
          <circle cx="31" cy="68" r="17" fill="#E11D48" stroke="#18181B" strokeWidth="4.2" />
          <circle cx="69" cy="70" r="17" fill="#E11D48" stroke="#18181B" strokeWidth="4.2" />
        </svg>
      );

    case 'camera':
      return (
        <svg viewBox="0 0 100 84" className={className}>
          <rect x="24" y="12" width="26" height="12" rx="3" fill="#E11D48" stroke="#18181B" strokeWidth="4" />
          <rect x="8" y="22" width="84" height="54" rx="10" fill="#F4F4F5" stroke="#18181B" strokeWidth="4.2" />
          <circle cx="50" cy="49" r="17" fill="#60A5FA" stroke="#18181B" strokeWidth="4.2" />
        </svg>
      );

    case 'partyhat':
      return (
        <svg viewBox="0 0 100 100" className={className}>
          <polygon points="50,16 18,86 82,86" fill="#A78BFA" stroke="#18181B" strokeWidth="4.5" strokeLinejoin="round" />
          <circle cx="50" cy="14" r="9" fill="#FDE047" stroke="#18181B" strokeWidth="4" />
          <circle cx="42" cy="58" r="5" fill="#FB7185" />
          <circle cx="58" cy="46" r="5" fill="#FB7185" />
        </svg>
      );

    case 'datestamp':
      return (
        <div
          className="px-2 py-0.5 text-center font-bold tracking-wider text-orange-400 whitespace-nowrap select-none"
          style={{
            fontFamily: 'var(--font-mono)',
            textShadow: '0 0 6px rgba(249,115,22,0.85)',
            fontSize: '0.85rem',
          }}
        >
          {dateStamp}
        </div>
      );
  }
};
