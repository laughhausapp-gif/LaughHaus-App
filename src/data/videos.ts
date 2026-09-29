import { Video, Comment } from '../types';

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

export const comments: Comment[] = [];