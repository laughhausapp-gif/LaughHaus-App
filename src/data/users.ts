import { User } from '../types';

export const users: User[] = [
{
  id: 'u1',
  name: 'Amara Bell',
  username: 'amarabell',
  avatar: "/07ef369e-a98e-4494-ae03-42495366d5a6.jpg",
  verified: true,
  followers: '1.2M',
  following: '312',
  likes: '24.8M',
  bio: 'Good vibes only. Dance, travel and everyday fun.',
  website: 'amarabell.co',
  hasStory: true
},
{
  id: 'u2',
  name: 'Kenji Mori',
  username: 'kenjimori',
  avatar: "/4e8fe7b3-6a36-4c8d-8c6c-30d9be7f7879.jpg",
  verified: true,
  followers: '842K',
  following: '198',
  likes: '11.4M',
  bio: 'Street food, city walks, small joys.',
  hasStory: true
},
{
  id: 'u3',
  name: 'Sofia Reyes',
  username: 'sofiareyes',
  avatar: "/a6369a4d-2c7a-4aea-9614-640e6ddd0d96.jpg",
  followers: '396K',
  following: '520',
  likes: '5.9M',
  bio: 'Dancing through the week.',
  hasStory: true
},
{
  id: 'u4',
  name: 'Tom Hartley',
  username: 'tomhartley',
  avatar: "/7dc65144-ac62-4c49-92d7-d824ecfe3699.jpg",
  followers: '128K',
  following: '87',
  likes: '2.1M',
  bio: 'Dog dad. Park chronicles.'
},
{
  id: 'u5',
  name: 'Priya Nair',
  username: 'priyanair',
  avatar: "/713af52f-4307-4f1a-b37b-5113f4ee87c6.jpg",
  verified: true,
  followers: '2.4M',
  following: '410',
  likes: '48.2M',
  bio: 'Travel, music and moments worth keeping.',
  hasStory: true
}];


export const currentUser: User = {
  id: 'me',
  name: 'Jordan Lee',
  username: 'jordanlee',
  avatar: "/4e8fe7b3-6a36-4c8d-8c6c-30d9be7f7879.jpg",
  followers: '18.4K',
  following: '286',
  likes: '241.6K',
  bio: 'Making little moments look good. Based in Lisbon.',
  website: 'jordanlee.me'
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
  return users.find((user) => user.id === id) ?? users[0];
}