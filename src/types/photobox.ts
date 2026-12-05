import sampleCakeImg from '../assets/images/booth_sample_cake_1796490485003.jpg';
import samplePoseImg from '../assets/images/booth_sample_pose_1796490483981.jpg';
import sampleGlassesImg from '../assets/images/booth_sample_glasses_1796490485642.jpg';
import sampleCheersImg from '../assets/images/booth_sample_cheers_1796490486100.jpg';

export type FilterId =
  | 'original'
  | 'peach'
  | 'matcha'
  | 'sakura'
  | 'bw'
  | 'retro90s'
  | 'butter'
  | 'bluehour';

export type StickerTypeId =
  | 'crown'
  | 'cake'
  | 'bow'
  | 'sparkle'
  | 'heart'
  | 'cat'
  | 'sunglasses'
  | 'flower'
  | 'cherry'
  | 'camera'
  | 'partyhat'
  | 'datestamp';

export interface PlacedSticker {
  id: string;
  type: StickerTypeId;
  xPct: number; // 0..100 relative to composite frame width
  yPct: number; // 0..100 relative to composite frame height
  sizePct: number; // width % relative to composite frame width (e.g. 12)
  rotationDeg: number;
}

export type FrameThemeId =
  | 'paper'
  | 'darkroom'
  | 'gingham'
  | 'polkadot'
  | 'confetti'
  | 'ribbon'
  | 'hearts'
  | 'daisy'
  | 'stars'
  | 'striped'
  | 'polaroid'
  | 'film35mm';

export type FrameColorId =
  | 'white'
  | 'charcoal'
  | 'rose'
  | 'butter'
  | 'sage'
  | 'sky';

export type PrintSizeId =
  | 'strip-2x6'
  | 'card-4x6'
  | 'square-1x1'
  | 'portrait-3x4';

export type ShotCount = 1 | 2 | 3 | 4 | 6;

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  label: string;
  createdAt: string;
}

export interface PhotoboxConfig {
  shotCount: ShotCount;
  printSize: PrintSizeId;
  frameTheme: FrameThemeId;
  frameColor: FrameColorId;
  filterId: FilterId;
  frameTitle: string;
  frameSubtitle: string;
  showDate: boolean;
  countdownSec: 3 | 5 | 10;
  mirrored: boolean;
  soundEnabled: boolean;
}

export interface DrivePhotoItem {
  id: string;
  name: string;
  mimeType: string;
  createdTime: string;
  webViewLink?: string;
  webContentLink?: string;
  description?: string;
  appProperties?: Record<string, string>;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
  };
}

export interface DriveFolderInfo {
  id: string;
  name: string;
  webViewLink?: string;
}

export const SAMPLE_BOOTH_PHOTOS: string[] = [
  sampleCakeImg,
  samplePoseImg,
  sampleGlassesImg,
  sampleCheersImg,
];

export const PRINT_SIZE_OPTIONS: Array<{
  id: PrintSizeId;
  label: string;
  ratioLabel: string;
  width: number;
  height: number;
}> = [
  {
    id: 'strip-2x6',
    label: 'Strip 2×6',
    ratioLabel: '1:3 Vertikal',
    width: 720,
    height: 2160,
  },
  {
    id: 'card-4x6',
    label: 'Kartu 4×6',
    ratioLabel: '2:3 Cetak 4R',
    width: 1200,
    height: 1800,
  },
  {
    id: 'square-1x1',
    label: 'Kotak 1:1',
    ratioLabel: '1:1 Polaroid',
    width: 1400,
    height: 1400,
  },
  {
    id: 'portrait-3x4',
    label: 'Potret 3:4',
    ratioLabel: '3:4 Editorial',
    width: 1200,
    height: 1600,
  },
];

export const SHOT_COUNT_OPTIONS: ShotCount[] = [1, 2, 3, 4, 6];

export const FRAME_THEME_OPTIONS: Array<{
  id: FrameThemeId;
  label: string;
  description: string;
}> = [
  { id: 'paper', label: 'Kertas Polos', description: 'Minimalis tepi halus' },
  { id: 'darkroom', label: 'Darkroom', description: 'Hitam matte kontras' },
  { id: 'gingham', label: 'Kotak-Kotak', description: 'Motif piknik manis' },
  { id: 'polkadot', label: 'Polkadot', description: 'Bintik pastel ceria' },
  { id: 'confetti', label: 'Konfeti', description: 'Taburan warna pesta' },
  { id: 'ribbon', label: 'Pita Manis', description: 'Garis jahit & pita' },
  { id: 'hearts', label: 'Hati Mini', description: 'Pola hati lembut' },
  { id: 'daisy', label: 'Bunga Daisy', description: 'Bunga kecil ceria' },
  { id: 'stars', label: 'Bintang Malam', description: 'Taburan bintang & bulan' },
  { id: 'striped', label: 'Garis Permen', description: 'Garis pastel retro' },
  { id: 'polaroid', label: 'Polaroid', description: 'Margin bawah klasik' },
  { id: 'film35mm', label: 'Film 35mm', description: 'Lubang roll analog' },
];

export const FRAME_COLOR_OPTIONS: Array<{
  id: FrameColorId;
  label: string;
  bg: string;
  ink: string;
  accent: string;
  pattern: string;
  swatch: string;
}> = [
  {
    id: 'white',
    label: 'Putih Kertas',
    bg: '#FFFFFF',
    ink: '#18181B',
    accent: '#E11D48',
    pattern: '#F4F4F5',
    swatch: '#FFFFFF',
  },
  {
    id: 'charcoal',
    label: 'Arang Gelap',
    bg: '#141416',
    ink: '#FAFAFA',
    accent: '#FB7185',
    pattern: '#27272A',
    swatch: '#18181B',
  },
  {
    id: 'rose',
    label: 'Sakura Muda',
    bg: '#FFF1F2',
    ink: '#4C0519',
    accent: '#E11D48',
    pattern: '#FFE4E6',
    swatch: '#FECDD3',
  },
  {
    id: 'butter',
    label: 'Mentega',
    bg: '#FEFCE8',
    ink: '#422006',
    accent: '#D97706',
    pattern: '#FEF08A',
    swatch: '#FEF08A',
  },
  {
    id: 'sage',
    label: 'Daun Sage',
    bg: '#F2F7F4',
    ink: '#143322',
    accent: '#15803D',
    pattern: '#DCECE2',
    swatch: '#BBF7D0',
  },
  {
    id: 'sky',
    label: 'Biru Langit',
    bg: '#EFF6FF',
    ink: '#172554',
    accent: '#2563EB',
    pattern: '#DBEAFE',
    swatch: '#BFDBFE',
  },
];
