import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  TextInput,
  ActivityIndicator,
  Share,
} from 'react-native';
import {
  Link,
  Share2,
  Repeat2,
  Bookmark,
  Download,
  EyeOff,
  Flag,
  UserX,
  VolumeX,
  Trash2,
  Send,
  Check,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { BottomSheet } from '../ui/BottomSheet';
import { Avatar } from '../ui/Avatar';
import { Video } from '../../types';
import { removeRegisteredVideo } from '../../data/videos';
import { api } from '../../services/api/client';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';
import {
  userInteractions,
  recordUserRepost,
  recordUserSave,
  recordNotInterested,
  recordBlockedUser,
  recordReportedVideo,
} from '../../data/userInteractions';

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  video?: Video;
}

interface ShareFriend {
  id: string;
  name: string;
  username: string;
  avatar?: string;
}

const FALLBACK_FRIENDS: ShareFriend[] = [
  {
    id: 'user_alex',
    name: 'Alex Rivera',
    username: 'alexr',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'user_sarah',
    name: 'Sarah Chen',
    username: 'sarahc',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'user_marcus',
    name: 'Marcus Bell',
    username: 'marcus_b',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'user_jess',
    name: 'Jess Taylor',
    username: 'jesstaylor',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&auto=format&fit=crop&q=80',
  },
];

async function saveMediaToGallery(video?: Video, toast?: (msg: string) => void) {
  if (!video) return;
  let mediaUrl = video.videoUri || video.poster;
  if (!mediaUrl) {
    toast?.('No media available to download');
    return;
  }
  const isPhoto = video.kind === 'photo' || !video.videoUri;
  toast?.(isPhoto ? 'Preparing watermarked photo...' : 'Preparing watermarked video...');

  try {
    let watermarkedUrl: string | undefined;
    let directUrl: string | undefined;

    // Ask backend to prepare MP4 (for Cloudflare Stream) + return watermarked download endpoint
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await api.getVideoDownloadUrl(video.id).catch(() => null);
      if (res?.status === 'ready') {
        if (res.watermarkedUrl) {
          watermarkedUrl = api.resolveMediaUrl(res.watermarkedUrl);
        }
        if (res.url) {
          directUrl = res.url;
        }
        break;
      }
      if (res?.status === 'inprogress' && attempt === 0) {
        toast?.('Preparing video download, please wait...');
        await new Promise((r) => setTimeout(r, 3500));
        continue;
      }
      break;
    }

    if (!isPhoto && mediaUrl.includes('.m3u8')) {
      if (!watermarkedUrl && !directUrl) {
        const directCandidate = mediaUrl.replace(/\/manifest\/video\.m3u8.*$/, '/downloads/default.mp4');
        const head = await fetch(directCandidate, { method: 'HEAD' }).catch(() => null);
        if (head?.ok) {
          directUrl = directCandidate;
        }
      }
      if (!watermarkedUrl && !directUrl) {
        toast?.('Video download is still preparing. Please try again in a few seconds.');
        return;
      }
    }

    const ext = isPhoto ? 'jpg' : 'mp4';
    const filename = `laughhaus_${video.id}_${Date.now()}.${ext}`;
    const targetUri = `${FileSystem.cacheDirectory}${filename}`;

    const candidateUrls = [watermarkedUrl, directUrl, mediaUrl].filter(
      (u): u is string => Boolean(u && !u.includes('.m3u8'))
    );

    let localUri = mediaUrl;
    let downloaded = false;
    for (const candidate of candidateUrls) {
      if (!candidate.startsWith('http')) {
        localUri = candidate;
        downloaded = true;
        break;
      }
      try {
        toast?.(isPhoto ? 'Downloading photo...' : 'Downloading video...');
        const downloadRes = await FileSystem.downloadAsync(candidate, targetUri);
        if (downloadRes.status >= 200 && downloadRes.status < 300) {
          localUri = downloadRes.uri;
          downloaded = true;
          break;
        }
      } catch (dlErr) {
        console.warn('Download candidate failed, trying fallback:', dlErr);
      }
    }

    if (!downloaded) {
      throw new Error('Could not download media file from server.');
    }

    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status === 'granted') {
      await MediaLibrary.createAssetAsync(localUri);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast?.(isPhoto ? 'Photo saved to gallery!' : 'Video saved to gallery!');
    } else {
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(localUri);
      } else {
        toast?.('Permission denied to save media');
      }
    }
  } catch (err: any) {
    console.warn('Download error:', err);
    toast?.('Could not save media. Please try again.');
  }
}

