import { db } from "../firebase";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { formatDateKey, getTodayDateKey } from "./dateUtils";

const STREAK_LOCAL_KEY = "fmtu_daily_streak_v1";
const STREAK_EVENT_NAME = "app-streak-updated";
const STREAK_CELEBRATE_EVENT = "app-streak-celebration";
const ALLOWED_STREAK_SOURCES = new Set(["todo", "tryout", "pomodoro", "timer"]);

let lastIgniteSignature = "";
let lastIgniteAt = 0;

export function getRelativeDateKey(offsetDays = 0, baseDate = new Date()) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + offsetDays);
  return formatDateKey(d);
}

function buildContiguousDatesEndingAt(endDateKey, count) {
  if (!endDateKey || count <= 0) return [];
  const base = new Date(`${endDateKey}T12:00:00`);
  if (Number.isNaN(base.getTime())) return [];
  const list = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    list.push(getRelativeDateKey(-i, base));
  }
  return list;
}

function normalizeActiveDates(rawDates, lastActiveDate, currentStreak) {
  const validSet = new Set(
    (Array.isArray(rawDates) ? rawDates : []).filter(
      (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d),
    ),
  );
  if (lastActiveDate && currentStreak > 0) {
    buildContiguousDatesEndingAt(lastActiveDate, currentStreak).forEach((d) =>
      validSet.add(d),
    );
  }
  return Array.from(validSet).sort().slice(-365);
}

const DEFAULT_RAW_STREAK = {
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDate: null,
  activeDates: [],
  todayActivities: [],
  updatedAt: 0,
};

export function readRawStreakLocal() {
  if (typeof window === "undefined") return { ...DEFAULT_RAW_STREAK };
  try {
    const raw = localStorage.getItem(STREAK_LOCAL_KEY);
    if (!raw) return { ...DEFAULT_RAW_STREAK };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_RAW_STREAK };
    const currentStreak = Math.max(0, Number(parsed.currentStreak) || 0);
    const lastActiveDate = parsed.lastActiveDate || null;
    return {
      currentStreak,
      longestStreak: Math.max(0, Number(parsed.longestStreak) || 0),
      lastActiveDate,
      activeDates: normalizeActiveDates(
        parsed.activeDates,
        lastActiveDate,
        currentStreak,
      ),
      todayActivities: Array.isArray(parsed.todayActivities)
        ? parsed.todayActivities
        : [],
      updatedAt: Number(parsed.updatedAt) || 0,
    };
  } catch {
    return { ...DEFAULT_RAW_STREAK };
  }
}

export function computeEffectiveStreakState(rawInput = readRawStreakLocal()) {
  const raw = rawInput || DEFAULT_RAW_STREAK;
  const todayKey = getTodayDateKey();
  const yesterdayKey = getRelativeDateKey(-1);
  const rawStreak = Math.max(0, Number(raw.currentStreak) || 0);
  const activeDates = normalizeActiveDates(
    raw.activeDates,
    raw.lastActiveDate,
    rawStreak,
  );

  if (raw.lastActiveDate === todayKey) {
    const streakVal = Math.max(1, rawStreak);
    return {
      currentStreak: streakVal,
      longestStreak: Math.max(streakVal, Number(raw.longestStreak) || streakVal),
      lastActiveDate: todayKey,
      isLitToday: true,
      isAtRisk: false,
      activeDates,
      todayActivities: Array.isArray(raw.todayActivities) ? raw.todayActivities : [],
    };
  }

  if (raw.lastActiveDate === yesterdayKey && rawStreak > 0) {
    return {
      currentStreak: rawStreak,
      longestStreak: Math.max(rawStreak, Number(raw.longestStreak) || 0),
      lastActiveDate: yesterdayKey,
      isLitToday: false,
      isAtRisk: true,
      activeDates,
      todayActivities: [],
    };
  }

  return {
    currentStreak: 0,
    longestStreak: Number(raw.longestStreak) || 0,
    lastActiveDate: raw.lastActiveDate || null,
    isLitToday: false,
    isAtRisk: false,
    activeDates,
    todayActivities: [],
  };
}

function writeStreakLocalAndBroadcast(rawData) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STREAK_LOCAL_KEY, JSON.stringify(rawData));
  } catch (err) {
    console.warn("Gagal menyimpan streak ke localStorage:", err);
  }
  window.dispatchEvent(
    new CustomEvent(STREAK_EVENT_NAME, {
      detail: computeEffectiveStreakState(rawData),
    }),
  );
}

/**
 * Menyalakan atau mencatat aktivitas streak hari ini.
 * HANYA menerima sumber terverifikasi: todo | tryout | pomodoro | timer.
 * Memicu event popup perayaan tengah layar saat streak baru menyala hari ini.
 */
