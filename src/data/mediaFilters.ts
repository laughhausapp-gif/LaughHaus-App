import { EffectId, MediaEdit, TextStyle } from '../types/media';

export const mediaFilters = [
{ name: 'Original', css: '' },
{ name: 'Vivid', css: 'saturate(1.6) contrast(1.1)' },
{ name: 'Warm', css: 'sepia(0.25) saturate(1.35) hue-rotate(-8deg) brightness(1.04)' },
{ name: 'Golden', css: 'sepia(0.45) saturate(1.5) brightness(1.05)' },
{ name: 'Cool', css: 'hue-rotate(14deg) saturate(1.1) brightness(1.03)' },
{ name: 'Crisp', css: 'contrast(1.22) saturate(1.15)' },
{ name: 'Film', css: 'sepia(0.35) contrast(1.05) brightness(0.95) saturate(0.9)' },
{ name: 'Fade', css: 'contrast(0.85) brightness(1.1) saturate(0.75)' },
{ name: 'Mono', css: 'grayscale(1) contrast(1.1)' },
{ name: 'Noir', css: 'grayscale(1) contrast(1.45) brightness(0.9)' }];


export const mediaEffects: {id: EffectId;name: string;description: string;}[] = [
{ id: 'none', name: 'None', description: 'No effect' },
{ id: 'sparkle', name: 'Sparkle', description: 'Twinkling highlights' },
{ id: 'glow', name: 'Glow', description: 'Soft dreamy bloom' },
{ id: 'zoom', name: 'Pulse', description: 'Gentle zoom in and out' },
{ id: 'retro', name: 'Retro TV', description: 'Scanlines and warm tint' },
{ id: 'mirror', name: 'Mirror', description: 'Reflect left to right' },
{ id: 'split', name: 'Double', description: 'Side-by-side copy' },
{ id: 'vignette', name: 'Vignette', description: 'Darker, focused edges' },
{ id: 'letterbox', name: 'Cinema', description: 'Widescreen bars' }];


/** Maps library effect names to the effect the editor applies. */
export const libraryEffectMap: Record<string, {effect: EffectId;filter: string;}> = {
  'Soft Glow': { effect: 'glow', filter: 'Original' },
  'Retro 8mm': { effect: 'retro', filter: 'Film' },
  'Split Frame': { effect: 'split', filter: 'Original' },
  'Slow Shutter': { effect: 'zoom', filter: 'Fade' },
  'Warm Film': { effect: 'vignette', filter: 'Warm' },
  'Crisp Pop': { effect: 'sparkle', filter: 'Crisp' }
};

export const textColors = ['#FFFFFF', '#111111', '#E51B2B', '#F5C542', '#2F80ED', '#27AE60'];
export const textStyles: TextStyle[] = ['Classic', 'Bold', 'Outline', 'Highlight'];

export const defaultEdit: MediaEdit = {
  filter: 'Original',
  effect: 'none',
  adjust: { brightness: 100, contrast: 100, saturation: 100 },
  texts: []
};

export function filterCss(edit: MediaEdit): string {
  const base = mediaFilters.find((item) => item.name === edit.filter)?.css ?? '';
  const retro = edit.effect === 'retro' ? ' sepia(0.3) contrast(1.1)' : '';
  const { brightness, contrast, saturation } = edit.adjust;
  return `${base}${retro} brightness(${brightness / 100}) contrast(${contrast / 100}) saturate(${saturation / 100})`.trim();
}