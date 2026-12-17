import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { Platform } from 'react-native';

/**
 * Asks for a store rating the way most apps do: with the native in-app review card (Google Play
 * In-App Review on Android, SKStoreReviewController on iOS), only after the person has exported a
 * couple of images, and rarely. The store also applies its own quota, so the card
 * may not appear even when asked; that is expected and nothing here depends on it.
 */

const KEY = 'gridsketch-review';
const DAY = 24 * 60 * 60 * 1000;

/** Successful exports before each ask. */
const MIN_WINS = 2;
/** Days between asks. */
const DAYS_BETWEEN_ASKS = 90;
/** Asks over the app's lifetime. */
const MAX_ASKS = 3;
/** Wait after the win so the success toast is seen first and the card does not interrupt it. */
const DELAY_MS = 1500;

type State = { wins: number; lastAsked: number; asks: number };

async function load(): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as State;
  } catch {}
  return { wins: 0, lastAsked: 0, asks: 0 };
}

async function save(state: State) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

/** Call after something went well (an image was exported). May show the rating card. */
export async function recordWin() {
  if (Platform.OS === 'web') return;
  const state = await load();
  state.wins += 1;
  const now = Date.now();
  const ready =
    state.wins >= MIN_WINS &&
    state.asks < MAX_ASKS &&
    now - state.lastAsked >= DAYS_BETWEEN_ASKS * DAY;
  if (!ready) {
    await save(state);
    return;
  }
  try {
    if (!(await StoreReview.isAvailableAsync())) {
      await save(state);
      return;
    }
    state.asks += 1;
    state.lastAsked = now;
    state.wins = 0;
    await save(state);
    setTimeout(() => {
      StoreReview.requestReview().catch(() => {});
    }, DELAY_MS);
  } catch {
    await save(state);
  }
}
