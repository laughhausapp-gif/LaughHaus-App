import AsyncStorage from '@react-native-async-storage/async-storage';

// Base API configuration (ready for Railway NestJS backend deployment)
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.laughhaus.railway.app';
const AUTH_TOKEN_KEY = 'laughhaus.auth_token';

interface RequestOptions extends RequestInit {
  params?: Record<string, string>;
}

export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  private async getAuthToken(): Promise<string | null> {
    return await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  }

  public async setAuthToken(token: string): Promise<void> {
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
  }

  public async clearAuthToken(): Promise<void> {
    await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
  }

  public async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const token = await this.getAuthToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let url = `${this.baseUrl}${endpoint}`;
    if (options.params) {
      const query = new URLSearchParams(options.params).toString();
      url += `?${query}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`API Error ${response.status}: ${errorBody || response.statusText}`);
    }

    return response.json() as Promise<T>;
  }

  // Common Endpoints
  public getFeed(tab: 'for_you' | 'following', page = 1) {
    return this.request(`/feed`, { params: { tab, page: String(page) } });
  }

  public toggleLike(videoId: string) {
    return this.request(`/videos/${videoId}/like`, { method: 'POST' });
  }

  public toggleFollow(userId: string) {
    return this.request(`/users/${userId}/follow`, { method: 'POST' });
  }

  public addComment(videoId: string, text: string) {
    return this.request(`/videos/${videoId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  }

  public getCloudflareUploadUrl() {
    return this.request<{ uploadUrl: string; streamId: string }>(`/uploads/stream-url`, {
      method: 'POST',
    });
  }
}

export const api = new ApiClient();
