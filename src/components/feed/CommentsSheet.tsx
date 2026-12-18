import * as Haptics from 'expo-haptics';
import { ChevronLeft, Flag, Heart, Pin, Send, Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatBackendUser, useApp } from '../../contexts/AppContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useTheme } from '../../contexts/ThemeContext';
import { currentUser, getUser, registerUser } from '../../data/users';
import { api } from '../../services/api/client';
import { Comment } from '../../types';
import { Avatar } from '../ui/Avatar';
import { BottomSheet } from '../ui/BottomSheet';
import { ReportReasonList } from './ReportSheet';

interface CommentsSheetProps {
  open: boolean;
  onClose: () => void;
  count: string;
  videoId?: string;
  onCommentAdded?: (newCount: number) => void;
  onCommentCountSync?: (count: number) => void;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ReplyTarget {
  rootId: string;
  username: string;
}

export function CommentsSheet({
  open,
  onClose,
  count,
  videoId,
  onCommentAdded,
  onCommentCountSync,
}: CommentsSheetProps) {
  const { colors } = useTheme();
  const { prefs, t } = usePreferences();
  const { guard, user: authUser, signedIn, toast } = useApp();
  const [draft, setDraft] = useState('');
  const [list, setList] = useState<Comment[]>([]);
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [loading, setLoading] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    commentId: string;
    targetUserId: string;
    parentRootId?: string;
  } | null>(null);
  const [commentTranslations, setCommentTranslations] = useState<
    Record<string, { text: string; showing: boolean; loading?: boolean }>
  >({});

  useEffect(() => {
    setCommentTranslations({});
  }, [prefs.language]);

