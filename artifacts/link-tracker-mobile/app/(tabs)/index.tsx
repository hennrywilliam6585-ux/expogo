import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useURL } from 'expo-linking';
import { Feather, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sendLocationUpdate, stopLocationSession } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { LOCATION_TASK_NAME } from '@/lib/location-task';

const TOKEN_KEY = 'link-tracker-location-token';

function formatCoordinate(value: number | null) {
  return value === null ? '—' : value.toFixed(6);
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const incomingUrl = useURL();
  const [token, setToken] = useState('');
  const [savedToken, setSavedToken] = useState('');
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(true);
  const [lastLocation, setLastLocation] = useState<Location.LocationObject | null>(null);
  const [lastSentAt, setLastSentAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const stored = await AsyncStorage.getItem(TOKEN_KEY);
      const linkToken = incomingUrl
        ? new URL(incomingUrl).searchParams.get('token')
        : null;
      const nextToken = linkToken || stored || '';
      setToken(nextToken);
      setSavedToken(stored || '');
      if (nextToken && nextToken !== stored) {
        await AsyncStorage.setItem(TOKEN_KEY, nextToken);
        setSavedToken(nextToken);
      }
      if (Platform.OS !== 'web') {
        setSharing(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME));
      }
      setBusy(false);
    })();
  }, [incomingUrl]);

  const saveToken = async () => {
    const clean = token.trim();
    if (!clean) {
      setError('Paste the invite token from the admin dashboard first.');
      return;
    }
    await AsyncStorage.setItem(TOKEN_KEY, clean);
    setSavedToken(clean);
    setError(null);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const sendCurrentLocation = async (locationToken: string) => {
    const current = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    setLastLocation(current);
    await sendLocationUpdate({
      lat: current.coords.latitude,
      lng: current.coords.longitude,
      accuracy: current.coords.accuracy ?? null,
      altitude: current.coords.altitude ?? null,
      speed: current.coords.speed ?? null,
      heading: current.coords.heading ?? null,
      recordedAt: new Date(current.timestamp).toISOString(),
    }, {
      headers: {
        Authorization: `Bearer ${locationToken}`,
      },
    });
    setLastSentAt(new Date());
  };

  const startSharing = async () => {
    const locationToken = (token || savedToken).trim();
    if (!locationToken) {
      setError('Paste the invite token from the admin dashboard before turning on location sharing.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Use the current field value so pressing Start does not depend on
      // whether the separate Save button was tapped first.
      if (locationToken !== savedToken) {
        await AsyncStorage.setItem(TOKEN_KEY, locationToken);
        setSavedToken(locationToken);
      }

      if (Platform.OS === 'web') {
        throw new Error('Use the installed Android or iPhone app for background sharing.');
      }

      const foreground = await Location.requestForegroundPermissionsAsync();
      if (!foreground.granted) {
        throw new Error('Precise location permission was not granted.');
      }
      const background = await Location.requestBackgroundPermissionsAsync();
      if (!background.granted) {
        throw new Error(
          'Background location permission is required to send updates when the app is not open. You can enable it in Settings.',
        );
      }

      // Validate the invite before starting a native background task. This
      // gives the user the actual authorization error immediately and avoids
      // leaving a task running after a failed first request.
      await sendCurrentLocation(locationToken);

      await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
        accuracy: Location.Accuracy.High,
        timeInterval: 60000,
        distanceInterval: 25,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'Location sharing is on',
          notificationBody: 'Tap to return to Link Tracker and stop sharing.',
          notificationColor: colors.primary,
        },
      });
      setSharing(true);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (cause) {
      const message =
        cause instanceof Error && cause.message.includes('401')
          ? 'This invite token is invalid or has already been stopped. Paste a current token from the dashboard.'
          : cause instanceof Error
            ? cause.message
            : 'Could not start location sharing.';
      setError(message);
      if (message.includes('Settings')) {
        Alert.alert('Permission needed', message, [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ]);
      }
    } finally {
      setBusy(false);
    }
  };

  const stopSharing = async () => {
    setBusy(true);
    setError(null);
    try {
      if (Platform.OS !== 'web' && await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME)) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
      }
      await stopLocationSession();
      setSharing(false);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not stop location sharing.');
    } finally {
      setBusy(false);
    }
  };

  const statusColor = sharing ? colors.primary : colors.mutedForeground;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'web' ? 67 : 20) + 12,
            paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 34 : 20) + 24,
          },
        ]}
      >
        <View style={styles.eyebrow}>
          <View style={[styles.signalDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.eyebrowText, { color: statusColor }]}>
            {sharing ? 'LIVE LOCATION SHARING' : 'LOCATION SHARING OFF'}
          </Text>
        </View>

        <Text style={[styles.title, { color: colors.foreground }]}>Link Tracker</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Share your precise GPS position with the authorized admin only while you choose to keep sharing enabled.
        </Text>

        <View style={[styles.previewNotice, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <View style={[styles.previewIcon, { backgroundColor: colors.primary }]}>
            <Feather name="info" size={17} color={colors.primaryForeground} />
          </View>
          <View style={styles.previewCopy}>
            <Text style={[styles.previewTitle, { color: colors.foreground }]}>Expo Go preview</Text>
            <Text style={[styles.previewText, { color: colors.mutedForeground }]}>
              Expo Go opens the app directly for testing. It does not install an APK. A standalone Android or iPhone build is a separate publishing step.
            </Text>
          </View>
        </View>

        <View style={[styles.statusCard, { backgroundColor: colors.card, borderColor: sharing ? colors.primary : colors.border }]}>
          <View style={[styles.statusIcon, { backgroundColor: sharing ? colors.primary : colors.secondary }]}>
            <Ionicons name={sharing ? 'navigate' : 'navigate-outline'} size={25} color={sharing ? colors.primaryForeground : colors.mutedForeground} />
          </View>
          <View style={styles.statusCopy}>
            <Text style={[styles.statusTitle, { color: colors.foreground }]}>
              {sharing ? 'Precise sharing is active' : 'Ready for consent'}
            </Text>
            <Text style={[styles.statusDescription, { color: colors.mutedForeground }]}>
              {sharing
                ? 'The admin receives GPS updates approximately every minute or after you move 25 metres.'
                : 'Your location is never sent until you grant permission and turn sharing on.'}
            </Text>
          </View>
          <View style={[styles.liveBadge, { borderColor: statusColor }]}>
            <Text style={[styles.liveBadgeText, { color: statusColor }]}>{sharing ? 'ON' : 'OFF'}</Text>
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={[styles.sectionKicker, { color: colors.primary }]}>1 / CONNECT</Text>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Admin invite token</Text>
            </View>
            <Feather name="key" size={20} color={colors.primary} />
          </View>
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
             Ask the admin for a 6-digit precise-location invite code. Paste it here, or open their invite link.
          </Text>
          <TextInput
            value={token}
            onChangeText={setToken}
            placeholder="Paste invite token"
             keyboardType="number-pad"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            style={[styles.input, { backgroundColor: colors.background, borderColor: colors.input, color: colors.foreground }]}
            testID="location-token-input"
          />
          <Pressable
            onPress={() => void saveToken()}
            style={({ pressed }) => [styles.secondaryButton, { backgroundColor: colors.secondary, opacity: pressed ? 0.75 : 1 }]}
            testID="save-token-button"
          >
            <Feather name="save" size={17} color={colors.foreground} />
            <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>Save invite</Text>
          </Pressable>
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={[styles.sectionKicker, { color: colors.primary }]}>2 / CONSENT</Text>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Precise GPS access</Text>
            </View>
            <Feather name="shield" size={20} color={colors.primary} />
          </View>
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
            Android and iPhone will show their own permission prompts. Choose “Precise” location and “Always” or “Allow all the time” for background updates.
          </Text>
          <Pressable
            onPress={() => void (sharing ? stopSharing() : startSharing())}
            disabled={busy}
            style={({ pressed }) => [
              styles.primaryButton,
              { backgroundColor: sharing ? colors.destructive : colors.primary, opacity: busy || pressed ? 0.72 : 1 },
            ]}
            testID="location-sharing-button"
          >
            {busy ? <ActivityIndicator color={sharing ? colors.destructiveForeground : colors.primaryForeground} /> : <Ionicons name={sharing ? 'stop-circle-outline' : 'radio-outline'} size={20} color={sharing ? colors.destructiveForeground : colors.primaryForeground} />}
            <Text style={[styles.primaryButtonText, { color: sharing ? colors.destructiveForeground : colors.primaryForeground }]}>
              {busy ? 'Checking permissions…' : sharing ? 'Stop sharing now' : 'Start precise sharing'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={[styles.sectionKicker, { color: colors.primary }]}>3 / DEVICE ACCESS</Text>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>What the admin can see</Text>
            </View>
            <Feather name="eye-off" size={20} color={colors.primary} />
          </View>
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
            This app currently shares only the GPS coordinates you explicitly authorize. It does not request camera or screen access, and the admin cannot secretly view your camera or screen.
          </Text>
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
            Any future live camera or screen session must be a separate, clearly visible opt-in with its own permission prompt and stop control.
          </Text>
        </View>

        <View style={[styles.coordinatesCard, { borderColor: colors.border, backgroundColor: colors.secondary }]}>
          <View style={styles.coordinatesHeader}>
            <Text style={[styles.sectionKicker, { color: colors.mutedForeground }]}>LAST DEVICE FIX</Text>
            <Ionicons name="locate-outline" size={18} color={colors.primary} />
          </View>
          <Text style={[styles.coordinates, { color: colors.foreground }]}>
            {formatCoordinate(lastLocation?.coords.latitude ?? null)}, {formatCoordinate(lastLocation?.coords.longitude ?? null)}
          </Text>
          <Text style={[styles.accuracy, { color: colors.mutedForeground }]}>
            {lastLocation?.coords.accuracy ? `±${Math.round(lastLocation.coords.accuracy)}m accuracy` : lastSentAt ? `Sent ${lastSentAt.toLocaleTimeString()}` : 'No GPS update sent yet'}
          </Text>
        </View>

        {error ? (
          <View style={[styles.errorBox, { backgroundColor: `${colors.destructive}18`, borderColor: colors.destructive }]}>
            <Feather name="alert-triangle" size={17} color={colors.destructive} />
            <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
          </View>
        ) : null}

        <Text style={[styles.privacyNote, { color: colors.mutedForeground }]}>
          You can stop sharing at any time. The app does not install automatically from a tracking link, and the admin cannot receive GPS data before your consent.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  signalDot: { width: 8, height: 8, borderRadius: 4 },
  eyebrowText: { fontSize: 11, fontFamily: 'Inter_700Bold', letterSpacing: 1.3 },
  title: { fontSize: 34, fontFamily: 'Inter_700Bold', letterSpacing: -1 },
  subtitle: { fontSize: 15, lineHeight: 22, fontFamily: 'Inter_400Regular', marginTop: -6, marginBottom: 4 },
  previewNotice: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, padding: 14, borderWidth: 1, borderRadius: 14 },
  previewIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  previewCopy: { flex: 1, gap: 3 },
  previewTitle: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  previewText: { fontSize: 12, lineHeight: 17, fontFamily: 'Inter_400Regular' },
  statusCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderWidth: 1, borderRadius: 14 },
  statusIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  statusCopy: { flex: 1, gap: 4 },
  statusTitle: { fontSize: 15, fontFamily: 'Inter_700Bold' },
  statusDescription: { fontSize: 12, lineHeight: 17, fontFamily: 'Inter_400Regular' },
  liveBadge: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 4 },
  liveBadgeText: { fontSize: 10, fontFamily: 'Inter_700Bold', letterSpacing: 1 },
  section: { padding: 17, borderWidth: 1, borderRadius: 14, gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionKicker: { fontSize: 10, fontFamily: 'Inter_700Bold', letterSpacing: 1.2, marginBottom: 4 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  helper: { fontSize: 13, lineHeight: 19, fontFamily: 'Inter_400Regular' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 13, fontSize: 14, fontFamily: 'Inter_400Regular' },
  secondaryButton: { minHeight: 45, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  secondaryButtonText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  primaryButton: { minHeight: 52, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9 },
  primaryButtonText: { fontSize: 15, fontFamily: 'Inter_700Bold' },
  coordinatesCard: { padding: 17, borderRadius: 14, borderWidth: 1, gap: 8 },
  coordinatesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  coordinates: { fontSize: 22, fontFamily: 'Inter_600SemiBold', letterSpacing: -0.5 },
  accuracy: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  errorBox: { padding: 13, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  errorText: { flex: 1, fontSize: 13, lineHeight: 18, fontFamily: 'Inter_500Medium' },
  privacyNote: { fontSize: 11, lineHeight: 16, textAlign: 'center', fontFamily: 'Inter_400Regular', paddingHorizontal: 8 },
});