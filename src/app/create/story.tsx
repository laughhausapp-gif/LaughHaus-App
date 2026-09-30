import { useEffect } from 'react';
import { router } from 'expo-router';

export default function CreateStoryRedirect() {
  useEffect(() => {
    router.replace({ pathname: '/camera', params: { destination: 'story' } } as any);
  }, []);

  return null;
}
