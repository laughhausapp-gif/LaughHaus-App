export interface User {
  id: string;
  name: string;
  username: string;
  avatar: string;
  verified?: boolean;
  followers: string;
  following: string;
  likes: string;
  bio?: string;
  website?: string;
  email?: string;
  phone?: string;
  isFollowing?: boolean;
  hasStory?: boolean;
}

export interface Video {
  id: string;
  poster: string;
  videoUri?: string;
  userId: string;
  caption: string;
  hashtags: string[];
  sound: string;
  soundId: string;
  soundTitle?: string;
  soundAuthor?: string;
  duration: string;
  durationSeconds: number;
  likes: string;
  comments: string;
  reposts: string;
  saves: string;
  category: string;
  views: string;
  isLiked?: boolean;
  isSaved?: boolean;
  kind?: 'video' | 'photo';
  mediaEdit?: any;
  user?: User;
}

export interface Comment {
  id: string;
  userId: string;
  text: string;
  time: string;
  likes: number;
  pinned?: boolean;
  replies?: Comment[];
}

export interface Hashtag {
  id: string;
  tag: string;
  views: string;
  posts: string;
  following?: boolean;
}

export interface Sound {
  id: string;
  title: string;
  author: string;
  videos: string;
  duration: string;
  cover: string;
  saved?: boolean;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  participants: string;
  cover: string;
  status: 'Featured' | 'Trending' | 'New' | 'Ending Soon';
  endsIn: string;
}

export interface Conversation {
  id: string;
  userIds: string[];
  groupName?: string;
  last: string;
  time: string;
  unread: number;
}

export interface Message {
  id: string;
  conversationId: string;
  userId: string;
  text?: string;
  mediaPoster?: string;
  /** A photo shared from the device. */
  imageUrl?: string;
  /** A recorded voice note and its length in seconds. */
  audioUrl?: string;
  audioDuration?: number;
  time: string;
  mine: boolean;
  reaction?: string;
  liked?: boolean;
  likesCount?: number;
  replyToId?: string | null;
  replyToText?: string | null;
  replyToSenderName?: string | null;
}

export type ActivityType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'mention'
  | 'repost'
  | 'challenge'
  | 'live'
  | 'system';

export interface Activity {
  id: string;
  type: ActivityType;
  userId?: string;
  text: string;
  time: string;
  thumb?: string;
  unread?: boolean;
}

export interface LiveRoom {
  id: string;
  userId: string;
  title: string;
  category: string;
  viewers: string;
  poster: string;
}

export interface Collection {
  id: string;
  name: string;
  count: number;
  covers: string[];
}
