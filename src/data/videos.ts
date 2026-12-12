import { Video, Comment } from '../types';
import { api } from '../services/api/client';

export const posters = {
  friends: "/05663051-3761-4467-9fbe-b26dc325f331.jpg",
  dance: "/45f64dfd-5c42-46cb-9551-95902e4f9d3d.jpg",
  puppy: "/4ed122f2-80bd-4de4-a6f9-f21404ff1187.jpg",
  food: "/02f910e9-309d-4f3a-be82-2f0413ff470f.jpg",
  travel: "/e0f1e24c-f556-4844-8aec-3a0d2bcd7d5f.jpg"
};

export const videos: Video[] = [];

const dynamicVideos = new Map<string, Video>();

export function registerVideo(v: Video) {
  if (v && v.id) {
    dynamicVideos.set(v.id, v);
  }
}

export function removeRegisteredVideo(id: string) {
  if (id) {
    dynamicVideos.delete(id);
  }
}

export function getVideo(id: string): Video {
  return dynamicVideos.get(id) || videos.find((video) => video.id === id) || {
    id: id || 'empty',
    poster: '',
    userId: '',
    caption: '',
    hashtags: [],
    sound: 'Original Sound',
    soundId: 's1',
    duration: '0:00',
    durationSeconds: 0,
    likes: '0',
    comments: '0',
    reposts: '0',
    saves: '0',
    views: '0',
    category: 'Comedy',
  };
}

export function formatBackendVideo(v: any): Video {
  const isPhoto =
    v.kind === 'photo' ||
    (/\.(jpe?g|png|webp|heic|gif)($|\?)/i.test(v.playbackUrl || '') &&
      !v.playbackUrl?.includes('cloudflarestream.com'));

  const posterUrl = api.resolveMediaUrl(
    v.poster || v.thumbnailUrl || v.playbackUrl || '',
  );
  let rawPlayback = v.playbackUrl;
  if (
    !rawPlayback ||
    isPhoto ||
    rawPlayback.includes('gtv-videos-bucket') ||
    rawPlayback.endsWith('.txt')
  ) {
    rawPlayback = undefined;
  }
  const videoUri = rawPlayback ? api.resolveMediaUrl(rawPlayback) : undefined;

  const formatted: Video = {
    id: v.id,
    poster: posterUrl,
    videoUri: videoUri,
    userId: v.userId || v.user?.id || '',
    caption: v.caption || '',
    hashtags: v.tags || [],
    sound: v.sound || v.soundTitle || 'Original Audio',
    soundId: v.soundId || 's1',
    soundTitle: v.soundTitle || v.sound,
    soundAuthor: v.soundAuthor,
    duration: typeof v.duration === 'number'
      ? `${Math.floor(v.duration / 60)}:${String(Math.floor(v.duration % 60)).padStart(2, '0')}`
      : (v.duration || '0:30'),
    durationSeconds: typeof v.duration === 'number' ? v.duration : 30,
    likes: typeof v.likes === 'number' ? String(v.likes) : (v.likes || String(v.likesCount ?? '0')),
    comments: typeof v.comments === 'number' ? String(v.comments) : (v.comments || String(v.commentsCount ?? '0')),
    reposts: typeof v.shares === 'number' ? String(v.shares) : (v.shares || String(v.sharesCount ?? '0')),
    saves: typeof v.saves === 'number' ? String(v.saves) : (v.saves || String(v.bookmarksCount ?? v._count?.bookmarks ?? '0')),
    category: 'Comedy',
    views: typeof v.views === 'number' ? String(v.views) : (v.views || String(v.viewsCount ?? '0')),
    isLiked: Boolean(v.isLiked),
    isSaved: Boolean(v.isSaved ?? v.isBookmarked),
    kind: isPhoto ? 'photo' : (v.kind || 'video'),
    mediaEdit: v.mediaEdit || undefined,
    user: v.user ? {
      id: v.user.id || v.userId || '',
      name: v.user.name || v.user.username || 'User',
      username: (v.user.username || 'user').replace(/^@+/, ''),
      avatar: v.user.avatar || '',
      verified: Boolean(v.user.verified),
      followers: String(v.user.followersCount ?? v.user._count?.followers ?? '0'),
      following: String(v.user.followingCount ?? '0'),
      likes: String(v.user.likesCount ?? '0'),
    } : undefined,
  };

  if (formatted.id) {
    registerVideo(formatted);
  }
  return formatted;
}

export const comments: Comment[] = [];