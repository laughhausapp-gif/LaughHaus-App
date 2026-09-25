import { Challenge, Collection, Hashtag, LiveRoom, Sound } from '../types';
import { posters } from './videos';

export const categories: string[] = [
'Trending',
'Lifestyle',
'Music',
'Dance',
'Sports',
'Travel',
'Food',
'Fashion',
'Animals',
'Family',
'Relationships',
'Reactions',
'Memes',
'Challenges',
'Creative',
'Entertainment',
'Viral'];


export const hashtags: Hashtag[] = [
{ id: 'h1', tag: 'FridayLaughs', views: '98.7M', posts: '412K', following: true },
{ id: 'h2', tag: 'DanceChallenge', views: '241.3M', posts: '1.1M' },
{ id: 'h3', tag: 'SmallWins', views: '54.2M', posts: '188K' },
{ id: 'h4', tag: 'NightMarket', views: '31.9M', posts: '96K' },
{ id: 'h5', tag: 'GoodVibes', views: '402.6M', posts: '2.3M' },
{ id: 'h6', tag: 'TravelDiaries', views: '77.4M', posts: '305K' }];


export const sounds: Sound[] = [
{ id: 's1', title: 'Sunset Rooftop', author: 'Loyle Kai', videos: '124.6K', duration: '0:32', cover: posters.friends, saved: true },
{ id: 's2', title: 'Move Like That', author: 'Nova Rae', videos: '892.1K', duration: '0:28', cover: posters.dance },
{ id: 's3', title: 'Original sound', author: 'tomhartley', videos: '4,208', duration: '0:19', cover: posters.puppy },
{ id: 's4', title: 'Slow Simmer', author: 'Kenji Mori', videos: '18.2K', duration: '1:04', cover: posters.food },
{ id: 's5', title: 'Wide Open', author: 'Halcyon Sun', videos: '311.5K', duration: '0:45', cover: posters.travel, saved: true }];


export const challenges: Challenge[] = [
{
  id: 'ch1',
  title: 'Ten Second Turnaround',
  description:
  'Show us a moment that flipped your whole day around, from the low to the high, in ten seconds.',
  participants: '184K',
  cover: posters.dance,
  status: 'Featured',
  endsIn: '6 days'
},
{
  id: 'ch2',
  title: 'Table for Everyone',
  description: 'Cook one dish that your family always fights over the last portion of.',
  participants: '62.4K',
  cover: posters.food,
  status: 'Trending',
  endsIn: '11 days'
},
{
  id: 'ch3',
  title: 'First Try Fails',
  description: 'Your best attempt at something brand new. The result does not matter.',
  participants: '28.9K',
  cover: posters.puppy,
  status: 'New',
  endsIn: '20 days'
},
{
  id: 'ch4',
  title: 'Somewhere Bright',
  description: 'One place near you that always lifts your mood. Take us there.',
  participants: '97.1K',
  cover: posters.travel,
  status: 'Ending Soon',
  endsIn: '2 days'
}];


export const liveRooms: LiveRoom[] = [
{ id: 'l1', userId: 'u5', title: 'Sunrise walk in Lisbon, come along', category: 'Travel', viewers: '4.2K', poster: posters.travel },
{ id: 'l2', userId: 'u3', title: 'Learning the new routine together', category: 'Dance', viewers: '11.8K', poster: posters.dance },
{ id: 'l3', userId: 'u2', title: 'Late night kitchen, taking requests', category: 'Food', viewers: '2.7K', poster: posters.food },
{ id: 'l4', userId: 'u1', title: 'Just talking, no plan', category: 'Everyday', viewers: '8.9K', poster: posters.friends }];


export const collections: Collection[] = [
{ id: 'col1', name: 'Favourites', count: 48, covers: [posters.friends, posters.dance, posters.travel] },
{ id: 'col2', name: 'Watch Later', count: 23, covers: [posters.food, posters.puppy, posters.friends] },
{ id: 'col3', name: 'Travel', count: 16, covers: [posters.travel, posters.friends, posters.dance] },
{ id: 'col4', name: 'Music', count: 31, covers: [posters.dance, posters.travel, posters.food] }];


export const effects = [
{ id: 'e1', name: 'Soft Glow', uses: '4.2M', cover: posters.friends },
{ id: 'e2', name: 'Retro 8mm', uses: '2.8M', cover: posters.travel },
{ id: 'e3', name: 'Split Frame', uses: '1.1M', cover: posters.dance },
{ id: 'e4', name: 'Slow Shutter', uses: '904K', cover: posters.food },
{ id: 'e5', name: 'Warm Film', uses: '3.4M', cover: posters.puppy },
{ id: 'e6', name: 'Crisp Pop', uses: '612K', cover: posters.friends }];


export const recentSearches = ['rooftop sunsets', 'night market food', '#SmallWins', 'sofiareyes'];
export const trendingSearches = [
'ten second turnaround',
'lisbon travel',
'puppy first try',
'slow simmer sound',
'dance challenge 2026'];