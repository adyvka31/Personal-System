import { getTodayDateKey } from "./dateUtils";

export const PRAYER_LIST = [
  { key: "subuh", label: "Subuh", icon: "🌅", defaultTime: "04:20", rakaat: "2 Rakaat" },
  { key: "dzuhur", label: "Dzuhur", icon: "☀️", defaultTime: "11:52", rakaat: "4 Rakaat" },
  { key: "ashar", label: "Ashar", icon: "🌤️", defaultTime: "15:14", rakaat: "4 Rakaat" },
  { key: "maghrib", label: "Maghrib", icon: "🌇", defaultTime: "17:58", rakaat: "3 Rakaat" },
  { key: "isya", label: "Isya", icon: "🌙", defaultTime: "19:10", rakaat: "4 Rakaat" },
];

export const PRAYER_QUALITIES = [
  { value: "tepat_waktu", label: "Tepat Waktu" },
  { value: "qadha", label: "Qadha" },
  { value: "telat", label: "Telat" },
];

export const SUNNAH_LIST = [
  { key: "tahajud", label: "Tahajud", icon: "🌌" },
  { key: "dhuha", label: "Sholat Dhuha", icon: "🌤️" },
  { key: "rawatib", label: "Sunnah Rawatib", icon: "📿" },
  { key: "witir", label: "Sholat Witir", icon: "✨" },
  { key: "dzikir", label: "Dzikir Pagi/Petang", icon: "🤲" },
  { key: "tilawah", label: "Tilawah Qur'an", icon: "📖" },
];

export const INDONESIAN_CITIES = [
  "Jakarta",
  "Depok",
  "Bogor",
  "Tangerang",
  "Bekasi",
  "Bandung",
  "Yogyakarta",
  "Semarang",
  "Surabaya",
  "Malang",
  "Medan",
  "Palembang",
  "Makassar",
  "Denpasar",
  "Banda Aceh",
];

export const DEFAULT_TIMINGS = {
  subuh: "04:20",
  dzuhur: "11:52",
  ashar: "15:14",
  maghrib: "17:58",
  isya: "19:10",
};

export const HAFALAN_STATUSES = [
  { value: "belum", label: "Belum Mulai" },
  { value: "proses", label: "Sedang Menghafal" },
  { value: "butuh_murojaah", label: "Butuh Murojaah" },
  { value: "mutqin", label: "Lancar / Mutqin" },
];

export const SETORAN_TYPES = [
  { value: "ziyadah", label: "Ziyadah (Hafalan Baru)" },
  { value: "murojaah", label: "Murojaah (Mengulang)" },
  { value: "tasmi", label: "Tasmi' / Ujian Hafalan" },
];

export const SETORAN_GRADES = [
  { value: "mumtaz", label: "Mumtaz (Sangat Lancar)" },
  { value: "jayyid_jiddan", label: "Jayyid Jiddan (Lancar)" },
  { value: "jayyid", label: "Jayyid (Cukup)" },
  { value: "ulang", label: "Perlu Diulang" },
];

export const STARTER_HAFALAN_SURAHS = [
  { title: "Al-Mulk", juz: "Juz 29", ayatRange: "Ayat 1–30", status: "proses" },
  { title: "An-Naba", juz: "Juz 30", ayatRange: "Ayat 1–40", status: "butuh_murojaah" },
  { title: "An-Nazi'at", juz: "Juz 30", ayatRange: "Ayat 1–46", status: "belum" },
  { title: "Abasa", juz: "Juz 30", ayatRange: "Ayat 1–42", status: "belum" },
  { title: "Al-A'la", juz: "Juz 30", ayatRange: "Ayat 1–19", status: "mutqin" },
  { title: "Al-Ghasyiyah", juz: "Juz 30", ayatRange: "Ayat 1–26", status: "mutqin" },
];

const SETTINGS_KEY = "ibadah_prayer_settings_v1";
const TIMINGS_CACHE_KEY = "ibadah_timings_cache_v1";

