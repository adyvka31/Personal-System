import { useState, useEffect, useMemo } from "react";
import { db } from "../firebase";
import { collection, onSnapshot, doc, updateDoc } from "firebase/firestore";
import {
  formatIndoDate,
  formatIndoDateCompact,
  formatIndoDateRangeCompact,
} from "../utils/dateFormatter";
import { getTodayDateKey } from "../utils/dateUtils";
import {
  PRAYER_LIST,
  DEFAULT_TIMINGS,
  getPrayerSettings,
  getCachedCityTimings,
  getNextPrayerInfo,
} from "../utils/prayerUtils";
import {
  PHASE_INFO,
  getCycleSettings,
  computeCycleAnalytics,
} from "../utils/cycleUtils";
import { askConfirm } from "../utils/confirmDialog";
import { notifyEdit } from "../utils/notification";
import { igniteStreakActivity } from "../utils/streakSystem";
import CelebrationBurst from "../components/CelebrationBurst";

const INDO_DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const DAILY_AFFIRMATIONS = [
  "Kesulitan belajar hari ini adalah jembatan menuju universitas impianmu besok.",
  "Konsistensi kecil setiap hari mengalahkan bakat yang malas. Kamu pasti bisa!",
  "Setiap soal dan praktikum yang kamu selesaikan membawamu lebih dekat ke masa depan gemilang.",
  "Fokus pada proses hari ini, masa depan cerahmu sudah menunggu di ujung jalan.",
  "Banggalah pada dirimu yang berani berjuang kembali demi impian terbaikmu.",
  "Jaga kehadiran dan prestasimu, kamu sedang membangun kompetensi seorang juara.",
];

