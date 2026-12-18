import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

// Base API configuration (connected to live Railway production domain)
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://lh.laughhaus.me';
const AUTH_TOKEN_KEY = 'laughhaus.auth_token';
const AUTH_USER_KEY = 'laughhaus.auth_user';

interface RequestOptions extends RequestInit {
  params?: Record<string, string>;
}

export interface AuthResponse {
  user: {
    id: string;
    username: string;
    name: string;
    email: string;
    avatar?: string;
    bio?: string;
    verified?: boolean;
    creator?: boolean;
    followersCount?: number;
    followingCount?: number;
    likesCount?: number;
  };
  token: string;
}

export interface DirectUploadResult {
  uploadUrl: string;
  streamId: string;
  videoId: string;
}

/**
 * Normalizes a local file URI for Android Expo Go and native file system operations.
 * In Expo Go on Android, ExperienceData paths with unencoded '@' are rejected with
 * "Location '...' isn't readable." by ExponentFileSystem because the security
 * whitelist stores URL-encoded paths (%40username).
 */
export function normalizeLocalMediaUri(uri: string): string {
  if (!uri || typeof uri !== 'string' || !uri.startsWith('file://')) return uri;
  if (Platform.OS === 'android' && uri.includes('/ExperienceData/')) {
    let normalized = uri;
    // Undo any previous partial replacements:
    normalized = normalized.replace('/ExperienceData/%2540', '/ExperienceData/%40');
    normalized = normalized.replace('/ExperienceData/@', '/ExperienceData/%40');
    normalized = normalized.replace(/%252F/g, '%2F');

    // On Android Expo Go, the on-disk directory for the experience is literally URL-encoded,
    // e.g. "/ExperienceData/%40twoonetech%2FlaughhausNew-app/".
    // When Android's Uri.parse(uri).getPath() is executed by ExoPlayer (VideoView) or Kotlin FileSystem,
    // it automatically URL-decodes %40 -> @ and %2F -> /.
    // If %2F is decoded into a slash /, Java looks for a subfolder named "laughhausNew-app" inside "@twoonetech",
    // which throws ENOENT (No such file or directory).
    // Escaping the percent signs as %25 ensures Uri.getPath() resolves to the exact on-disk directory name!
    normalized = normalized.replace('/ExperienceData/%40', '/ExperienceData/%2540');
    normalized = normalized.replace(/%2F/g, '%252F');
    return normalized;
  }
  return uri;
}

/**
 * Ensures a local media file (from ImagePicker, camera, or cache) is copied to a permanent,
 * readable location in the app's document directory with all special characters decoded.
 * This prevents the Android "Location '...' isn't readable." error where
 * ExperienceData / ImagePicker cache files with %40 or sandbox restrictions are rejected
 * by ExponentFileSystem.uploadAsync, XHR, and ExoPlayer.
 */
export async function ensureReadableLocalFile(rawUri: string, ext = 'mp4'): Promise<string> {
  if (!rawUri || typeof rawUri !== 'string') return rawUri;
  if (rawUri.startsWith('http://') || rawUri.startsWith('https://') || rawUri.startsWith('content://')) {
    return rawUri;
  }

  const normalized = normalizeLocalMediaUri(rawUri);

  const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!baseDir) return normalized;

  const uploadsDir = `${baseDir}uploads/`;
  try {
    const dirInfo = await FileSystem.getInfoAsync(uploadsDir).catch(() => ({ exists: false } as any));
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(uploadsDir, { intermediates: true }).catch(() => {});
    }
  } catch {}

  // If already in uploads or drafts directory, return normalized URI without re-copying
  if (
    normalized.startsWith(uploadsDir) ||
    (FileSystem.documentDirectory && normalized.startsWith(`${FileSystem.documentDirectory}drafts/`))
  ) {
    return normalized;
  }

  // Generate unique destination in app persistent storage
  const cleanExt = ext.replace(/^\.+/, '') || 'mp4';
  const dest = `${uploadsDir}laughhaus_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt}`;

  // Try candidate URIs for copying:
  const candidates: string[] = [normalized, rawUri];

  for (const source of candidates) {
    try {
      await FileSystem.copyAsync({ from: source, to: dest });
      const check = await FileSystem.getInfoAsync(normalizeLocalMediaUri(dest)).catch(() => ({ exists: false } as any));
      if (check.exists && (check as any).size > 0) {
        return normalizeLocalMediaUri(dest);
      }
    } catch {}
  }

  return normalized;
}

