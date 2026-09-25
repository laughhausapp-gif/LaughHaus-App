import { Video, Comment } from '../types';

export const posters = {
  friends: "/05663051-3761-4467-9fbe-b26dc325f331.jpg",
  dance: "/45f64dfd-5c42-46cb-9551-95902e4f9d3d.jpg",
  puppy: "/4ed122f2-80bd-4de4-a6f9-f21404ff1187.jpg",
  food: "/02f910e9-309d-4f3a-be82-2f0413ff470f.jpg",
  travel: "/e0f1e24c-f556-4844-8aec-3a0d2bcd7d5f.jpg"
};

export const videos: Video[] = [
{
  id: 'v1',
  poster: posters.friends,
  userId: 'u1',
  caption: 'Rooftop night with the people who make everything better.',
  hashtags: ['FridayLaughs', 'GoodVibes'],
  sound: 'Sunset Rooftop — Loyle Kai',
  soundId: 's1',
  duration: '00:42',
  durationSeconds: 42,
  likes: '284.1K',
  comments: '3,412',
  reposts: '8,904',
  saves: '21.7K',
  category: 'Everyday',
  views: '4.1M'
},
{
  id: 'v2',
  poster: posters.dance,
  userId: 'u3',
  caption: 'Learned this one in ten minutes. Your turn.',
  hashtags: ['DanceChallenge', 'StreetStyle'],
  sound: 'Move Like That — Nova Rae',
  soundId: 's2',
  duration: '00:28',
  durationSeconds: 28,
  likes: '512.6K',
  comments: '9,188',
  reposts: '22.4K',
  saves: '61.2K',
  category: 'Dance',
  views: '9.8M'
},
{
  id: 'v3',
  poster: posters.puppy,
  userId: 'u4',
  caption: 'He has never once caught it on the first try. Today he did.',
  hashtags: ['Animals', 'SmallWins'],
  sound: 'Original sound — tomhartley',
  soundId: 's3',
  duration: '00:19',
  durationSeconds: 19,
  likes: '1.1M',
  comments: '14.2K',
  reposts: '48.9K',
  saves: '132K',
  category: 'Animals',
  views: '18.4M'
},
{
  id: 'v4',
  poster: posters.food,
  userId: 'u2',
  caption: 'Night market tacos, start to finish. Full recipe in the comments.',
  hashtags: ['Food', 'NightMarket'],
  sound: 'Slow Simmer — Kenji Mori',
  soundId: 's4',
  duration: '04:32',
  durationSeconds: 272,
  likes: '96.3K',
  comments: '2,044',
  reposts: '5,120',
  saves: '44.8K',
  category: 'Food',
  views: '2.2M'
},
{
  id: 'v5',
  poster: posters.travel,
  userId: 'u5',
  caption: 'Three hours of hiking for eleven seconds of this. Worth it.',
  hashtags: ['Travel', 'GoodVibes'],
  sound: 'Wide Open — Halcyon Sun',
  soundId: 's5',
  duration: '02:06',
  durationSeconds: 126,
  likes: '738.4K',
  comments: '6,701',
  reposts: '31.2K',
  saves: '88.6K',
  category: 'Travel',
  views: '12.7M'
}];


export function getVideo(id: string): Video {
  return videos.find((video) => video.id === id) ?? videos[0];
}

export const comments: Comment[] = [
{
  id: 'c1',
  userId: 'u2',
  text: 'The timing on this is perfect. Watched it four times already.',
  time: '2h',
  likes: 1240,
  pinned: true,
  replies: [
  {
    id: 'c1r1',
    userId: 'u1',
    text: 'Took about forty takes, honestly.',
    time: '1h',
    likes: 312
  }]

},
{
  id: 'c2',
  userId: 'u5',
  text: 'Saving this for the next time I need a lift.',
  time: '3h',
  likes: 894
},
{
  id: 'c3',
  userId: 'u4',
  text: 'Where is this rooftop? Adding it to the list.',
  time: '5h',
  likes: 421,
  replies: [
  {
    id: 'c3r1',
    userId: 'u1',
    text: 'Lisbon, just above the Cais do Sodré station.',
    time: '4h',
    likes: 96
  }]

},
{
  id: 'c4',
  userId: 'u3',
  text: 'This is the energy I want for the whole weekend.',
  time: '7h',
  likes: 208
},
{
  id: 'c5',
  userId: 'u2',
  text: 'Sound is going straight into my next post.',
  time: '11h',
  likes: 144
}];