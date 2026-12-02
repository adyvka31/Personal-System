import { useState, useEffect, useMemo, useRef, memo } from "react";
import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { askConfirm } from "../utils/confirmDialog";
import { formatIndoDate, formatIndoDateShort } from "../utils/dateFormatter";
import { formatDateKey, getTodayDateKey } from "../utils/dateUtils";
import {
  notifySuccess,
  notifyEdit,
  notifyDelete,
  notifyInfo,
  notifyError,
  notifyAzan,
} from "../utils/notification";
import ClaySelect from "../components/ClaySelect";
import {
  PRAYER_LIST,
  PRAYER_QUALITIES,
  SUNNAH_LIST,
  INDONESIAN_CITIES,
  DEFAULT_TIMINGS,
  HAFALAN_STATUSES,
  SETORAN_TYPES,
  SETORAN_GRADES,
  getPrayerSettings,
  savePrayerSettings,
  getCachedCityTimings,
  fetchCityPrayerTimings,
  getNextPrayerInfo,
  parseTimeToMinutes,
  playAzanAudio,
} from "../utils/prayerUtils";
import { syncCycleFromWorshipUzur } from "../utils/cycleSync";

const getNowTimestamp = () => Date.now();

const DAYS_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const STATUS_LABEL_MAP = {
  belum: "Belum Mulai",
  proses: "Sedang Menghafal",
  butuh_murojaah: "Butuh Murojaah",
  mutqin: "Lancar / Mutqin",
};

const SETORAN_TYPE_LABEL = {
  ziyadah: "Ziyadah",
  murojaah: "Murojaah",
  tasmi: "Tasmi'",
};

const GRADE_LABEL_MAP = {
  mumtaz: "Mumtaz",
  jayyid_jiddan: "Jayyid Jiddan",
  jayyid: "Jayyid",
  ulang: "Perlu Diulang",
};

/**
 * Komponen terisolasi untuk jam & countdown live setiap detik
 * agar seluruh halaman WorshipPage tidak ikut re-render tiap 1 detik.
 */