export function getPrayerSettings() {
  const defaults = {
    city: "Jakarta",
    useAutoSchedule: true,
    reminderEnabled: true,
    soundEnabled: true,
    dailyMurojaahTarget: 3,
    customTimings: { ...DEFAULT_TIMINGS },
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      customTimings: {
        ...DEFAULT_TIMINGS,
        ...(parsed.customTimings || {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function savePrayerSettings(nextSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(nextSettings));
    window.dispatchEvent(new CustomEvent("prayer-settings-updated", { detail: nextSettings }));
  } catch (err) {
    console.warn("Gagal menyimpan pengaturan sholat:", err);
  }
}

export function getCachedCityTimings(city, dateKey = getTodayDateKey()) {
  try {
    const raw = localStorage.getItem(TIMINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.city === city && parsed.dateKey === dateKey && parsed.timings) {
      return parsed.timings;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchCityPrayerTimings(city, dateKey = getTodayDateKey()) {
  const cached = getCachedCityTimings(city, dateKey);
  if (cached) return cached;

  const [year, month, day] = dateKey.split("-");
  const formattedDate = `${day}-${month}-${year}`;
  const url = `https://api.aladhan.com/v1/timingsByCity/${formattedDate}?city=${encodeURIComponent(
    city,
  )}&country=Indonesia&method=20`;

  const response = await fetch(url);
  if (!response.ok) throw new Error("Gagal mengambil jadwal sholat");
  const json = await response.json();
  const t = json?.data?.timings;
  if (!t) throw new Error("Format jadwal sholat tidak valid");

  const cleanTime = (val, fallback) => {
    const m = String(val || "").match(/(\d{2}:\d{2})/);
    return m ? m[1] : fallback;
  };

  const timings = {
    subuh: cleanTime(t.Fajr, DEFAULT_TIMINGS.subuh),
    dzuhur: cleanTime(t.Dhuhr, DEFAULT_TIMINGS.dzuhur),
    ashar: cleanTime(t.Asr, DEFAULT_TIMINGS.ashar),
    maghrib: cleanTime(t.Maghrib, DEFAULT_TIMINGS.maghrib),
    isya: cleanTime(t.Isha, DEFAULT_TIMINGS.isya),
  };

  try {
    localStorage.setItem(
      TIMINGS_CACHE_KEY,
      JSON.stringify({ city, dateKey, timings }),
    );
  } catch {
    // ignore storage quota
  }

  return timings;
}

export function parseTimeToMinutes(timeStr = "00:00") {
  const [h, m] = String(timeStr).split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function getNextPrayerInfo(timings = DEFAULT_TIMINGS, nowDate = new Date()) {
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
  const nowTotalSecs =
    nowDate.getHours() * 3600 + nowDate.getMinutes() * 60 + nowDate.getSeconds();

  const ordered = PRAYER_LIST.map((p) => {
    const time = timings[p.key] || p.defaultTime;
    const mins = parseTimeToMinutes(time);
    return { ...p, time, mins, secs: mins * 60 };
  });

  let currentWindow = null;
  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    if (nowMinutes >= ordered[i].mins) {
      currentWindow = ordered[i];
      break;
    }
  }

  let nextPrayer = ordered.find((p) => p.secs > nowTotalSecs);
  let remainingSeconds;
  let isTomorrow = false;

  if (nextPrayer) {
    remainingSeconds = nextPrayer.secs - nowTotalSecs;
  } else {
    nextPrayer = ordered[0];
    isTomorrow = true;
    remainingSeconds = 24 * 3600 - nowTotalSecs + nextPrayer.secs;
  }

  const hrs = Math.floor(remainingSeconds / 3600);
  const mins = Math.floor((remainingSeconds % 3600) / 60);
  const secs = remainingSeconds % 60;
  const countdownStr = `${String(hrs).padStart(2, "0")}j ${String(mins).padStart(
    2,
    "0",
  )}m ${String(secs).padStart(2, "0")}d`;

  return {
    nextPrayer,
    currentWindow,
    remainingSeconds,
    countdownStr,
    isTomorrow,
    ordered,
  };
}

let activeAzanAudio = null;

export function stopAzanAudio() {
  if (activeAzanAudio) {
    try {
      activeAzanAudio.pause();
      activeAzanAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAzanAudio = null;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("azan-playback-stopped"));
  }
}

export function isAzanPlaying() {
  return Boolean(
    activeAzanAudio && !activeAzanAudio.paused && !activeAzanAudio.ended,
  );
}

export function playAzanAudio({ src = "/azan.mp3", onEnded, onError } = {}) {
  if (typeof window === "undefined") return null;

  stopAzanAudio();

  try {
    const audio = new Audio(src);
    audio.volume = 1.0;
    activeAzanAudio = audio;

    const handleEnded = () => {
      if (activeAzanAudio === audio) {
        activeAzanAudio = null;
      }
      window.dispatchEvent(new CustomEvent("azan-playback-ended"));
      if (onEnded) onEnded();
    };

    audio.addEventListener("ended", handleEnded, { once: true });
    audio.addEventListener(
      "error",
      (err) => {
        console.warn("Gagal memuat audio azan, beralih ke nada pengingat:", err);
        if (activeAzanAudio === audio) {
          activeAzanAudio = null;
        }
        playPrayerChime();
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent("azan-playback-ended"));
          if (onError) onError(err);
        }, 1600);
      },
      { once: true },
    );

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch((err) => {
        console.warn("Autoplay azan diblokir browser, memakai nada pengingat:", err);
        if (activeAzanAudio === audio) {
          activeAzanAudio = null;
        }
        playPrayerChime();
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent("azan-playback-ended"));
          if (onError) onError(err);
        }, 1600);
      });
    }

    return audio;
  } catch (err) {
    console.warn("Gagal memutar audio azan:", err);
    playPrayerChime();
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("azan-playback-ended"));
      if (onError) onError(err);
    }, 1600);
    return null;
  }
}

export function playPrayerChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880]; // A4 - C#5 - E5 - A5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.28, now + idx * 0.22 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.22 + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.85);
    });
  } catch (err) {
    console.warn("Gagal memutar audio pengingat sholat:", err);
  }
}

export function sendPrayerDesktopNotification(title, body) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification(title, { body, silent: true });
  }
}
