import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  ChevronLeft,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Phone,
  User as UserIcon,
  AlertCircle,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { resolveAsset } from '../data/assets';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { findCountry, Country } from '../data/countries';
import { languageName } from '../data/i18n';
import { CountryPicker } from '../components/auth/CountryPicker';
import { api } from '../services/api/client';

export default function SignUpScreen() {
  const { colors } = useTheme();
  const { signIn, toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const { prefs, applyCountry, detecting } = usePreferences();

  const detected =
    findCountry(prefs.detectedCountryCode) ??
    findCountry(prefs.detectedCountry) ??
    findCountry('RW'); // Default to Rwanda as seen in prototype

  const [country, setCountry] = useState<Country | undefined>(detected);
  const [countryTouched, setCountryTouched] = useState(false);

  useEffect(() => {
    if (!countryTouched && detected) {
      setCountry(detected);
    }
  }, [detected, countryTouched]);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFirstNameChange = (val: string) => {
    setFirstName(val);
    if (error) setError(null);
    if (!usernameTouched) {
      const cleanF = val.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanL = lastName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      setUsername(cleanL ? `${cleanF}_${cleanL}` : cleanF);
    }
  };

  const handleLastNameChange = (val: string) => {
    setLastName(val);
    if (error) setError(null);
    if (!usernameTouched) {
      const cleanF = firstName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanL = val.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      setUsername(cleanF ? `${cleanF}_${cleanL}` : cleanL);
    }
  };

  const handleSubmit = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    if (!firstName.trim()) {
      setError('Please enter your first name.');
      return;
    }
    if (!lastName.trim()) {
      setError('Please enter your last name.');
      return;
    }
    const cleanUsername = username.trim().toLowerCase().replace(/^@+/, '');
    if (!cleanUsername || cleanUsername.length < 3) {
      setError('Choose a username with at least 3 characters.');
      return;
    }
    if (!/^[a-z0-9_.]+$/.test(cleanUsername)) {
      setError('Username can only contain letters, numbers, underscores, and dots.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!country) {
      setError('Select your country.');
      return;
    }
    if (mobile.replace(/\D/g, '').length < 7) {
      setError('Enter a valid mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Use a password with at least 6 characters.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`;

      const res = await api.signup({
        name: fullName,
        username: cleanUsername,
        email: email.trim().toLowerCase(),
        password,
      });

      setLoading(false);
      signIn(res.user);
      toast(`Account created! Welcome, @${cleanUsername}`);
      router.replace('/(tabs)');
    } catch (err: any) {
      setLoading(false);
      setError(err?.message || 'Failed to create account. Please try again.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  };

  const handleSocialAuth = (provider: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    signIn();
    toast(`Signed up with ${provider}`);
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Top Header with Back Arrow */}
        <View style={[styles.header, { paddingTop: topPadding + 6 }]}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={12}
          >
            <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Centered Colorful App Logo */}
          <View style={styles.logoContainer}>
            <Image
              source={resolveAsset('logo')}
              style={styles.logo}
              contentFit="contain"
            />
          </View>

          {/* Heading */}
          <Text style={[styles.title, { color: colors.ink }]}>Create your account</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            A place for fun, happiness and good vibes.
          </Text>

          {/* Form */}
          <View style={styles.form}>
            {/* First & Last Name */}
            <View style={styles.nameRow}>
              <View
                style={[
                  styles.inputField,
                  styles.halfField,
                  {
                    backgroundColor: colors.surface,
                    borderColor: error && !firstName.trim() ? colors.brand : colors.line,
                  },
                ]}
              >
                <UserIcon size={18} color={error && !firstName.trim() ? colors.brand : colors.muted} />
                <TextInput
                  placeholder="First name"
                  placeholderTextColor={colors.muted}
                  value={firstName}
                  onChangeText={handleFirstNameChange}
                  autoCapitalize="words"
                  style={[styles.input, { color: colors.ink }]}
                />
              </View>

              <View
                style={[
                  styles.inputField,
                  styles.halfField,
                  {
                    backgroundColor: colors.surface,
                    borderColor: error && !lastName.trim() ? colors.brand : colors.line,
                  },
                ]}
              >
                <TextInput
                  placeholder="Last name"
                  placeholderTextColor={colors.muted}
                  value={lastName}
                  onChangeText={handleLastNameChange}
                  autoCapitalize="words"
                  style={[styles.input, { color: colors.ink }]}
                />
              </View>
            </View>

            {/* Username Field */}
            <View
              style={[
                styles.inputField,
                {
                  backgroundColor: colors.surface,
                  borderColor: error && (!username.trim() || username.length < 3) ? colors.brand : colors.line,
                },
              ]}
            >
              <Text style={[styles.atPrefix, { color: colors.muted }]}>@</Text>
              <TextInput
                placeholder="Choose username"
                placeholderTextColor={colors.muted}
                value={username}
                onChangeText={(val) => {
                  setUsernameTouched(true);
                  setUsername(val.toLowerCase().replace(/[^a-z0-9_.]/g, ''));
                  if (error) setError(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, { color: colors.ink }]}
              />
            </View>

            {/* Email Address */}
            <View
              style={[
                styles.inputField,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <Mail size={18} color={colors.muted} />
              <TextInput
                placeholder="Email address"
                placeholderTextColor={colors.muted}
                value={email}
                onChangeText={(val) => {
                  setEmail(val);
                  if (error) setError(null);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                style={[styles.input, { color: colors.ink }]}
              />
            </View>

            {/* Country Selector */}
            <CountryPicker
              value={country}
              onChange={(picked) => {
                setCountry(picked);
                setCountryTouched(true);
                setError(null);
                applyCountry(picked.iso, picked.name);
              }}
            />

            {/* Location Detection Subtitle */}
            <Text style={[styles.detectedText, { color: colors.muted }]}>
              {detecting && !country
                ? 'Finding your country…'
                : country
                ? `${
                    !countryTouched && detected?.iso === country.iso
                      ? 'Detected from your location'
                      : 'Selected'
                  } · App language: ${languageName(prefs.language)}`
                : 'We match your app language to your country.'}
            </Text>

            {/* Mobile Number with Country Dial Code */}
            <View
              style={[
                styles.inputField,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <Phone size={18} color={colors.muted} />
              <Text style={[styles.dialCode, { color: country ? colors.ink : colors.muted }]}>
                {country?.dial ?? '+ —'}
              </Text>
              <View style={[styles.phoneDivider, { backgroundColor: colors.line }]} />
              <TextInput
                placeholder="Mobile number"
                placeholderTextColor={colors.muted}
                value={mobile}
                onChangeText={(val) => {
                  setMobile(val.replace(/[^\d\s-]/g, ''));
                  if (error) setError(null);
                }}
                keyboardType="phone-pad"
                style={[styles.input, { color: colors.ink }]}
              />
            </View>

            {/* Password */}
            <View
              style={[
                styles.inputField,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <Lock size={18} color={colors.muted} />
              <TextInput
                placeholder="Create a password"
                placeholderTextColor={colors.muted}
                value={password}
                onChangeText={(val) => {
                  setPassword(val);
                  if (error) setError(null);
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                style={[styles.input, { color: colors.ink }]}
              />
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
                hitSlop={10}
              >
                {showPassword ? (
                  <EyeOff size={18} color={colors.muted} />
                ) : (
                  <Eye size={18} color={colors.muted} />
                )}
              </Pressable>
            </View>

            {/* Error or Hint */}
            <View style={styles.hintContainer}>
              {error ? (
                <View style={styles.errorRow}>
                  <AlertCircle size={14} color={colors.brand} />
                  <Text style={[styles.errorText, { color: colors.brand }]}>{error}</Text>
                </View>
              ) : (
                <Text style={[styles.hintText, { color: colors.muted }]}>
                  We'll email you a 6-digit code to verify.
                </Text>
              )}
            </View>

            {/* Submit Button */}
            <Pressable
              onPress={handleSubmit}
              disabled={loading}
              style={({ pressed }) => [
                styles.submitBtn,
                { backgroundColor: colors.brand },
                loading && { opacity: 0.75 },
                pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
              ]}
            >
              {loading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color="#ffffff" />
                  <Text style={styles.submitBtnText}>Creating account...</Text>
                </View>
              ) : (
                <Text style={styles.submitBtnText}>Create account</Text>
              )}
            </Pressable>
          </View>

          {/* Divider: or continue with */}
          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: colors.line }]} />
            <Text style={[styles.dividerText, { color: colors.muted }]}>or continue with</Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.line }]} />
          </View>

          {/* Social Buttons */}
          <View style={styles.socialRow}>
            <Pressable
              onPress={() => handleSocialAuth('Apple')}
              style={[styles.socialBtn, { borderColor: colors.line, backgroundColor: colors.bg }]}
            >
              <Text style={[styles.appleIcon, { color: colors.ink }]}></Text>
              <Text style={[styles.socialBtnText, { color: colors.ink }]}>Apple</Text>
            </Pressable>

            <Pressable
              onPress={() => handleSocialAuth('Google')}
              style={[styles.socialBtn, { borderColor: colors.line, backgroundColor: colors.bg }]}
            >
              <Text style={styles.googleIconG}>G</Text>
              <Text style={[styles.socialBtnText, { color: colors.ink }]}>Google</Text>
            </Pressable>
          </View>

          {/* Footer: Already have an account? Sign in */}
          <View style={styles.footerRow}>
            <Text style={[styles.footerText, { color: colors.muted }]}>
              Already have an account?{' '}
            </Text>
            <Pressable onPress={() => router.replace('/login' as any)}>
              <View>
                <Text style={[styles.footerLink, { color: colors.ink }]}>Sign in</Text>
                <View style={styles.linkUnderline} />
              </View>
            </Pressable>
          </View>

          {/* Terms disclaimer */}
          <Text style={[styles.termsText, { color: colors.muted }]}>
            By continuing you agree to our Terms of Service and Privacy Policy.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 16 : 8,
    paddingBottom: 8,
  },
  backBtn: {
    padding: 6,
    alignSelf: 'flex-start',
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  logo: {
    width: 68,
    height: 68,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
  },
  form: {
    width: '100%',
    gap: 12,
  },
  nameRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  halfField: {
    flex: 1,
  },
  inputField: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  atPrefix: {
    fontSize: 16,
    fontWeight: '700',
    paddingLeft: 2,
    marginRight: -4,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
  },
  detectedText: {
    fontSize: 12,
    marginTop: -4,
    marginBottom: 4,
    paddingHorizontal: 4,
  },
  dialCode: {
    fontSize: 15,
    fontWeight: '600',
    minWidth: 42,
  },
  phoneDivider: {
    width: 1,
    height: 20,
  },
  eyeBtn: {
    padding: 6,
  },
  hintContainer: {
    minHeight: 20,
    justifyContent: 'center',
    paddingHorizontal: 4,
    marginTop: -2,
    marginBottom: 4,
  },
  hintText: {
    fontSize: 12,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  submitBtn: {
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
    shadowColor: '#e51b2b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
    marginBottom: 20,
    width: '100%',
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12,
  },
  socialRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  socialBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  socialBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  appleIcon: {
    fontSize: 18,
    fontWeight: '600',
  },
  googleIconG: {
    fontSize: 16,
    fontWeight: '800',
    color: '#e51b2b',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
  },
  linkUnderline: {
    height: 2,
    backgroundColor: '#f5c542',
    marginTop: 2,
    borderRadius: 1,
  },
  termsText: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 28,
    lineHeight: 16,
    paddingHorizontal: 20,
  },
});
