import { api } from '../services/api/client';

export const PrototypeAssets: Record<string, any> = {
  '/02f910e9-309d-4f3a-be82-2f0413ff470f.jpg': require('../../assets/prototype/02f910e9-309d-4f3a-be82-2f0413ff470f.jpg'),
  '/05663051-3761-4467-9fbe-b26dc325f331.jpg': require('../../assets/prototype/05663051-3761-4467-9fbe-b26dc325f331.jpg'),
  '/07ef369e-a98e-4494-ae03-42495366d5a6.jpg': require('../../assets/prototype/07ef369e-a98e-4494-ae03-42495366d5a6.jpg'),
  '/45f64dfd-5c42-46cb-9551-95902e4f9d3d.jpg': require('../../assets/prototype/45f64dfd-5c42-46cb-9551-95902e4f9d3d.jpg'),
  '/4e8fe7b3-6a36-4c8d-8c6c-30d9be7f7879.jpg': require('../../assets/prototype/4e8fe7b3-6a36-4c8d-8c6c-30d9be7f7879.jpg'),
  '/4ed122f2-80bd-4de4-a6f9-f21404ff1187.jpg': require('../../assets/prototype/4ed122f2-80bd-4de4-a6f9-f21404ff1187.jpg'),
  '/635e489a-8606-4427-851a-7430284b7d56.jpg': require('../../assets/prototype/635e489a-8606-4427-851a-7430284b7d56.jpg'),
  '/713af52f-4307-4f1a-b37b-5113f4ee87c6.jpg': require('../../assets/prototype/713af52f-4307-4f1a-b37b-5113f4ee87c6.jpg'),
  '/7dc65144-ac62-4c49-92d7-d824ecfe3699.jpg': require('../../assets/prototype/7dc65144-ac62-4c49-92d7-d824ecfe3699.jpg'),
  '/a6369a4d-2c7a-4aea-9614-640e6ddd0d96.jpg': require('../../assets/prototype/a6369a4d-2c7a-4aea-9614-640e6ddd0d96.jpg'),
  '/e0f1e24c-f556-4844-8aec-3a0d2bcd7d5f.jpg': require('../../assets/prototype/e0f1e24c-f556-4844-8aec-3a0d2bcd7d5f.jpg'),
  '/LaughHaus_Fun.png': require('../../assets/prototype/LaughHaus_Fun.png'),
  'LaughHaus_Fun.png': require('../../assets/prototype/LaughHaus_Fun.png'),
  '/LaughHaus_2.png': require('../../assets/prototype/LaughHaus_2.png'),
  'LaughHaus_2.png': require('../../assets/prototype/LaughHaus_2.png'),
  'logo': require('../../assets/images/laughhausLogoDark.png'),
  'logo_dark': require('../../assets/images/laughhausLogoDark.png'),
  'logo_white': require('../../assets/images/laughhausLogoWhite.png'),
  'logo_icon': require('../../assets/images/laughhausIcon1024.png'),
};

export const SampleVideoUri = require('../../assets/prototype/LaughHaus%20is%20a%20place%20for%20everyone%20to%20have%20fun.mp4');

export function resolveAsset(path: string | undefined): any {
  if (!path) return undefined;
  if (PrototypeAssets[path]) return PrototypeAssets[path];
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (PrototypeAssets[normalized]) return PrototypeAssets[normalized];
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('file://') ||
    path.startsWith('content://')
  ) {
    return { uri: path };
  }
  return { uri: api.resolveMediaUrl(path) };
}