// Helper format tanggal menjadi "YYYY-MM-DD"
const formatDateKey = (year, month, day) => {
  const mm = String(month + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
};

export default function DashboardPage({
  onNavigate,
  warRoomConfig = {
    targetUniv: "Universitas Indonesia",
    targetMajor: "Teknik Elektro",
    examDate: "2027-05-15",
    targetScore: 750,
  },
  setWarRoomConfig,
  deepWorkMinutes = 0,
}) {
  // State Real-Time Firestore
  const [dashboardTodos, setDashboardTodos] = useState([]);
  const [finances, setFinances] = useState([]);
  const [schedulesList, setSchedulesList] = useState([]);
  const [activeDocInfo, setActiveDocInfo] = useState(null);
  const [tryoutsList, setTryoutsList] = useState([]);
  const [todayPrayerLog, setTodayPrayerLog] = useState(null);
  const [hafalanItems, setHafalanItems] = useState([]);
  const [cyclePeriods, setCyclePeriods] = useState([]);
  const [cycleDailyLogsMap, setCycleDailyLogsMap] = useState({});
  const [celebrationCount, setCelebrationCount] = useState(0);

  // State Tab Riwayat (Dokumen LabWrite vs Try Out)
  const [recentTab, setRecentTab] = useState("tryout");

  // State Navigasi Kalender Mini
  const [currentViewDate, setCurrentViewDate] = useState(new Date());

  // State Edit War Room Target Modal
  const [isEditWarRoomOpen, setIsEditWarRoomOpen] = useState(false);
  const [editUniv, setEditUniv] = useState(warRoomConfig.targetUniv || "");
  const [editMajor, setEditMajor] = useState(warRoomConfig.targetMajor || "");
  const [editExamDate, setEditExamDate] = useState(warRoomConfig.examDate || "2027-05-15");
  const [editTargetScore, setEditTargetScore] = useState(warRoomConfig.targetScore || 750);

  // 1. SINKRONISASI REALTIME TODOS
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "todos"), (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setDashboardTodos(list);
    });
    return () => unsub();
  }, []);

  // 2. SINKRONISASI REALTIME FINANCES
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "finances"), (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setFinances(list);
    });
    return () => unsub();
  }, []);

  // 3. SINKRONISASI REALTIME JADWAL KULIAH / SESI BELAJAR (SCHEDULES)
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "schedules"), (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setSchedulesList(list);
    });
    return () => unsub();
  }, []);

  // 4. SINKRONISASI REALTIME TRYOUTS
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "tryouts"),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setTryoutsList(list);
      },
      () => {},
    );
    return () => unsub();
  }, []);

  // 7. SINKRONISASI DOKUMEN AKTIF LABWRITE
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "labwrite_docs", "active_document"),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const totalPages = (data.pagesLayout || []).reduce(
            (acc, r) => acc + (r.pages?.length || 0),
            0,
          );
          setActiveDocInfo({
            paperKey: data.paperKey || "A4",
            pages: totalPages || 1,
            updatedAt: data.updatedAt
              ? new Date(data.updatedAt).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : "Hari ini",
          });
        } else {
          setActiveDocInfo(null);
        }
      },
    );
    return () => unsub();
  }, []);

  // 8. SINKRONISASI RINGKASAN IBADAH, HAFALAN & PELACAK SIKLUS
  const todayKey = getTodayDateKey();
  useEffect(() => {
    const unsubPrayer = onSnapshot(
      doc(db, "prayer_logs", todayKey),
      (snap) => {
        setTodayPrayerLog(snap.exists() ? snap.data() : null);
      },
      () => {},
    );
    const unsubHafalan = onSnapshot(
      collection(db, "hafalan_items"),
      (snap) => {
        setHafalanItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {},
    );
    const unsubCyclePeriods = onSnapshot(
      collection(db, "cycle_periods"),
      (snap) => {
        setCyclePeriods(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {},
    );
    const unsubCycleDaily = onSnapshot(
      collection(db, "cycle_daily_logs"),
      (snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = { id: d.id, ...d.data() };
        });
        setCycleDailyLogsMap(map);
      },
      () => {},
    );
    return () => {
      unsubPrayer();
      unsubHafalan();
      unsubCyclePeriods();
      unsubCycleDaily();
    };
  }, [todayKey]);

  // Toggle To-Do Langsung Sinkron ke Firestore + Nyalakan Streak
  const toggleTodo = async (id, currentDone) => {
    const nextDone = !currentDone;
    const targetTodo = dashboardTodos.find((t) => t.id === id);
    try {
      await updateDoc(doc(db, "todos", id), {
        done: nextDone,
      });
      if (nextDone) {
        await igniteStreakActivity({
          source: "todo",
          label: targetTodo?.title || "Tugas To-Do selesai",
        });
      }
    } catch (err) {
      console.error("Gagal memperbarui status to-do di dashboard:", err);
    }
  };

  // Kalkulasi Keuangan Dinamis (Reset Tiap Awal Bulan)
  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const monthlyRecords = finances.filter((rec) =>
    rec.date ? rec.date.startsWith(currentYearMonth) : false,
  );

  const incomeTotal = monthlyRecords
    .filter((r) => r.type === "income")
    .reduce((a, c) => a + Number(c.amount || 0), 0);

  const expenseTotal = monthlyRecords
    .filter((r) => r.type === "expense")
    .reduce((a, c) => a + Number(c.amount || 0), 0);

  // Saldo Kantong Utama (Akumulasi Seluruh Waktu)
  const netBalance = finances.reduce((acc, c) => {
    return c.type === "income"
      ? acc + Number(c.amount || 0)
      : acc - Number(c.amount || 0);
  }, 0);

  const monthlyNetFlow = incomeTotal - expenseTotal;

  // HITUNG HARI MENUJU D-DAY UJIAN (WAR ROOM)
  const calculateDDay = (targetDate) => {
    if (!targetDate) return 0;
    const target = new Date(targetDate + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = target.getTime() - today.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };
  const dDayCount = calculateDDay(warRoomConfig.examDate);

  // KUOTASI AFIRMASI HARIAN DINAMIS
  const todayDayIndex = now.getDate() % DAILY_AFFIRMATIONS.length;
  const dailyAffirmation = DAILY_AFFIRMATIONS[todayDayIndex];

  // METRIK TRY OUT
  const latestTryout = tryoutsList[0] || null;
  const bestTryoutScore = tryoutsList.reduce(
    (max, t) => Math.max(max, Number(t.averageScore || t.totalScore || 0)),
    0,
  );

  // Handle Ubah Target War Room
  const handleSaveWarRoom = async (e) => {
    e.preventDefault();
    const confirmed = await askConfirm({
      title: "Perbarui Target War Room?",
      message: `Simpan target ${editUniv.trim() || "Universitas Impian"} (${editMajor.trim() || "Program Studi Pilihan"})?`,
      confirmText: "Ya, Simpan Target",
      variant: "edit",
    });
    if (!confirmed) return;

    if (setWarRoomConfig) {
      setWarRoomConfig({
        targetUniv: editUniv.trim() || "Universitas Impian",
        targetMajor: editMajor.trim() || "Program Studi Pilihan",
        examDate: editExamDate,
        targetScore: Number(editTargetScore) || 750,
      });
    }
    setIsEditWarRoomOpen(false);
    notifyEdit("Target War Room & skor impian berhasil diperbarui!", "Target Diperbarui ✏️");
  };

  // Kalkulasi To-Do Selesai
  const completedTasksCount = dashboardTodos.filter((t) => t.done).length;

  // Ringkasan Ibadah & Hafalan
  const prayerSummary = useMemo(() => {
    const settings = getPrayerSettings();
    const activeTimings = settings.useAutoSchedule
      ? getCachedCityTimings(settings.city, todayKey) || settings.customTimings || DEFAULT_TIMINGS
      : settings.customTimings || DEFAULT_TIMINGS;
    const nextInfo = getNextPrayerInfo(activeTimings, new Date());
    const prayersObj = todayPrayerLog?.prayers || {};
    const doneCount = PRAYER_LIST.filter((p) => Boolean(prayersObj[p.key]?.done)).length;
    const mutqinCount = hafalanItems.filter((h) => h.status === "mutqin").length;
    const todayMurojaahCount = hafalanItems.filter(
      (h) => h.lastReviewedDate === todayKey,
    ).length;
    return {
      nextPrayer: nextInfo.nextPrayer,
      doneCount,
      prayersObj,
      totalHafalan: hafalanItems.length,
      mutqinCount,
      todayMurojaahCount,
    };
  }, [todayPrayerLog, hafalanItems, todayKey]);

  // Ringkasan Pelacak Haid & Siklus
  const cycleSummary = useMemo(() => {
    const analytics = computeCycleAnalytics(
      cyclePeriods,
      getCycleSettings(),
      cycleDailyLogsMap,
    );
    const phaseInfo = PHASE_INFO[analytics.currentPhaseKey] || PHASE_INFO.follicular;
    return { analytics, phaseInfo };
  }, [cyclePeriods, cycleDailyLogsMap]);

  // Logika Kalender Mini
  const viewYear = currentViewDate.getFullYear();
  const viewMonth = currentViewDate.getMonth();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayWeekIndex = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;

  const currentMonthYearText = currentViewDate.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const handlePrevMonth = () => {
    setCurrentViewDate(new Date(viewYear, viewMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentViewDate(new Date(viewYear, viewMonth + 1, 1));
  };

  return (
    <div className="hub-view-container fade-in">
      {/* =========================================================================
          🎯 1. HERO BANNER: TARGET KAMPUS IMPIAN & D-DAY COUNTDOWN WAR ROOM
          ========================================================================= */}
      <div className="war-room-banner interactive-clay">
        <div className="war-room-left">
          <div className="war-room-badge-row">
            <span className="war-room-mode-pill">🎯 TARGET KAMPUS & WAR ROOM</span>
            <button
              type="button"
              className="war-room-edit-btn"
              onClick={() => {
                setEditUniv(warRoomConfig.targetUniv);
                setEditMajor(warRoomConfig.targetMajor);
                setEditExamDate(warRoomConfig.examDate);
                setEditTargetScore(warRoomConfig.targetScore);
                setIsEditWarRoomOpen(true);
              }}
              title="Sesuaikan Target Kampus & Tanggal Ujian"
            >
              ✏️ Edit Target
            </button>
          </div>
          <h2 className="war-room-target-title">
            {warRoomConfig.targetUniv}
            <span className="war-room-target-sub"> — {warRoomConfig.targetMajor}</span>
          </h2>
          <p className="war-room-affirmation">
            ✨ <em>"{dailyAffirmation}"</em>
          </p>
        </div>

        <div className="war-room-right">
          <div className="war-countdown-box">
            <span className="countdown-prefix">HITUNG MUNDUR</span>
            <div className="countdown-number-row">
              <span className="countdown-h">H-</span>
              <span className="countdown-val">{dDayCount > 0 ? dDayCount : 0}</span>
            </div>
            <span className="countdown-label">Hari Menuju UTBK / Ujian</span>
          </div>

          <div className="war-score-target-box">
            <span className="target-score-label">Target Skor UTBK</span>
            <span className="target-score-val">{warRoomConfig.targetScore || 750}</span>
            <span className="target-score-sub">
              {latestTryout ? `TO Terakhir: ${latestTryout.averageScore || 0} pts` : "Belum ada data TO"}
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          1. KARTU STATISTIK ATAS (KOMPREHENSIF)
          ========================================================================= */}
      <div className="clay-stats-grid">
        <div className="clay-stat-card purple-theme interactive-clay" onClick={() => onNavigate("todolist")}>
          <div className="clay-icon-box">⏱️</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Deep Work Hari Ini</span>
            <span className="clay-stat-value">{(deepWorkMinutes / 60).toFixed(1)} Jam</span>
            <span className="clay-stat-sub">
              {deepWorkMinutes > 0 ? "Fokus murni tercatat" : "Mulai sesi Pomodoro"}
            </span>
          </div>
        </div>

        <div className="clay-stat-card pink-theme interactive-clay" onClick={() => onNavigate("akademik")}>
          <div className="clay-icon-box">📈</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Try Out Terakhir</span>
            <span className="clay-stat-value">
              {latestTryout ? `${latestTryout.averageScore || 0} pts` : "Belum Ada"}
            </span>
            <span className="clay-stat-sub">
              {bestTryoutScore > 0 ? `Tertinggi: ${bestTryoutScore} pts` : "Input skor di Tracker TO"}
            </span>
          </div>
        </div>

        <div className="clay-stat-card green-theme interactive-clay" onClick={() => onNavigate("todolist")}>
          <div className="clay-icon-box">📚</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Tugas & Soal Selesai</span>
            <span className="clay-stat-value">{completedTasksCount}</span>
            <span className="clay-stat-sub">
              dari {dashboardTodos.length} tugas aktif
            </span>
          </div>
        </div>

        <div className="clay-stat-card yellow-theme interactive-clay" onClick={() => onNavigate("finance")}>
          <div className="clay-icon-box">💰</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Kantong Utama</span>
            <span className="clay-stat-value">Rp {netBalance.toLocaleString("id-ID")}</span>
            <span className="clay-stat-sub">Total saldo aktif saat ini</span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. LAYOUT KOLOM (2x2 GRID)
          ========================================================================= */}
      <div className="dashboard-columns-layout">
        {/* ================= KOLOM KIRI ================= */}
        <div className="dashboard-col">
          {/* SECTION 1: KANTONG UTAMA & ARUS KAS */}
          <div className="clay-card-3d">
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Kantong Utama & Arus Kas</h3>
              </div>
              <button
                className="clay-link-action"
                onClick={() => onNavigate("finance")}
              >
                Kelola Keuangan
              </button>
            </div>

            {/* WIDGET KANTONG UTAMA */}
            <div className="main-wallet-dashboard-widget">
              <div className="main-wallet-header">
                <span className="main-wallet-icon">💰</span>
                <div className="main-wallet-meta">
                  <span className="main-wallet-title">Saldo Kantong Utama</span>
                  <span className="main-wallet-amount">
                    Rp {netBalance.toLocaleString("id-ID")}
                  </span>
                </div>
                <span
                  className={`main-wallet-badge ${
                    netBalance >= 0 ? "wallet-positive" : "wallet-negative"
                  }`}
                >
                  {netBalance >= 0 ? "Saldo Aktif" : "Defisit"}
                </span>
              </div>
              <p className="main-wallet-note">
                💡 Arus kas bulan ini:{" "}
                <strong>
                  {monthlyNetFlow >= 0 ? "+" : "-"}Rp{" "}
                  {Math.abs(monthlyNetFlow).toLocaleString("id-ID")}
                </strong>{" "}
                dari akumulasi seluruh transaksi.
              </p>
            </div>

            <div className="finance-summary-box">
              <div className="fin-box-item income">
                <span className="fin-label">Pemasukan (Bulan Ini)</span>
                <span className="fin-amount">
                  +Rp {incomeTotal.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="fin-box-item expense">
                <span className="fin-label">Pengeluaran (Bulan Ini)</span>
                <span className="fin-amount">
                  -Rp {expenseTotal.toLocaleString("id-ID")}
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 3: TO DO LIST & TARGET TUGAS */}
          <div className="clay-card-3d bottom-aligned-card">
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Target Soal & Tugas Hari Ini</h3>
              </div>
              <button
                className="clay-link-action"
                onClick={() => onNavigate("todolist")}
              >
                + Tambah
              </button>
            </div>
            <div className="clay-todo-scroll-box">
              {dashboardTodos.length > 0 ? (
                dashboardTodos.map((t) => (
                  <div
                    key={t.id}
                    className={`clay-todo-row ${t.done ? "completed-row" : ""}`}
                    onClick={() => toggleTodo(t.id, t.done)}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(t.done)}
                      onChange={() => toggleTodo(t.id, t.done)}
                      onClick={(e) => e.stopPropagation()}
                      className="clay-checkbox"
                    />
                    <div className="todo-text-group">
                      <span
                        className={`clay-todo-text ${t.done ? "done" : ""}`}
                      >
                        {t.title}
                      </span>
                      <span className="todo-deadline">⏳ {t.deadline}</span>
                    </div>
                    <span className={`priority-tag ${t.priority}`}>
                      {t.priority?.toUpperCase()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="empty-state-text">
                  Belum ada tugas aktif. Buat target baru di menu To Do List!
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ================= KOLOM KANAN ================= */}
        <div className="dashboard-col">
          {/* SECTION 2: KALENDER MINI NYATA DENGAN TITIK JADWAL */}
          <div className="clay-card-3d calendar-section-card">
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Kalender Agenda & Kelas</h3>
              </div>
              <button
                className="clay-link-action"
                onClick={() => onNavigate("jadwal")}
              >
                Lihat Jadwal Lengkap
              </button>
            </div>

            <div className="clay-calendar-box">
              {/* Header Bulan & Tombol Navigasi */}
              <div className="calendar-month-header">
                <button
                  type="button"
                  className="cal-nav-btn"
                  onClick={handlePrevMonth}
                  title="Bulan Sebelumnya"
                >
                  &lt;
                </button>
                <strong>{currentMonthYearText}</strong>
                <button
                  type="button"
                  className="cal-nav-btn"
                  onClick={handleNextMonth}
                  title="Bulan Selanjutnya"
                >
                  &gt;
                </button>
              </div>

              {/* Grid Hari & Tanggal */}
              <div className="calendar-grid-days">
                <span className="cal-day-name">Sen</span>
                <span className="cal-day-name">Sel</span>
                <span className="cal-day-name">Rab</span>
                <span className="cal-day-name">Kam</span>
                <span className="cal-day-name">Jum</span>
                <span className="cal-day-name">Sab</span>
                <span className="cal-day-name sunday">Min</span>

                {/* Offset Hari Pertama */}
                {Array.from({ length: firstDayWeekIndex }).map((_, padIdx) => (
                  <span
                    key={`pad-${padIdx}`}
                    className="cal-date empty-pad"
                    style={{ visibility: "hidden" }}
                  />
                ))}

                {/* Tanggal Riil Bulan Ini */}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNumber = i + 1;
                  const thisDate = new Date(viewYear, viewMonth, dayNumber);
                  const dayOfWeek = thisDate.getDay();
                  const isSunday = dayOfWeek === 0;

                  // Cek apakah tanggal hari ini
                  const isToday =
                    viewYear === now.getFullYear() &&
                    viewMonth === now.getMonth() &&
                    dayNumber === now.getDate();

                  const thisDateKey = formatDateKey(
                    viewYear,
                    viewMonth,
                    dayNumber,
                  );
                  const thisDayName = INDO_DAY_NAMES[dayOfWeek];

                  // Deteksi apakah ada jadwal kuliah / TO di tanggal/hari ini
                  const hasSchedule = schedulesList.some((s) => {
                    if (s.date) return s.date === thisDateKey;
                    return s.day?.toLowerCase() === thisDayName.toLowerCase();
                  });

                  return (
                    <span
                      key={dayNumber}
                      className={`cal-date ${isSunday ? "sunday" : ""} ${
                        isToday ? "selected" : ""
                      }`}
                      onClick={() => onNavigate("jadwal")}
                      title={`${dayNumber} ${currentViewDate.toLocaleDateString(
                        "id-ID",
                        { month: "long" },
                      )}: ${hasSchedule ? "Ada agenda kegiatan" : "Tidak ada agenda"}`}
                    >
                      {dayNumber}
                      {hasSchedule && <span className="cal-mini-event-dot" />}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* SECTION 4: RIWAYAT TRY OUT & DOKUMEN LAPORAN */}
          <div className="clay-card-3d bottom-aligned-card">
            <div className="clay-card-header">
              <div className="pomodoro-mode-switch-group dashboard-tab-switch-group">
                <button
                  type="button"
                  className={`pomodoro-mode-btn ${recentTab === "tryout" ? "active" : ""}`}
                  onClick={() => setRecentTab("tryout")}
                >
                  🎯 Riwayat Try Out ({tryoutsList.length})
                </button>
                <button
                  type="button"
                  className={`pomodoro-mode-btn ${recentTab === "doc" ? "active" : ""}`}
                  onClick={() => setRecentTab("doc")}
                >
                  📑 Dokumen Laporan
                </button>
              </div>
              <button
                className="clay-link-action"
                onClick={() => onNavigate(recentTab === "tryout" ? "akademik" : "laporan")}
              >
                {recentTab === "tryout" ? "Buka Try Out" : "Buka Dokumen"}
              </button>
            </div>

            <div className="clay-doc-scroll-box">
              {recentTab === "tryout" ? (
                tryoutsList.length > 0 ? (
                  tryoutsList.slice(0, 3).map((to) => (
                    <div key={to.id} className="clay-doc-item">
                      <div className="doc-icon-badge">🎯</div>
                      <div className="doc-info">
                        <span className="doc-name">{to.title}</span>
                        <span className="doc-meta">
                          {formatIndoDate(to.date)} • Skor Rata-rata: <strong>{to.averageScore || 0} pts</strong>
                        </span>
                      </div>
                      <span className={`doc-status-pill ${(to.averageScore || 0) >= (warRoomConfig.targetScore || 700) ? "aktif" : "revisi"}`}>
                        {(to.averageScore || 0) >= (warRoomConfig.targetScore || 700) ? "Target Lolos" : "Butuh Drill"}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="empty-state-text">
                    Belum ada riwayat Try Out. Rekam skor di menu Akademik!
                  </p>
                )
              ) : activeDocInfo ? (
                <div className="clay-doc-item">
                  <div className="doc-icon-badge">📑</div>
                  <div className="doc-info">
                    <span className="doc-name">
                      Laporan Praktikum Aktif ({activeDocInfo.paperKey})
                    </span>
                    <span className="doc-meta">
                      {activeDocInfo.updatedAt} • {activeDocInfo.pages} Halaman
                    </span>
                  </div>
                  <span className="doc-status-pill aktif">Aktif</span>
                </div>
              ) : (
                <p className="empty-state-text">
                  Belum ada dokumen laporan yang dibuat di LabWrite.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2B. RINGKASAN IBADAH & PELACAK SIKLUS (2 KOLOM SEJAJAR)
          ========================================================================= */}
      <div className="dashboard-columns-layout">
        {/* KIRI: RINGKASAN IBADAH & HAFALAN */}
        <div className="clay-card-3d dashboard-half-card">
          <div className="clay-card-header">
            <div>
              <h3 className="clay-card-title">Ringkasan Ibadah & Hafalan</h3>
            </div>
            <button
              type="button"
              className="clay-link-action"
              onClick={() => onNavigate("ibadah")}
            >
              Buka Ibadah
            </button>
          </div>

          <div className="main-wallet-dashboard-widget">
            <div className="main-wallet-header">
              <span className="main-wallet-icon">🕌</span>
              <div className="main-wallet-meta">
                <span className="main-wallet-title">Sholat Wajib Hari Ini</span>
                <span className="main-wallet-amount">
                  {cycleSummary.analytics.isOnPeriodToday
                    ? "Mode Udzur / Haid"
                    : `${prayerSummary.doneCount} / 5 Selesai`}
                </span>
              </div>
              <span className="main-wallet-badge wallet-positive">
                {prayerSummary.nextPrayer.icon} {prayerSummary.nextPrayer.label} •{" "}
                {prayerSummary.nextPrayer.time}
              </span>
            </div>
            <div className="dashboard-prayer-pills-row">
              {PRAYER_LIST.map((p) => {
                const isDone = Boolean(prayerSummary.prayersObj[p.key]?.done);
                return (
                  <span
                    key={p.key}
                    className={`dashboard-prayer-pill ${isDone ? "done" : ""}`}
                  >
                    {isDone ? "✓" : "•"} {p.label}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="finance-summary-box">
            <div className="fin-box-item income">
              <span className="fin-label">Daftar Hafalan</span>
              <span className="fin-amount">
                {prayerSummary.totalHafalan} Surah ({prayerSummary.mutqinCount} Mutqin)
              </span>
            </div>
            <div className="fin-box-item purple">
              <span className="fin-label">Murojaah Hari Ini</span>
              <span className="fin-amount">{prayerSummary.todayMurojaahCount}x</span>
            </div>
          </div>
        </div>

        {/* KANAN: RINGKASAN SIKLUS & KESEHATAN */}
        <div className="clay-card-3d dashboard-half-card">
          <div className="clay-card-header">
            <div>
              <h3 className="clay-card-title">Ringkasan Siklus & Kesehatan</h3>
            </div>
            <button
              type="button"
              className="clay-link-action"
              onClick={() => onNavigate("cycle")}
            >
              Buka Siklus
            </button>
          </div>

          <div className="main-wallet-dashboard-widget">
            <div className="main-wallet-header">
              <span className="main-wallet-icon">
                {cycleSummary.analytics.isOnPeriodToday ? "🩸" : "🌸"}
              </span>
              <div className="main-wallet-meta">
                <span className="main-wallet-title">Status Siklus Saat Ini</span>
                <span className="main-wallet-amount">
                  {cycleSummary.analytics.cycleDay
                    ? `Hari ke-${cycleSummary.analytics.cycleDay}`
                    : "Belum Ada Data"}
                </span>
              </div>
              <span
                className={`cycle-phase-pill ${cycleSummary.phaseInfo.colorClass}`}
              >
                {cycleSummary.phaseInfo.badge}
              </span>
            </div>
            <p className="main-wallet-note">
              💡 Rata-rata siklus{" "}
              <strong>{cycleSummary.analytics.avgCycleLength} hari</strong> • Durasi haid{" "}
              <strong>{cycleSummary.analytics.avgPeriodLength} hari</strong> (
              {cycleSummary.analytics.regularity})
            </p>
          </div>

          <div className="finance-summary-box">
            <div className="fin-box-item expense">
              <span className="fin-label">Prediksi Haid Berikut</span>
              <span className="fin-amount">
                {cycleSummary.analytics.nextPeriodStart
                  ? formatIndoDateCompact(cycleSummary.analytics.nextPeriodStart)
                  : "Belum Ada"}
              </span>
              {cycleSummary.analytics.nextPeriodEarliest &&
                cycleSummary.analytics.nextPeriodLatest && (
                  <span className="dashboard-sub-hint">
                    Rentang:{" "}
                    {formatIndoDateRangeCompact(
                      cycleSummary.analytics.nextPeriodEarliest,
                      cycleSummary.analytics.nextPeriodLatest,
                    )}
                  </span>
                )}
            </div>
            <div className="fin-box-item income">
              <span className="fin-label">Perkiraan Ovulasi</span>
              <span className="fin-amount">
                {cycleSummary.analytics.ovulationDate
                  ? formatIndoDateCompact(cycleSummary.analytics.ovulationDate)
                  : "Menunggu Data"}
              </span>
              {cycleSummary.analytics.fertileStart &&
                cycleSummary.analytics.fertileEnd && (
                  <span className="dashboard-sub-hint">
                    Subur:{" "}
                    {formatIndoDateRangeCompact(
                      cycleSummary.analytics.fertileStart,
                      cycleSummary.analytics.fertileEnd,
                    )}
                  </span>
                )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. SECTION APRESIASI HANGAT
          ========================================================================= */}
      <div className="clay-appreciation-banner">
        <div className="appreciation-content">
          <span className="appreciation-icon">💖</span>
          <div className="appreciation-text">
            <h4 className="appreciation-title">You Always Do Ur Best Bebe</h4>
            <p className="appreciation-desc">
              Semangat dan rajin terus yaa setiap hari nyaa hehe. Cita-cita dan kampus impianmu sudah siap menyambut orang sehebat kamu sayang!
            </p>
          </div>
        </div>
        <button
          type="button"
          className="appreciation-badge"
          onClick={() => setCelebrationCount((prev) => prev + 1)}
          title="Klik untuk merayakan pencapaianmu hari ini! 🎉"
        >
          ✨ You&apos;re Doing Great
        </button>
      </div>

      {/* EFEK PERAYAAN MERIAH */}
      <CelebrationBurst triggerCount={celebrationCount} />

      {/* =========================================================================
          MODAL EDIT TARGET WAR ROOM
          ========================================================================= */}
      {isEditWarRoomOpen && (
        <div className="clay-modal-overlay" onClick={() => setIsEditWarRoomOpen(false)}>
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">🎯</span>
                <div>
                  <h3 className="clay-card-title">Sesuaikan Target War Room</h3>
                  <p className="clay-card-subtitle">
                    Tentukan kampus tujuan, prodi, dan tanggal ujianmu
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setIsEditWarRoomOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveWarRoom}>
              <div className="clay-form-group">
                <label className="clay-form-label">Universitas Impian</label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="Misal: Universitas Indonesia / ITB / UGM"
                  value={editUniv}
                  onChange={(e) => setEditUniv(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Program Studi Pilihan</label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="Misal: Teknik Elektro / Kedokteran / Ilmu Komputer"
                  value={editMajor}
                  onChange={(e) => setEditMajor(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Tanggal UTBK / Ujian</label>
                  <input
                    type="date"
                    className="clay-form-input"
                    value={editExamDate}
                    onChange={(e) => setEditExamDate(e.target.value)}
                    required
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Target Skor UTBK</label>
                  <input
                    type="number"
                    className="clay-form-input"
                    placeholder="750"
                    value={editTargetScore}
                    onChange={(e) => setEditTargetScore(e.target.value)}
                    min="300"
                    max="1000"
                    required
                  />
                </div>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsEditWarRoomOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Simpan Target 🚀
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
