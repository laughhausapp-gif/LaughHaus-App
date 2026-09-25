import { Activity, Conversation, Message } from '../types';
import { posters } from './videos';

export const activity: Activity[] = [
{ id: 'a1', type: 'like', userId: 'u1', text: 'liked your video', time: '2m', thumb: posters.friends, unread: true },
{ id: 'a2', type: 'comment', userId: 'u3', text: 'commented: "This made my whole morning."', time: '18m', thumb: posters.dance, unread: true },
{ id: 'a3', type: 'follow', userId: 'u4', text: 'started following you', time: '1h', unread: true },
{ id: 'a4', type: 'repost', userId: 'u5', text: 'reposted your video', time: '3h', thumb: posters.travel },
{ id: 'a5', type: 'mention', userId: 'u2', text: 'mentioned you in a comment', time: '5h', thumb: posters.food },
{ id: 'a6', type: 'challenge', text: 'Ten Second Turnaround is ending in 6 days. Still time to join.', time: '8h' },
{ id: 'a7', type: 'live', userId: 'u5', text: 'is live now: Sunrise walk in Lisbon', time: '9h' },
{ id: 'a8', type: 'system', text: 'Your video passed 100K views. Nice one.', time: '1d' }];


export const conversations: Conversation[] = [
{ id: 'cv1', userIds: ['u1'], last: 'Sending you the rooftop clip now', time: '2m', unread: 2 },
{ id: 'cv2', userIds: ['u3', 'u5', 'u2'], groupName: 'Friday Crew', last: 'Sofia: who is filming this week?', time: '26m', unread: 5 },
{ id: 'cv3', userIds: ['u4'], last: 'That puppy video is unreal', time: '2h', unread: 0 },
{ id: 'cv4', userIds: ['u5'], last: 'Voice message', time: '1d', unread: 0 },
{ id: 'cv5', userIds: ['u2'], last: 'You: recipe please', time: '3d', unread: 0 }];


export const messages: Message[] = [
{ id: 'm1', conversationId: 'cv1', userId: 'u1', text: 'Did you see the rooftop one go up?', time: '09:12', mine: false },
{ id: 'm2', conversationId: 'cv1', userId: 'me', text: 'Just watched it twice. The lighting is ridiculous.', time: '09:13', mine: true },
{ id: 'm3', conversationId: 'cv1', userId: 'u1', mediaPoster: posters.friends, text: undefined, time: '09:14', mine: false, reaction: '❤️' },
{ id: 'm4', conversationId: 'cv1', userId: 'me', text: 'Saving this for the collection.', time: '09:15', mine: true },
{ id: 'm5', conversationId: 'cv1', userId: 'u1', text: 'Sending you the rooftop clip now', time: '09:16', mine: false }];


export const groupMessages: Message[] = [
{ id: 'g1', conversationId: 'cv2', userId: 'u3', text: 'Who is filming this week?', time: '08:40', mine: false },
{ id: 'g2', conversationId: 'cv2', userId: 'u5', text: 'I can, if we start before sunset.', time: '08:44', mine: false },
{ id: 'g3', conversationId: 'cv2', userId: 'me', text: 'Works for me. Bringing the second camera.', time: '08:51', mine: true },
{ id: 'g4', conversationId: 'cv2', userId: 'u2', mediaPoster: posters.food, time: '08:58', mine: false }];