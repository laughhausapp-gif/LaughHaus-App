export type EffectId =
  | 'none'
  | 'vignette'
  | 'glow'
  | 'retro'
  | 'mirror'
  | 'split'
  | 'letterbox'
  | 'zoom'
  | 'sparkle';

export type TextStyle = 'Classic' | 'Bold' | 'Outline' | 'Highlight';

export interface TextLayer {
  id: string;
  text: string;
  color: string;
  style: TextStyle;
  size: number;
  x: number;
  y: number;
}

export interface MediaAdjust {
  brightness: number;
  contrast: number;
  saturation: number;
}

export interface MediaEdit {
  filter: string;
  effect: EffectId;
  adjust: MediaAdjust;
  texts: TextLayer[];
  trim?: [number, number];
}

export interface EditedMedia {
  src: string;
  kind: 'video' | 'photo';
  edit: MediaEdit;
}
