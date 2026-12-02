import { useState, useEffect, useRef, useMemo } from "react";
import {
  getDailyHeaderNotifications,
  clearDailyHeaderNotifications,
  markAllDailyHeaderNotificationsRead,
} from "../utils/notification";
import { formatIndoDate } from "../utils/dateFormatter";
import { formatDateKey, getTodayDateKey } from "../utils/dateUtils";
import {
  computeEffectiveStreakState,
  subscribeStreakUpdates,
} from "../utils/streakSystem";
import { getPrayerSettings } from "../utils/prayerUtils";

const STREAK_CAL_WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const PAGE_META = {
  dashboard: {
    title: "Dashboard & Rangkuman",
    subtitle:
      "Pusat kendali impian kampus, target akademik, dan produktivitas harian",
    icon: (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  laporan: {
    title: "Studio Dokumen",
    subtitle:
      "Canvas penulisan laporan ilmiah dengan simulasi tinta alami & penggaris",
    icon: (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
  },
  todolist: {
    title: "Ruang Produktivitas & Catatan",
    subtitle: "Manajemen tugas kuliah harian, praktikum, dan timer Pomodoro fokus",
    icon: (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  akademik: {
    title: "Silabus, Try Out & Simulator IPK",
    subtitle:
      "Masteri silabus materi, analisis titik lemah skor Try Out UTBK, dan kalkulator IPK",
    icon: (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
  },
  finance: {
    title: "Keuangan & Tabungan",
    subtitle:
      "Pencatatan kas harian, kantong utama, dan target tabungan impian",
    icon: (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
        <line x1="1" y1="10" x2="23" y2="10" />
      </svg>
    ),
  },
  jadwal: {
    title: "Jadwal, Agenda & Presensi",
    subtitle: "Daftar kelas teori, praktikum, pelacak kehadiran UAS, dan perlengkapan",
    icon: (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  ibadah: {
    title: "Ibadah, Sholat & Hafalan",
    subtitle:
      "Pengingat sholat 5 waktu harian, amalan sunnah, serta manajemen murojaah & setoran hafalan",
    icon: (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    ),
  },
  cycle: {
    title: "Cycle & Haid Tracker",
    subtitle:
      "Kalender siklus menstruasi, prediksi haid & masa subur, catatan gejala harian, dan analisis",
    icon: (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
      </svg>
    ),
  },
};

export default function Header({
  currentMenu,
  cloudStatus = "synced",
  onSaveCloud,
  isMobileMenuOpen,
  onToggleMobileMenu,
  todos = [],
  financeRecords = [],
  schedules = [],
  stickyNotes = [],
  savings = [],
  tryouts = [],
  utbkSyllabus = [],
  collegeSyllabus = [],
  todoViewMode = "kanban",
  onChangeTodoViewMode,
  onNavigate,
}) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showStreakPopover, setShowStreakPopover] = useState(false);
  const [streakCalMonth, setStreakCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [streakState, setStreakState] = useState(() =>
    computeEffectiveStreakState(),
  );
  const [prayerCity, setPrayerCity] = useState(() => getPrayerSettings().city || "Jakarta");
  const streakWrapperRef = useRef(null);

  useEffect(() => {
    const syncPrayerCity = () => {
      setPrayerCity(getPrayerSettings().city || "Jakarta");
    };
    window.addEventListener("prayer-settings-updated", syncPrayerCity);
    return () => window.removeEventListener("prayer-settings-updated", syncPrayerCity);
  }, []);

  const streakCalendarData = useMemo(() => {
    const year = streakCalMonth.getFullYear();
    const month = streakCalMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const startDate = new Date(year, month, 1 - startOffset);
    const activeSet = new Set(streakState.activeDates || []);
    const todayKey = getTodayDateKey();

    const rawCells = [];
    for (let i = 0; i < totalCells; i += 1) {
      const cellDate = new Date(startDate);
      cellDate.setDate(startDate.getDate() + i);
      const dateKey = formatDateKey(cellDate);
      rawCells.push({
        dateKey,
        dayNum: cellDate.getDate(),
        isCurrentMonth: cellDate.getMonth() === month,
        isToday: dateKey === todayKey,
        isActive: activeSet.has(dateKey),
        col: i % 7,
      });
    }

    const cells = rawCells.map((cell, idx) => {
      const prevInRow =
        cell.col > 0 && rawCells[idx - 1] && rawCells[idx - 1].isActive;
      const nextInRow =
        cell.col < 6 && rawCells[idx + 1] && rawCells[idx + 1].isActive;
      return {
        ...cell,
        connLeft: cell.isActive && prevInRow,
        connRight: cell.isActive && nextInRow,
      };
    });

    const monthTitle = streakCalMonth.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });

    return { cells, monthTitle };
  }, [streakCalMonth, streakState.activeDates]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");
  const [gpaCourses, setGpaCourses] = useState(() => {
    try {
      const saved = localStorage.getItem("gpa_courses");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const syncGpa = () => {
      try {
        const saved = localStorage.getItem("gpa_courses");
        setGpaCourses(saved ? JSON.parse(saved) : []);
      } catch {
        setGpaCourses([]);
      }
    };
    window.addEventListener("academic-data-updated", syncGpa);
    window.addEventListener("storage", syncGpa);
    return () => {
      window.removeEventListener("academic-data-updated", syncGpa);
      window.removeEventListener("storage", syncGpa);
    };
  }, []);

  const searchInputRef = useRef(null);
  const searchWrapperRef = useRef(null);
  const meta = PAGE_META[currentMenu] || PAGE_META.dashboard;

  // Pintasan Keyboard Cmd+K / Ctrl+K & Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchOpen(true);
      } else if (e.key === "Escape") {
        setIsSearchOpen(false);
        setShowNotifications(false);
        setShowStreakPopover(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Sinkronisasi realtime Daily Streak System
  useEffect(() => {
    return subscribeStreakUpdates(setStreakState);
  }, []);

  // Tutup popover streak ketika klik di luar
  useEffect(() => {
    const handleOutsideStreak = (e) => {
      if (streakWrapperRef.current && !streakWrapperRef.current.contains(e.target)) {
        setShowStreakPopover(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideStreak);
    return () => document.removeEventListener("mousedown", handleOutsideStreak);
  }, []);

  // Tutup dropdown pencarian ketika klik di luar
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(e.target)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter Universal Seluruh Data (Tugas, Jadwal/Kegiatan, Keuangan, Catatan, Tabungan)
  const searchResults = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) {
      return {
        all: [],
        todos: [],
        schedules: [],
        academic: [],
        finance: [],
        notes: [],
        savings: [],
        total: 0,
      };
    }

    // 1. Data Todos / Tugas Kuliah
    const matchedTodos = (todos || [])
      .filter((t) => {
        return (
          t.title?.toLowerCase().includes(q) ||
          t.category?.toLowerCase().includes(q) ||
          t.priority?.toLowerCase().includes(q) ||
          t.deadline?.toLowerCase().includes(q)
        );
      })
      .map((t) => ({
        id: `todo_${t.id}`,
        type: "todos",
        categoryLabel: "Tugas Kuliah",
        icon: "📌",
        title: t.title,
        badge: t.priority?.toUpperCase() || "TUGAS",
        badgeClass: `priority-${t.priority || "medium"}`,
        meta: `⏳ Deadline: ${t.deadline || "-"} • Kategori: ${t.category || "Umum"} • ${t.done ? "✅ Selesai" : "⏳ Belum Selesai"}`,
        targetMenu: "todolist",
      }));

    // 2. Data Jadwal & Kegiatan Perkuliahan
    const matchedSchedules = (schedules || [])
      .filter((s) => {
        return (
          s.course?.toLowerCase().includes(q) ||
          s.day?.toLowerCase().includes(q) ||
          s.room?.toLowerCase().includes(q) ||
          s.lecturer?.toLowerCase().includes(q) ||
          s.time?.toLowerCase().includes(q) ||
          s.date?.toLowerCase().includes(q)
        );
      })
      .map((s) => ({
        id: `sched_${s.id}`,
        type: "schedules",
        categoryLabel: "Jadwal & Kegiatan",
        icon: "🗓️",
        title: s.course,
        badge: s.day || "JADWAL",
        badgeClass: "badge-schedule",
        meta: `⏰ ${s.time || "-"} • 📍 ${s.room || "Ruang Kelas"} • 👨‍🏫 ${s.lecturer || "Dosen"}${s.date ? ` • Tanggal: ${s.date}` : ""}`,
        targetMenu: "jadwal",
      }));

    // 3. Data Keuangan (Pemasukan & Pengeluaran)
    const matchedFinance = (financeRecords || [])
      .filter((f) => {
        const titleMatch = f.title?.toLowerCase().includes(q);
        const amountMatch =
          String(f.amount || "").includes(q) ||
          (f.amount ? Number(f.amount).toLocaleString("id-ID").includes(q) : false);
        const typeMatch =
          f.type?.toLowerCase().includes(q) ||
          (q === "masuk" && f.type === "income") ||
          (q === "keluar" && f.type === "expense");
        const dateMatch = f.date?.toLowerCase().includes(q);
        return titleMatch || amountMatch || typeMatch || dateMatch;
      })
      .map((f) => {
        const isIncome = f.type === "income";
        return {
          id: `fin_${f.id}`,
          type: "finance",
          categoryLabel: "Catatan Keuangan",
          icon: isIncome ? "💵" : "💸",
          title: f.title,
          badge: isIncome ? "+Pemasukan" : "-Pengeluaran",
          badgeClass: isIncome ? "badge-income" : "badge-expense",
          meta: `${isIncome ? "+Rp " : "-Rp "}${Number(f.amount || 0).toLocaleString("id-ID")} • 📅 Tanggal: ${f.date || "-"}`,
          targetMenu: "finance",
        };
      });

    // 4. Data Catatan / Sticky Notes
    const matchedNotes = (stickyNotes || [])
      .filter((n) => {
        return (
          n.text?.toLowerCase().includes(q) || n.date?.toLowerCase().includes(q)
        );
      })
      .map((n) => ({
        id: `note_${n.id}`,
        type: "notes",
        categoryLabel: "Catatan & Memo",
        icon: "📝",
        title: n.text,
        badge: n.date || "Memo",
        badgeClass: `badge-note-${n.color || "yellow"}`,
        meta: `🎨 Sticky Note (${n.color || "Kuning"}) • Dibuat: ${n.date || "-"}`,
        targetMenu: "todolist",
      }));

    // 5. Data Target Tabungan
    const matchedSavings = (savings || [])
      .filter((s) => {
        return (
          s.title?.toLowerCase().includes(q) || s.category?.toLowerCase().includes(q)
        );
      })
      .map((s) => ({
        id: `sav_${s.id}`,
        type: "savings",
        categoryLabel: "Target Tabungan",
        icon: "🎯",
        title: s.title,
        badge: `${Math.round(((s.current || 0) / (s.target || 1)) * 100)}%`,
        badgeClass: "badge-savings",
        meta: `Terkumpul Rp ${(s.current || 0).toLocaleString("id-ID")} / Target Rp ${(s.target || 0).toLocaleString("id-ID")} • Kategori: ${s.category || "Target"}`,
        targetMenu: "finance",
      }));

    // 6. Data Halaman Akademik (Silabus Materi, Skor Try Out, & Mata Kuliah IPK)
    const matchedAcademic = [];

    // 6a. Silabus UTBK & Kuliah
    const allSyllabusSources = [
      ...(utbkSyllabus || []).map((s) => ({ ...s, track: "UTBK SNBT" })),
      ...(collegeSyllabus || []).map((s) => ({ ...s, track: "Kuliah & Praktikum" })),
    ];
    allSyllabusSources.forEach((sub, sIdx) => {
      const subMatches = sub.subtest?.toLowerCase().includes(q);
      if (subMatches) {
        matchedAcademic.push({
          id: `acad_sub_${sIdx}_${sub.subtest}`,
          type: "academic",
          categoryLabel: "Akademik - Silabus",
          icon: sub.icon || "📚",
          title: sub.subtest,
          badge: "Silabus",
          badgeClass: "badge-academic-syllabus",
          meta: `Kategori Silabus ${sub.track} • ${(sub.chapters || []).length} Bab Materi`,
          targetMenu: "akademik",
          targetTab: "syllabus",
        });
      }
      (sub.chapters || []).forEach((ch) => {
        if (ch.name?.toLowerCase().includes(q) || subMatches) {
          matchedAcademic.push({
            id: `acad_ch_${ch.id}`,
            type: "academic",
            categoryLabel: "Akademik - Materi",
            icon: "📖",
            title: ch.name,
            badge: "Silabus",
            badgeClass: "badge-academic-syllabus",
            meta: `${sub.track} • ${sub.subtest}`,
            targetMenu: "akademik",
            targetTab: "syllabus",
          });
        }
      });
    });

    // 6b. Riwayat Try Out
    (tryouts || []).forEach((to) => {
      const matchTitle = to.title?.toLowerCase().includes(q);
      const matchDate = to.date?.toLowerCase().includes(q) || formatIndoDate(to.date).toLowerCase().includes(q);
      const matchScore = String(to.averageScore || "").includes(q);
      if (matchTitle || matchDate || matchScore || "tryout try out skor utbk".includes(q)) {
        matchedAcademic.push({
          id: `acad_to_${to.id}`,
          type: "academic",
          categoryLabel: "Akademik - Try Out",
          icon: "📈",
          title: to.title,
          badge: "Try Out",
          badgeClass: "badge-academic-tryout",
          meta: `Skor Rata-Rata: ${to.averageScore || 0} pts • 📅 ${formatIndoDate(to.date)}`,
          targetMenu: "akademik",
          targetTab: "tryout",
        });
      }
    });

    // 6c. Mata Kuliah Simulator IPK
    (gpaCourses || []).forEach((c) => {
      if (
        c.name?.toLowerCase().includes(q) ||
        c.grade?.toLowerCase().includes(q) ||
        "ipk sks simulator matkul".includes(q)
      ) {
        matchedAcademic.push({
          id: `acad_gpa_${c.id}`,
          type: "academic",
          categoryLabel: "Akademik - Simulator IPK",
          icon: "🎓",
          title: c.name,
          badge: `Nilai ${c.grade}`,
          badgeClass: "badge-academic-gpa",
          meta: `Bobot: ${c.sks} SKS • Target Nilai: ${c.grade}`,
          targetMenu: "akademik",
          targetTab: "gpa",
        });
      }
    });

    const all = [
      ...matchedTodos,
      ...matchedSchedules,
      ...matchedAcademic,
      ...matchedFinance,
      ...matchedNotes,
      ...matchedSavings,
    ];

    return {
      all,
      todos: matchedTodos,
      schedules: matchedSchedules,
      academic: matchedAcademic,
      finance: matchedFinance,
      notes: matchedNotes,
      savings: matchedSavings,
      total: all.length,
    };
  }, [searchQuery, todos, schedules, tryouts, utbkSyllabus, collegeSyllabus, gpaCourses, financeRecords, stickyNotes, savings]);

  const displayedResults = useMemo(() => {
    if (activeFilter === "all") return searchResults.all;
    if (activeFilter === "todos") return searchResults.todos;
    if (activeFilter === "schedules") return searchResults.schedules;
    if (activeFilter === "academic") return searchResults.academic;
    if (activeFilter === "finance") return searchResults.finance;
    if (activeFilter === "notes") return searchResults.notes;
    if (activeFilter === "savings") return searchResults.savings;
    return searchResults.all;
  }, [searchResults, activeFilter]);

  const handleSelectResult = (item) => {
    if (item.targetTab) {
      localStorage.setItem("academic_active_tab", item.targetTab);
      window.dispatchEvent(
        new CustomEvent("academic-tab-switch", { detail: item.targetTab }),
      );
    }
    if (onNavigate) {
      onNavigate(item.targetMenu);
    }
    setIsSearchOpen(false);
  };

  const handleClearSearch = (e) => {
    e.stopPropagation();
    setSearchQuery("");
    searchInputRef.current?.focus();
  };

  const [dailyActivityNotifs, setDailyActivityNotifs] = useState(() =>
    getDailyHeaderNotifications(),
  );
  const [lastActiveDateKey, setLastActiveDateKey] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const notifWrapperRef = useRef(null);

  // Sinkronkan notifikasi harian & auto-reset ketika tanggal berganti
  useEffect(() => {
    const syncDailyNotifs = () => {
      const now = new Date();
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      if (todayKey !== lastActiveDateKey) {
        setLastActiveDateKey(todayKey);
      }
      setDailyActivityNotifs(getDailyHeaderNotifications());
    };

    window.addEventListener("app-daily-notif-updated", syncDailyNotifs);
    window.addEventListener("focus", syncDailyNotifs);
    const interval = setInterval(syncDailyNotifs, 60000);

    return () => {
      window.removeEventListener("app-daily-notif-updated", syncDailyNotifs);
      window.removeEventListener("focus", syncDailyNotifs);
      clearInterval(interval);
    };
  }, [lastActiveDateKey]);

  // Tutup popover notifikasi ketika klik di luar
  useEffect(() => {
    const handleOutsideNotif = (e) => {
      if (notifWrapperRef.current && !notifWrapperRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideNotif);
    return () => document.removeEventListener("mousedown", handleOutsideNotif);
  }, []);

  // Gabungkan pengingat nyata hari ini (Jadwal Hari Ini & Tugas Pending) + log aktivitas hari ini (Auto-reset per hari)
  const notifications = useMemo(() => {
    const todaySchedules = (schedules || [])
      .filter((s) => s.date === lastActiveDateKey)
      .map((s) => ({
        id: `today_sched_${s.id}`,
        title: `Jadwal Hari Ini: ${s.course}`,
        message: `⏰ ${s.time || "-"} • 📍 ${s.room || "Ruang Kelas"}`,
        time: formatIndoDate(lastActiveDateKey),
        type: "info",
        read: false,
        targetMenu: "jadwal",
      }));

    const urgentPendingTodos = (todos || [])
      .filter((t) => !t.done && (t.priority === "urgent" || (t.deadline || "").startsWith(lastActiveDateKey)))
      .slice(0, 4)
      .map((t) => ({
        id: `today_todo_${t.id}`,
        title: `Tugas Prioritas: ${t.title}`,
        message: `🏷️ ${t.category || "Tugas"} • Tenggat: ${t.deadline || "Hari ini"}`,
        time: "Aktif Hari Ini",
        type: "urgent",
        read: false,
        targetMenu: "todolist",
      }));

    const mappedActivity = dailyActivityNotifs.map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      time: n.time,
      type:
        n.type === "delete" || n.type === "error"
          ? "urgent"
          : n.type === "warning" || n.type === "reset"
            ? "warning"
            : n.type === "success"
              ? "success"
              : "info",
      read: Boolean(n.read),
      targetMenu: null,
    }));

    return [...mappedActivity, ...urgentPendingTodos, ...todaySchedules];
  }, [dailyActivityNotifs, schedules, todos, lastActiveDateKey]);

  const unreadCount = useMemo(() => {
    const unreadLogs = dailyActivityNotifs.filter((n) => !n.read).length;
    const todayUrgent = (todos || []).filter(
      (t) => !t.done && (t.priority === "urgent" || (t.deadline || "").startsWith(lastActiveDateKey)),
    ).length;
    const todayScheds = (schedules || []).filter((s) => s.date === lastActiveDateKey).length;
    return unreadLogs + todayUrgent + todayScheds;
  }, [dailyActivityNotifs, todos, schedules, lastActiveDateKey]);

  const handleToggleNotifications = () => {
    const nextState = !showNotifications;
    setShowNotifications(nextState);
    if (nextState) {
      setShowStreakPopover(false);
      markAllDailyHeaderNotificationsRead();
    }
  };

  return (
    <header className="clay-global-header">
      <div className="global-header-title-box">
        {/* Tombol Hamburger Menu untuk Layar Mobile/Tablet */}
        <button
          type="button"
          className="clay-mobile-menu-btn"
          onClick={onToggleMobileMenu}
          aria-label={isMobileMenuOpen ? "Tutup Menu" : "Buka Menu"}
          title="Buka Menu"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <div className="global-header-title-wrap">
          <h1 className="global-header-title">{meta.title}</h1>
        </div>
      </div>

      <div className="global-header-actions">
        {/* SWITCHER VIEW KANBAN / KALENDER KHUSUS DI HALAMAN TO DO LIST */}
        {currentMenu === "todolist" && onChangeTodoViewMode && (
          <div
            className="header-view-switcher"
            role="tablist"
            aria-label="Tampilan To Do List"
          >
            <button
              type="button"
              role="tab"
              aria-selected={todoViewMode === "kanban"}
              className={`header-view-switch-btn ${todoViewMode === "kanban" ? "active" : ""}`}
              onClick={() => onChangeTodoViewMode("kanban")}
              title="Tampilan Papan Kanban & Timer"
            >
              <span>📋</span>
              <span className="view-switch-label">Kanban</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={todoViewMode === "calendar"}
              className={`header-view-switch-btn ${todoViewMode === "calendar" ? "active" : ""}`}
              onClick={() => onChangeTodoViewMode("calendar")}
              title="Tampilan Kalender & Timeline Tugas"
            >
              <span>📅</span>
              <span className="view-switch-label">Kalender</span>
            </button>
          </div>
        )}

        {/* TOMBOL PENGATUR JADWAL & TES PENGINGAT KHUSUS DI HALAMAN IBADAH */}
        {currentMenu === "ibadah" && (
          <div className="header-ibadah-actions">
            <button
              type="button"
              className="header-cloud-btn"
              onClick={() => window.dispatchEvent(new CustomEvent("ibadah-open-settings"))}
              title="Atur kota jadwal sholat, pengingat & target murojaah"
            >
              <span className="cloud-btn-icon">⚙️</span>
              <span className="cloud-btn-text">Jadwal ({prayerCity})</span>
            </button>
            <button
              type="button"
              className="header-cloud-btn header-ibadah-test-btn"
              onClick={() => window.dispatchEvent(new CustomEvent("ibadah-test-reminder"))}
              title="Uji suara & notifikasi pengingat waktu sholat"
            >
              <span className="cloud-btn-icon">🔔</span>
              <span className="cloud-btn-text">Tes Pengingat</span>
            </button>
          </div>
        )}

        {/* TOMBOL SIMPAN CLOUD MUNCUL KHUSUS DI HALAMAN LAPORAN */}
        {currentMenu === "laporan" && (
          <button
            type="button"
            className={`header-cloud-btn ${cloudStatus === "saving" ? "saving" : ""}`}
            onClick={onSaveCloud}
            disabled={cloudStatus === "saving"}
            title="Simpan dokumen laporan ke Cloud Firestore"
          >
            <span className="cloud-btn-icon">
              {cloudStatus === "saving" ? "⏳" : "☁️"}
            </span>
            <span className="cloud-btn-text">
              {cloudStatus === "saving" ? "Menyimpan..." : "Simpan Cloud"}
            </span>
          </button>
        )}

        {/* ============================================================== */}
        {/* FITUR SEARCH UNIVERSAL DENGAN LIVE RESULTS POPOVER */}
        {/* ============================================================== */}
        <div className="global-search-wrapper" ref={searchWrapperRef}>
          <div
            className={`clay-search-container ${isSearchOpen ? "focused" : ""}`}
            onClick={() => {
              setIsSearchOpen(true);
              searchInputRef.current?.focus();
            }}
          >
            <span className="clay-search-icon">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Cari kegiatan, tugas, akademik, kas..."
              value={searchQuery}
              onFocus={() => setIsSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!isSearchOpen) setIsSearchOpen(true);
              }}
              className="clay-search-input"
            />
            {searchQuery ? (
              <button
                type="button"
                className="clay-search-clear-btn"
                onClick={handleClearSearch}
                title="Hapus pencarian"
              >
                ✕
              </button>
            ) : (
              <kbd className="clay-search-shortcut" title="Tekan Ctrl+K / Cmd+K">
                ⌘K
              </kbd>
            )}
          </div>

          {/* POPOVER HASIL PENCARIAN LIVE */}
          {isSearchOpen && (
            <div className="global-search-popover fade-in">
              <div className="search-popover-header">
                <div className="search-header-info">
                  <span className="search-header-title">Hasil Pencarian</span>
                  {searchQuery && (
                    <span className="search-count-pill">
                      {searchResults.total} ditemukan
                    </span>
                  )}
                </div>

                {/* Filter Kategori Tabs */}
                {searchQuery && (
                  <div className="search-filter-tabs">
                    <button
                      type="button"
                      className={`search-tab-pill ${activeFilter === "all" ? "active" : ""}`}
                      onClick={() => setActiveFilter("all")}
                    >
                      Semua ({searchResults.total})
                    </button>
                    {searchResults.todos.length > 0 && (
                      <button
                        type="button"
                        className={`search-tab-pill ${activeFilter === "todos" ? "active" : ""}`}
                        onClick={() => setActiveFilter("todos")}
                      >
                        📌 Tugas ({searchResults.todos.length})
                      </button>
                    )}
                    {searchResults.schedules.length > 0 && (
                      <button
                        type="button"
                        className={`search-tab-pill ${activeFilter === "schedules" ? "active" : ""}`}
                        onClick={() => setActiveFilter("schedules")}
                      >
                        🗓️ Jadwal ({searchResults.schedules.length})
                      </button>
                    )}
                    {searchResults.academic.length > 0 && (
                      <button
                        type="button"
                        className={`search-tab-pill ${activeFilter === "academic" ? "active" : ""}`}
                        onClick={() => setActiveFilter("academic")}
                      >
                        🎓 Akademik ({searchResults.academic.length})
                      </button>
                    )}
                    {searchResults.finance.length > 0 && (
                      <button
                        type="button"
                        className={`search-tab-pill ${activeFilter === "finance" ? "active" : ""}`}
                        onClick={() => setActiveFilter("finance")}
                      >
                        💰 Keuangan ({searchResults.finance.length})
                      </button>
                    )}
                    {searchResults.notes.length > 0 && (
                      <button
                        type="button"
                        className={`search-tab-pill ${activeFilter === "notes" ? "active" : ""}`}
                        onClick={() => setActiveFilter("notes")}
                      >
                        📝 Catatan ({searchResults.notes.length})
                      </button>
                    )}
                    {searchResults.savings.length > 0 && (
                      <button
                        type="button"
                        className={`search-tab-pill ${activeFilter === "savings" ? "active" : ""}`}
                        onClick={() => setActiveFilter("savings")}
                      >
                        🎯 Tabungan ({searchResults.savings.length})
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Konten Daftar Hasil Pencarian */}
              <div className="search-results-list">
                {!searchQuery ? (
                  <div className="search-empty-prompt">
                    <span className="search-prompt-icon">🔍</span>
                    <p className="search-prompt-text">
                      Ketik apa saja untuk mencari data secara instan
                    </p>
                    <span className="search-prompt-sub">
                      Mencari seluruh jadwal kegiatan/kelas, to-do list tugas, silabus & skor akademik, catatan memo, transaksi kas, dan tabungan.
                    </span>
                  </div>
                ) : displayedResults.length > 0 ? (
                  displayedResults.map((item) => (
                    <div
                      key={item.id}
                      className="search-result-item"
                      onClick={() => handleSelectResult(item)}
                    >
                      <div className="search-item-icon-box">
                        <span className="search-item-emoji">{item.icon}</span>
                      </div>
                      <div className="search-item-info">
                        <div className="search-item-title-row">
                          <span className="search-item-title">{item.title}</span>
                          <span className={`search-tag-badge ${item.badgeClass}`}>
                            {item.badge}
                          </span>
                        </div>
                        <span className="search-item-meta">{item.meta}</span>
                      </div>
                      <span className="search-item-action">Buka →</span>
                    </div>
                  ))
                ) : (
                  <div className="search-no-results">
                    <span className="search-no-icon">🤷‍♀️</span>
                    <p className="search-no-text">
                      Tidak ada data yang cocok dengan "{searchQuery}"
                    </p>
                    <span className="search-no-sub">
                      Coba periksa ejaan atau gunakan kata kunci umum lainnya.
                    </span>
                  </div>
                )}
              </div>

              {/* Footer Bantuan */}
              <div className="search-popover-footer">
                <span className="search-footer-hint">
                  💡 Tips: Klik item untuk langsung menuju ke halaman data tersebut
                </span>
                <span className="search-footer-esc">ESC untuk tutup</span>
              </div>
            </div>
          )}
        </div>

        {/* Badge Daily Streak 3D (Menyala saat menyelesaikan Tugas, Try Out, Pomodoro, atau Timer) */}
        <div className="streak-wrapper" ref={streakWrapperRef}>
          <button
            type="button"
            className={`header-streak-badge ${streakState.isLitToday ? "is-lit" : streakState.isAtRisk ? "is-risk" : "is-dimmed"}`}
            onClick={() => {
              const nextOpen = !showStreakPopover;
              if (nextOpen) {
                const now = new Date();
                setStreakCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              }
              setShowStreakPopover(nextOpen);
              setShowNotifications(false);
            }}
            title={
              streakState.isLitToday
                ? `Streak menyala ${streakState.currentStreak} hari berturut-turut!`
                : "Streak hari ini belum menyala"
            }
          >
            <span className="streak-flame-icon">
              {streakState.isLitToday ? "🔥" : streakState.isAtRisk ? "🕯️" : "🔥"}
            </span>
            <span className="streak-count-num">{streakState.currentStreak}</span>
            <span className="streak-count-label">Hari</span>
          </button>

          {showStreakPopover && (
            <div className="streak-popover fade-in">
              <div className="streak-popover-header">
                <div className="streak-header-left">
                  <span className="streak-header-flame">
                    {streakState.isLitToday ? "🔥" : "🕯️"}
                  </span>
                  <div>
                    <div className="streak-header-title">
                      {streakState.currentStreak > 0
                        ? `${streakState.currentStreak} Hari Streak`
                        : "Belum Ada Streak"}
                    </div>
                    <div className="streak-header-sub">
                      {streakState.isLitToday
                        ? "Api hari ini sudah menyala! ✨"
                        : streakState.isAtRisk
                          ? "Nyalakan hari ini agar streak tetap tersambung!"
                          : "Selesaikan aktivitas hari ini untuk memulai streak."}
                    </div>
                  </div>
                </div>
                <span className="streak-best-pill" title="Rekor beruntun terlama">
                  🏆 {streakState.longestStreak}h
                </span>
              </div>

              {/* Kalender Mini Gaya Duolingo dengan Jalur Streak Menyambung */}
              <div className="streak-cal-card">
                <div className="streak-cal-nav">
                  <button
                    type="button"
                    className="cal-nav-btn streak-cal-nav-btn"
                    onClick={() =>
                      setStreakCalMonth(
                        (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1),
                      )
                    }
                    title="Bulan Sebelumnya"
                  >
                    &lt;
                  </button>
                  <span className="streak-cal-month-label">
                    {streakCalendarData.monthTitle}
                  </span>
                  <button
                    type="button"
                    className="cal-nav-btn streak-cal-nav-btn"
                    onClick={() =>
                      setStreakCalMonth(
                        (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1),
                      )
                    }
                    title="Bulan Selanjutnya"
                  >
                    &gt;
                  </button>
                </div>

                <div className="streak-cal-weekdays">
                  {STREAK_CAL_WEEKDAYS.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>

                <div className="streak-cal-grid">
                  {streakCalendarData.cells.map((cell) => {
                    const shapeClass = !cell.isActive
                      ? ""
                      : cell.connLeft && cell.connRight
                        ? "streak-seg-mid"
                        : cell.connLeft
                          ? "streak-seg-end"
                          : cell.connRight
                            ? "streak-seg-start"
                            : "streak-seg-single";

                    return (
                      <div
                        key={`scal-${cell.dateKey}`}
                        className={`streak-cal-cell ${!cell.isCurrentMonth ? "is-muted" : ""} ${cell.isToday ? "is-today" : ""} ${cell.isActive ? "is-active" : ""} ${shapeClass}`}
                        title={
                          cell.isActive
                            ? `Streak menyala • ${formatIndoDate(cell.dateKey)}`
                            : formatIndoDate(cell.dateKey)
                        }
                      >
                        <span className="streak-cal-num">{cell.dayNum}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(streakState.todayActivities || []).length > 0 && (
                <div className="streak-log-box">
                  <span className="streak-section-label">Menyala Hari Ini Lewat</span>
                  <div className="streak-log-list">
                    {streakState.todayActivities.slice(0, 3).map((act) => (
                      <div key={act.id} className="streak-log-row">
                        <span className="streak-log-dot" />
                        <span className="streak-log-label">{act.label}</span>
                        <span className="streak-log-time">{act.timeStr}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Button Notifikasi Real Harian (Auto Reset Tiap Hari) */}
        <div className="notif-wrapper" ref={notifWrapperRef}>
          <button
            className="clay-btn-header-icon"
            onClick={handleToggleNotifications}
            title="Pemberitahuan Hari Ini"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {unreadCount > 0 && (
              <span className="notif-badge-pill">{unreadCount}</span>
            )}
          </button>

          {showNotifications && (
            <div className="notif-popover fade-in">
              <div className="notif-popover-header">
                <div>
                  <span>Pemberitahuan Hari Ini</span>
                  <div className="notif-date-sub">
                    {formatIndoDate(lastActiveDateKey)}
                  </div>
                </div>
                {dailyActivityNotifs.length > 0 && (
                  <button
                    type="button"
                    className="notif-clear-btn"
                    onClick={clearDailyHeaderNotifications}
                    title="Bersihkan riwayat notifikasi hari ini"
                  >
                    Bersihkan
                  </button>
                )}
              </div>
              <div className="notif-list">
                {notifications.length > 0 ? (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`notif-item ${n.targetMenu ? "clickable" : ""}`}
                      onClick={() => {
                        if (n.targetMenu && onNavigate) {
                          onNavigate(n.targetMenu);
                          setShowNotifications(false);
                        }
                      }}
                    >
                      <div className={`notif-indicator ${n.type}`} />
                      <div className="notif-item-body">
                        <span className="notif-item-title">{n.title}</span>
                        {n.message && (
                          <span className="notif-item-desc">{n.message}</span>
                        )}
                        <span className="notif-item-time">{n.time}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="notif-empty-state">
                    <span>✨</span>
                    <p>Belum ada aktivitas atau jadwal hari ini.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
