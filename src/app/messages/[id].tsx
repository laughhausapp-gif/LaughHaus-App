import React, { useState, useRef } from 'react';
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
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import {
  ArrowLeft,
  Send,
  Mic,
  Image as ImageIcon,
  Play,
  Pause,
  Phone,
  Video as VideoIcon,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Avatar } from '../../components/ui/Avatar';
import { messages as seedMessages, groupMessages, conversations } from '../../data/inbox';
import { getUser } from '../../data/users';
import { resolveAsset } from '../../data/assets';
import { Message } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const convo = conversations.find((c) => c.id === id) ?? conversations[0];
  const otherUserId = convo.userIds.find((uid) => uid !== 'me') ?? convo.userIds[0];
  const otherUser = getUser(otherUserId);

  const { colors, isDark } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [text, setText] = useState('');
  const [chatMessages, setChatMessages] = useState<Message[]>(() => {
    const list = convo.id === 'cv2' ? groupMessages : seedMessages;
    return list;
  });
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);

  const handleSend = () => {
    if (!text.trim()) return;
    const newMsg: Message = {
      id: `m_${Date.now()}`,
      conversationId: convo.id,
      userId: 'me',
      text: text.trim(),
      time: 'Just now',
      mine: true,
    };
    setChatMessages((prev) => [...prev, newMsg]);
    setText('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const handlePickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const newMsg: Message = {
        id: `m_${Date.now()}`,
        conversationId: convo.id,
        userId: 'me',
        imageUrl: result.assets[0].uri,
        time: 'Just now',
        mine: true,
      };
      setChatMessages((prev) => [...prev, newMsg]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const handleRecordVoiceNote = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const voiceMsg: Message = {
      id: `m_${Date.now()}`,
      conversationId: convo.id,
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
          onPress={() => router.push(`/user/${otherUser.id}` as any)}
          style={styles.headerUser}
        >
          <Avatar src={otherUser.avatar} size={36} />
          <View>
            <Text style={[styles.headerName, { color: colors.ink }]}>{otherUser.name}</Text>
            <Text style={[styles.headerStatus, { color: colors.muted }]}>Online</Text>
          </View>
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable onPress={() => toast('Calling...')} style={styles.actionBtn}>
            <Phone size={20} color={colors.ink} />
          </Pressable>
          <Pressable onPress={() => toast('Starting video call...')} style={styles.actionBtn}>
            <VideoIcon size={20} color={colors.ink} />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Messages List */}
        <FlatList
          data={chatMessages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          renderItem={({ item }) => {
            const isMine = item.mine;

            return (
              <View
                style={[
                  styles.msgRow,
                  isMine ? styles.msgRowMine : styles.msgRowOther,
                ]}
              >
                {!isMine && <Avatar src={otherUser.avatar} size={28} />}

                <View
                  style={[
                    styles.bubble,
                    isMine
                      ? [styles.bubbleMine, { backgroundColor: colors.brand }]
                      : [styles.bubbleOther, { backgroundColor: colors.surface2 }],
                  ]}
                >
                  {/* Text Message */}
                  {item.text ? (
                    <Text
                      style={[
                        styles.msgText,
                        { color: isMine ? '#ffffff' : colors.ink },
                      ]}
                    >
                      {item.text}
                    </Text>
                  ) : null}

                  {/* Image Message */}
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.msgImage}
                      contentFit="cover"
                    />
                  ) : null}

                  {/* Voice Note */}
                  {item.audioDuration ? (
                    <View style={styles.voiceNoteWrap}>
                      <Pressable
                        onPress={() => togglePlayVoice(item.id)}
                        style={[
                          styles.voicePlayBtn,
                          { backgroundColor: isMine ? 'rgba(255,255,255,0.25)' : colors.surface },
                        ]}
                      >
                        {playingVoiceId === item.id ? (
                          <Pause size={14} color={isMine ? '#ffffff' : colors.ink} fill={isMine ? '#ffffff' : colors.ink} />
                        ) : (
                          <Play size={14} color={isMine ? '#ffffff' : colors.ink} fill={isMine ? '#ffffff' : colors.ink} style={{ marginLeft: 2 }} />
                        )}
                      </Pressable>
                      <View style={styles.waveformRow}>
                        {[16, 24, 12, 28, 20, 14, 26, 18, 22, 10, 24].map((h, i) => (
                          <View
                            key={i}
                            style={[
                              styles.waveBar,
                              {
                                height: h,
                                backgroundColor: isMine ? '#ffffff' : colors.brand,
                                opacity: playingVoiceId === item.id && i < 6 ? 1 : 0.6,
                              },
                            ]}
                          />
                        ))}
                      </View>
                      <Text
                        style={[
                          styles.voiceDuration,
                          { color: isMine ? '#ffffff' : colors.muted },
                        ]}
                      >
                        0:0{item.audioDuration}
                      </Text>
                    </View>
                  ) : null}

                  <Text
                    style={[
                      styles.msgTime,
                      { color: isMine ? 'rgba(255, 255, 255, 0.7)' : colors.muted },
                    ]}
                  >
                    {item.time}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        {/* Input Bar */}
        <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.line }]}>
          <Pressable onPress={handlePickPhoto} style={styles.iconBtn}>
            <ImageIcon size={22} color={colors.muted} />
          </Pressable>

          <TextInput
            placeholder="Type a message..."
            placeholderTextColor={colors.muted}
            value={text}
            onChangeText={setText}
            style={[styles.input, { color: colors.ink, backgroundColor: colors.surface2 }]}
          />

          {text.trim().length > 0 ? (
            <Pressable
              onPress={handleSend}
              style={[styles.sendBtn, { backgroundColor: colors.brand }]}
            >
              <Send size={16} color="#ffffff" />
            </Pressable>
          ) : (
            <Pressable onPress={handleRecordVoiceNote} style={styles.iconBtn}>
              <Mic size={22} color={colors.brand} />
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    padding: 6,
    marginRight: 6,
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
    fontSize: 11,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    padding: 6,
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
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
  bubble: {
    maxWidth: '75%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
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
  msgImage: {
    width: 200,
    height: 150,
    borderRadius: 12,
    marginBottom: 4,
  },
  voiceNoteWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 160,
  },
  voicePlayBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 30,
  },
  waveBar: {
    width: 3,
    borderRadius: 1.5,
  },
  voiceDuration: {
    fontSize: 11,
    fontWeight: '600',
  },
  msgTime: {
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    padding: 8,
  },
  input: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
