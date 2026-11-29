import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { API_ROUTES, MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { getBaseUrl } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme';

const ids = MOBILE_TEST_IDS.profile;

// Valid 1x1 PNG encoded as base64; decoded into bytes for expo/fetch FormData compatibility.
const AVATAR_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64(base64: string): Uint8Array<ArrayBuffer> {
  const clean = base64.replace(/[^A-Za-z0-9+/]/g, '');
  const byteLength = Math.floor((clean.length * 3) / 4);
  const buffer = new ArrayBuffer(byteLength);
  const output = new Uint8Array(buffer);
  let outIdx = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = BASE64_ALPHABET.indexOf(clean.charAt(i));
    const b = BASE64_ALPHABET.indexOf(clean.charAt(i + 1));
    const c = i + 2 < clean.length ? BASE64_ALPHABET.indexOf(clean.charAt(i + 2)) : 0;
    const d = i + 3 < clean.length ? BASE64_ALPHABET.indexOf(clean.charAt(i + 3)) : 0;
    const combined = (a << 18) | (b << 12) | (c << 6) | d;
    if (outIdx < byteLength) output[outIdx++] = (combined >> 16) & 0xff;
    if (outIdx < byteLength) output[outIdx++] = (combined >> 8) & 0xff;
    if (outIdx < byteLength) output[outIdx++] = combined & 0xff;
  }
  return output;
}

interface ProfileData {
  username: string;
  fullName?: string;
  avatarUrl?: string | null;
}

interface UploadResponse {
  success: boolean;
  avatarUrl: string;
  message?: string;
}

export function ProfileScreen() {
  const { authedRequest, logout } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessCount, setUploadSuccessCount] = useState(0);

  async function loadProfile() {
    setLoading(true);
    setError(null);
    try {
      const data = await authedRequest<ProfileData>(API_ROUTES.profile);
      setProfile(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load profile');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    authedRequest<ProfileData>(API_ROUTES.profile)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load profile');
      });
    return () => {
      active = false;
    };
  }, [authedRequest]);

  async function handleAvatarUpload() {
    if (uploading) return;
    setUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      // Expo fetch's convertFormDataAsync rejects plain `{ uri }` objects and reads `bytes()`, while RN `FormData.getParts()` preserves both `bytes` and `uri`.
      const isReactNativeFormData = typeof (formData as unknown as { getParts?: unknown }).getParts === 'function';
      const avatarBytes = decodeBase64(AVATAR_PNG_BASE64);
      if (isReactNativeFormData) {
        formData.append('avatar', {
          uri: `data:image/png;base64,${AVATAR_PNG_BASE64}`,
          name: 'avatar.png',
          type: 'image/png',
          bytes: () => avatarBytes,
        } as unknown as Blob);
      } else if (typeof Blob !== 'undefined') {
        formData.append('avatar', new Blob([avatarBytes], { type: 'image/png' }), 'avatar.png');
      }

      const res = await authedRequest<UploadResponse>(API_ROUTES.profileUpload, {
        body: formData,
      });

      if (res?.avatarUrl) {
        setProfile((prev) => (prev ? { ...prev, avatarUrl: res.avatarUrl } : prev));
        setUploadSuccessCount((c) => c + 1);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Avatar upload failed');
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => {
    if (uploadSuccessCount === 0) return;
    const timer = setTimeout(() => setUploadSuccessCount(0), 3000);
    return () => clearTimeout(timer);
  }, [uploadSuccessCount]);

  const avatarSource = profile?.avatarUrl
    ? { uri: profile.avatarUrl.startsWith('http') ? profile.avatarUrl : `${getBaseUrl()}${profile.avatarUrl}` }
    : null;
  const isLoading = loading || (!profile && !error);
  const uploadSuccess = uploadSuccessCount > 0 ? 'Avatar uploaded successfully!' : null;

  return (
    <View style={styles.container} testID={ids.screen}>
      <Text style={styles.header} accessibilityRole="header">
        Your Profile
      </Text>

      {error ? (
        <View style={styles.errorContainer}>
          <Text testID={ids.error} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
          <Pressable
            testID={ids.retry}
            accessibilityRole="button"
            accessibilityLabel="Retry loading profile"
            onPress={() => void loadProfile()}
            style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
          >
            <Text style={styles.buttonText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {isLoading && !profile ? (
        <ActivityIndicator color={colors.primary} size="large" style={styles.loader} />
      ) : profile ? (
        <View style={styles.card}>
          <View style={styles.avatarSection}>
            <View testID={ids.avatar} style={styles.avatarCircle}>
              {avatarSource ? (
                <Image source={avatarSource} style={styles.avatarImage} resizeMode="cover" />
              ) : (
                <Text style={styles.avatarInitial}>{(profile.fullName || profile.username || 'U').charAt(0).toUpperCase()}</Text>
              )}
            </View>

            <Pressable
              testID={ids.uploadButton}
              accessibilityRole="button"
              accessibilityLabel="Upload avatar image"
              disabled={uploading}
              onPress={() => void handleAvatarUpload()}
              style={({ pressed }) => [styles.uploadButton, uploading && styles.disabledButton, pressed && styles.pressed]}
            >
              {uploading ? (
                <ActivityIndicator color={colors.text} size="small" />
              ) : (
                <Text style={styles.uploadButtonText}>Upload Avatar</Text>
              )}
            </Pressable>

            {uploadSuccess ? (
              <Text testID={ids.uploadSuccess} style={styles.successText} accessibilityLiveRegion="polite">
                {uploadSuccess}
              </Text>
            ) : null}

            {uploadError ? (
              <Text testID={ids.uploadError} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
                {uploadError}
              </Text>
            ) : null}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Username</Text>
            <Text testID={ids.username} style={styles.infoValue}>
              {profile.username}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Full Name</Text>
            <Text testID={ids.fullName} style={styles.infoValue}>
              {profile.fullName || 'Not provided'}
            </Text>
          </View>

          <Pressable
            testID={ids.logout}
            accessibilityRole="button"
            accessibilityLabel="Log out of BuggyBooks"
            onPress={() => void logout()}
            style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
          >
            <Text style={styles.logoutButtonText}>Sign Out</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: colors.background },
  header: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 16 },
  loader: { marginTop: 40 },
  errorContainer: { marginBottom: 16 },
  error: { color: colors.danger, fontSize: 14, marginBottom: 8 },
  successText: { color: '#22c55e', fontSize: 14, fontWeight: '600', marginTop: 8 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 20,
  },
  avatarSection: { alignItems: 'center', marginBottom: 24 },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.background,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 12,
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarInitial: { fontSize: 36, fontWeight: '800', color: colors.primary },
  uploadButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: 'center',
  },
  uploadButtonText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  disabledButton: { opacity: 0.5 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoLabel: { fontSize: 15, color: colors.muted, fontWeight: '600' },
  infoValue: { fontSize: 15, color: colors.text, fontWeight: '700' },
  logoutButton: {
    marginTop: 28,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  logoutButtonText: { color: colors.danger, fontSize: 16, fontWeight: '700' },
  outlineButton: { borderColor: colors.border, borderWidth: 1, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  buttonText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