export async function igniteStreakActivity({ source, label }) {
  if (!ALLOWED_STREAK_SOURCES.has(source)) {
    return computeEffectiveStreakState();
  }

  const signature = `${source}:${String(label || "").slice(0, 60)}`;
  const nowMs = Date.now();
  if (signature === lastIgniteSignature && nowMs - lastIgniteAt < 2000) {
    return computeEffectiveStreakState();
  }
  lastIgniteSignature = signature;
  lastIgniteAt = nowMs;

  const todayKey = getTodayDateKey();
  const yesterdayKey = getRelativeDateKey(-1);
  const currentRaw = readRawStreakLocal();
  const prevState = computeEffectiveStreakState(currentRaw);

  const timeStr = new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const activityEntry = {
    id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    source,
    label: String(label || "Aktivitas selesai").slice(0, 80),
    timeStr,
    createdAt: Date.now(),
  };

  let nextStreak = prevState.currentStreak;
  let justIgnitedToday = false;

  if (!prevState.isLitToday) {
    nextStreak =
      currentRaw.lastActiveDate === yesterdayKey
        ? (Number(currentRaw.currentStreak) || 0) + 1
        : 1;
    justIgnitedToday = true;
  }

  const nextLongest = Math.max(
    Number(currentRaw.longestStreak) || 0,
    nextStreak,
  );

  const nextActiveDates = normalizeActiveDates(
    [...(currentRaw.activeDates || []), todayKey],
    todayKey,
    nextStreak,
  );

  const nextActivities = prevState.isLitToday
    ? [activityEntry, ...(currentRaw.todayActivities || [])].slice(0, 15)
    : [activityEntry];

  const nextRaw = {
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastActiveDate: todayKey,
    activeDates: nextActiveDates,
    todayActivities: nextActivities,
    updatedAt: Date.now(),
  };

  writeStreakLocalAndBroadcast(nextRaw);

  const finalState = computeEffectiveStreakState(nextRaw);

  if (justIgnitedToday && typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(STREAK_CELEBRATE_EVENT, {
        detail: {
          streak: nextStreak,
          longestStreak: nextLongest,
          source,
          label: activityEntry.label,
          activeDates: finalState.activeDates,
        },
      }),
    );
  }

  try {
    await setDoc(doc(db, "user_stats", "daily_streak"), nextRaw, {
      merge: true,
    });
  } catch (err) {
    console.warn("Gagal menyinkronkan streak ke Firestore:", err);
  }

  return finalState;
}

export function subscribeStreakUpdates(onChange) {
  if (typeof onChange !== "function") return () => {};

  onChange(computeEffectiveStreakState());

  const handleLocalEvent = (e) => {
    onChange(e.detail || computeEffectiveStreakState());
  };

  window.addEventListener(STREAK_EVENT_NAME, handleLocalEvent);

  const streakDocRef = doc(db, "user_stats", "daily_streak");
  const unsubFirestore = onSnapshot(
    streakDocRef,
    (snap) => {
      if (!snap.exists()) return;
      const cloudData = snap.data();
      const localData = readRawStreakLocal();

      const cloudUpdated = Number(cloudData.updatedAt) || 0;
      const localUpdated = Number(localData.updatedAt) || 0;
      if (cloudUpdated >= localUpdated) {
        const cloudStreak = Math.max(0, Number(cloudData.currentStreak) || 0);
        const cloudLastDate = cloudData.lastActiveDate || null;
        const merged = {
          currentStreak: cloudStreak,
          longestStreak: Math.max(0, Number(cloudData.longestStreak) || 0),
          lastActiveDate: cloudLastDate,
          activeDates: normalizeActiveDates(
            cloudData.activeDates,
            cloudLastDate,
            cloudStreak,
          ),
          todayActivities: Array.isArray(cloudData.todayActivities)
            ? cloudData.todayActivities
            : [],
          updatedAt: cloudUpdated,
        };
        try {
          localStorage.setItem(STREAK_LOCAL_KEY, JSON.stringify(merged));
        } catch {
          // abaikan kuota localStorage
        }
        onChange(computeEffectiveStreakState(merged));
      }
    },
    (err) => {
      console.warn("Gagal sinkronisasi streak Firestore:", err);
    },
  );

  const dayCheckInterval = setInterval(() => {
    onChange(computeEffectiveStreakState());
  }, 30000);

  return () => {
    window.removeEventListener(STREAK_EVENT_NAME, handleLocalEvent);
    unsubFirestore();
    clearInterval(dayCheckInterval);
  };
}

export function subscribeStreakCelebration(onCelebrate) {
  if (typeof window === "undefined" || typeof onCelebrate !== "function") {
    return () => {};
  }
  const handler = (e) => {
    if (e.detail) onCelebrate(e.detail);
  };
  window.addEventListener(STREAK_CELEBRATE_EVENT, handler);
  return () => window.removeEventListener(STREAK_CELEBRATE_EVENT, handler);
}
