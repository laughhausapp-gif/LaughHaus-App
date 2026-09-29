import { User } from '../types';

export const users: User[] = [];

export const currentUser: User = {
  id: 'me',
  name: 'LaughHaus User',
  username: 'laughhaus_user',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
  followers: '0',
  following: '0',
  likes: '0',
  bio: '',
  website: '',
};

const userCache = new Map<string, User>();

export function registerUser(u: User) {
  if (u && u.id) {
    userCache.set(u.id, u);
  }
}

export function getUser(id: string): User {
  if (id === 'me') return currentUser;
  if (userCache.has(id)) return userCache.get(id)!;
  return users.find((user) => user.id === id) ?? {
    id,
    name: 'User',
    username: id,
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
    followers: '0',
    following: '0',
    likes: '0',
    bio: '',
  };
}