  const handleToggleTranslateComment = async (id: string, originalText: string) => {
    if (!originalText?.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const existing = commentTranslations[id];
    if (existing?.loading) return;
    if (existing?.text) {
      setCommentTranslations((prev) => ({
        ...prev,
        [id]: { ...existing, showing: !existing.showing },
      }));
      return;
    }
    setCommentTranslations((prev) => ({
      ...prev,
      [id]: { text: '', showing: false, loading: true },
    }));
    try {
      const res = await api.translateText(originalText, prefs.language);
      setCommentTranslations((prev) => ({
        ...prev,
        [id]: { text: res.translatedText, showing: true, loading: false },
      }));
    } catch {
      setCommentTranslations((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      toast('Could not translate comment');
    }
  };

  useEffect(() => {
    if (authUser?.id && authUser?.username) {
      registerUser({
        id: authUser.id,
        name: authUser.name || 'User',
        username: authUser.username,
        avatar: authUser.avatar || currentUser.avatar,
        followers: '0',
        following: '0',
        likes: '0',
      });
    }
  }, [authUser]);

  const resolveCommentUser = (userId: string) => {
    const isMe =
      userId === 'me' ||
      (authUser && (userId === authUser.id || userId === authUser.username));
    if (isMe) {
      return {
        id: authUser?.id || currentUser.id,
        name: authUser?.name || currentUser.name,
        username: authUser?.username || currentUser.username,
        avatar: authUser?.avatar || currentUser.avatar,
      };
    }
    return getUser(userId);
  };

  const onCommentCountSyncRef = useRef(onCommentCountSync);
  useEffect(() => {
    onCommentCountSyncRef.current = onCommentCountSync;
  }, [onCommentCountSync]);

  const onCommentAddedRef = useRef(onCommentAdded);
  useEffect(() => {
    onCommentAddedRef.current = onCommentAdded;
  }, [onCommentAdded]);

  const prevVideoIdRef = useRef<string | undefined>(undefined);
  const lastSyncedCountRef = useRef<number | null>(null);

  // Track keyboard height on Android to prevent input from being obscured
  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Fetch real comments when sheet opens for this specific video
  useEffect(() => {
    if (!open) {
      setDraft('');
      setReplyTo(null);
      setKeyboardHeight(0);
      setLoading(false);
      return;
    }

    if (prevVideoIdRef.current !== videoId) {
      setList([]);
      lastSyncedCountRef.current = null;
      prevVideoIdRef.current = videoId;
      setLoading(true);
    }

    if (!videoId) {
      setLoading(false);
      return;
    }

    let isCurrent = true;
    api.getComments(videoId)
      .then((data) => {
        if (!isCurrent) return;
        if (Array.isArray(data)) {
          const formatted: Comment[] = data.map((c: any) => {
            if (c.user) {
              registerUser(formatBackendUser(c.user));
            }
            return {
              id: c.id,
              userId: c.userId,
              text: c.text,
              time: c.time || 'Recently',
              likes: c.likesCount || c.likes || 0,
              pinned: c.pinned || false,
              replies: (c.replies || []).map((r: any) => {
                if (r.user) registerUser(formatBackendUser(r.user));
                return {
                  id: r.id,
                  userId: r.userId,
                  text: r.text,
                  time: r.time || 'Recently',
                  likes: r.likesCount || r.likes || 0,
                };
              }),
            };
          });
          setList(formatted);
          const totalCount = formatted.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);
          if (lastSyncedCountRef.current !== totalCount) {
            lastSyncedCountRef.current = totalCount;
            onCommentCountSyncRef.current?.(totalCount);
          }
        } else {
          setList([]);
        }
      })
      .catch(() => {
        if (isCurrent) setList([]);
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [open, videoId]);

  const startReply = (target: ReplyTarget) => {
    guard(() => {
      setReplyTo(target);
      setDraft(`@${target.username} `);
      setExpanded((prev) => (prev.includes(target.rootId) ? prev : [...prev, target.rootId]));
    });
  };

  const toggleExpanded = (rootId: string) => {
    setExpanded((prev) =>
      prev.includes(rootId) ? prev.filter((id) => id !== rootId) : [...prev, rootId]
    );
  };

  const submitComment = () => {
    guard(() => {
      const text = draft.trim();
      if (!text) return;

      const newComment: Comment = {
        id: `c_${Date.now()}`,
        userId: authUser?.id || 'me',
        text,
        time: 'Just now',
        likes: 0,
      };

      if (replyTo) {
        setList((prev) =>
          prev.map((c) =>
            c.id === replyTo.rootId
              ? { ...c, replies: [...(c.replies ?? []), newComment] }
              : c
          )
        );
      } else {
        setList((prev) => [newComment, ...prev]);
      }

      // Sync to backend if videoId is provided
      if (videoId) {
        api.addComment(videoId, text, replyTo?.rootId)
          .then((res) => {
            if (res?.id) {
              setList((prev) =>
                prev.map((c) => (c.id === newComment.id ? { ...c, id: res.id } : c))
              );
            }
          })
          .catch(() => { });
      }

      setDraft('');
      setReplyTo(null);
      const totalBefore = list.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);
      const newTotal = totalBefore + 1;
      lastSyncedCountRef.current = newTotal;
      onCommentAddedRef.current?.(newTotal);
      onCommentCountSyncRef.current?.(newTotal);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    });
  };

  const toggleLike = (commentId: string) => {
    guard(() => {
      setList((prev) =>
        prev.map((c) => {
          if (c.id === commentId) {
            const isLiked = (c as any)._liked;
            return {
              ...c,
              likes: isLiked ? c.likes - 1 : c.likes + 1,
              _liked: !isLiked,
            } as any;
          }
          return c;
        })
      );
      api.toggleCommentLike(commentId).catch(() => { });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    });
  };

  const isMyComment = (commentUserId: string) => {
    if (!signedIn || !authUser) return false;
    return (
      commentUserId === 'me' ||
      commentUserId === authUser.id ||
      commentUserId === authUser.username
    );
  };

  // #11: Delete own comment with confirmation and immediate UI + count update
  const handleDeleteComment = (commentId: string, parentRootId?: string) => {
    Alert.alert(
      'Delete comment?',
      'This comment will be permanently removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            let removedCount = 1;
            setList((prev) => {
              if (parentRootId) {
                return prev.map((c) =>
                  c.id === parentRootId
                    ? { ...c, replies: (c.replies ?? []).filter((r) => r.id !== commentId) }
                    : c
                );
              }
              const target = prev.find((c) => c.id === commentId);
              removedCount = 1 + (target?.replies?.length || 0);
              return prev.filter((c) => c.id !== commentId);
            });

            const totalBefore = list.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);
            const nextCount = Math.max(0, totalBefore - removedCount);
            lastSyncedCountRef.current = nextCount;
            onCommentCountSyncRef.current?.(nextCount);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });

            if (!commentId.startsWith('c_')) {
              try {
                const res = await api.deleteComment(commentId);
                if (res && typeof res.commentsCount === 'number') {
                  lastSyncedCountRef.current = res.commentsCount;
                  onCommentCountSyncRef.current?.(res.commentsCount);
                }
                toast('Comment deleted');
              } catch (err: any) {
                toast(err?.message || 'Could not delete comment');
              }
            }
          },
        },
      ]
    );
  };

  const handleReportComment = (commentId: string, targetUserId: string, parentRootId?: string) => {
    if (!signedIn || authUser?.id === 'guest') {
      guard();
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    setReportTarget({ commentId, targetUserId, parentRootId });
  };

  const submitCommentReport = (reason: string) => {
    if (!reportTarget) return;
    const { commentId, targetUserId, parentRootId } = reportTarget;
    api
      .reportContent({
        commentId,
        videoId,
        targetUserId,
        reason,
      })
      .catch(() => { });

    // Hide the reported comment immediately from the viewer's list
    if (parentRootId) {
      setList((prev) =>
        prev.map((c) =>
          c.id === parentRootId
            ? { ...c, replies: (c.replies || []).filter((r) => r.id !== commentId) }
            : c
        )
      );
    } else {
      setList((prev) => prev.filter((c) => c.id !== commentId));
    }

    toast('Comment reported. Our team has been notified and will review within 24 hours.');
    setReportTarget(null);
  };

  const totalComments = list.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);
  const parsedCount = parseInt(String(count).replace(/,/g, ''), 10) || 0;
  const displayCount = Math.max(totalComments, parsedCount);

  const isKeyboardOpen = keyboardHeight > 0;
  // Instagram-style behavior:
  // - Keyboard closed: sheet takes ~58% height so the playing video stays visible above
  // - Keyboard open: on Android, expand the sheet upward (up to 92% height) so comments
  //   remain tall and scrollable above the input + keyboard instead of getting crushed.
  //   On iOS, BottomSheet's KeyboardAvoidingView shifts the sheet upward automatically.
  const sheetHeight =
    Platform.OS === 'android' && isKeyboardOpen
      ? Math.min(Math.round(SCREEN_HEIGHT * 0.92), Math.round(SCREEN_HEIGHT * 0.58) + keyboardHeight)
      : Math.round(SCREEN_HEIGHT * 0.58);

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setReportTarget(null);
        onClose();
      }}
      title={reportTarget ? 'Report comment' : `${displayCount} ${t('comments.title') || 'comments'}`}
      subtitle={
        reportTarget
          ? 'Select a reason. Our team reviews reports within 24 hours.'
          : undefined
      }
      height={sheetHeight}
      maxHeight={Math.round(SCREEN_HEIGHT * 0.94)}
      backdropOpacity={isKeyboardOpen ? 0.35 : 0.12}
    >
      {reportTarget ? (
        <View style={{ flex: 1 }}>
          <Pressable
            onPress={() => setReportTarget(null)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 16,
              paddingVertical: 10,
            }}
          >
            <ChevronLeft size={16} color={colors.muted} />
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.muted }}>
              Back to comments
            </Text>
          </Pressable>
          <ReportReasonList onSelectReason={submitCommentReport} />
        </View>
      ) : (
        <View style={{ flex: 1, paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0 }}>
          <FlatList
            data={list}
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingVertical: 8,
              paddingBottom: 16,
              flexGrow: list.length === 0 ? 1 : undefined,
            }}
            ListEmptyComponent={
              loading ? (
                <View style={[styles.emptyCommentsBox, { justifyContent: 'center' }]}>
                  <ActivityIndicator size="small" color={colors.brand} />
                </View>
              ) : (
                <View style={styles.emptyCommentsBox}>
                  <Text style={[styles.emptyCommentsText, { color: colors.muted }]}>
                    No comments yet. Say something nice!
                  </Text>
                </View>
              )
            }
            renderItem={({ item }) => {
              const commentUser = resolveCommentUser(item.userId);
              const isLiked = (item as any)._liked;
              const isExpanded = expanded.includes(item.id);
              const hasReplies = !!item.replies && item.replies.length > 0;

              return (
                <View style={styles.commentRow}>
                  <Avatar src={commentUser.avatar} size={36} />
                  <View style={styles.commentBody}>
                    <View style={styles.authorRow}>
                      <Text style={[styles.authorUsername, { color: colors.muted }]}>
                        {commentUser.username}
                      </Text>
                      {item.pinned && (
                        <View style={styles.pinnedBadge}>
                          <Pin size={10} color={colors.brand} />
                          <Text style={[styles.pinnedText, { color: colors.brand }]}>Pinned</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.commentText, { color: colors.ink }]}>
                      {commentTranslations[item.id]?.showing
                        ? commentTranslations[item.id].text
                        : item.text}
                    </Text>
                    <View style={styles.metaRow}>
                      <Text style={[styles.metaTime, { color: colors.muted }]}>{item.time}</Text>
                      <Pressable
                        onPress={() => startReply({ rootId: item.id, username: commentUser.username })}
                      >
                        <Text style={[styles.replyBtn, { color: colors.muted }]}>
                          {t('comments.reply') || 'Reply'}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleToggleTranslateComment(item.id, item.text)}
                        hitSlop={8}
                      >
                        <Text style={[styles.replyBtn, { color: colors.brand }]}>
                          {commentTranslations[item.id]?.loading
                            ? t('translate.translating')
                            : commentTranslations[item.id]?.showing
                            ? t('translate.seeOriginal')
                            : t('translate.translate')}
                        </Text>
                      </Pressable>
                      {hasReplies && (
                        <Pressable onPress={() => toggleExpanded(item.id)}>
                          <Text style={[styles.replyBtn, { color: colors.muted }]}>
                            {isExpanded
                              ? t('comments.hide') || 'Hide replies'
                              : `${t('comments.view') || 'View replies'} (${item.replies!.length})`}
                          </Text>
                        </Pressable>
                      )}
                      {isMyComment(item.userId) ? (
                        <Pressable
                          onPress={() => handleDeleteComment(item.id)}
                          hitSlop={8}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
                        >
                          <Trash2 size={12} color="#ff3045" />
                          <Text style={[styles.replyBtn, { color: '#ff3045' }]}>Delete</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => handleReportComment(item.id, commentUser.id)}
                          hitSlop={8}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
                        >
                          <Flag size={11} color={colors.muted} />
                          <Text style={[styles.replyBtn, { color: colors.muted }]}>Report</Text>
                        </Pressable>
                      )}
                    </View>

                    {/* Render nested replies if expanded */}
                    {isExpanded && hasReplies && (
                      <View style={styles.repliesList}>
                        {item.replies!.map((reply) => {
                          const replyUser = resolveCommentUser(reply.userId);
                          return (
                            <View key={reply.id} style={styles.replyRow}>
                              <Avatar src={replyUser.avatar} size={28} />
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.authorUsername, { color: colors.muted }]}>
                                  {replyUser.username}
                                </Text>
                                <Text style={[styles.commentText, { color: colors.ink }]}>
                                  {commentTranslations[reply.id]?.showing
                                    ? commentTranslations[reply.id].text
                                    : reply.text}
                                </Text>
                                <Pressable
                                  onPress={() => handleToggleTranslateComment(reply.id, reply.text)}
                                  hitSlop={8}
                                  style={{ marginTop: 2, alignSelf: 'flex-start' }}
                                >
                                  <Text style={[styles.replyBtn, { color: colors.brand, fontSize: 11 }]}>
                                    {commentTranslations[reply.id]?.loading
                                      ? t('translate.translating')
                                      : commentTranslations[reply.id]?.showing
                                      ? t('translate.seeOriginal')
                                      : t('translate.translate')}
                                  </Text>
                                </Pressable>
                              </View>
                              {isMyComment(reply.userId) ? (
                                <Pressable
                                  onPress={() => handleDeleteComment(reply.id, item.id)}
                                  hitSlop={8}
                                  style={{ padding: 4 }}
                                >
                                  <Trash2 size={13} color="#ff3045" />
                                </Pressable>
                              ) : (
                                <Pressable
                                  onPress={() => handleReportComment(reply.id, replyUser.id, item.id)}
                                  hitSlop={8}
                                  style={{ padding: 4 }}
                                >
                                  <Flag size={12} color={colors.muted} />
                                </Pressable>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>

                  {/* Like Button */}
                  <Pressable
                    onPress={() => toggleLike(item.id)}
                    style={styles.likeBtn}
                    hitSlop={8}
                  >
                    <Heart
                      size={16}
                      color={isLiked ? colors.brand : colors.muted}
                      fill={isLiked ? colors.brand : 'none'}
                    />
                    <Text style={[styles.likeCount, { color: colors.muted }]}>{item.likes}</Text>
                  </Pressable>
                </View>
              );
            }}
          />

          {/* Reply To Bar */}
          {replyTo && (
            <View style={[styles.replyBanner, { backgroundColor: colors.surface2, borderTopColor: colors.line }]}>
              <Text style={[styles.replyBannerText, { color: colors.muted }]}>
                {t('comments.replyingTo') || 'Replying to'}{' '}
                <Text style={{ fontWeight: '700', color: colors.ink }}>@{replyTo.username}</Text>
              </Text>
              <Pressable
                onPress={() => {
                  setReplyTo(null);
                  setDraft('');
                }}
                hitSlop={8}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.muted }}>✕</Text>
              </Pressable>
            </View>
          )}

          {/* Input Bar */}
          <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.line }]}>
            <Avatar src={authUser?.avatar || currentUser.avatar} size={32} />
            <TextInput
              placeholder={
                replyTo
                  ? `Replying to @${replyTo.username}...`
                  : (t('comments.placeholder') || 'Say something nice...')
              }
              placeholderTextColor={colors.muted}
              value={draft}
              onChangeText={setDraft}
              onFocus={() => {
                if (!signedIn || authUser?.id === 'guest') {
                  Keyboard.dismiss();
                  guard();
                }
              }}
              style={[styles.input, { color: colors.ink, backgroundColor: colors.surface2 }]}
            />
            <Pressable
              onPress={submitComment}
              disabled={!draft.trim()}
              style={({ pressed }) => [
                styles.sendBtn,
                { backgroundColor: draft.trim() ? colors.brand : colors.surface2 },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Send size={16} color={draft.trim() ? '#ffffff' : colors.muted} />
            </Pressable>
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginVertical: 10,
  },
  commentBody: {
    flex: 1,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorUsername: {
    fontSize: 12,
    fontWeight: '600',
  },
  pinnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  pinnedText: {
    fontSize: 10,
    fontWeight: '700',
  },
  commentText: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 4,
  },
  metaTime: {
    fontSize: 11,
  },
  replyBtn: {
    fontSize: 11,
    fontWeight: '600',
  },
  repliesList: {
    marginTop: 8,
    gap: 8,
  },
  replyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  likeBtn: {
    alignItems: 'center',
    paddingTop: 4,
    gap: 2,
  },
  likeCount: {
    fontSize: 11,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 14,
    fontSize: 13,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  replyBannerText: {
    fontSize: 12,
  },
  emptyCommentsBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
    paddingHorizontal: 20,
  },
  emptyCommentsText: {
    fontSize: 13,
    textAlign: 'center',
  },
});
