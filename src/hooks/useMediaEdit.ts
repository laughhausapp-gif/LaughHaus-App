import { useCallback, useState } from 'react';
import { EffectId, MediaAdjust, MediaEdit, TextLayer } from '../types/media';
import { defaultEdit } from '../data/mediaFilters';

export function useMediaEdit(initial?: Partial<MediaEdit>) {
  const [edit, setEdit] = useState<MediaEdit>({ ...defaultEdit, ...initial });
  const [selectedText, setSelectedText] = useState<string | null>(null);

  const setFilter = useCallback((filter: string) => setEdit((e) => ({ ...e, filter })), []);
  const setEffect = useCallback((effect: EffectId) => setEdit((e) => ({ ...e, effect })), []);
  const setAdjust = useCallback(
    (key: keyof MediaAdjust, value: number) =>
      setEdit((e) => ({ ...e, adjust: { ...e.adjust, [key]: value } })),
    []
  );
  const addText = useCallback((layer: Omit<TextLayer, 'id' | 'x' | 'y'>) => {
    const id = `t${Date.now()}`;
    setEdit((e) => ({
      ...e,
      texts: [...e.texts, { ...layer, id, x: 0, y: e.texts.length * 36 - 40 }],
    }));
    setSelectedText(id);
  }, []);
  const updateText = useCallback(
    (id: string, patch: Partial<TextLayer>) =>
      setEdit((e) => ({
        ...e,
        texts: e.texts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      })),
    []
  );
  const removeText = useCallback((id: string) => {
    setEdit((e) => ({ ...e, texts: e.texts.filter((t) => t.id !== id) }));
    setSelectedText(null);
  }, []);
  const reset = useCallback(() => {
    setEdit(defaultEdit);
    setSelectedText(null);
  }, []);

  return {
    edit,
    selectedText,
    setSelectedText,
    setFilter,
    setEffect,
    setAdjust,
    addText,
    updateText,
    removeText,
    reset,
  };
}

export type MediaEditApi = ReturnType<typeof useMediaEdit>;
