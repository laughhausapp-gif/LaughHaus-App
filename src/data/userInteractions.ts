import AsyncStorage from '@react-native-async-storage/async-storage';

export const userInteractions = {
  reposted: new Map<string, any>(),
  saved: new Map<string, any>(),
  liked: new Map<string, any>(),
  unreposted: new Set<string>(),
  unsaved: new Set<string>(),
  unliked: new Set<string>(),
  notInterested: new Set<string>(),
  blockedUsers: new Set<string>(),
  reportedVideos: new Set<string>(),
};

// Initialize persisted sets
const STORAGE_NOT_INTERESTED = '@laughhaus_not_interested';
const STORAGE_BLOCKED_USERS = '@laughhaus_blocked_users';
const STORAGE_REPORTED_VIDEOS = '@laughhaus_reported_videos';

AsyncStorage.getItem(STORAGE_NOT_INTERESTED).then((val) => {
  if (val) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) parsed.forEach((id) => userInteractions.notInterested.add(id));
    } catch {}
  }
}).catch(() => {});

AsyncStorage.getItem(STORAGE_BLOCKED_USERS).then((val) => {
  if (val) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) parsed.forEach((id) => userInteractions.blockedUsers.add(id));
    } catch {}
  }
}).catch(() => {});

AsyncStorage.getItem(STORAGE_REPORTED_VIDEOS).then((val) => {
  if (val) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) parsed.forEach((id) => userInteractions.reportedVideos.add(id));
    } catch {}
  }
}).catch(() => {});

export function recordUserRepost(video: any, isReposted: boolean) {
  if (!video?.id) return;
  if (isReposted) {
    userInteractions.reposted.set(video.id, video);
    userInteractions.unreposted.delete(video.id);
  } else {
    userInteractions.reposted.delete(video.id);
    userInteractions.unreposted.add(video.id);
  }
}

export function recordUserSave(video: any, isSaved: boolean) {
  if (!video?.id) return;
  if (isSaved) {
    userInteractions.saved.set(video.id, video);
    userInteractions.unsaved.delete(video.id);
  } else {
    userInteractions.saved.delete(video.id);
    userInteractions.unsaved.add(video.id);
  }
}

export function recordUserLike(video: any, isLiked: boolean) {
  if (!video?.id) return;
  if (isLiked) {
    userInteractions.liked.set(video.id, video);
    userInteractions.unliked.delete(video.id);
  } else {
    userInteractions.liked.delete(video.id);
    userInteractions.unliked.add(video.id);
  }
}

export function recordNotInterested(videoId: string) {
  if (!videoId) return;
  userInteractions.notInterested.add(videoId);
  AsyncStorage.setItem(STORAGE_NOT_INTERESTED, JSON.stringify(Array.from(userInteractions.notInterested))).catch(() => {});
}

export function recordBlockedUser(userId: string) {
  if (!userId) return;
  userInteractions.blockedUsers.add(userId);
  AsyncStorage.setItem(STORAGE_BLOCKED_USERS, JSON.stringify(Array.from(userInteractions.blockedUsers))).catch(() => {});
}

export function removeBlockedUser(userId: string) {
  if (!userId) return;
  userInteractions.blockedUsers.delete(userId);
  AsyncStorage.setItem(STORAGE_BLOCKED_USERS, JSON.stringify(Array.from(userInteractions.blockedUsers))).catch(() => {});
}

export function recordReportedVideo(videoId: string) {
  if (!videoId) return;
  userInteractions.reportedVideos.add(videoId);
  AsyncStorage.setItem(STORAGE_REPORTED_VIDEOS, JSON.stringify(Array.from(userInteractions.reportedVideos))).catch(() => {});
}

export function mergeVideoLists(
  localList: any[],
  serverList: any[],
  removedIds?: Set<string>
): any[] {
  const map = new Map<string, any>();
  if (Array.isArray(serverList)) {
    for (const v of serverList) {
      if (v?.id) map.set(v.id, v);
    }
  }

  const result: any[] = [];
  const addedIds = new Set<string>();

  const isExcluded = (v: any) => {
    if (!v?.id) return true;
    if (removedIds && removedIds.has(v.id)) return true;
    if (userInteractions.notInterested.has(v.id)) return true;
    if (userInteractions.reportedVideos.has(v.id)) return true;
    if (v.userId && userInteractions.blockedUsers.has(v.userId)) return true;
    return false;
  };

  if (Array.isArray(localList)) {
    for (const v of localList) {
      if (v?.id && !addedIds.has(v.id) && !isExcluded(v)) {
        addedIds.add(v.id);
        result.push({ ...(map.get(v.id) || {}), ...v });
      }
    }
  }

  if (Array.isArray(serverList)) {
    for (const v of serverList) {
      if (v?.id && !addedIds.has(v.id) && !isExcluded(v)) {
        addedIds.add(v.id);
        result.push(v);
      }
    }
  }

  return result;
}