const PrayerLiveHeroBanner = memo(function PrayerLiveHeroBanner({
  timings,
  prayerSettings,
  isLoadingTimings,
}) {
  const [liveNow, setLiveNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const nextPrayerInfo = useMemo(
    () => getNextPrayerInfo(timings, liveNow),
    [timings, liveNow],
  );

  return (
    <div className="war-room-banner ibadah-hero-banner">
      <div className="war-room-left">
        <div className="war-room-badge-row">
          <span className="war-room-mode-pill">
            🕌 JADWAL SHOLAT • {(prayerSettings.city || "Jakarta").toUpperCase()}
          </span>
          <span className="ibadah-reminder-pill">
            {prayerSettings.reminderEnabled ? "🔔 Pengingat Aktif" : "🔕 Pengingat Nonaktif"}
          </span>
          {isLoadingTimings && (
            <span className="ibadah-sync-pill">⏳ Memuat jadwal...</span>
          )}
        </div>
        <h2 className="war-room-target-title">
          Menuju Sholat {nextPrayerInfo.nextPrayer.label}
          <span className="war-room-target-sub">
            {" "}
            — Pukul {nextPrayerInfo.nextPrayer.time}{" "}
            {nextPrayerInfo.isTomorrow ? "(Besok)" : "WIB"}
          </span>
        </h2>
        <p className="war-room-affirmation">
          {" "}
          <em>
            {nextPrayerInfo.currentWindow
              ? `Saat ini berada di waktu ${nextPrayerInfo.currentWindow.label} (masuk pukul ${nextPrayerInfo.currentWindow.time}). Jaga sholat di awal waktu yaa!`
              : "Menjelang waktu Subuh. Awali hari dengan niat ikhlas dan doa terbaik."}
          </em>
        </p>
      </div>

      <div className="war-room-right">
        <div className="war-countdown-box">
          <span className="countdown-prefix">HITUNG MUNDUR</span>
          <div className="countdown-number-row">
            <span className="ibadah-countdown-val">
              {nextPrayerInfo.countdownStr}
            </span>
          </div>
          <span className="countdown-label">
            Jam Sekarang:{" "}
            {`${String(liveNow.getHours()).padStart(2, "0")}.${String(
              liveNow.getMinutes(),
            ).padStart(2, "0")}.${String(liveNow.getSeconds()).padStart(2, "0")}`}
          </span>
        </div>
      </div>
    </div>
  );
});

export default function WorshipPage({ isPeriodTodayHint = false }) {
  const [activeTab, setActiveTab] = useState("sholat"); // "sholat" | "hafalan"
  const [nowDate, setNowDate] = useState(() => new Date());
  const todayKey = getTodayDateKey();

  // =========================================================================
  // 1. PENGATURAN & JADWAL SHOLAT
  // =========================================================================
  const [prayerSettings, setPrayerSettings] = useState(() => getPrayerSettings());
  const [timings, setTimings] = useState(() => {
    const initialSettings = getPrayerSettings();
    if (initialSettings.useAutoSchedule) {
      return (
        getCachedCityTimings(initialSettings.city, todayKey) ||
        initialSettings.customTimings ||
        DEFAULT_TIMINGS
      );
    }
    return initialSettings.customTimings || DEFAULT_TIMINGS;
  });
  const [isLoadingTimings, setIsLoadingTimings] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [draftSettings, setDraftSettings] = useState(() => getPrayerSettings());

  // =========================================================================
  // 2. DATA FIRESTORE (PRAYER LOGS, HAFALAN ITEMS, SETORAN LOGS)
  // =========================================================================
  const [prayerLogsMap, setPrayerLogsMap] = useState({});
  const prayerLogsRef = useRef({});
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [calMonthDate, setCalMonthDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const [hafalanItems, setHafalanItems] = useState([]);
  const [setoranLogs, setSetoranLogs] = useState([]);

  // Filter Hafalan
  const [hafalanFilterStatus, setHafalanFilterStatus] = useState("all");
  const [hafalanSearch, setHafalanSearch] = useState("");

  // Modal Hafalan CRUD
  const [isHafalanModalOpen, setIsHafalanModalOpen] = useState(false);
  const [editingHafalanId, setEditingHafalanId] = useState(null);
  const [hafTitle, setHafTitle] = useState("");
  const [hafJuz, setHafJuz] = useState("Juz 30");
  const [hafAyatRange, setHafAyatRange] = useState("");
  const [hafStatus, setHafStatus] = useState("proses");
  const [hafNotes, setHafNotes] = useState("");

  // Modal Setoran CRUD
  const [isSetoranModalOpen, setIsSetoranModalOpen] = useState(false);
  const [editingSetoranId, setEditingSetoranId] = useState(null);
  const [setDate, setSetDate] = useState(todayKey);
  const [setMaterial, setSetMaterial] = useState("");
  const [setType, setSetType] = useState("murojaah");
  const [setMentor, setSetMentor] = useState("Mandiri");
  const [setGrade, setSetGrade] = useState("jayyid_jiddan");
  const [setNotes, setSetNotes] = useState("");

  // Update status waktu sholat setiap 60 detik (countdown per detik diisolasi di PrayerLiveHeroBanner)
  useEffect(() => {
    const timer = setInterval(() => {
      setNowDate(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Muat jadwal sholat sesuai pengaturan
  useEffect(() => {
    let active = true;
    const loadTimings = async () => {
      if (!prayerSettings.useAutoSchedule) {
        setTimings(prayerSettings.customTimings || DEFAULT_TIMINGS);
        return;
      }
      const cached = getCachedCityTimings(prayerSettings.city, todayKey);
      if (cached) {
        setTimings(cached);
        return;
      }
      setIsLoadingTimings(true);
      try {
        const fetched = await fetchCityPrayerTimings(prayerSettings.city, todayKey);
        if (active && fetched) {
          setTimings(fetched);
        }
      } catch {
        if (active) {
          setTimings(prayerSettings.customTimings || DEFAULT_TIMINGS);
        }
      } finally {
        if (active) setIsLoadingTimings(false);
      }
    };
    loadTimings();
    return () => {
      active = false;
    };
  }, [prayerSettings, todayKey]);

  // Dengarkan event dari tombol Pengatur Jadwal & Tes Pengingat di Header
  useEffect(() => {
    const onOpenSettings = () => {
      setDraftSettings(getPrayerSettings());
      setIsSettingsOpen(true);
    };
    const onTestReminder = () => {
      const latestSettings = getPrayerSettings();
      const info = getNextPrayerInfo(
        latestSettings.useAutoSchedule ? timings : latestSettings.customTimings || DEFAULT_TIMINGS,
        new Date(),
      );
      playAzanAudio();
      notifyAzan(
        `Tes pengingat untuk waktu ${info.nextPrayer.label} (${info.nextPrayer.time}).`,
        "Tes Suara Azan & Pengingat",
      );
    };
    window.addEventListener("ibadah-open-settings", onOpenSettings);
    window.addEventListener("ibadah-test-reminder", onTestReminder);
    return () => {
      window.removeEventListener("ibadah-open-settings", onOpenSettings);
      window.removeEventListener("ibadah-test-reminder", onTestReminder);
    };
  }, [timings]);

  const cyclePeriodsRef = useRef([]);

  // Sinkronisasi Firestore: prayer_logs, hafalan_items, setoran_logs, cycle_periods
  useEffect(() => {
    const unsubPrayers = onSnapshot(
      collection(db, "prayer_logs"),
      (snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = { id: d.id, ...d.data() };
        });
        prayerLogsRef.current = map;
        setPrayerLogsMap(map);
      },
      (err) => console.error("Gagal sinkronisasi prayer_logs:", err),
    );

    const unsubHafalan = onSnapshot(
      collection(db, "hafalan_items"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
        setHafalanItems(list);
      },
      (err) => console.error("Gagal sinkronisasi hafalan_items:", err),
    );

    const unsubSetoran = onSnapshot(
      collection(db, "setoran_logs"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const dateCmp = String(b.date || "").localeCompare(String(a.date || ""));
          if (dateCmp !== 0) return dateCmp;
          return (b.createdAt || 0) - (a.createdAt || 0);
        });
        setSetoranLogs(list);
      },
      (err) => console.error("Gagal sinkronisasi setoran_logs:", err),
    );

    const unsubCyclePeriods = onSnapshot(
      collection(db, "cycle_periods"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        cyclePeriodsRef.current = list;
      },
      (err) => console.error("Gagal sinkronisasi cycle_periods:", err),
    );

    return () => {
      unsubPrayers();
      unsubHafalan();
      unsubSetoran();
      unsubCyclePeriods();
    };
  }, []);

  // =========================================================================
  // 3. KALKULASI SHOLAT & STATISTIK
  // =========================================================================
  const nextPrayerInfo = useMemo(
    () => getNextPrayerInfo(timings, nowDate),
    [timings, nowDate],
  );

  const selectedDayLog = useMemo(() => {
    const existing = prayerLogsMap[selectedDateKey];
    return (
      existing || {
        dateKey: selectedDateKey,
        prayers: {},
        sunnah: {},
        isUzur: false,
        note: "",
      }
    );
  }, [prayerLogsMap, selectedDateKey]);

  const todayLog = useMemo(() => {
    return (
      prayerLogsMap[todayKey] || {
        dateKey: todayKey,
        prayers: {},
        sunnah: {},
        isUzur: false,
      }
    );
  }, [prayerLogsMap, todayKey]);

  const countCompletedPrayers = (logObj) => {
    if (!logObj || !logObj.prayers) return 0;
    return PRAYER_LIST.filter((p) => Boolean(logObj.prayers[p.key]?.done)).length;
  };

  const todayCompletedCount = countCompletedPrayers(todayLog);
  const selectedCompletedCount = countCompletedPrayers(selectedDayLog);

  // Hitung Streak Sholat 5 Waktu berturut-turut (hari udzur tetap menjaga streak)
  const prayerStreak = useMemo(() => {
    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i += 1) {
      const k = formatDateKey(cursor);
      const log = prayerLogsMap[k];
      const completed = countCompletedPrayers(log);
      if (completed === 5 || log?.isUzur) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        // Hari ini belum selesai 5 waktu, cek mulai kemarin
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }, [prayerLogsMap]);

  const isPerfectIbadahDay = (logObj) => {
    if (!logObj || !logObj.prayers || logObj.isUzur) return false;
    const allFiveOnTime = PRAYER_LIST.every((p) => {
      const entry = logObj.prayers[p.key];
      return (
        Boolean(entry?.done) &&
        (entry.quality || "tepat_waktu") === "tepat_waktu"
      );
    });
    const hasSunnah = SUNNAH_LIST.some((s) => Boolean(logObj.sunnah?.[s.key]));
    return allFiveOnTime && hasSunnah;
  };

  // Statistik Sholat & Amalan Sunnah Bulan Kalender Aktif
  const monthlyStats = useMemo(() => {
    const prefix = `${calMonthDate.getFullYear()}-${String(
      calMonthDate.getMonth() + 1,
    ).padStart(2, "0")}`;
    let fullDays = 0;
    let totalDone = 0;
    let onTimeCount = 0;
    let uzurDays = 0;
    let totalSunnahCount = 0;
    let sunnahDays = 0;

    Object.entries(prayerLogsMap).forEach(([dateKey, log]) => {
      if (!dateKey.startsWith(prefix)) return;

      const activeSunnahList = SUNNAH_LIST.filter((s) => Boolean(log.sunnah?.[s.key]));
      if (activeSunnahList.length > 0) {
        totalSunnahCount += activeSunnahList.length;
        sunnahDays += 1;
      }

      if (log.isUzur) {
        uzurDays += 1;
        return;
      }
      const c = countCompletedPrayers(log);
      if (c === 5) fullDays += 1;
      totalDone += c;
      PRAYER_LIST.forEach((p) => {
        const entry = log.prayers?.[p.key];
        if (entry?.done && (entry.quality === "tepat_waktu" || entry.quality === "berjamaah")) {
          onTimeCount += 1;
        }
      });
    });

    return {
      fullDays,
      totalDone,
      uzurDays,
      totalSunnahCount,
      sunnahDays,
      onTimePct: totalDone > 0 ? Math.round((onTimeCount / totalDone) * 100) : 0,
    };
  }, [prayerLogsMap, calMonthDate]);

  // Grid Kalender Bulanan Sholat, Sunnah & Streak (>1 hari 5/5 Tepat Waktu + Sunnah)
  const monthCalendarCells = useMemo(() => {
    const year = calMonthDate.getFullYear();
    const month = calMonthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const startDate = new Date(year, month, 1 - startOffset);

    const cells = [];
    for (let i = 0; i < totalCells; i += 1) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const key = formatDateKey(d);
      const prevD = new Date(d);
      prevD.setDate(d.getDate() - 1);
      const nextD = new Date(d);
      nextD.setDate(d.getDate() + 1);
      const prevKey = formatDateKey(prevD);
      const nextKey = formatDateKey(nextD);

      const log = prayerLogsMap[key];
      const sunnahCount = SUNNAH_LIST.filter((s) => Boolean(log?.sunnah?.[s.key])).length;
      const completed = countCompletedPrayers(log);
      const isUzur = Boolean(log?.isUzur);
      const isSelfPerfect = isPerfectIbadahDay(log);
      const isPrevPerfect = isPerfectIbadahDay(prayerLogsMap[prevKey]);
      const isNextPerfect = isPerfectIbadahDay(prayerLogsMap[nextKey]);
      const isStreakMultiDay = isSelfPerfect && (isPrevPerfect || isNextPerfect);
      const col = i % 7;
      const title = `${formatIndoDate(key)}: ${
        isUzur ? "Udzur Syar'i" : `${completed}/5 Sholat`
      }${sunnahCount > 0 ? ` • ${sunnahCount} Sunnah` : ""}${
        isStreakMultiDay
          ? " • 🔥 Streak Konsisten (>1 hari 5/5 Tepat Waktu + Sunnah)"
          : ""
      }`;

      cells.push({
        dateKey: key,
        dayNum: d.getDate(),
        isCurrentMonth: d.getMonth() === month,
        isToday: key === todayKey,
        isFuture: key > todayKey,
        completed,
        sunnahCount,
        isUzur,
        isStreakMultiDay,
        connLeft: isStreakMultiDay && col > 0 && isPrevPerfect,
        connRight: isStreakMultiDay && col < 6 && isNextPerfect,
        title,
      });
    }
    return cells;
  }, [calMonthDate, prayerLogsMap, todayKey]);

  // =========================================================================
  // 4. HANDLER SHOLAT & AMALAN SUNNAH HARIAN (OPTIMISTIC + ATOMIC FIELD MERGE)
  // =========================================================================
  const saveDayPrayerDoc = async (dateKey, nextPayload) => {
    try {
      await setDoc(
        doc(db, "prayer_logs", dateKey),
        {
          ...nextPayload,
          dateKey,
          updatedAt: getNowTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      console.error("Gagal menyimpan catatan sholat:", err);
      notifyError("Gagal menyimpan catatan sholat ke server.");
    }
  };

  const handleTogglePrayer = async (prayerKey) => {
    const currentDay = prayerLogsRef.current[selectedDateKey] || {
      dateKey: selectedDateKey,
      prayers: {},
      sunnah: {},
      isUzur: false,
    };

    if (currentDay.isUzur) {
      notifyInfo("Hari ini sedang ditandai Mode Udzur / Haid.", "Mode Udzur Aktif 🌸");
      return;
    }

    const nowTimeStr = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const prevEntry = currentDay.prayers?.[prayerKey] || {};
    const nextDone = !prevEntry.done;
    const nextEntry = {
      done: nextDone,
      quality: prevEntry.quality || "tepat_waktu",
      timeLogged: nextDone ? nowTimeStr : null,
    };
    const nextPrayers = {
      ...(currentDay.prayers || {}),
      [prayerKey]: nextEntry,
    };
    const doneTotalAfter = PRAYER_LIST.filter((p) => nextPrayers[p.key]?.done).length;

    const nextMap = {
      ...prayerLogsRef.current,
      [selectedDateKey]: {
        ...currentDay,
        prayers: nextPrayers,
        isUzur: false,
      },
    };
    prayerLogsRef.current = nextMap;
    setPrayerLogsMap(nextMap);

    await saveDayPrayerDoc(selectedDateKey, {
      prayers: { [prayerKey]: nextEntry },
      isUzur: false,
    });

    if (nextDone) {
      const pLabel = PRAYER_LIST.find((p) => p.key === prayerKey)?.label || prayerKey;
      if (doneTotalAfter === 5) {
        notifySuccess("Alhamdulillah! 5 waktu sholat hari ini lengkap tercatat ✨", "5/5 Sholat Lengkap 🕌");
      } else {
        notifySuccess(`Sholat ${pLabel} tercatat (${doneTotalAfter}/5).`, `Sholat ${pLabel} ✓`);
      }
    }
  };

  const handleChangePrayerQuality = async (prayerKey, quality) => {
    const nowTimeStr = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const currentDay = prayerLogsRef.current[selectedDateKey] || {
      dateKey: selectedDateKey,
      prayers: {},
      sunnah: {},
      isUzur: false,
    };
    const prevEntry = currentDay.prayers?.[prayerKey] || {};
    const nextEntry = {
      ...prevEntry,
      done: true,
      quality,
      timeLogged: prevEntry.timeLogged || nowTimeStr,
    };

    const nextMap = {
      ...prayerLogsRef.current,
      [selectedDateKey]: {
        ...currentDay,
        prayers: {
          ...(currentDay.prayers || {}),
          [prayerKey]: nextEntry,
        },
      },
    };
    prayerLogsRef.current = nextMap;
    setPrayerLogsMap(nextMap);

    await saveDayPrayerDoc(selectedDateKey, {
      prayers: { [prayerKey]: nextEntry },
    });
  };

  const handleToggleSunnah = async (sunnahKey) => {
    const currentDay = prayerLogsRef.current[selectedDateKey] || {
      dateKey: selectedDateKey,
      prayers: {},
      sunnah: {},
      isUzur: false,
    };
    const prevSunnah = currentDay.sunnah || {};
    const nextVal = !prevSunnah[sunnahKey];

    const nextMap = {
      ...prayerLogsRef.current,
      [selectedDateKey]: {
        ...currentDay,
        sunnah: {
          ...prevSunnah,
          [sunnahKey]: nextVal,
        },
      },
    };
    prayerLogsRef.current = nextMap;
    setPrayerLogsMap(nextMap);

    await saveDayPrayerDoc(selectedDateKey, {
      sunnah: { [sunnahKey]: nextVal },
    });
  };

  const handleToggleUzurDay = async () => {
    const currentDay = prayerLogsRef.current[selectedDateKey] || {
      dateKey: selectedDateKey,
      prayers: {},
      sunnah: {},
      isUzur: false,
    };
    const nextUzur = !currentDay.isUzur;

    const nextMap = {
      ...prayerLogsRef.current,
      [selectedDateKey]: {
        ...currentDay,
        isUzur: nextUzur,
      },
    };
    prayerLogsRef.current = nextMap;
    setPrayerLogsMap(nextMap);

    await saveDayPrayerDoc(selectedDateKey, { isUzur: nextUzur });
    try {
      await syncCycleFromWorshipUzur(selectedDateKey, nextUzur, cyclePeriodsRef.current);
    } catch (err) {
      console.error("Gagal sinkronisasi status haid ke Cycle Tracker:", err);
    }
    notifyInfo(
      nextUzur
        ? "Mode Udzur / Haid diaktifkan & disinkronkan ke Cycle Tracker 🌸"
        : "Mode Udzur dinonaktifkan & disinkronkan ke Cycle Tracker.",
      nextUzur ? "Mode Udzur Aktif 🌸" : "Mode Sholat Aktif 🕌",
    );
  };

  const handleSelectDateKey = (dateKey) => {
    setSelectedDateKey(dateKey);
    const [y, m] = dateKey.split("-").map(Number);
    if (y && m) {
      setCalMonthDate(new Date(y, m - 1, 1));
    }
  };

  const handleShiftSelectedDate = (offset) => {
    const [y, m, d] = selectedDateKey.split("-").map(Number);
    const next = new Date(y, m - 1, d + offset);
    setSelectedDateKey(formatDateKey(next));
    setCalMonthDate(new Date(next.getFullYear(), next.getMonth(), 1));
  };

  // =========================================================================
  // 5. PENGATURAN JADWAL & PENGINGAT SHOLAT
  // =========================================================================
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (
      draftSettings.reminderEnabled &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      await Notification.requestPermission();
    }
    savePrayerSettings(draftSettings);
    setPrayerSettings(draftSettings);
    setIsSettingsOpen(false);
    notifyEdit("Pengaturan jadwal & pengingat sholat disimpan.", "Pengaturan Disimpan ⚙️");
  };

  // =========================================================================
  // 6. KALKULASI & CRUD HAFALAN / MUROJAAH / SETORAN
  // =========================================================================
  const mutqinCount = useMemo(
    () => hafalanItems.filter((h) => h.status === "mutqin").length,
    [hafalanItems],
  );

  const todayMurojaahCount = useMemo(() => {
    const fromItems = hafalanItems.filter((h) => h.lastReviewedDate === todayKey).length;
    const fromSetoran = setoranLogs.filter(
      (s) => s.date === todayKey && s.type === "murojaah",
    ).length;
    return Math.max(fromItems, fromItems + fromSetoran > 0 ? fromItems : 0) +
      (fromItems === 0 ? fromSetoran : 0);
  }, [hafalanItems, setoranLogs, todayKey]);

  const filteredHafalan = useMemo(() => {
    const q = hafalanSearch.trim().toLowerCase();
    return hafalanItems.filter((item) => {
      const matchStatus =
        hafalanFilterStatus === "all" || item.status === hafalanFilterStatus;
      const matchSearch =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.juz?.toLowerCase().includes(q) ||
        item.ayatRange?.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [hafalanItems, hafalanFilterStatus, hafalanSearch]);

  const openCreateHafalan = () => {
    setEditingHafalanId(null);
    setHafTitle("");
    setHafJuz("Juz 30");
    setHafAyatRange("");
    setHafStatus("proses");
    setHafNotes("");
    setIsHafalanModalOpen(true);
  };

  const openEditHafalan = (item) => {
    setEditingHafalanId(item.id);
    setHafTitle(item.title || "");
    setHafJuz(item.juz || "Juz 30");
    setHafAyatRange(item.ayatRange || "");
    setHafStatus(item.status || "proses");
    setHafNotes(item.notes || "");
    setIsHafalanModalOpen(true);
  };

  const handleSaveHafalan = async (e) => {
    e.preventDefault();
    if (!hafTitle.trim()) return;

    if (editingHafalanId) {
      const confirmed = await askConfirm({
        title: "Simpan Perubahan Hafalan?",
        message: `Perbarui target hafalan "${hafTitle.trim()}"?`,
        confirmText: "Ya, Simpan",
        variant: "edit",
      });
      if (!confirmed) return;

      try {
        await updateDoc(doc(db, "hafalan_items", editingHafalanId), {
          title: hafTitle.trim(),
          juz: hafJuz.trim() || "Juz 30",
          ayatRange: hafAyatRange.trim() || "Lengkap",
          status: hafStatus,
          notes: hafNotes.trim(),
          updatedAt: Date.now(),
        });
        notifyEdit(`Target hafalan "${hafTitle.trim()}" diperbarui.`, "Hafalan Diperbarui ✏️");
        setIsHafalanModalOpen(false);
        setEditingHafalanId(null);
      } catch (err) {
        console.error("Gagal memperbarui hafalan:", err);
        notifyError("Gagal memperbarui target hafalan.");
      }
      return;
    }

    const confirmed = await askConfirm({
      title: "Tambah Target Hafalan?",
      message: `Tambahkan "${hafTitle.trim()}" ke daftar murojaah?`,
      confirmText: "Ya, Tambahkan",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "hafalan_items"), {
        title: hafTitle.trim(),
        juz: hafJuz.trim() || "Juz 30",
        ayatRange: hafAyatRange.trim() || "Lengkap",
        status: hafStatus,
        notes: hafNotes.trim(),
        murojaahCount: 0,
        lastReviewedDate: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      notifySuccess(`"${hafTitle.trim()}" ditambahkan ke daftar hafalan!`, "Target Ditambahkan 📖");
      setIsHafalanModalOpen(false);
    } catch (err) {
      console.error("Gagal menambah hafalan:", err);
      notifyError("Gagal menyimpan target hafalan.");
    }
  };

  const handleDeleteHafalan = async (item) => {
    const confirmed = await askConfirm({
      title: "Hapus Target Hafalan?",
      message: `Hapus "${item.title}" dari daftar hafalan?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteDoc(doc(db, "hafalan_items", item.id));
      notifyDelete(`"${item.title}" telah dihapus.`, "Hafalan Dihapus 🗑️");
    } catch (err) {
      console.error("Gagal menghapus hafalan:", err);
    }
  };

  const handleQuickMurojaah = async (item) => {
    try {
      await updateDoc(doc(db, "hafalan_items", item.id), {
        murojaahCount: (Number(item.murojaahCount) || 0) + 1,
        lastReviewedDate: todayKey,
        updatedAt: Date.now(),
      });
      notifySuccess(
        `Murojaah "${item.title}" dicatat untuk hari ini!`,
        "Murojaah Tercatat 🔄",
      );
    } catch (err) {
      console.error("Gagal mencatat murojaah:", err);
    }
  };

  const openCreateSetoran = (prefillMaterial = "", prefillType = "murojaah") => {
    setEditingSetoranId(null);
    setSetDate(todayKey);
    setSetMaterial(prefillMaterial);
    setSetType(prefillType);
    setSetMentor("Mandiri");
    setSetGrade("jayyid_jiddan");
    setSetNotes("");
    setIsSetoranModalOpen(true);
  };

  const openEditSetoran = (log) => {
    setEditingSetoranId(log.id);
    setSetDate(log.date || todayKey);
    setSetMaterial(log.material || "");
    setSetType(log.type || "murojaah");
    setSetMentor(log.mentor || "");
    setSetGrade(log.grade || "jayyid_jiddan");
    setSetNotes(log.notes || "");
    setIsSetoranModalOpen(true);
  };

  const handleSaveSetoran = async (e) => {
    e.preventDefault();
    if (!setMaterial.trim()) return;

    if (editingSetoranId) {
      const confirmed = await askConfirm({
        title: "Simpan Perubahan Setoran?",
        message: `Perbarui catatan setoran "${setMaterial.trim()}"?`,
        confirmText: "Ya, Simpan",
        variant: "edit",
      });
      if (!confirmed) return;

      try {
        await updateDoc(doc(db, "setoran_logs", editingSetoranId), {
          date: setDate,
          material: setMaterial.trim(),
          type: setType,
          mentor: setMentor.trim() || "Mandiri",
          grade: setGrade,
          notes: setNotes.trim(),
          updatedAt: Date.now(),
        });
        notifyEdit("Catatan setoran diperbarui!", "Setoran Diperbarui ✏️");
        setIsSetoranModalOpen(false);
        setEditingSetoranId(null);
      } catch (err) {
        console.error("Gagal memperbarui setoran:", err);
        notifyError("Gagal memperbarui catatan setoran.");
      }
      return;
    }

    const confirmed = await askConfirm({
      title: "Catat Setoran Hafalan?",
      message: `Simpan catatan setoran "${setMaterial.trim()}"?`,
      confirmText: "Ya, Catat Setoran",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "setoran_logs"), {
        date: setDate,
        material: setMaterial.trim(),
        type: setType,
        mentor: setMentor.trim() || "Mandiri",
        grade: setGrade,
        notes: setNotes.trim(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      notifySuccess(`Setoran "${setMaterial.trim()}" berhasil dicatat!`, "Setoran Tercatat 🎙️");
      setIsSetoranModalOpen(false);
    } catch (err) {
      console.error("Gagal mencatat setoran:", err);
      notifyError("Gagal menyimpan catatan setoran.");
    }
  };

  const handleDeleteSetoran = async (log) => {
    const confirmed = await askConfirm({
      title: "Hapus Catatan Setoran?",
      message: `Hapus riwayat setoran "${log.material}"?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "setoran_logs", log.id));
      notifyDelete("Catatan setoran telah dihapus.", "Setoran Dihapus 🗑️");
    } catch (err) {
      console.error("Gagal menghapus setoran:", err);
    }
  };

  const selectedDaySunnahList = useMemo(
    () => SUNNAH_LIST.filter((s) => Boolean(selectedDayLog.sunnah?.[s.key])),
    [selectedDayLog],
  );

  const selectedDayOnTimePct = useMemo(() => {
    if (selectedDayLog.isUzur) return 100;
    if (selectedCompletedCount === 0) return 0;
    const onTimeCount = PRAYER_LIST.filter((p) => {
      const entry = selectedDayLog.prayers?.[p.key];
      return Boolean(entry?.done) && (entry.quality || "tepat_waktu") === "tepat_waktu";
    }).length;
    return Math.round((onTimeCount / selectedCompletedCount) * 100);
  }, [selectedDayLog, selectedCompletedCount]);

  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();

  return (
    <div className="hub-view-container fade-in">
      {/* 1. HERO BANNER LIVE WAKTU SHOLAT */}
      <PrayerLiveHeroBanner
        timings={timings}
        prayerSettings={prayerSettings}
        isLoadingTimings={isLoadingTimings}
      />

      {/* 2. TOP KPI SUMMARY STRIP */}
      <div className="clay-stats-grid">
        <div
          className="clay-stat-card purple-theme interactive-clay"
          onClick={() => setActiveTab("sholat")}
        >
          <div className="clay-icon-box">🕌</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Sholat Hari Ini</span>
            <span className="clay-stat-value">
              {todayLog.isUzur ? "Udzur" : `${todayCompletedCount} / 5`}
            </span>
            <span className="clay-stat-sub">
              {todayLog.isUzur
                ? "Mode udzur syar'i aktif"
                : `Berikutnya: ${nextPrayerInfo.nextPrayer.label} (${nextPrayerInfo.nextPrayer.time})`}
            </span>
          </div>
        </div>

        <div
          className="clay-stat-card pink-theme interactive-clay"
          onClick={() => setActiveTab("sholat")}
        >
          <div className="clay-icon-box">✨</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Streak 5 Waktu</span>
            <span className="clay-stat-value">{prayerStreak} Hari</span>
            <span className="clay-stat-sub">
              {monthlyStats.fullDays} hari sempurna bulan ini
            </span>
          </div>
        </div>

        <div
          className="clay-stat-card green-theme interactive-clay"
          onClick={() => setActiveTab("hafalan")}
        >
          <div className="clay-icon-box">📖</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Hafalan Mutqin</span>
            <span className="clay-stat-value">
              {mutqinCount} / {hafalanItems.length}
            </span>
            <span className="clay-stat-sub">
              {setoranLogs.length} riwayat setoran tercatat
            </span>
          </div>
        </div>

        <div
          className="clay-stat-card yellow-theme interactive-clay"
          onClick={() => setActiveTab("hafalan")}
        >
          <div className="clay-icon-box">🔄</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Murojaah Hari Ini</span>
            <span className="clay-stat-value">
              {todayMurojaahCount} / {prayerSettings.dailyMurojaahTarget || 3}
            </span>
            <span className="clay-stat-sub">
              {todayMurojaahCount >= (prayerSettings.dailyMurojaahTarget || 3)
                ? "Target murojaah tercapai!"
                : "Yuk ulang hafalan hari ini"}
            </span>
          </div>
        </div>
      </div>

      {/* 3. NAVIGATION TABS */}
      <div className="academic-page-top-nav">
        <button
          type="button"
          className={`academic-nav-tab-btn ${activeTab === "sholat" ? "active" : ""}`}
          onClick={() => setActiveTab("sholat")}
        >
          <span className="academic-tab-icon">🕌</span>
          <span className="academic-tab-title">Reminder & Sholat 5 Waktu</span>
        </button>

        <button
          type="button"
          className={`academic-nav-tab-btn ${activeTab === "hafalan" ? "active" : ""}`}
          onClick={() => setActiveTab("hafalan")}
        >
          <span className="academic-tab-icon">📖</span>
          <span className="academic-tab-title">Murojaah & Setoran Hafalan</span>
        </button>
      </div>

      {/* =====================================================================
          TAB 1: SHOLAT 5 WAKTU & PENGINGAT HARIAN
          ===================================================================== */}
      {activeTab === "sholat" && (
        <>

          {/* SPLIT LAYOUT: KIRI CHECKLIST SHOLAT & SUNNAH, KANAN KALENDER BULANAN */}
          <div className="ibadah-split-grid">
            {/* KIRI: CHECKLIST SHOLAT 5 WAKTU */}
            <div className="clay-card-3d ibadah-main-card">
              <div className="ibadah-date-toolbar">
                <div className="full-calendar-nav ibadah-date-nav-pill">
                  <button
                    type="button"
                    className="cal-nav-btn"
                    onClick={() => handleShiftSelectedDate(-1)}
                    title="Hari Sebelumnya"
                  >
                    &lt;
                  </button>
                  <button
                    type="button"
                    className="todo-cal-today-btn ibadah-date-center-btn"
                    onClick={() => handleSelectDateKey(todayKey)}
                    title={
                      selectedDateKey === todayKey
                        ? "Hari Ini"
                        : "Klik untuk kembali ke Hari Ini"
                    }
                  >
                    {formatIndoDateShort(selectedDateKey)}
                  </button>
                  <button
                    type="button"
                    className="cal-nav-btn"
                    onClick={() => handleShiftSelectedDate(1)}
                    title="Hari Berikutnya"
                  >
                    &gt;
                  </button>
                </div>

                <button
                  type="button"
                  className={`ibadah-uzur-toggle-btn ${selectedDayLog.isUzur ? "active" : ""}`}
                  onClick={handleToggleUzurDay}
                  title="Tandai hari ini sedang haid/udzur syar'i agar streak tetap terjaga"
                >
                  {selectedDayLog.isUzur ? "🌸 Sedang Udzur (Aktif)" : "🌸 Tandai Udzur / Haid"}
                </button>
              </div>

              {isPeriodTodayHint && selectedDateKey === todayKey && !selectedDayLog.isUzur && (
                <div className="ibadah-period-hint-banner">
                  <span>
                    🩸 Cycle Tracker mendeteksi kamu sedang dalam periode haid hari ini.
                  </span>
                  <button
                    type="button"
                    className="clay-btn-secondary"
                    style={{ padding: "5px 12px", fontSize: "11px" }}
                    onClick={handleToggleUzurDay}
                  >
                    Aktifkan Mode Udzur
                  </button>
                </div>
              )}

              {/* PROGRESS BAR SHOLAT HARIAN */}
              <div className="todo-col-progress-box" style={{ marginBottom: "14px" }}>
                <div className="todo-col-progress-meta">
                  <span>
                    {selectedDayLog.isUzur
                      ? "Status: Udzur Syar'i (Istirahat & Dzikir)"
                      : `Progress Sholat Wajib (${selectedCompletedCount}/5)`}
                  </span>
                  <span className="todo-col-progress-percent">
                    {selectedDayLog.isUzur
                      ? "100%"
                      : `${Math.round((selectedCompletedCount / 5) * 100)}%`}
                  </span>
                </div>
                <div className="todo-col-progress-track">
                  <div
                    className="todo-col-progress-fill low"
                    style={{
                      width: selectedDayLog.isUzur
                        ? "100%"
                        : `${Math.round((selectedCompletedCount / 5) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* 5 KARTU WAKTU SHOLAT */}
              <div className="ibadah-prayers-list">
                {PRAYER_LIST.map((p) => {
                  const pTime = timings[p.key] || p.defaultTime;
                  const entry = selectedDayLog.prayers?.[p.key] || {};
                  const isDone = Boolean(entry.done);
                  const isToday = selectedDateKey === todayKey;
                  const prayerMins = parseTimeToMinutes(pTime);
                  const isCurrentWindow =
                    isToday && nextPrayerInfo.currentWindow?.key === p.key;
                  const isUpcoming = isToday && nowMinutes < prayerMins;

                  let statusText = "Belum Dicatat";
                  let statusClass = "pending";
                  if (selectedDayLog.isUzur) {
                    statusText = "Udzur Syar'i";
                    statusClass = "uzur";
                  } else if (isDone) {
                    statusText = "Sudah Sholat ✓";
                    statusClass = "done";
                  } else if (isCurrentWindow) {
                    statusText = "Waktunya Sholat 🔔";
                    statusClass = "now";
                  } else if (isUpcoming) {
                    statusText = "Menunggu Waktu";
                    statusClass = "waiting";
                  }

                  return (
                    <div
                      key={p.key}
                      className={`ibadah-prayer-row ${isDone ? "is-done" : ""} ${
                        isCurrentWindow && !isDone && !selectedDayLog.isUzur
                          ? "is-current"
                          : ""
                      } ${selectedDayLog.isUzur ? "is-uzur" : ""}`}
                      onClick={() => handleTogglePrayer(p.key)}
                    >
                      <div className="ibadah-prayer-main">
                        <input
                          type="checkbox"
                          className="clay-checkbox"
                          checked={isDone}
                          disabled={selectedDayLog.isUzur}
                          onChange={() => handleTogglePrayer(p.key)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div className="ibadah-prayer-icon">{p.icon}</div>
                        <div className="ibadah-prayer-info">
                          <div className="ibadah-prayer-title-row">
                            <span className="ibadah-prayer-name">{p.label}</span>
                            <span className="ibadah-prayer-rakaat">{p.rakaat}</span>
                          </div>
                          <span className="ibadah-prayer-time">
                            ⏰ Masuk pukul <strong>{pTime}</strong>
                            {entry.timeLogged && isDone && (
                              <> • Dicatat {entry.timeLogged}</>
                            )}
                          </span>
                        </div>
                        <span className={`ibadah-status-badge ${statusClass}`}>
                          {statusText}
                        </span>
                      </div>

                      {isDone && !selectedDayLog.isUzur && (
                        <div
                          className="ibadah-quality-pills"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {PRAYER_QUALITIES.map((q) => (
                            <button
                              key={q.value}
                              type="button"
                              className={`ibadah-quality-chip quality-${q.value} ${
                                (entry.quality || "tepat_waktu") === q.value
                                  ? "active"
                                  : ""
                              }`}
                              onClick={() => handleChangePrayerQuality(p.key, q.value)}
                            >
                              {q.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* KANAN: KALENDER KONSISTENSI BULANAN + RIWAYAT AMALAN SUNNAH */}
            <div className="clay-card-3d ibadah-cal-card">
              <div className="clay-card-header">
                <div>
                  <h3 className="clay-card-title">Riwayat Konsistensi</h3>
                </div>
              </div>

              <div className="todo-cal-mini-header">
                <button
                  type="button"
                  className="cal-nav-btn"
                  onClick={() =>
                    setCalMonthDate(
                      (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1),
                    )
                  }
                >
                  &lt;
                </button>
                <span className="todo-cal-mini-month">
                  {calMonthDate.toLocaleDateString("id-ID", {
                    month: "long",
                    year: "numeric",
                  })}
                </span>
                <button
                  type="button"
                  className="cal-nav-btn"
                  onClick={() =>
                    setCalMonthDate(
                      (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1),
                    )
                  }
                >
                  &gt;
                </button>
              </div>

              <div className="ibadah-cal-weekdays">
                {DAYS_SHORT.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>

              <div className="ibadah-cal-grid">
                {monthCalendarCells.map((cell) => {
                  let levelClass = "";
                  if (cell.isUzur) levelClass = "lvl-uzur";
                  else if (cell.completed === 5) levelClass = "lvl-full";
                  else if (cell.completed >= 3) levelClass = "lvl-mid";
                  else if (cell.completed >= 1) levelClass = "lvl-low";

                  const streakSegmentClass = !cell.isStreakMultiDay
                    ? ""
                    : cell.connLeft && cell.connRight
                      ? "ibadah-streak-mid"
                      : cell.connLeft
                        ? "ibadah-streak-end"
                        : cell.connRight
                          ? "ibadah-streak-start"
                          : "ibadah-streak-single";

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      className={`ibadah-cal-cell ${
                        !cell.isCurrentMonth ? "muted" : ""
                      } ${cell.isToday ? "is-today" : ""} ${
                        cell.dateKey === selectedDateKey ? "is-selected" : ""
                      } ${levelClass} ${
                        cell.isStreakMultiDay ? "is-ibadah-streak" : ""
                      } ${streakSegmentClass}`}
                      onClick={() => handleSelectDateKey(cell.dateKey)}
                      title={cell.title}
                    >
                      <span className="ibadah-cal-num">{cell.dayNum}</span>
                      <span className="ibadah-cal-dot-label">
                        {cell.isUzur
                          ? "🌸"
                          : cell.isStreakMultiDay
                            ? "🔥"
                            : cell.completed > 0
                              ? `${cell.completed}/5${cell.sunnahCount > 0 ? "✨" : ""}`
                              : cell.sunnahCount > 0
                                ? "✨"
                                : ""}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="ibadah-cal-legend">
                <span><i className="leg-dot full" /> 5/5 Lengkap</span>
                <span><i className="leg-dot mid" /> 3–4 Waktu</span>
                <span><i className="leg-dot low" /> 1–2 Waktu</span>
                <span><i className="leg-dot uzur" /> Udzur/Haid</span>
                <span>🔥 Streak (Tepat + Sunnah)</span>
              </div>

              <div className="ibadah-month-summary-box">
                <div
                  className="ibadah-ms-item"
                  title={`Sholat pada ${formatIndoDateShort(selectedDateKey)}`}
                >
                  <strong>
                    {selectedDayLog.isUzur ? "Udzur" : `${selectedCompletedCount}/5`}
                  </strong>
                  <span>Sholat</span>
                </div>
                <div
                  className="ibadah-ms-item"
                  title={`Persentase sholat tepat waktu pada ${formatIndoDateShort(selectedDateKey)}`}
                >
                  <strong>{selectedDayOnTimePct}%</strong>
                  <span>Tepat Waktu</span>
                </div>
                <div
                  className="ibadah-ms-item ibadah-ms-sunnah"
                  title={`Amalan sunnah pada ${formatIndoDateShort(selectedDateKey)} • Total bulan ini: ${monthlyStats.totalSunnahCount}`}
                >
                  <strong>{selectedDaySunnahList.length}</strong>
                  <span>Amalan Sunnah</span>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION SINGLE FULL-WIDTH: AMALAN SUNNAH & HARIAN */}
          <div className="clay-card-3d ibadah-sunnah-standalone-card">
            <div className="clay-card-header" style={{ marginBottom: "14px" }}>
              <div>
                <h3 className="clay-card-title">Amalan Sunnah & Harian</h3>
              </div>
              <span className="ibadah-sunnah-progress-pill">
                {selectedDaySunnahList.length}/{SUNNAH_LIST.length} Selesai
              </span>
            </div>

            <div className="ibadah-sunnah-standalone-grid">
              {SUNNAH_LIST.map((s) => {
                const checked = Boolean(selectedDayLog.sunnah?.[s.key]);
                return (
                  <button
                    key={s.key}
                    type="button"
                    className={`ibadah-sunnah-pill ${checked ? "active" : ""}`}
                    onClick={() => handleToggleSunnah(s.key)}
                  >
                    <span>{s.icon}</span>
                    <span>{s.label}</span>
                    <span className="sunnah-check-mark">{checked ? "✓" : "+"}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* =====================================================================
          TAB 2: MANAJEMEN MUROJAAH & SETORAN HAFALAN
          ===================================================================== */}
      {activeTab === "hafalan" && (
        <div className="ibadah-hafalan-layout">
          {/* KIRI: DAFTAR HAFALAN & MUROJAAH */}
          <div className="clay-card-3d ibadah-hafalan-card">
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Daftar Hafalan & Murojaah</h3>
              </div>
              <div className="ibadah-card-actions-wrap">
                <button
                  type="button"
                  className="clay-btn-primary"
                  onClick={openCreateHafalan}
                >
                  + Tambah Hafalan
                </button>
              </div>
            </div>

            {/* TARGET MUROJAAH HARIAN */}
            <div className="todo-col-progress-box" style={{ marginBottom: "16px" }}>
              <div className="todo-col-progress-meta">
                <span>
                  🎯 Target Murojaah Hari Ini: {todayMurojaahCount}x /{" "}
                  {prayerSettings.dailyMurojaahTarget || 3}x
                </span>
                <span className="todo-col-progress-percent">
                  {Math.min(
                    100,
                    Math.round(
                      (todayMurojaahCount / (prayerSettings.dailyMurojaahTarget || 3)) *
                        100,
                    ),
                  )}
                  %
                </span>
              </div>
              <div className="todo-col-progress-track">
                <div
                  className="todo-col-progress-fill low"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (todayMurojaahCount / (prayerSettings.dailyMurojaahTarget || 3)) *
                          100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* FILTER & CARI */}
            <div className="ibadah-hafalan-toolbar">
              <input
                type="text"
                className="clay-form-input"
                placeholder="Cari surah, juz, atau ayat..."
                value={hafalanSearch}
                onChange={(e) => setHafalanSearch(e.target.value)}
                style={{ flex: 1 }}
              />
              <div className="ibadah-hafalan-filter-wrap">
                <ClaySelect
                  value={hafalanFilterStatus}
                  onChange={(val) => setHafalanFilterStatus(val)}
                  options={[
                    { value: "all", label: "Semua Status" },
                    ...HAFALAN_STATUSES,
                  ]}
                />
              </div>
            </div>

            <div className="ibadah-hafalan-list">
              {filteredHafalan.length > 0 ? (
                filteredHafalan.map((item) => {
                  const reviewedToday = item.lastReviewedDate === todayKey;
                  return (
                    <div
                      key={item.id}
                      className={`ibadah-hafalan-item status-${item.status || "proses"}`}
                    >
                      <div className="ibadah-hafalan-top">
                        <div>
                          <div className="ibadah-hafalan-title-row">
                            <h4>{item.title}</h4>
                            <span className="queue-cat-badge">{item.juz}</span>
                            {item.ayatRange && (
                              <span className="ibadah-ayat-badge">{item.ayatRange}</span>
                            )}
                          </div>
                          <div className="ibadah-hafalan-meta">
                            <span className={`ibadah-haf-status-pill ${item.status}`}>
                              {STATUS_LABEL_MAP[item.status] || "Sedang Menghafal"}
                            </span>
                            <span>
                              🔄 {item.murojaahCount || 0}x Murojaah
                            </span>
                            <span>
                              {item.lastReviewedDate
                                ? `Terakhir: ${formatIndoDate(item.lastReviewedDate)}`
                                : "Belum pernah dimurojaah"}
                            </span>
                          </div>
                          {item.notes && (
                            <p className="ibadah-hafalan-notes">📝 {item.notes}</p>
                          )}
                        </div>

                        <div className="todo-row-actions">
                          <button
                            type="button"
                            className="hub-btn-icon-edit"
                            onClick={() => openEditHafalan(item)}
                            title="Edit target hafalan"
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className="hub-btn-icon-danger"
                            onClick={() => handleDeleteHafalan(item)}
                            title="Hapus hafalan"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>

                      <div className="ibadah-hafalan-actions">
                        <button
                          type="button"
                          className={`ibadah-murojaah-btn ${reviewedToday ? "done-today" : ""}`}
                          onClick={() => handleQuickMurojaah(item)}
                        >
                          {reviewedToday
                            ? "✓ Sudah Murojaah Hari Ini (+1)"
                            : "🔄 +1 Murojaah Hari Ini"}
                        </button>
                        <button
                          type="button"
                          className="clay-btn-secondary"
                          style={{ padding: "7px 12px", fontSize: "11.5px" }}
                          onClick={() =>
                            openCreateSetoran(
                              `${item.title} (${item.juz}${
                                item.ayatRange ? `, ${item.ayatRange}` : ""
                              })`,
                              "murojaah",
                            )
                          }
                        >
                          🎙️ Catat Setoran
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="todo-cal-queue-empty">
                  <span>📖</span>
                  <p>
                    Belum ada target hafalan di filter ini. Klik "+ Tambah Hafalan"
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* KANAN: RIWAYAT SETORAN HAFALAN */}
          <div className="clay-card-3d ibadah-setoran-card">
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Riwayat Setoran Hafalan</h3>
              </div>
              <button
                type="button"
                className="clay-btn-primary"
                onClick={() => openCreateSetoran("", "ziyadah")}
              >
                + Setoran Baru
              </button>
            </div>

            <div className="ibadah-setoran-list">
              {setoranLogs.length > 0 ? (
                setoranLogs.map((log) => (
                  <div key={log.id} className="ibadah-setoran-item">
                    <div className="ibadah-setoran-top">
                      <div>
                        <div className="ibadah-setoran-badges">
                          <span className={`ibadah-setoran-type ${log.type}`}>
                            {SETORAN_TYPE_LABEL[log.type] || "Murojaah"}
                          </span>
                          <span className={`ibadah-setoran-grade ${log.grade}`}>
                            {GRADE_LABEL_MAP[log.grade] || "Lancar"}
                          </span>
                        </div>
                        <h4 className="ibadah-setoran-material">{log.material}</h4>
                        <span className="ibadah-setoran-meta">
                          📅 {formatIndoDate(log.date)} • 👤 Pembimbing:{" "}
                          <strong>{log.mentor || "Mandiri"}</strong>
                        </span>
                        {log.notes && (
                          <p className="ibadah-hafalan-notes">💬 {log.notes}</p>
                        )}
                      </div>

                      <div className="todo-row-actions">
                        <button
                          type="button"
                          className="hub-btn-icon-edit"
                          onClick={() => openEditSetoran(log)}
                          title="Edit catatan setoran"
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className="hub-btn-icon-danger"
                          onClick={() => handleDeleteSetoran(log)}
                          title="Hapus setoran"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="todo-cal-queue-empty">
                  <span>🎙️</span>
                  <p>Belum ada riwayat setoran hafalan. Catat setoran pertamamu!</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 1: PENGATURAN JADWAL & PENGINGAT SHOLAT
          ===================================================================== */}
      {isSettingsOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsSettingsOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">⚙️</span>
                <div>
                  <h3 className="clay-card-title">Pengaturan Jadwal & Pengingat</h3>
                  <p className="clay-card-subtitle">
                    Atur kota, jam waktu sholat, notifikasi & target murojaah
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setIsSettingsOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveSettings}>
              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Kota Jadwal Sholat</label>
                  <ClaySelect
                    value={draftSettings.city}
                    onChange={(val) =>
                      setDraftSettings((prev) => ({ ...prev, city: val }))
                    }
                    options={INDONESIAN_CITIES.map((c) => ({ value: c, label: c }))}
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Target Murojaah / Hari</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    className="clay-form-input"
                    value={draftSettings.dailyMurojaahTarget || 3}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        dailyMurojaahTarget: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="clay-form-group">
                <label className="todo-edit-done-toggle">
                  <input
                    type="checkbox"
                    className="clay-checkbox"
                    checked={Boolean(draftSettings.useAutoSchedule)}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        useAutoSchedule: e.target.checked,
                      }))
                    }
                  />
                  <span>Sinkronkan jadwal sholat otomatis sesuai kota (Kemenag RI)</span>
                </label>
              </div>

              {!draftSettings.useAutoSchedule && (
                <div className="ibadah-manual-times-grid">
                  {PRAYER_LIST.map((p) => (
                    <div key={p.key} className="clay-form-group">
                      <label className="clay-form-label">{p.label}</label>
                      <input
                        type="time"
                        className="clay-form-input"
                        value={draftSettings.customTimings?.[p.key] || p.defaultTime}
                        onChange={(e) =>
                          setDraftSettings((prev) => ({
                            ...prev,
                            customTimings: {
                              ...prev.customTimings,
                              [p.key]: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="clay-form-group">
                <label className="todo-edit-done-toggle">
                  <input
                    type="checkbox"
                    className="clay-checkbox"
                    checked={Boolean(draftSettings.reminderEnabled)}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        reminderEnabled: e.target.checked,
                      }))
                    }
                  />
                  <span>Aktifkan pengingat otomatis saat masuk waktu sholat</span>
                </label>
              </div>

              <div className="clay-form-group">
                <label className="todo-edit-done-toggle">
                  <input
                    type="checkbox"
                    className="clay-checkbox"
                    checked={Boolean(draftSettings.soundEnabled)}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        soundEnabled: e.target.checked,
                      }))
                    }
                  />
                  <span>Putar suara azan saat waktu sholat tiba</span>
                </label>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsSettingsOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Simpan Pengaturan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: TAMBAH / EDIT TARGET HAFALAN
          ===================================================================== */}
      {isHafalanModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsHafalanModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">📖</span>
                <div>
                  <h3 className="clay-card-title">
                    {editingHafalanId ? "Edit Target Hafalan" : "Tambah Target Hafalan"}
                  </h3>
                  <p className="clay-card-subtitle">
                    Catat surah atau bagian juz untuk murojaah rutin
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setIsHafalanModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveHafalan}>
              <div className="clay-form-group">
                <label className="clay-form-label">Nama Surah / Materi Hafalan</label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="Contoh: QS. Al-Mulk / QS. An-Naba"
                  value={hafTitle}
                  onChange={(e) => setHafTitle(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Juz</label>
                  <input
                    type="text"
                    className="clay-form-input"
                    placeholder="Juz 30"
                    value={hafJuz}
                    onChange={(e) => setHafJuz(e.target.value)}
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Rentang Ayat / Halaman</label>
                  <input
                    type="text"
                    className="clay-form-input"
                    placeholder="Ayat 1–30 / Hal 582"
                    value={hafAyatRange}
                    onChange={(e) => setHafAyatRange(e.target.value)}
                  />
                </div>
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Status Hafalan</label>
                <ClaySelect
                  value={hafStatus}
                  onChange={(val) => setHafStatus(val)}
                  options={HAFALAN_STATUSES}
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Catatan Tajwid / Ayat Rawan Lupa</label>
                <textarea
                  className="clay-form-input"
                  rows={2}
                  placeholder="Misal: perhatikan ikhfa di ayat 14..."
                  value={hafNotes}
                  onChange={(e) => setHafNotes(e.target.value)}
                />
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsHafalanModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  {editingHafalanId ? "Simpan Perubahan" : "Simpan Target"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: TAMBAH / EDIT SETORAN HAFALAN
          ===================================================================== */}
      {isSetoranModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsSetoranModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">🎙️</span>
                <div>
                  <h3 className="clay-card-title">
                    {editingSetoranId ? "Edit Catatan Setoran" : "Catat Setoran Hafalan"}
                  </h3>
                  <p className="clay-card-subtitle">
                    Rekam hasil setoran ziyadah, murojaah, atau tasmi'
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setIsSetoranModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveSetoran}>
              <div className="clay-form-group">
                <label className="clay-form-label">Materi / Surah & Ayat yang Disetorkan</label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="Contoh: Al-Mulk Ayat 1–15"
                  value={setMaterial}
                  onChange={(e) => setSetMaterial(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Tanggal Setoran</label>
                  <input
                    type="date"
                    className="clay-form-input"
                    value={setDate}
                    onChange={(e) => setSetDate(e.target.value)}
                    required
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Jenis Setoran</label>
                  <ClaySelect
                    value={setType}
                    onChange={(val) => setSetType(val)}
                    options={SETORAN_TYPES}
                  />
                </div>
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Pembimbing / Penyetor</label>
                  <input
                    type="text"
                    className="clay-form-input"
                    placeholder="Ustadzah / Teman / Mandiri"
                    value={setMentor}
                    onChange={(e) => setSetMentor(e.target.value)}
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Predikat Kelancaran</label>
                  <ClaySelect
                    value={setGrade}
                    onChange={(val) => setSetGrade(val)}
                    options={SETORAN_GRADES}
                  />
                </div>
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Catatan Evaluasi / Tajwid</label>
                <textarea
                  className="clay-form-input"
                  rows={2}
                  placeholder="Catatan kesalahan ayat, makhraj, atau target setoran berikutnya..."
                  value={setNotes}
                  onChange={(e) => setSetNotes(e.target.value)}
                />
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsSetoranModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  {editingSetoranId ? "Simpan Perubahan" : "Catat Setoran"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
