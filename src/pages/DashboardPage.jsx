import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { formatIndoDate } from "../utils/dateFormatter";
import { askConfirm } from "../utils/confirmDialog";
import { notifyEdit } from "../utils/notification";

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
  const [savingsCount, setSavingsCount] = useState(0);
  const [notesCount, setNotesCount] = useState(0);
  const [activeDocInfo, setActiveDocInfo] = useState(null);
  const [tryoutsList, setTryoutsList] = useState([]);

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

  // 4. SINKRONISASI REALTIME TARGET TABUNGAN (SAVINGS)
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "savings"), (snapshot) => {
      setSavingsCount(snapshot.docs.length);
    });
    return () => unsub();
  }, []);

  // 5. SINKRONISASI REALTIME CATATAN STICKY NOTES
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "stickyNotes"), (snapshot) => {
      setNotesCount(snapshot.docs.length);
    });
    return () => unsub();
  }, []);

  // 6. SINKRONISASI REALTIME TRYOUTS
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

  // Toggle To-Do Langsung Sinkron ke Firestore
  const toggleTodo = async (id, currentDone) => {
    try {
      await updateDoc(doc(db, "todos", id), {
        done: !currentDone,
      });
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

  // BUDGET HARIAN AMAN / "SAFE-TO-SPEND TODAY" (ANTI TANGGAL TUA)
  const daysInCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemainingInMonth = Math.max(1, daysInCurrentMonth - now.getDate() + 1);
  const safeToSpendToday = Math.max(0, Math.round(netBalance / daysRemainingInMonth));

  let safeSpendStatus = {
    label: "Aman Terkendali",
    badgeClass: "safe-green",
    note: `${daysRemainingInMonth} hari tersisa bulan ini`,
  };
  if (safeToSpendToday < 25000) {
    safeSpendStatus = {
      label: "Waspada / Hemat",
      badgeClass: "safe-red",
    };
  } else if (safeToSpendToday < 60000) {
    safeSpendStatus = {
      label: "Cukup / Seimbang",
      badgeClass: "safe-yellow",
      note: "Cukup untuk kebutuhan harian",
    };
  }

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

  // METRIK KEHADIRAN (MAHASISWA)
  const attendanceMetrics = (() => {
    if (!schedulesList.length) return { avg: 100, safeCount: 0, dangerCount: 0 };
    let totalHadir = 0;
    let totalPertemuan = 0;
    let danger = 0;
    schedulesList.forEach((s) => {
      const hadir = Number(s.hadir || 0);
      const izin = Number(s.izin || 0);
      const alpha = Number(s.alpha || 0);
      const total = hadir + izin + alpha;
      if (total > 0) {
        totalHadir += hadir;
        totalPertemuan += total;
        const pct = (hadir / total) * 100;
        if (pct < 75) danger++;
      }
    });
    const avg = totalPertemuan > 0 ? Math.round((totalHadir / totalPertemuan) * 100) : 100;
    return { avg, dangerCount: danger };
  })();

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
            <span className="clay-stat-label">Uang Jajan Aman</span>
            <span className="clay-stat-value">Rp {safeToSpendToday.toLocaleString("id-ID")}</span>
            <span className="clay-stat-sub">per hari ({safeSpendStatus.label})</span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. LAYOUT KOLOM (2x2 GRID)
          ========================================================================= */}
      <div className="dashboard-columns-layout">
        {/* ================= KOLOM KIRI ================= */}
        <div className="dashboard-col">
          {/* SECTION 1: KEUANGAN CERDAS & BUDGET HARIAN AMAN */}
          <div className="clay-card-3d">
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Pemasukan & Pengeluaran</h3>
              </div>
              <button
                className="clay-link-action"
                onClick={() => onNavigate("finance")}
              >
                Kelola Keuangan
              </button>
            </div>

            {/* WIDGET FITUR 🌟 3: SAFE-TO-SPEND TODAY */}
            <div className="safe-spend-dashboard-widget">
              <div className="safe-spend-header">
                <span className="safe-spend-icon">🛡️</span>
                <div className="safe-spend-meta">
                  <span className="safe-spend-title">Uang Jajan Aman Hari Ini</span>
                  <span className="safe-spend-amount">
                    Rp {safeToSpendToday.toLocaleString("id-ID")}{" "}
                    <small className="safe-spend-unit">/ hari</small>
                  </span>
                </div>
                <span className={`safe-spend-badge ${safeSpendStatus.badgeClass}`}>
                  {safeSpendStatus.label}
                </span>
              </div>
              <p className="safe-spend-note">
                💡 Dihitung dari saldo utama dibagi sisa {daysRemainingInMonth} hari bulan ini.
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

            <div className="net-balance-row">
              <span className="net-label">Saldo Kantong Utama:</span>
              <span className="net-value">
                Rp {netBalance.toLocaleString("id-ID")}
              </span>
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
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <button
                  type="button"
                  className={`clay-link-action ${recentTab === "tryout" ? "active-link" : ""}`}
                  style={{ fontWeight: recentTab === "tryout" ? "800" : "500" }}
                  onClick={() => setRecentTab("tryout")}
                >
                  🎯 Riwayat Try Out ({tryoutsList.length})
                </button>
                <span>•</span>
                <button
                  type="button"
                  className={`clay-link-action ${recentTab === "doc" ? "active-link" : ""}`}
                  style={{ fontWeight: recentTab === "doc" ? "800" : "500" }}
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
                    Belum ada riwayat Try Out. Rekam skor di tab Keuangan!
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
        <div className="appreciation-badge">✨ You're Doing Great</div>
      </div>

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