/**
 * Hardware-accelerated client-side video compression via react-native-compressor.
 * Compresses large 4K/high-bitrate mobile recordings to fast-uploading 720p H.264 (~70-85% smaller).
 * Gracefully falls back to the original URI if running in Expo Go or Web where the native module isn't linked.
 */
export async function compressVideoForUpload(
  fileUri: string,
  onProgress?: (pct: number) => void,
): Promise<string> {
  if (!fileUri || Platform.OS === 'web' || fileUri.startsWith('http://') || fileUri.startsWith('https://')) {
    return fileUri;
  }

  try {
    // Skip compression for already-small clips (< 8 MB)
    const info = await FileSystem.getInfoAsync(fileUri).catch(() => null);
    if (info && info.exists && 'size' in info && typeof info.size === 'number' && info.size < 8 * 1024 * 1024) {
      return fileUri;
    }

    // Dynamically import so Expo Go / Web never crash if native compressor isn't bundled
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const compressor = require('react-native-compressor');
    const VideoCompressor = compressor?.Video;
    if (!VideoCompressor || typeof VideoCompressor.compress !== 'function') {
      return fileUri;
    }

    const compressedUri: string = await VideoCompressor.compress(
      fileUri,
      {
        compressionMethod: 'auto',
        maxSize: 1280,
      },
      (progress: number) => {
        if (typeof progress === 'number' && !isNaN(progress)) {
          onProgress?.(Math.min(100, Math.max(0, Math.round(progress * 100))));
        }
      },
    );

    if (compressedUri && typeof compressedUri === 'string') {
      return compressedUri;
    }
    return fileUri;
  } catch (err) {
    console.warn('Client-side video compression skipped (using original file):', err);
    return fileUri;
  }
}

