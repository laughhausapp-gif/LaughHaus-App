import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { ensureReadableLocalFile, normalizeLocalMediaUri } from '../services/api/client';

const DRAFTS_STORAGE_KEY = '@laughhaus_drafts_v1';

export interface PostDraft {
  id: string;
  src: string;
  thumbnail?: string;
  kind: 'video' | 'photo';
  caption: string;
  location: string | null;
  categories: string[];
  taggedPeople: string[];
  permissions: Record<string, boolean>;
  edit: {
    filter?: string;
    effect?: string;
    trim?: [number, number];
    texts?: any[];
    adjustments?: any;
    aspectRatio?: string;
    soundId?: string;
    soundTitle?: string;
    soundAuthor?: string;
  };
  createdAt: number;
  updatedAt: number;
}

async function persistDraftFile(uri: string, draftId: string, ext: string): Promise<string> {
  if (!uri || uri.startsWith('http://') || uri.startsWith('https://') || uri.startsWith('data:')) {
    return uri;
  }
  const normalized = normalizeLocalMediaUri(uri);
  const baseDir = FileSystem.documentDirectory;
  if (!baseDir) return normalized;

  const draftsDir = `${baseDir}drafts/`;
  if (normalized.startsWith(draftsDir)) {
    return normalized;
  }

  try {
    const dirInfo = await FileSystem.getInfoAsync(draftsDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(draftsDir, { intermediates: true });
    }
    const readableSrc = await ensureReadableLocalFile(normalized, ext);
    const targetUri = `${draftsDir}${draftId}_${Date.now()}.${ext}`;
    await FileSystem.copyAsync({ from: readableSrc, to: targetUri });
    return targetUri;
  } catch (err) {
    console.warn('Could not copy draft media to persistent storage:', err);
    return normalized;
  }
}

export async function getDrafts(): Promise<PostDraft[]> {
  try {
    const raw = await AsyncStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export async function getDraftById(id: string): Promise<PostDraft | null> {
  const list = await getDrafts();
  return list.find((d) => d.id === id) || null;
}

export async function saveDraft(
  input: Omit<PostDraft, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<PostDraft> {
  const list = await getDrafts();
  const now = Date.now();
  const id = input.id || `draft_${now}_${Math.random().toString(36).slice(2, 7)}`;

  const ext = input.kind === 'photo' ? 'jpg' : 'mp4';
  const persistedSrc = await persistDraftFile(input.src, id, ext);
  const persistedThumb = input.thumbnail
    ? await persistDraftFile(input.thumbnail, `${id}_thumb`, 'jpg')
    : undefined;

  const existingIndex = list.findIndex((d) => d.id === id);
  const draft: PostDraft = {
    ...input,
    id,
    src: persistedSrc,
    thumbnail: persistedThumb,
    createdAt: existingIndex >= 0 ? list[existingIndex].createdAt : now,
    updatedAt: now,
  };

  if (existingIndex >= 0) {
    list[existingIndex] = draft;
  } else {
    list.unshift(draft);
  }

  await AsyncStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(list));
  return draft;
}

export async function deleteDraft(id: string): Promise<void> {
  const list = await getDrafts();
  const target = list.find((d) => d.id === id);
  const next = list.filter((d) => d.id !== id);
  await AsyncStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));

  // Clean up persisted local files if they live in documentDirectory/drafts/
  const draftsDir = FileSystem.documentDirectory ? `${FileSystem.documentDirectory}drafts/` : '';
  if (target && draftsDir) {
    if (target.src?.startsWith(draftsDir)) {
      FileSystem.deleteAsync(target.src, { idempotent: true }).catch(() => {});
    }
    if (target.thumbnail?.startsWith(draftsDir)) {
      FileSystem.deleteAsync(target.thumbnail, { idempotent: true }).catch(() => {});
    }
  }
}
