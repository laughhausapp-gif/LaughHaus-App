import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import {
  ArrowLeft,
  Send,
  Image as ImageIcon,
  Play,
  Pause,
  Heart,
  CornerUpLeft,
  Languages,
  X,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Avatar } from '../../components/ui/Avatar';
import { getUser } from '../../data/users';
import { Message } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api/client';

function formatMessageTime(val?: any): string {
  if (!val || val === 'Just now') return 'Just now';
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function ChatScreen() {
  const params = useLocalSearchParams<{
    id: string;
    targetUserId?: string;
    targetUserName?: string;
    targetUserAvatar?: string;
  }>();

  const { colors } = useTheme();
  const { prefs, t } = usePreferences();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const lastTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });
  const targetId = params.targetUserId || params.id || 'c1';
  const fallbackUser = getUser(targetId);

  const [peerUser, setPeerUser] = useState<any>({
    id: targetId,
    name: params.targetUserName || fallbackUser?.name || 'User',
    username: fallbackUser?.username || 'user',
    avatar: params.targetUserAvatar || fallbackUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
  });

  const [text, setText] = useState('');
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [msgTranslations, setMsgTranslations] = useState<
    Record<string, { text: string; showing: boolean; loading?: boolean }>
  >({});

  useEffect(() => {
    setMsgTranslations({});
  }, [prefs.language]);

  const handleToggleTranslateMessage = async (msg: Message) => {
    if (!msg.text?.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const existing = msgTranslations[msg.id];
    if (existing?.loading) return;
    if (existing?.text) {
      setMsgTranslations((prev) => ({
        ...prev,
        [msg.id]: { ...existing, showing: !existing.showing },
      }));
      return;
    }
    setMsgTranslations((prev) => ({
      ...prev,
      [msg.id]: { text: '', showing: false, loading: true },
    }));
    try {
      const res = await api.translateText(msg.text, prefs.language);
      setMsgTranslations((prev) => ({
        ...prev,
        [msg.id]: { text: res.translatedText, showing: true, loading: false },
      }));
    } catch {
      setMsgTranslations((prev) => {
        const next = { ...prev };
        delete next[msg.id];
        return next;
      });
      toast('Could not translate message');
    }
  };

  // Fetch target user profile if not fully loaded
  useEffect(() => {
    if (!targetId || targetId === 'c1') return;
    api.getUserProfile(targetId)
      .then((profile: any) => {
        if (profile) {
          setPeerUser((prev: any) => ({
            ...prev,
            id: profile.id,
            name: profile.name || prev.name,
            username: profile.username || prev.username,
            avatar: profile.avatar || prev.avatar,
          }));
        }
      })
      .catch(() => {});
  }, [targetId]);

  // Load chat messages from backend
  const loadChat = useCallback(async (silent = false) => {
    if (!targetId) return;
    try {
      const res = await api.getMessages(targetId);
      if (res?.messages) {
        setChatMessages((prev) => {
          if (
            prev.length === res.messages.length &&
            prev.every(
              (m, i) =>
                m.id === res.messages[i]?.id &&
                m.text === res.messages[i]?.text &&
                Boolean(m.liked) === Boolean(res.messages[i]?.liked) &&
                (m.likesCount || 0) === (res.messages[i]?.likesCount || 0)
            )
          ) {
            return prev;
          }
          return res.messages;
        });
      }
      if (res?.peer) {
        setPeerUser((prev: any) => ({
          ...prev,
          id: res.peer.id,
          name: res.peer.name || prev.name,
          username: res.peer.username || prev.username,
          avatar: res.peer.avatar || prev.avatar,
        }));
      }
    } catch {
      if (!silent) setChatMessages([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [targetId]);

  useEffect(() => {
    setLoading(true);
    loadChat(false);
    const interval = setInterval(() => {
      loadChat(true);
    }, 2000);
    return () => clearInterval(interval);
  }, [loadChat]);

  const getMessageSnippet = (msg: Message): string => {
    if (msg.text?.trim()) return msg.text.trim();
    if (msg.imageUrl) return '📷 Photo';
    if (msg.audioUrl) return '🎤 Voice message';
    return 'Message';
  };

  const handleStartReply = (msg: Message) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setReplyingTo(msg);
    setTimeout(() => inputRef.current?.focus(), 80);
  };

  const handleToggleLike = async (msg: Message) => {
    if (!msg.id || msg.id.startsWith('m_')) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const wasLiked = Boolean(msg.liked);
    const nextLiked = !wasLiked;
    const nextCount = Math.max(0, (msg.likesCount || 0) + (nextLiked ? 1 : -1));

    setChatMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, liked: nextLiked, likesCount: nextCount } : m))
    );

    try {
      const res = await api.toggleMessageLike(msg.id);
      if (res) {
        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id ? { ...m, liked: res.liked, likesCount: res.likesCount } : m
          )
        );
      }
    } catch {
      // Revert optimistic update on error
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, liked: wasLiked, likesCount: msg.likesCount || 0 } : m
        )
      );
    }
  };

  const handleBubbleTap = (msg: Message) => {
    const now = Date.now();
    if (lastTapRef.current.id === msg.id && now - lastTapRef.current.time < 320) {
      lastTapRef.current = { id: '', time: 0 };
      handleToggleLike(msg);
    } else {
      lastTapRef.current = { id: msg.id, time: now };
    }
  };

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const activeReply = replyingTo;
    const replyPayload = activeReply
      ? {
          replyToId: activeReply.id,
          replyToText: getMessageSnippet(activeReply),
          replyToSenderName: activeReply.mine ? 'You' : peerUser.name || peerUser.username,
        }
      : {};

    const tempId = `m_${Date.now()}`;
    const newMsg: Message = {
      id: tempId,
      conversationId: targetId,
      userId: 'me',
      text: trimmed,
      time: 'Just now',
      mine: true,
      liked: false,
      likesCount: 0,
      ...replyPayload,
    };

    setChatMessages((prev) => [...prev, newMsg]);
    setText('');
    setReplyingTo(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    // Scroll to bottom
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);

    setSending(true);
    try {
      const res = await api.sendMessage({
        receiverId: peerUser.id || targetId,
        text: trimmed,
        ...replyPayload,
      });
      if (res?.id) {
        setChatMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, id: res.id, time: res.time } : m))
        );
      }
    } catch (err: any) {
      console.warn('Failed sending message:', err?.message || err);
      toast('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handlePickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const uri = result.assets[0].uri;
      const tempId = `m_${Date.now()}`;
      const newMsg: Message = {
        id: tempId,
        conversationId: targetId,
        userId: 'me',
        imageUrl: uri,
        time: 'Just now',
        mine: true,
      };
      setChatMessages((prev) => [...prev, newMsg]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      try {
        await api.sendMessage({
          receiverId: peerUser.id || targetId,
          imageUrl: uri,
        });
      } catch {
        toast('Failed to upload image');
      }
    }
  };

  const handleRecordVoiceNote = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const voiceMsg: Message = {
      id: `m_${Date.now()}`,
      conversationId: targetId,
      userId: 'me',
      audioUrl: 'mock_audio.m4a',
      audioDuration: 8,
      time: 'Just now',
      mine: true,
    };
    setChatMessages((prev) => [...prev, voiceMsg]);
    toast('Voice note recorded & sent!');
  };

  const togglePlayVoice = (msgId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPlayingVoiceId((prev) => (prev === msgId ? null : msgId));
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>

        <Pressable
          onPress={() => {
            if (peerUser.id) {
              router.push(`/user/${peerUser.id}`);
            }
          }}
          style={styles.headerUser}
        >
          <Avatar src={peerUser.avatar} size={36} />
          <View>
            <Text style={[styles.headerName, { color: colors.ink }]} numberOfLines={1}>
              {peerUser.name}
            </Text>
            <Text style={[styles.headerStatus, { color: colors.muted }]}>
              @{peerUser.username}
            </Text>
          </View>
        </Pressable>

        <View style={{ width: 32 }} />
      </View>

      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
      >
        {/* Messages List */}
        {loading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.brand} />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={chatMessages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messagesList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => {
              const isMine = item.mine;
              const hasLikes = (item.likesCount || 0) > 0 || Boolean(item.liked);

              const msgTr = msgTranslations[item.id];
              const actionIcons = (
                <View style={styles.msgQuickActions}>
                  {Boolean(item.text?.trim()) && (
                    <Pressable
                      onPress={() => handleToggleTranslateMessage(item)}
                      hitSlop={8}
                      style={styles.msgActionIconBtn}
                      accessibilityLabel="Translate message"
                    >
                      {msgTr?.loading ? (
                        <ActivityIndicator size={12} color={colors.brand} />
                      ) : (
                        <Languages
                          size={14}
                          color={msgTr?.showing ? colors.brand : colors.muted}
                        />
                      )}
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => handleStartReply(item)}
                    hitSlop={8}
                    style={styles.msgActionIconBtn}
                    accessibilityLabel="Reply to message"
                  >
                    <CornerUpLeft size={14} color={colors.muted} />
                  </Pressable>
                  <Pressable
                    onPress={() => handleToggleLike(item)}
                    hitSlop={8}
                    style={styles.msgActionIconBtn}
                    accessibilityLabel={item.liked ? 'Unlike message' : 'Like message'}
                  >
                    <Heart
                      size={14}
                      color={item.liked ? colors.brand : colors.muted}
                      fill={item.liked ? colors.brand : 'none'}
                    />
                  </Pressable>
                </View>
              );

              return (
                <View
                  style={[
                    styles.msgRow,
                    isMine ? styles.msgRowMine : styles.msgRowOther,
                    hasLikes && { marginBottom: 8 },
                  ]}
                >
                  {!isMine && <Avatar src={peerUser.avatar} size={28} />}
                  {isMine && actionIcons}

                  <View style={styles.bubbleWrap}>
                    <Pressable
                      onPress={() => handleBubbleTap(item)}
                      onLongPress={() => handleStartReply(item)}
                      delayLongPress={300}
                      style={[
                        styles.bubble,
                        isMine
                          ? [styles.bubbleMine, { backgroundColor: colors.brand }]
                          : [styles.bubbleOther, { backgroundColor: colors.surface2 }],
                      ]}
                    >
                      {/* Quoted Reply Block */}
                      {item.replyToText ? (
                        <View
                          style={[
                            styles.quotedReply,
                            {
                              backgroundColor: isMine
                                ? 'rgba(0,0,0,0.18)'
                                : 'rgba(128,128,128,0.14)',
                              borderLeftColor: isMine ? '#ffffff' : colors.brand,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.quotedReplyAuthor,
                              { color: isMine ? 'rgba(255,255,255,0.9)' : colors.brand },
                            ]}
                            numberOfLines={1}
                          >
                            {item.replyToSenderName || 'Reply'}
                          </Text>
                          <Text
                            style={[
                              styles.quotedReplyText,
                              { color: isMine ? 'rgba(255,255,255,0.8)' : colors.muted },
                            ]}
                            numberOfLines={2}
                          >
                            {item.replyToText}
                          </Text>
                        </View>
                      ) : null}

                      {/* Text Message */}
                      {item.text ? (
                        <View>
                          <Text
                            style={[
                              styles.msgText,
                              { color: isMine ? '#ffffff' : colors.ink },
                            ]}
                          >
                            {msgTr?.showing ? msgTr.text : item.text}
                          </Text>
                          {msgTr?.showing && (
                            <Pressable
                              onPress={() => handleToggleTranslateMessage(item)}
                              hitSlop={6}
                              style={{ marginTop: 4 }}
                            >
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: '700',
                                  color: isMine ? 'rgba(255,255,255,0.8)' : colors.brand,
                                }}
                              >
                                {t('translate.translated')} · {t('translate.seeOriginal')}
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      ) : null}

                    {/* Image or Shared Playable Video Card */}
                    {item.imageUrl ? (() => {
                      const hashMatch = item.imageUrl.match(/#lh_video_id=([^&\s]+)/);
                      const textLinkMatch = item.text?.match(/laughhaus\.me\/video\/([a-zA-Z0-9_-]+)/);
                      const sharedVideoId = hashMatch?.[1] || textLinkMatch?.[1] || null;
                      const cleanImageUri = item.imageUrl.split('#lh_video_id=')[0];

                      if (sharedVideoId) {
                        return (
                          <Pressable
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                              router.push(`/video/${sharedVideoId}` as any);
                            }}
                            style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', marginTop: 6 }}
                          >
                            <Image
                              source={{ uri: cleanImageUri }}
                              style={styles.msgImage}
                              contentFit="cover"
                            />
                            <View
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: 'rgba(0,0,0,0.28)',
                              }}
                            >
                              <View
                                style={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 24,
                                  backgroundColor: 'rgba(0,0,0,0.65)',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  borderWidth: 1.5,
                                  borderColor: 'rgba(255,255,255,0.85)',
                                }}
                              >
                                <Play size={22} color="#ffffff" fill="#ffffff" />
                              </View>
                              <View
                                style={{
                                  marginTop: 8,
                                  paddingHorizontal: 10,
                                  paddingVertical: 4,
                                  borderRadius: 999,
                                  backgroundColor: 'rgba(0,0,0,0.6)',
                                }}
                              >
                                <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>
                                  Tap to watch
                                </Text>
                              </View>
                            </View>
                          </Pressable>
                        );
                      }

                      return (
                        <Image
                          source={{ uri: cleanImageUri }}
                          style={styles.msgImage}
                          contentFit="cover"
                        />
                      );
                    })() : null}

                    {/* Voice Message */}
                    {item.audioUrl ? (
                      <Pressable
                        onPress={() => togglePlayVoice(item.id)}
                        style={styles.voiceNoteRow}
                      >
                        <View style={[styles.playBtn, { backgroundColor: isMine ? '#ffffff' : colors.brand }]}>
                          {playingVoiceId === item.id ? (
                            <Pause size={12} color={isMine ? colors.brand : '#ffffff'} fill={isMine ? colors.brand : '#ffffff'} />
                          ) : (
                            <Play size={12} color={isMine ? colors.brand : '#ffffff'} fill={isMine ? colors.brand : '#ffffff'} />
                          )}
                        </View>
                        <View style={styles.voiceWave}>
                          {[12, 22, 16, 28, 14, 26, 18, 10, 24, 16].map((h, i) => (
                            <View
                              key={i}
                              style={[
                                styles.waveBar,
                                {
                                  height: h,
                                  backgroundColor: isMine ? 'rgba(255,255,255,0.7)' : colors.ink,
                                },
                              ]}
                            />
                          ))}
                        </View>
                        <Text style={[styles.voiceDuration, { color: isMine ? '#ffffff' : colors.muted }]}>
                          0:08
                        </Text>
                      </Pressable>
                    ) : null}

                      <Text
                        style={[
                          styles.msgTime,
                          { color: isMine ? 'rgba(255,255,255,0.6)' : colors.muted },
                        ]}
                      >
                        {formatMessageTime(item.time)}
                      </Text>
                    </Pressable>

                    {/* Heart Reaction Badge */}
                    {hasLikes && (
                      <Pressable
                        onPress={() => handleToggleLike(item)}
                        style={[
                          styles.likePill,
                          isMine ? styles.likePillMine : styles.likePillOther,
                          { backgroundColor: colors.surface, borderColor: colors.line },
                        ]}
                      >
                        <Heart size={11} color={colors.brand} fill={colors.brand} />
                        {(item.likesCount || 0) > 1 && (
                          <Text style={[styles.likePillCount, { color: colors.ink }]}>
                            {item.likesCount}
                          </Text>
                        )}
                      </Pressable>
                    )}
                  </View>

                  {!isMine && actionIcons}
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyChatBox}>
                <Avatar src={peerUser.avatar} size={72} />
                <Text style={[styles.emptyChatName, { color: colors.ink }]}>
                  {peerUser.name}
                </Text>
                <Text style={[styles.emptyChatHandle, { color: colors.muted }]}>
                  @{peerUser.username}
                </Text>
                <Text style={[styles.emptyChatPrompt, { color: colors.muted }]}>
                  Say hello to {peerUser.name}! Direct messages are private between the two of you.
                </Text>
              </View>
            }
          />
        )}

        {/* Reply Preview Banner */}
        {replyingTo && (
          <View
            style={[
              styles.replyPreviewBar,
              { backgroundColor: colors.surface, borderTopColor: colors.line },
            ]}
          >
            <View style={[styles.replyPreviewAccent, { backgroundColor: colors.brand }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.replyPreviewAuthor, { color: colors.brand }]} numberOfLines={1}>
                Replying to {replyingTo.mine ? 'yourself' : peerUser.name || `@${peerUser.username}`}
              </Text>
              <Text style={[styles.replyPreviewText, { color: colors.muted }]} numberOfLines={1}>
                {getMessageSnippet(replyingTo)}
              </Text>
            </View>
            <Pressable
              onPress={() => setReplyingTo(null)}
              hitSlop={10}
              style={{ padding: 4 }}
              accessibilityLabel="Cancel reply"
            >
              <X size={16} color={colors.muted} />
            </Pressable>
          </View>
        )}

        {/* Input Bar */}
        <View
          style={[
            styles.inputBar,
            {
              backgroundColor: colors.bg,
              borderTopColor: colors.line,
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}
        >
          <Pressable onPress={handlePickPhoto} style={styles.toolBtn}>
            <ImageIcon size={22} color={colors.muted} />
          </Pressable>

          <TextInput
            ref={inputRef}
            placeholder={replyingTo ? 'Write a reply...' : 'Send a message...'}
            placeholderTextColor={colors.muted}
            value={text}
            onChangeText={setText}
            style={[
              styles.textInput,
              { backgroundColor: colors.surface2, color: colors.ink },
            ]}
            multiline
            maxLength={1000}
          />

          {text.trim() ? (
            <Pressable
              onPress={handleSend}
              disabled={sending}
              style={[styles.sendBtn, { backgroundColor: colors.brand }]}
            >
              <Send size={16} color="#ffffff" />
            </Pressable>
          ) : (
            <Pressable onPress={handleRecordVoiceNote} style={styles.toolBtn}>
              <Play size={20} color={colors.muted} />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 6,
    marginRight: 4,
  },
  headerUser: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerName: {
    fontSize: 15,
    fontWeight: '700',
  },
  headerStatus: {
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  actionBtn: {
    padding: 4,
  },
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    flexGrow: 1,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  msgRowMine: {
    justifyContent: 'flex-end',
  },
  msgRowOther: {
    justifyContent: 'flex-start',
  },
  bubbleWrap: {
    maxWidth: '72%',
    position: 'relative',
  },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  msgQuickActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingBottom: 6,
  },
  msgActionIconBtn: {
    padding: 4,
    opacity: 0.78,
  },
  quotedReply: {
    borderLeftWidth: 3,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 6,
  },
  quotedReplyAuthor: {
    fontSize: 11,
    fontWeight: '700',
  },
  quotedReplyText: {
    fontSize: 12,
    marginTop: 1,
  },
  likePill: {
    position: 'absolute',
    bottom: -11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  likePillMine: {
    right: 8,
  },
  likePillOther: {
    left: 8,
  },
  likePillCount: {
    fontSize: 10,
    fontWeight: '700',
  },
  replyPreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  replyPreviewAccent: {
    width: 3,
    height: 30,
    borderRadius: 2,
  },
  replyPreviewAuthor: {
    fontSize: 12,
    fontWeight: '700',
  },
  replyPreviewText: {
    fontSize: 12,
    marginTop: 1,
  },
  bubbleMine: {
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    borderBottomLeftRadius: 4,
  },
  msgText: {
    fontSize: 14,
    lineHeight: 20,
  },
  msgTime: {
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  msgImage: {
    width: 200,
    height: 150,
    borderRadius: 12,
    marginBottom: 4,
  },
  voiceNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  playBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceWave: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 28,
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
  },
  voiceDuration: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyChatBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyChatName: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
  },
  emptyChatHandle: {
    fontSize: 13,
    marginTop: 2,
  },
  emptyChatPrompt: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 18,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 8,
  },
  toolBtn: {
    padding: 6,
  },
  textInput: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    maxHeight: 100,
    fontSize: 14,
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