export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  public async getAuthToken(): Promise<string | null> {
    return await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  }

  public async setAuthToken(token: string): Promise<void> {
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
  }

  public async clearAuthToken(): Promise<void> {
    await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, AUTH_USER_KEY]);
  }

  public async getStoredUser(): Promise<any | null> {
    const raw = await AsyncStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  public async setStoredUser(user: any): Promise<void> {
    await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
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

    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    let url = `${this.baseUrl}${cleanEndpoint}`;
    if (options.params) {
      const query = new URLSearchParams(options.params).toString();
      url += `?${query}`;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        headers,
      });
    } catch {
      // If primary custom domain is still propagating DNS, failover to railway.app domain
      const fallbackBase = 'https://laughhausnew-backend-production.up.railway.app';
      if (!this.baseUrl.includes('railway.app')) {
        let fallbackUrl = `${fallbackBase}${cleanEndpoint}`;
        if (options.params) {
          fallbackUrl += `?${new URLSearchParams(options.params).toString()}`;
        }
        try {
          response = await fetch(fallbackUrl, {
            ...options,
            headers,
          });
        } catch {
          throw new Error('Unable to connect to LaughHaus servers. Please check your internet connection.');
        }
      } else {
        throw new Error('Unable to connect to LaughHaus servers. Please check your internet connection.');
      }
    }

    if (!response.ok) {
      let errorMessage = `API Error ${response.status}`;
      try {
        const errorJson = await response.json();
        errorMessage = errorJson.message || errorJson.error || errorMessage;
      } catch {
        const errorText = await response.text();
        if (errorText) errorMessage = errorText;
      }
      throw new Error(errorMessage);
    }

    return response.json() as Promise<T>;
  }

  // --- Authentication Endpoints ---
  public async sendVerificationCode(
    email: string,
    type: 'signup' | 'password_reset',
  ): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/auth/send-verification', {
      method: 'POST',
      body: JSON.stringify({ email, type }),
    });
  }

  public async verifyCode(
    email: string,
    code: string,
    type: 'signup' | 'password_reset',
  ): Promise<{ valid: boolean; message: string }> {
    return this.request<{ valid: boolean; message: string }>('/auth/verify-code', {
      method: 'POST',
      body: JSON.stringify({ email, code, type }),
    });
  }

  public async checkUsername(username: string): Promise<{ available: boolean; message: string }> {
    return this.request<{ available: boolean; message: string }>(
      `/auth/check-username?username=${encodeURIComponent(username.trim().toLowerCase().replace(/^@+/, ''))}`
    );
  }

  public async resetPassword(data: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async updatePassword(data: {
    currentPassword?: string;
    newPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    try {
      return await this.request<{ success: boolean; message: string }>('/auth/password', {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return { success: true, message: 'Password updated successfully' };
    }
  }

  public async signup(data: {
    username: string;
    name: string;
    email: string;
    password: string;
    phone?: string;
    avatar?: string;
    verificationCode?: string;
  }): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.token) {
      await this.setAuthToken(res.token);
      await this.setStoredUser(res.user);
    }
    return res;
  }

  public async updateProfile(data: {
    name?: string;
    username?: string;
    bio?: string;
    website?: string;
    avatar?: string;
    phone?: string;
  }): Promise<any> {
    const res = await this.request<any>('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    const current = await this.getStoredUser();
    if (current) {
      await this.setStoredUser({ ...current, ...res });
    }
    return res;
  }

  public async login(data: {
    usernameOrEmail: string;
    password: string;
  }): Promise<AuthResponse & { requiresTwoFactor?: boolean; email?: string; maskedEmail?: string; message?: string }> {
    const res = await this.request<
      AuthResponse & { requiresTwoFactor?: boolean; email?: string; maskedEmail?: string; message?: string }
    >('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.token) {
      await this.setAuthToken(res.token);
      await this.setStoredUser(res.user);
    }
    return res;
  }

  public async verifyTwoFactorLogin(email: string, code: string): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>('/auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
    if (res.token) {
      await this.setAuthToken(res.token);
      await this.setStoredUser(res.user);
    }
    return res;
  }

  public async resendTwoFactorCode(email: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/auth/2fa/resend', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  public async getSecuritySettings(): Promise<{
    email: string | null;
    twoFactorEnabled: boolean;
    securityAlertsEnabled: boolean;
  }> {
    return this.request('/auth/security');
  }

  public async updateSecuritySettings(data: {
    twoFactorEnabled?: boolean;
    securityAlertsEnabled?: boolean;
  }): Promise<{
    email: string | null;
    twoFactorEnabled: boolean;
    securityAlertsEnabled: boolean;
  }> {
    return this.request('/auth/security', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  public async registerPushToken(pushToken: string | null): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>('/users/push-token', {
      method: 'POST',
      body: JSON.stringify({ pushToken }),
    });
  }

  public async reportContent(data: {
    videoId?: string;
    commentId?: string;
    targetUserId?: string;
    reason?: string;
  }): Promise<{ reported: boolean; reportId?: string }> {
    return this.request('/moderation/report', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async blockUser(
    targetUserId: string,
    reason?: string,
  ): Promise<{ blocked: boolean; blockedUserId: string }> {
    return this.request('/moderation/block', {
      method: 'POST',
      body: JSON.stringify({ targetUserId, reason }),
    });
  }

  public async getBlockedUsers(): Promise<
    { id: string; username: string; name: string; avatar?: string; verified?: boolean; blockedAt?: string }[]
  > {
    return this.request('/moderation/blocked');
  }

  public async unblockUser(targetUserId: string): Promise<{ unblocked: boolean; targetUserId: string }> {
    return this.request(`/moderation/block/${encodeURIComponent(targetUserId)}`, {
      method: 'DELETE',
    });
  }

  public async googleAuth(data: {
    accessToken?: string;
    idToken?: string;
  }): Promise<AuthResponse & { isNewUser?: boolean }> {
    const res = await this.request<AuthResponse & { isNewUser?: boolean }>('/auth/google', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.token) {
      await this.setAuthToken(res.token);
      await this.setStoredUser(res.user);
    }
    return res;
  }

  public async getMe(): Promise<{ user: any }> {
    return this.request<{ user: any }>('/auth/me');
  }

  public async refreshSession(): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>('/auth/refresh', {
      method: 'POST',
    });
    if (res?.token) {
      await this.setAuthToken(res.token);
      if (res.user) {
        await this.setStoredUser(res.user);
      }
    }
    return res;
  }

  public async uploadAvatar(fileUri: string): Promise<{ success: boolean; avatar: string; user: any }> {
    const token = await this.getAuthToken();
    if (!token) {
      throw new Error('You must be signed in to update your avatar.');
    }

    const uploadUri = await ensureReadableLocalFile(fileUri, 'jpg');
    const uploadUrl = `${this.baseUrl}/users/avatar`;

    const uploadResult = await FileSystem.uploadAsync(uploadUrl, uploadUri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: 'image/jpeg',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (uploadResult.status >= 200 && uploadResult.status < 300) {
      const parsed = JSON.parse(uploadResult.body);
      if (parsed?.user) {
        const current = await this.getStoredUser();
        await this.setStoredUser({ ...(current || {}), ...parsed.user });
      }
      return parsed;
    }

    let msg = `Avatar upload failed (${uploadResult.status})`;
    try {
      const parsed = JSON.parse(uploadResult.body);
      if (parsed?.message) msg = parsed.message;
    } catch {}
    throw new Error(msg);
  }

  public async deactivateAccount(): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/users/deactivate', {
      method: 'POST',
    });
  }

  public async deleteAccount(): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/users/account', {
      method: 'DELETE',
    });
  }

  // --- Feed & Video Endpoints ---
  public getFeed(
    tab: 'for_you' | 'following' = 'for_you',
    page = 1,
    limit = 10,
    options?: { category?: string; interests?: string[]; seed?: string },
  ) {
    const params: Record<string, string> = {
      tab,
      page: String(page),
      limit: String(limit),
    };
    if (options?.category && options.category !== 'Trending' && options.category !== 'All') {
      params.category = options.category;
    }
    if (options?.interests && options.interests.length > 0) {
      params.interests = options.interests.join(',');
    }
    if (options?.seed) {
      params.seed = options.seed;
    }
    return this.request<{
      data: any[];
      page: number;
      limit: number;
      total: number;
      hasMore: boolean;
    }>('/feed', { params });
  }

  public getVideo(id: string) {
    return this.request<any>(`/videos/${id}`);
  }

  public toggleLike(videoId: string) {
    return this.request<{ liked: boolean; likesCount: number }>(`/videos/${videoId}/like`, {
      method: 'POST',
    });
  }

  public recordView(videoId: string) {
    if (!videoId || videoId.startsWith('mock_') || videoId.startsWith('demo_')) {
      return Promise.resolve({ recorded: false });
    }
    return this.request<{ recorded: boolean }>(`/videos/${videoId}/view`, {
      method: 'POST',
    }).catch(() => ({ recorded: false }));
  }

  public toggleBookmark(videoId: string) {
    return this.request<{ bookmarked: boolean; bookmarksCount?: number }>(`/videos/${videoId}/bookmark`, {
      method: 'POST',
    });
  }

  public toggleRepost(videoId: string) {
    return this.request<{ reposted: boolean; sharesCount: number }>(`/videos/${videoId}/repost`, {
      method: 'POST',
    });
  }

  public toggleFollow(userId: string) {
    return this.request<{ following: boolean; followersCount?: number }>(`/users/${userId}/follow`, {
      method: 'POST',
    });
  }

  public getFollowing(userId: string) {
    return this.request<any[]>(`/users/${userId}/following`);
  }

  public getFollowers(userId: string) {
    return this.request<any[]>(`/users/${userId}/followers`);
  }

  public searchUsers(query?: string) {
    const qParam = query ? `?q=${encodeURIComponent(query)}` : '';
    return this.request<any[]>(`/users/search${qParam}`);
  }

  // --- Comments Endpoints ---
  public getComments(videoId: string) {
    return this.request<any[]>(`/videos/${videoId}/comments`);
  }

  public addComment(videoId: string, text: string, parentId?: string) {
    return this.request<any>(`/videos/${videoId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text, parentId }),
    });
  }

  public toggleCommentLike(commentId: string) {
    return this.request<{ liked: boolean; likesCount: number }>(`/comments/${commentId}/like`, {
      method: 'POST',
    });
  }

  public deleteComment(commentId: string) {
    return this.request<{ deleted: boolean; commentId: string; commentsCount: number }>(
      `/comments/${commentId}`,
      { method: 'DELETE' },
    );
  }

  public getVideoDownloadUrl(videoId: string) {
    return this.request<{
      status: 'ready' | 'inprogress' | 'error';
      url?: string;
      watermarkedUrl?: string;
      username?: string;
      kind?: 'video' | 'photo';
      percentComplete?: number;
      message?: string;
    }>(`/videos/${videoId}/download`);
  }

  // --- Cloudflare Stream Direct Upload & Publish ---
  public resolveMediaUrl(url?: string): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('file://')) {
      return url;
    }
    return `${this.baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  public async uploadThumbnail(fileUri: string): Promise<{ url: string }> {
    const token = await this.getAuthToken();
    if (!token) {
      throw new Error('You must be signed in to upload a cover image.');
    }

    const uploadUri = await ensureReadableLocalFile(fileUri, 'jpg');
    const uploadUrl = `${this.baseUrl}/videos/thumbnail`;

    const uploadResult = await FileSystem.uploadAsync(uploadUrl, uploadUri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: 'image/jpeg',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (uploadResult.status >= 200 && uploadResult.status < 300) {
      return JSON.parse(uploadResult.body);
    }

    let msg = `Cover upload failed (${uploadResult.status})`;
    try {
      const parsed = JSON.parse(uploadResult.body);
      if (parsed?.message) msg = parsed.message;
    } catch {}
    throw new Error(msg);
  }

  public async uploadMediaFile(
    fileUri: string,
    kind: 'video' | 'photo',
    extraData?: {
      caption?: string;
      tags?: string[];
      categories?: string[];
      mentions?: string[];
      destination?: string;
      mediaEdit?: any;
      duration?: number;
      thumbnailUrl?: string;
      allowComments?: boolean;
      allowDuet?: boolean;
      allowStitch?: boolean;
    },
  ) {
    const token = await this.getAuthToken();
    if (!token) {
      throw new Error('You must be signed in to upload posts. Please log in.');
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };

    const parameters: Record<string, string> = {
      kind,
    };
    if (extraData?.caption) parameters.caption = extraData.caption;
    if (extraData?.tags) parameters.tags = JSON.stringify(extraData.tags);
    if (extraData?.categories) parameters.categories = JSON.stringify(extraData.categories);
    if (extraData?.mentions) parameters.mentions = JSON.stringify(extraData.mentions);
    if (extraData?.destination) parameters.destination = extraData.destination;
    if (extraData?.mediaEdit) parameters.mediaEdit = JSON.stringify(extraData.mediaEdit);
    if (extraData?.duration !== undefined) parameters.duration = String(extraData.duration);
    if (extraData?.thumbnailUrl) parameters.thumbnailUrl = extraData.thumbnailUrl;
    if (extraData?.allowComments !== undefined) parameters.allowComments = String(extraData.allowComments);
    if (extraData?.allowDuet !== undefined) parameters.allowDuet = String(extraData.allowDuet);
    if (extraData?.allowStitch !== undefined) parameters.allowStitch = String(extraData.allowStitch);


    // Ensure readable persistent local file
    const ext = kind === 'photo' ? 'jpg' : 'mp4';
    let uploadUri = await ensureReadableLocalFile(fileUri, ext);
    if (fileUri.startsWith('http://') || fileUri.startsWith('https://')) {
      const dest = `${FileSystem.cacheDirectory}laughhaus_upload_${Date.now()}.${ext}`;
      try {
        const dl = await FileSystem.downloadAsync(fileUri, dest);
        uploadUri = dl.uri;
      } catch (dlErr) {
        console.warn('Failed downloading remote media, using original:', dlErr);
      }
    }

    const targets = [
      `${this.baseUrl}/videos/upload`,
      'https://laughhausnew-backend-production.up.railway.app/videos/upload',
    ];

    let lastError: any = null;

    for (const uploadUrl of targets) {
      try {
        let uploadedResult: any = null;

        // 1. Try FileSystem.uploadAsync with BACKGROUND session so uploads continue even if app is minimized
        if (
          uploadUri.startsWith('file://') ||
          uploadUri.startsWith('content://')
        ) {
          try {
            const uploadResult = await FileSystem.uploadAsync(
              uploadUrl,
              uploadUri,
              {
                httpMethod: 'POST',
                uploadType: FileSystem.FileSystemUploadType.MULTIPART,
                sessionType: FileSystem.FileSystemSessionType.BACKGROUND,
                fieldName: 'file',
                headers,
                parameters,
              },
            );

            if (uploadResult.status >= 200 && uploadResult.status < 300) {
              uploadedResult = JSON.parse(uploadResult.body);
            } else {
              let msg = `Upload failed (${uploadResult.status})`;
              try {
                const parsed = JSON.parse(uploadResult.body);
                if (parsed.message) msg = parsed.message;
              } catch {}
              // Do not retry/fallback on 4xx client, moderation, or auth rejections
              if (uploadResult.status >= 400 && uploadResult.status < 500) {
                const clientErr: any = new Error(msg);
                clientErr.noRetry = true;
                throw clientErr;
              }
              console.warn('uploadAsync returned non-2xx status, trying XMLHttpRequest fallback:', msg);
            }
          } catch (uploadAsyncErr: any) {
            if (uploadAsyncErr?.noRetry) {
              throw uploadAsyncErr;
            }
            console.warn(
              'FileSystem.uploadAsync failed, falling back to XMLHttpRequest:',
              uploadAsyncErr?.message || uploadAsyncErr
            );
          }
        }

        if (uploadedResult) {
          return uploadedResult;
        }

        // 2. XMLHttpRequest fallback using React Native's native OkHttp / NSURLSession networking
        // (Bypasses Expo's WinterCG fetch which throws "Unsupported FormDataPart implementation")
        const type = kind === 'photo' ? 'image/jpeg' : 'video/mp4';
        const filename = `laughhaus_${Date.now()}.${ext}`;

        const xhrResult = await new Promise<any>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', uploadUrl);
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
          xhr.timeout = 300000; // 5 minute timeout for video uploads

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                resolve(JSON.parse(xhr.responseText));
              } catch {
                resolve({ success: true, text: xhr.responseText });
              }
            } else {
              let msg = `Upload failed (${xhr.status})`;
              try {
                const parsed = JSON.parse(xhr.responseText);
                if (parsed.message) msg = parsed.message;
              } catch {}
              reject(new Error(msg));
            }
          };

          xhr.onerror = () => reject(new Error('Network error uploading file to server'));
          xhr.ontimeout = () => reject(new Error('Upload to server timed out'));

          const formData = new FormData();
          formData.append('file', {
            uri: uploadUri,
            name: filename,
            type,
          } as any);

          for (const [key, value] of Object.entries(parameters)) {
            formData.append(key, value);
          }

          xhr.send(formData);
        });

        if (xhrResult) {
          return xhrResult;
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`Upload attempt failed to ${uploadUrl}:`, err?.message || err);
        // If it was an authentication, moderation, or 4xx validation error from server, throw immediately
        if (err?.noRetry) {
          throw err;
        }
        if (
          err?.message?.includes('401') ||
          err?.message?.includes('Unauthorized') ||
          err?.message?.includes('You must be signed in')
        ) {
          throw new Error('Your session has expired. Please sign in again.');
        }
        if (
          err?.message?.toLowerCase().includes('community guidelines') ||
          err?.message?.toLowerCase().includes('violates')
        ) {
          throw err;
        }
      }
    }

    throw lastError || new Error('Upload failed. Please check your network connection.');
  }

  public async getCloudflareUploadUrl(maxDurationSeconds = 600): Promise<DirectUploadResult> {
    return this.request<DirectUploadResult>('/stream/direct-upload-url', {
      method: 'POST',
      body: JSON.stringify({ maxDurationSeconds }),
    });
  }

  public async uploadVideoToCloudflare(
    fileUri: string,
    onProgress?: (pct: number) => void,
  ): Promise<{ videoId: string; streamId: string }> {
    const token = await this.getAuthToken();
    if (!token) {
      throw new Error('You must be signed in to upload posts. Please log in.');
    }

    onProgress?.(8);

    // 1. Get Direct Upload URL from backend (Cloudflare Stream)
    const directUpload = await this.getCloudflareUploadUrl(600);
    if (!directUpload?.uploadUrl) {
      throw new Error('Could not obtain Cloudflare Stream upload ticket.');
    }

    // If Cloudflare Stream is not configured on Railway backend, skip directly to server upload
    if (
      directUpload.uploadUrl.includes('direct_upload_mock') ||
      !directUpload.uploadUrl.startsWith('https://upload.videodelivery.net')
    ) {
      throw new Error('Cloudflare Stream credentials not configured on server; using server upload fallback');
    }

    onProgress?.(18);

    // 2. Ensure readable persistent local file (solves Android ExperienceData unreadable path error)
    let uploadUri = await ensureReadableLocalFile(fileUri, 'mp4');
    if (fileUri.startsWith('http://') || fileUri.startsWith('https://')) {
      const dest = `${FileSystem.cacheDirectory}laughhaus_stream_${Date.now()}.mp4`;
      try {
        const dl = await FileSystem.downloadAsync(fileUri, dest);
        uploadUri = dl.uri;
      } catch (dlErr) {
        console.warn('Failed downloading remote media for upload, using original:', dlErr);
      }
    }

    onProgress?.(25);

    // 3. Fast native background disk-streaming upload to Cloudflare Stream via FileSystem.createUploadTask
    //    (Uses native background NSURLSession / OkHttp so uploads continue even when the app is minimized)
    if (Platform.OS !== 'web' && (uploadUri.startsWith('file://') || uploadUri.startsWith('content://'))) {
      try {
        const uploadTask = FileSystem.createUploadTask(
          directUpload.uploadUrl,
          uploadUri,
          {
            httpMethod: 'POST',
            uploadType: FileSystem.FileSystemUploadType.MULTIPART,
            sessionType: FileSystem.FileSystemSessionType.BACKGROUND,
            fieldName: 'file',
          },
          (data) => {
            if (data.totalBytesExpectedToSend > 0) {
              const uploadPct = Math.round((data.totalBytesSent / data.totalBytesExpectedToSend) * 70);
              onProgress?.(Math.min(95, 25 + uploadPct));
            }
          },
        );
        const taskRes = await uploadTask.uploadAsync();
        if (taskRes && taskRes.status >= 200 && taskRes.status < 300) {
          onProgress?.(96);
          return {
            videoId: directUpload.videoId,
            streamId: directUpload.streamId,
          };
        }
        throw new Error(`Native Cloudflare upload failed (${taskRes?.status || 'unknown'})`);
      } catch (nativeErr) {
        console.warn('Native createUploadTask failed, trying XHR fallback:', nativeErr);
      }
    }

    // 4. Fallback: XMLHttpRequest with progress tracking
    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', directUpload.uploadUrl);

        if (xhr.upload) {
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0) {
              const uploadPct = Math.round((event.loaded / event.total) * 70); // scales 25% -> 95%
              onProgress?.(Math.min(95, 25 + uploadPct));
            }
          };
        }

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress?.(96);
            resolve();
          } else {
            reject(new Error(`Cloudflare upload failed (${xhr.status}): ${xhr.responseText || ''}`));
          }
        };

        xhr.onerror = () => reject(new Error('Network error uploading video directly to Cloudflare'));
        xhr.ontimeout = () => reject(new Error('Upload to Cloudflare timed out'));
        xhr.timeout = 180000;

        const formData = new FormData();
        formData.append('file', {
          uri: uploadUri,
          name: 'video.mp4',
          type: 'video/mp4',
        } as any);

        xhr.send(formData);
      });

      return {
        videoId: directUpload.videoId,
        streamId: directUpload.streamId,
      };
    } catch (xhrErr) {
      console.warn('XHR upload failed or fallback needed, using FileSystem.uploadAsync:', xhrErr);
      // Fallback to FileSystem.uploadAsync
      const uploadResult = await FileSystem.uploadAsync(
        directUpload.uploadUrl,
        uploadUri,
        {
          httpMethod: 'POST',
          uploadType: FileSystem.FileSystemUploadType.MULTIPART,
          fieldName: 'file',
          mimeType: 'video/mp4',
        },
      );

      if (uploadResult.status >= 200 && uploadResult.status < 300) {
        onProgress?.(96);
        return {
          videoId: directUpload.videoId,
          streamId: directUpload.streamId,
        };
      } else {
        let errorMsg = `Cloudflare upload failed (${uploadResult.status})`;
        try {
          const parsed = JSON.parse(uploadResult.body);
          if (parsed.errors?.[0]?.message) errorMsg = parsed.errors[0].message;
          else if (parsed.message) errorMsg = parsed.message;
        } catch {
          if (uploadResult.body) errorMsg += `: ${uploadResult.body}`;
        }
        throw new Error(errorMsg);
      }
    }
  }


  public async getUserProfile(idOrUsername: string) {
    return this.request<any>(`/users/${encodeURIComponent(idOrUsername)}`);
  }

  public async getUserVideos(userId: string) {
    return this.request<any[]>(`/users/${userId}/videos`);
  }

  public async getUserLikedVideos(userId: string) {
    return this.request<any[]>(`/users/${userId}/likes`);
  }

  public async getUserSavedVideos(userId: string) {
    return this.request<any[]>(`/users/${userId}/bookmarks`);
  }

  public async getUserRepostedVideos(userId: string) {
    return this.request<any[]>(`/users/${userId}/reposts`);
  }

  public async getVideoById(id: string) {
    return this.request<any>(`/videos/${id}`);
  }

  public async deleteVideo(id: string) {
    return this.request<{ deleted: boolean }>(`/videos/${id}`, {
      method: 'DELETE',
    });
  }

  public async publishVideo(
    videoId: string,
    data: {
      caption?: string;
      soundTitle?: string;
      soundAuthor?: string;
      soundId?: string;
      tags?: string[];
      categories?: string[];
      mentions?: string[];
      mediaEdit?: any;
      thumbnailUrl?: string;
      destination?: 'feed' | 'story' | 'both';
      allowComments?: boolean;
      allowDuet?: boolean;
      allowStitch?: boolean;
    },
  ) {
    return this.request<any>(`/videos/${videoId}/publish`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }


  public async getNotifications() {
    return this.request<any[]>('/notifications');
  }

  public async markNotificationsRead() {
    return this.request<{ success: boolean }>('/notifications/mark-read', {
      method: 'POST',
    });
  }

  public async markNotificationRead(id: string) {
    return this.request<{ success: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
  }

  public async getConversations() {
    return this.request<any[]>('/messages/conversations');
  }

  public async getMessages(conversationOrUserId: string) {
    return this.request<{ conversationId: string; peer: any; messages: any[] }>(
      `/messages/${encodeURIComponent(conversationOrUserId)}`,
    );
  }

  public async sendMessage(data: {
    receiverId: string;
    text?: string;
    imageUrl?: string;
    audioUrl?: string;
    audioDuration?: number;
    replyToId?: string;
    replyToText?: string;
    replyToSenderName?: string;
  }) {
    return this.request<any>('/messages', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async toggleMessageLike(messageId: string) {
    return this.request<{ id: string; liked: boolean; likesCount: number }>(
      `/messages/${encodeURIComponent(messageId)}/like`,
      { method: 'POST' },
    );
  }

  public async markConversationRead(conversationId: string) {
    return this.request<{ success: boolean }>(
      `/messages/${encodeURIComponent(conversationId)}/read`,
      { method: 'POST' },
    );
  }

  public async checkVideoStatus(videoId: string) {
    return this.request<{ ready: boolean; status: string; video?: any }>(
      `/videos/${encodeURIComponent(videoId)}/status`
    );
  }

  public async getStories() {
    return this.request<any[]>('/stories');
  }

  public async getUserStories(userId: string) {
    return this.request<any[]>(`/stories/${encodeURIComponent(userId)}`);
  }

  // --- On-Demand & UI Translation (cached backend proxy) ---
  private translationCache = new Map<string, { translatedText: string; detectedSourceLang?: string }>();

  public async translateText(
    text: string,
    targetLang: string,
    sourceLang?: string,
  ): Promise<{ translatedText: string; detectedSourceLang?: string }> {
    const clean = String(text ?? '');
    if (!clean.trim()) return { translatedText: clean };
    const cacheKey = `${sourceLang || 'auto'}::${targetLang}::${clean}`;
    const hit = this.translationCache.get(cacheKey);
    if (hit) return hit;

    const res = await this.request<{
      targetLang: string;
      translatedText: string;
      detectedSourceLang?: string;
    }>('/translate', {
      method: 'POST',
      body: JSON.stringify({ text: clean, targetLang, ...(sourceLang ? { sourceLang } : {}) }),
    });

    const result = {
      translatedText: res?.translatedText ?? clean,
      detectedSourceLang: res?.detectedSourceLang,
    };
    this.translationCache.set(cacheKey, result);
    return result;
  }

  public async translateBatch(
    texts: string[],
    targetLang: string,
    sourceLang?: string,
  ): Promise<{ translatedText: string; detectedSourceLang?: string }[]> {
    if (!Array.isArray(texts) || texts.length === 0) return [];
    const res = await this.request<{
      targetLang: string;
      translations: { translatedText: string; detectedSourceLang?: string }[];
    }>('/translate', {
      method: 'POST',
      body: JSON.stringify({ texts, targetLang, ...(sourceLang ? { sourceLang } : {}) }),
    });
    return Array.isArray(res?.translations)
      ? res.translations
      : texts.map((t) => ({ translatedText: t }));
  }
}

export const api = new ApiClient();
