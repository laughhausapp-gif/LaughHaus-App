export const userInteractions = {
  reposted: new Map<string, any>(),
  saved: new Map<string, any>(),
  liked: new Map<string, any>(),
  unreposted: new Set<string>(),
  unsaved: new Set<string>(),
  unliked: new Set<string>(),
};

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

  if (Array.isArray(localList)) {
    for (const v of localList) {
      if (v?.id && !addedIds.has(v.id)) {
        if (removedIds && removedIds.has(v.id)) continue;
        addedIds.add(v.id);
        result.push({ ...(map.get(v.id) || {}), ...v });
      }
    }
  }

  if (Array.isArray(serverList)) {
    for (const v of serverList) {
      if (v?.id && !addedIds.has(v.id)) {
        if (removedIds && removedIds.has(v.id)) continue;
        addedIds.add(v.id);
        result.push(v);
      }
    }
  }

  return result;
}

