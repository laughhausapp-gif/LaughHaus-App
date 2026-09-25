import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
} from 'react-native';
import { Globe, ChevronDown, Search, X, Check } from 'lucide-react-native';
import { BottomSheet } from '../ui/BottomSheet';
import { Country, countries } from '../../data/countries';
import { useTheme } from '../../contexts/ThemeContext';

interface CountryPickerProps {
  value: Country | undefined;
  onChange: (country: Country) => void;
}

export function CountryPicker({ value, onChange }: CountryPickerProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dial.includes(q.replace(/^\+?/, '+')) ||
        c.iso.toLowerCase() === q
    );
  }, [query]);

  const handleSelect = (country: Country) => {
    onChange(country);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          {
            backgroundColor: colors.surface,
            borderColor: colors.line,
          },
        ]}
      >
        <Globe size={18} color={colors.muted} />
        <Text
          style={[
            styles.triggerText,
            { color: value ? colors.ink : colors.muted },
          ]}
          numberOfLines={1}
        >
          {value?.name ?? 'Select your country'}
        </Text>
        <ChevronDown size={18} color={colors.muted} />
      </Pressable>

      <BottomSheet
        open={open}
        onClose={() => {
          setOpen(false);
          setQuery('');
        }}
        title="Select your country"
      >
        <View style={styles.sheetContent}>
          {/* Search Bar */}
          <View
            style={[
              styles.searchBar,
              { backgroundColor: colors.surface2, borderColor: colors.line },
            ]}
          >
            <Search size={18} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search countries"
              placeholderTextColor={colors.muted}
              style={[styles.searchInput, { color: colors.ink }]}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {query.length > 0 && (
              <Pressable
                onPress={() => setQuery('')}
                hitSlop={8}
                style={styles.clearBtn}
              >
                <X size={16} color={colors.muted} />
              </Pressable>
            )}
          </View>

          {/* Country List */}
          <FlatList
            data={results}
            keyExtractor={(item) => item.iso}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const selected = value?.iso === item.iso;
              return (
                <Pressable
                  onPress={() => handleSelect(item)}
                  style={({ pressed }) => [
                    styles.countryItem,
                    { borderBottomColor: colors.line },
                    pressed && { backgroundColor: colors.surface },
                  ]}
                >
                  <Text
                    style={[
                      styles.countryName,
                      {
                        color: colors.ink,
                        fontWeight: selected ? '700' : '400',
                      },
                    ]}
                  >
                    {item.name}
                  </Text>
                  <Text style={[styles.dialCode, { color: colors.muted }]}>
                    {item.dial}
                  </Text>
                  {selected && <Check size={18} color={colors.brand} style={{ marginLeft: 8 }} />}
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  No countries match “{query}”
                </Text>
              </View>
            }
          />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  triggerText: {
    flex: 1,
    fontSize: 15,
  },
  sheetContent: {
    flex: 1,
    paddingHorizontal: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
  },
  clearBtn: {
    padding: 4,
  },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  countryName: {
    flex: 1,
    fontSize: 15,
  },
  dialCode: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  emptyContainer: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
