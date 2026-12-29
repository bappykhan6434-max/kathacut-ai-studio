export type AspectRatio = '16:9' | '9:16' | '1:1';

export type AssetType = 'image' | 'video' | 'audio';

export interface MediaAsset {
  id: string;
  type: AssetType;
  name: string;
  url: string;
  duration: number;
  prompt?: string;
  source: 'ai' | 'upload';
  thumbnail?: string;
  waveform?: number[];
}

export type MotionPreset = 'static' | 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';
export type FilterPreset = 'none' | 'vivid' | 'warm' | 'cool' | 'bw' | 'vintage';
export type TransitionType = 'none' | 'fade' | 'slide-left' | 'slide-right' | 'zoom' | 'wipe';

export interface VisualClip {
  id: string;
  assetId: string;
  name: string;
  type: 'image' | 'video';
  startTime: number;
  duration: number;
  trimStart: number;
  scale: number;
  opacity: number;
  motion: MotionPreset;
  filter: FilterPreset;
  transitionIn: TransitionType;
  speed?: number;
  brightness?: number;
  contrast?: number;
  flipH?: boolean;
}

export interface TextClip {
  id: string;
  text: string;
  startTime: number;
  duration: number;
  fontSize: number;
  color: string;
  bgColor: string;
  position: 'top' | 'center' | 'bottom';
  animation: 'none' | 'fade' | 'pop';
  fontFamily?: string;
  stroke?: boolean;
}

export interface StickerClip {
  id: string;
  emoji: string;
  label: string;
  startTime: number;
  duration: number;
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  size: number;
  animation: 'none' | 'bounce' | 'pulse';
}

export interface AudioClip {
  id: string;
  assetId: string;
  name: string;
  startTime: number;
  duration: number;
  trimStart: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  muted: boolean;
}

export type SelectedItem =
  | { track: 'visual'; id: string }
  | { track: 'text'; id: string }
  | { track: 'sticker'; id: string }
  | { track: 'audio'; id: string }
  | null;

export interface StoryboardScene {
  id: string;
  title: string;
  visualPrompt: string;
  narration: string;
  duration: number;
  motion: MotionPreset;
}

export interface AISettings {
  provider: 'demo' | 'gemini' | 'openai';
  apiKey: string;
}
