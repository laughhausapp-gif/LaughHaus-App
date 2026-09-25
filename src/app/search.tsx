import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Search as SearchIcon, X, ArrowLeft, Play, Hash, Music, UserCheck, UserPlus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar, VerifiedBadge } from '../components/ui/Avatar';
import { users } from '../data/users';
import { videos } from '../data/videos';
import { hashtags, sounds } from '../data/discover';
import { resolveAsset } from '../data/assets';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';

type SearchTab = 'Top' | 'Users' | 'Videos' | 'Sounds' | 'Hashtags';
const TABS: SearchTab[] = ['Top', 'Users', 'Videos', 'Sounds', 'Hashtags'];

export default function SearchScreen() {
  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('Top');

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(query.toLowerCase()) ||
      u.username.toLowerCase().includes(query.toLowerCase())
  );

  const filteredVideos = videos.filter(
    (v) =>
      v.caption.toLowerCase().includes(query.toLowerCase()) ||
      v.hashtags.some((h) => h.toLowerCase().includes(query.toLowerCase()))
  );

  const filteredSounds = sounds.filter(
    (s) =>
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.author.toLowerCase().includes(query.toLowerCase())
  );

  const filteredHashtags = hashtags.filter((h) =>
    h.tag.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Search Header */}
      <View style={[styles.header, { backgroundColor: colors.bg, paddingTop: topPadding + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>

        <View style={[styles.inputWrap, { backgroundColor: colors.surface2 }]}>
          <SearchIcon size={18} color={colors.muted} />
          <TextInput
            placeholder="Search creators, hashtags, sounds..."
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            autoFocus
            style={[styles.input, { color: colors.ink }]}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={16} color={colors.muted} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Tabs */}
      <View style={[styles.tabBar, { borderBottomColor: colors.line }]}>
        {TABS.map((tab) => {
          const isSelected = tab === activeTab;
          return (
            <Pressable
              key={tab}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setActiveTab(tab);
              }}
              style={[
                styles.tabBtn,
                isSelected && [styles.tabBtnActive, { borderBottomColor: colors.brand }],
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: isSelected ? colors.ink : colors.muted },
                  isSelected && { fontWeight: '700' },
                ]}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Tab Results */}
      {activeTab === 'Users' || activeTab === 'Top' ? (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingVertical: 8 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/user/${item.id}` as any)}
              style={[styles.userRow, { borderBottomColor: colors.line }]}
            >
              <Avatar src={item.avatar} size={46} ring="story" />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={[styles.userName, { color: colors.ink }]}>{item.name}</Text>
                  {item.verified && <VerifiedBadge size={13} />}
                </View>
                <Text style={[styles.userHandle, { color: colors.muted }]}>@{item.username}</Text>
                <Text style={[styles.userStats, { color: colors.muted }]}>
                  {item.followers} followers
                </Text>
              </View>
            </Pressable>
          )}
        />
      ) : activeTab === 'Sounds' ? (
        <FlatList
          data={filteredSounds}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/sound/${item.id}` as any)}
              style={[styles.soundRow, { borderBottomColor: colors.line }]}
            >
              <Image
                source={resolveAsset(item.cover)}
                style={styles.soundThumb}
                contentFit="cover"
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.soundTitle, { color: colors.ink }]}>{item.title}</Text>
                <Text style={[styles.soundAuthor, { color: colors.muted }]}>
                  {item.author} · {item.duration}
                </Text>
              </View>
            </Pressable>
          )}
        />
      ) : activeTab === 'Hashtags' ? (
        <FlatList
          data={filteredHashtags}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/hashtag/${item.tag}` as any)}
              style={[styles.hashRow, { borderBottomColor: colors.line }]}
            >
              <View style={[styles.hashIcon, { backgroundColor: colors.surface2 }]}>
                <Hash size={18} color={colors.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.hashTag, { color: colors.ink }]}>#{item.tag}</Text>
                <Text style={[styles.hashViews, { color: colors.muted }]}>
                  {item.views} views · {item.posts} posts
                </Text>
              </View>
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={filteredVideos}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={{ padding: 8 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/video/${item.id}` as any)}
              style={styles.videoCard}
            >
              <Image
                source={resolveAsset(item.poster)}
                style={styles.videoPoster}
                contentFit="cover"
              />
              <View style={styles.videoOverlay}>
                <Text style={styles.videoCaption} numberOfLines={2}>
                  {item.caption}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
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
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  backBtn: {
    padding: 6,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 14,
    paddingHorizontal: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomWidth: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
  },
  userHandle: {
    fontSize: 12,
    marginTop: 1,
  },
  userStats: {
    fontSize: 11,
    marginTop: 2,
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  soundThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
  },
  soundTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  soundAuthor: {
    fontSize: 12,
    marginTop: 2,
  },
  hashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hashIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hashTag: {
    fontSize: 15,
    fontWeight: '700',
  },
  hashViews: {
    fontSize: 12,
    marginTop: 2,
  },
  videoCard: {
    flex: 1,
    height: 220,
    margin: 4,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#000000',
  },
  videoPoster: {
    width: '100%',
    height: '100%',
  },
  videoOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  videoCaption: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
});