export function ShareSheet({ open, onClose, video }: ShareSheetProps) {
  const { colors } = useTheme();
  const { toast, user, guard } = useApp();
  const [friends, setFriends] = useState<ShareFriend[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [sentUsers, setSentUsers] = useState<string[]>([]);
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) {
      setSelectedUsers([]);
      setSentUsers([]);
      setCustomMessage('');
      return;
    }

    let active = true;
    async function loadFriends() {
      setLoadingFriends(true);
      try {
        const candidates: any[] = [];
        if (user?.id && user.id !== 'guest') {
          const [following, convos] = await Promise.all([
            api.getFollowing(user.id).catch(() => []),
            api.getConversations().catch(() => []),
          ]);
          if (Array.isArray(following)) candidates.push(...following);
          if (Array.isArray(convos)) {
            convos.forEach((c: any) => {
              if (c.peer) candidates.push(c.peer);
            });
          }
        }

        const discovered = await api.searchUsers('').catch(() => []);
        if (Array.isArray(discovered)) candidates.push(...discovered);

        const seen = new Set<string>();
        const currentUserId = user?.id || '';
        const list: ShareFriend[] = [];

        for (const item of candidates) {
          const id = item.id || item._id;
          if (!id || id === currentUserId || id === 'guest' || seen.has(id)) continue;
          seen.add(id);
          list.push({
            id,
            name: item.name || item.username || 'User',
            username: item.username || '',
            avatar:
              item.avatar ||
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
          });
        }

        // Add fallback sample friends if list is sparse
        for (const fb of FALLBACK_FRIENDS) {
          if (!seen.has(fb.id) && fb.id !== currentUserId) {
            seen.add(fb.id);
            list.push(fb);
          }
        }

        if (active) {
          setFriends(list);
        }
      } catch {
        if (active) {
          setFriends(FALLBACK_FRIENDS);
        }
      } finally {
        if (active) setLoadingFriends(false);
      }
    }

    loadFriends();
    return () => {
      active = false;
    };
  }, [open, user?.id]);

  const toggleSelect = (userId: string) => {
    guard(() => {
      setSelectedUsers((prev) =>
        prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
      );
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    });
  };

  const executeSend = async (recipientIds: string[]) => {
    if (recipientIds.length === 0) return;
    setSending(true);
    try {
      const textToSend = customMessage.trim()
        ? customMessage.trim()
        : video?.caption
        ? `Check out this post: "${video.caption}"`
        : 'Shared a video with you';

      const basePoster = video?.poster || video?.videoUri;
      const imageUrl =
        basePoster && video?.id
          ? `${basePoster.split('#lh_video_id=')[0]}#lh_video_id=${video.id}`
          : basePoster;

      await Promise.all(
        recipientIds.map((receiverId) =>
          api.sendMessage({
            receiverId,
            text: textToSend,
            imageUrl,
          }).catch((err) => {
            console.warn(`Failed sending to ${receiverId}:`, err);
          })
        )
      );

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSentUsers((prev) => [...prev, ...recipientIds]);
      setSelectedUsers((prev) => prev.filter((id) => !recipientIds.includes(id)));
      setCustomMessage('');
      const count = recipientIds.length;
      toast(count === 1 ? 'Sent to friend!' : `Sent to ${count} friends!`);

      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      Alert.alert('Send Failed', err?.message || 'Could not send post to friend.');
    } finally {
      setSending(false);
    }
  };

  const handleSendDirect = (userId: string) => {
    guard(() => {
      executeSend([userId]);
    });
  };

  const handleSendSelected = () => {
    guard(() => {
      executeSend(selectedUsers);
    });
  };

  const handleCopyLink = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    const shareUrl = video?.id ? `https://www.laughhaus.me/video/${video.id}` : 'https://www.laughhaus.me';
    await Clipboard.setStringAsync(shareUrl);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    toast('Link copied to clipboard!');
  };

  const handleNativeShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const shareUrl = video?.id ? `https://www.laughhaus.me/video/${video.id}` : 'https://www.laughhaus.me';
    const captionLine = video?.caption ? `${video.caption}\n` : 'Check out this clip on LaughHaus!\n';
    onClose();
    try {
      await Share.share({
        message: `${captionLine}${shareUrl}`,
        url: shareUrl,
      });
    } catch {}
  };

  const handleRepost = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    if (!video) return;
    guard(() => {
      const isReposted = !userInteractions.reposted.has(video.id);
      recordUserRepost(video, isReposted);
      api.toggleRepost(video.id).catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast(isReposted ? 'Reposted to your profile!' : 'Repost removed');
    });
  };

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    if (!video) return;
    guard(() => {
      const isSaved = !userInteractions.saved.has(video.id);
      recordUserSave(video, isSaved);
      api.toggleBookmark(video.id).catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast(isSaved ? 'Saved to collections!' : 'Removed from collections');
    });
  };

  const handleDownload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    saveMediaToGallery(video, toast);
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Share to">
      <View style={{ paddingVertical: 12 }}>
        {/* Quick Send Friends Row */}
        <Text style={[styles.sectionLabel, { color: colors.muted }]}>Send to friends</Text>

        {loadingFriends && friends.length === 0 ? (
          <View style={{ height: 90, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="small" color={colors.brand} />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 14, paddingBottom: 12 }}
          >
            {friends.map((u) => {
              const isSelected = selectedUsers.includes(u.id);
              const isSent = sentUsers.includes(u.id);
              return (
                <Pressable
                  key={u.id}
                  onPress={() => (isSent ? null : toggleSelect(u.id))}
                  style={styles.friendCol}
                >
                  <View style={{ position: 'relative' }}>
                    <Avatar
                      src={u.avatar}
                      size={52}
                      ring={isSent ? 'story' : isSelected ? 'story' : 'none'}
                    />
                    {isSent ? (
                      <View style={[styles.badgeIcon, { backgroundColor: '#10B981' }]}>
                        <Check size={10} color="#fff" strokeWidth={3} />
                      </View>
                    ) : isSelected ? (
                      <View style={[styles.badgeIcon, { backgroundColor: colors.brand }]}>
                        <Check size={10} color="#fff" strokeWidth={3} />
                      </View>
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.friendName,
                      { color: isSelected ? colors.brand : colors.ink },
                    ]}
                  >
                    {u.name}
                  </Text>
                  {isSent ? (
                    <Text style={[styles.sentStatusText, { color: '#10B981' }]}>Sent</Text>
                  ) : (
                    <Pressable
                      onPress={() => handleSendDirect(u.id)}
                      style={[
                        styles.sendPill,
                        {
                          backgroundColor: isSelected ? colors.brand : colors.surface2,
                          borderColor: isSelected ? colors.brand : colors.line,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.sendPillText,
                          { color: isSelected ? '#fff' : colors.ink },
                        ]}
                      >
                        {isSelected ? 'Ready' : 'Send'}
                      </Text>
                    </Pressable>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Selected Send Bar */}
        {selectedUsers.length > 0 && (
          <View
            style={[
              styles.composerBar,
              { backgroundColor: colors.surface2, borderColor: colors.line },
            ]}
          >
            <TextInput
              style={[styles.composerInput, { color: colors.ink }]}
              placeholder="Add a message..."
              placeholderTextColor={colors.muted}
              value={customMessage}
              onChangeText={setCustomMessage}
              maxLength={150}
            />
            <Pressable
              onPress={handleSendSelected}
              disabled={sending}
              style={[
                styles.composerSendBtn,
                { backgroundColor: colors.brand, opacity: sending ? 0.7 : 1 },
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Send size={14} color="#fff" />
                  <Text style={styles.composerSendBtnText}>
                    Send{selectedUsers.length > 1 ? ` (${selectedUsers.length})` : ''}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        )}

        {/* Action Buttons Row */}
        <Text
          style={[
            styles.sectionLabel,
            {
              color: colors.muted,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: colors.line,
              paddingTop: 12,
              marginTop: selectedUsers.length > 0 ? 4 : 0,
            },
          ]}
        >
          Share options
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 16, paddingBottom: 16 }}
        >
          <Pressable onPress={handleNativeShare} style={styles.actionItem}>
            <View style={[styles.iconCircle, { backgroundColor: colors.brand }]}>
              <Share2 size={20} color="#ffffff" />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Share via...</Text>
          </Pressable>

          <Pressable onPress={handleCopyLink} style={styles.actionItem}>
            <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
              <Link size={20} color={colors.ink} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Copy link</Text>
          </Pressable>

          <Pressable onPress={handleRepost} style={styles.actionItem}>
            <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
              <Repeat2 size={20} color={colors.ink} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Repost</Text>
          </Pressable>

          <Pressable onPress={handleSave} style={styles.actionItem}>
            <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
              <Bookmark size={20} color={colors.ink} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Save</Text>
          </Pressable>

          <Pressable onPress={handleDownload} style={styles.actionItem}>
            <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
              <Download size={20} color={colors.ink} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Download</Text>
          </Pressable>
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

interface MoreSheetProps {
  open: boolean;
  onClose: () => void;
  video?: Video;
  onDelete?: (videoId: string) => void;
  onNotInterested?: (videoId: string) => void;
  onReport?: (videoId: string) => void;
  onToggleMute?: () => void;
  onBlockUser?: (userId: string) => void;
}

export function MoreSheet({
  open,
  onClose,
  video,
  onDelete,
  onNotInterested,
  onReport,
  onToggleMute,
  onBlockUser,
}: MoreSheetProps) {
  const { colors } = useTheme();
  const { toast, user } = useApp();

  const isOwner = Boolean(
    user?.id && video?.userId && (user.id === video.userId || user.username === video.userId)
  );

  const handleDownload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    saveMediaToGallery(video, toast);
  };

  const handleNotInterested = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onClose();
    if (video?.id) {
      recordNotInterested(video.id);
      onNotInterested?.(video.id);
    }
    toast('We will show fewer videos like this');
  };

  const handleReport = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Report Video',
      'Please select the reason for reporting this video:',
      [
        {
          text: 'Inappropriate content',
          onPress: () => submitReport('inappropriate'),
        },
        {
          text: 'Spam or misleading',
          onPress: () => submitReport('spam'),
        },
        {
          text: 'Harassment or hate speech',
          onPress: () => submitReport('harassment'),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const submitReport = (reason: string) => {
    onClose();
    if (video?.id) {
      recordReportedVideo(video.id);
      onReport?.(video.id);
      api
        .reportContent({
          videoId: video.id,
          targetUserId: video.userId,
          reason,
        })
        .catch(() => {});
    }
    toast('Reported. Our team has been notified and will review within 24 hours.');
  };

  const handleMute = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    onToggleMute?.();
    toast('Audio toggled');
  };

  const handleBlockUser = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Block User',
      'Blocking this user will immediately remove all of their content from your feed and notify our moderation team.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            onClose();
            if (video?.userId) {
              recordBlockedUser(video.userId);
              onBlockUser?.(video.userId);
              api.blockUser(video.userId, 'Blocked from video feed').catch(() => {});
            }
            toast('User blocked. Their content has been removed and our team notified.');
          },
        },
      ]
    );
  };

  const handleDelete = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Delete Video',
      'Are you sure you want to permanently delete this video? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!video?.id) return;
            try {
              onClose();
              await api.deleteVideo(video.id);
              removeRegisteredVideo(video.id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              toast('Video deleted successfully');
              onDelete?.(video.id);
            } catch (err: any) {
              Alert.alert('Delete Failed', err.message || 'Could not delete video');
            }
          },
        },
      ]
    );
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Options">
      <View style={{ paddingVertical: 12, paddingHorizontal: 16, gap: 12 }}>
        {isOwner ? (
          <>
            <Pressable
              onPress={handleDelete}
              style={[styles.moreRow, { borderBottomColor: colors.line }]}
            >
              <Trash2 size={20} color={colors.brand} />
              <Text style={[styles.moreText, { color: colors.brand, fontWeight: '700' }]}>
                Delete video
              </Text>
            </Pressable>

            <Pressable
              onPress={handleDownload}
              style={[styles.moreRow, { borderBottomColor: 'transparent' }]}
            >
              <Download size={20} color={colors.ink} />
              <Text style={[styles.moreText, { color: colors.ink }]}>Download video</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              onPress={handleNotInterested}
              style={[styles.moreRow, { borderBottomColor: colors.line }]}
            >
              <EyeOff size={20} color={colors.ink} />
              <Text style={[styles.moreText, { color: colors.ink }]}>Not interested</Text>
            </Pressable>

            <Pressable
              onPress={handleReport}
              style={[styles.moreRow, { borderBottomColor: colors.line }]}
            >
              <Flag size={20} color={colors.brand} />
              <Text style={[styles.moreText, { color: colors.brand }]}>Report video</Text>
            </Pressable>

            <Pressable
              onPress={handleMute}
              style={[styles.moreRow, { borderBottomColor: colors.line }]}
            >
              <VolumeX size={20} color={colors.ink} />
              <Text style={[styles.moreText, { color: colors.ink }]}>Mute audio</Text>
            </Pressable>

            <Pressable
              onPress={handleBlockUser}
              style={[styles.moreRow, { borderBottomColor: 'transparent' }]}
            >
              <UserX size={20} color={colors.brand} />
              <Text style={[styles.moreText, { color: colors.brand }]}>Block user</Text>
            </Pressable>
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  friendCol: {
    alignItems: 'center',
    width: 58,
    gap: 4,
  },
  friendName: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  actionItem: {
    alignItems: 'center',
    width: 60,
    gap: 6,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  moreText: {
    fontSize: 15,
    fontWeight: '500',
  },
  badgeIcon: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#000',
  },
  sendPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 2,
  },
  sendPillText: {
    fontSize: 10,
    fontWeight: '600',
  },
  sentStatusText: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 3,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  composerInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 4,
  },
  composerSendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  composerSendBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
});
