import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sendLocationUpdate } from '@workspace/api-client-react';

export const LOCATION_TASK_NAME = 'link-tracker-background-location';
const TOKEN_KEY = 'link-tracker-location-token';

TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  if (error || !data) return;

  const locations = (data as { locations?: Location.LocationObject[] }).locations ?? [];
  const latest = locations.at(-1);
  if (!latest) return;

  const token = (await AsyncStorage.getItem(TOKEN_KEY))?.trim();
  if (!token) return;

  await sendLocationUpdate({
    lat: latest.coords.latitude,
    lng: latest.coords.longitude,
    accuracy: latest.coords.accuracy ?? null,
    altitude: latest.coords.altitude ?? null,
    speed: latest.coords.speed ?? null,
    heading: latest.coords.heading ?? null,
    recordedAt: new Date(latest.timestamp).toISOString(),
  }, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
});