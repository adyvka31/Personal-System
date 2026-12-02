import { useState, useEffect, useRef } from "react";
import { db } from "./firebase";
import { collection, onSnapshot, doc } from "firebase/firestore";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import DashboardPage from "./pages/DashboardPage";
import LabWritePage from "./pages/LabWritePage";
import TodoPage from "./pages/TodoPage";
import AcademicPage from "./pages/AcademicPage";
import { UTBK_SYLLABUS, STUDENT_SYLLABUS } from "./constants/syllabusData";
import FinancePage from "./pages/FinancePage";
import SchedulePage from "./pages/SchedulePage";
import WorshipPage from "./pages/WorshipPage";
import PeriodTrackerPage from "./pages/PeriodTrackerPage";
import NotificationToast from "./components/NotificationToast";
import ConfirmDialog from "./components/ConfirmDialog";
import StreakCelebrationModal from "./components/StreakCelebrationModal";
import LoginPage from "./pages/LoginPage";
import { getAuthSessionStatus, clearAuthSession } from "./utils/auth";
import { getTodayDateKey, msUntilNextLocalMidnight } from "./utils/dateUtils";
import { askConfirm } from "./utils/confirmDialog";
import { notifyInfo, notifyWarning, notifyAzan } from "./utils/notification";
import {
  PRAYER_LIST,
  DEFAULT_TIMINGS,
  getPrayerSettings,
  fetchCityPrayerTimings,
  parseTimeToMinutes,
  playAzanAudio,
  sendPrayerDesktopNotification,
  initPrayerAudioUnlock,
} from "./utils/prayerUtils";
import { isDateInRange } from "./utils/cycleUtils";
import "./utils/notification";
import "./App.css";

const ROUTE_MAP = {
  "/dashboard": "dashboard",
  "/laporan_praktikum": "laporan",
  "/todolist": "todolist",
  "/akademik": "akademik",
  "/silabus": "akademik",
  "/tracker": "akademik",
  "/finance": "finance",
  "/jadwal": "jadwal",
  "/ibadah": "ibadah",
  "/solat": "ibadah",
  "/tracker-haid": "cycle",
  "/haid": "cycle",
};

const MENU_TO_PATH = {
  dashboard: "/dashboard",
  laporan: "/laporan_praktikum",
  todolist: "/todolist",
  akademik: "/akademik",
  finance: "/finance",
  jadwal: "/jadwal",
  ibadah: "/ibadah",
  cycle: "/tracker-haid",
};

export default function App() {
  const [authUser, setAuthUser] = useState(() => {
    const status = getAuthSessionStatus();
    return status.user;
  });

  useEffect(() => {
    if (!authUser && window.location.pathname !== "/login") {
      window.history.replaceState({}, "", "/login");
    }
  }, [authUser]);

  // AUTO-EXPIRE SESI SETIAP JAM 12 MALAM (00:00 LOKAL) / PERGANTIAN HARI
  useEffect(() => {
    if (!authUser) return undefined;

    const enforceDailySession = () => {
      const status = getAuthSessionStatus();
      if (!status.user) {
        clearAuthSession();
        setAuthUser(null);
        window.history.replaceState({}, "", "/login");
        if (status.expiredByMidnight) {
          notifyWarning(
            "Pergantian hari (00:00): Sesi login harian kamu telah berakhir. Silakan masuk kembali.",
            "Sesi Harian Berakhir 🕛",
          );
        }
      }
    };

    const midnightTimer = setTimeout(
      enforceDailySession,
      msUntilNextLocalMidnight() + 250,
    );
    const periodicGuard = setInterval(enforceDailySession, 30000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        enforceDailySession();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", enforceDailySession);

    return () => {
      clearTimeout(midnightTimer);
      clearInterval(periodicGuard);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", enforceDailySession);
    };
  }, [authUser]);

  const handleLoginSuccess = (user) => {
    setAuthUser(user);
    window.history.pushState({}, "", "/dashboard");
  };

  const handleLogout = async () => {
    const confirmed = await askConfirm({
      title: "Keluar dari Akun?",
      message:
        "Sesi kamu akan berakhir dan kamu perlu masuk kembali menggunakan email & password.",
      confirmText: "Ya, Keluar",
      cancelText: "Batal",
      variant: "warning",
    });
    if (!confirmed) return;

    clearAuthSession();
    setAuthUser(null);
    window.history.pushState({}, "", "/login");
    notifyInfo("Kamu berhasil keluar dari sesi akun.", "Sampai Jumpa! 👋");
  };

  return (
    <>
      {/* GLOBAL CLAY NOTIFICATION TOAST, KONFIRMASI & STREAK CELEBRATION POPUPS */}
      <NotificationToast />
      <ConfirmDialog />
      <StreakCelebrationModal />

      {!authUser ? (
        <LoginPage onLoginSuccess={handleLoginSuccess} />
      ) : (
        <AuthenticatedApp authUser={authUser} onLogout={handleLogout} />
      )}
    </>
  );
}

function AuthenticatedApp({ onLogout }) {
  const [currentMenu, setCurrentMenu] = useState("dashboard");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // TARGET KAMPUS & D-DAY COUNTDOWN WAR ROOM
  const [warRoomConfig, setWarRoomConfig] = useState(() => {
    const saved = localStorage.getItem("warRoomConfig");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return {
      targetUniv: "Universitas Indonesia",
      targetMajor: "Teknik Elektro",
      examDate: "2027-05-15",
      targetScore: 750,
    };
  });

  useEffect(() => {
    localStorage.setItem("warRoomConfig", JSON.stringify(warRoomConfig));
  }, [warRoomConfig]);

  // TRACKER JAM BELAJAR MURNI (DEEP WORK) HARI INI
  const todayKey = getTodayDateKey();
  const [deepWorkMinutes, setDeepWorkMinutes] = useState(() => {
    return Number(localStorage.getItem(`deepWork_${todayKey}`) || 0);
  });

  useEffect(() => {
    localStorage.setItem(`deepWork_${todayKey}`, String(deepWorkMinutes));
  }, [deepWorkMinutes, todayKey]);

  // Status Sinkronisasi Cloud Firestore untuk Header
  const [cloudStatus, setCloudStatus] = useState("synced"); // 'synced' | 'saving' | 'error'
  const labWriteSaveRef = useRef(null);

  // View Switcher untuk halaman To Do List ("kanban" | "calendar")
  const [todoViewMode, setTodoViewMode] = useState(() => {
    return localStorage.getItem("todo_view_mode") || "kanban";
  });

  const handleTodoViewModeChange = (mode) => {
    setTodoViewMode(mode);
    localStorage.setItem("todo_view_mode", mode);
  };

  const handleSaveCloud = () => {
    if (labWriteSaveRef.current) {
      labWriteSaveRef.current();
    }
  };

  // SINKRONISASI ROUTING URL BROWSER
  useEffect(() => {
    const handleLocationChange = () => {
      const path = window.location.pathname;
      const matchedMenu = ROUTE_MAP[path];
      if (matchedMenu) {
        setCurrentMenu(matchedMenu);
      } else {
        window.history.replaceState({}, "", "/dashboard");
        setCurrentMenu("dashboard");
      }
    };

    handleLocationChange();
    window.addEventListener("popstate", handleLocationChange);
    return () => window.removeEventListener("popstate", handleLocationChange);
  }, []);

  const navigateTo = (menuKey) => {
    const targetPath = MENU_TO_PATH[menuKey] || "/dashboard";
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
    setCurrentMenu(menuKey);
    setIsMobileMenuOpen(false);
  };

  // 1. SINKRONISASI GLOBAL TODOS DARI FIRESTORE
  const [todos, setTodos] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "todos"),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setTodos(list);
      },
      (error) => {
        console.error("Gagal sinkronisasi todos di App.jsx:", error);
      },
    );
    return () => unsub();
  }, []);

  // 2. SINKRONISASI GLOBAL KEUANGAN DARI FIRESTORE
  const [financeRecords, setFinanceRecords] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "finances"),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setFinanceRecords(list);
      },
      (error) => {
        console.error("Gagal sinkronisasi finances di App.jsx:", error);
      },
    );
    return () => unsub();
  }, []);

  // 3. SINKRONISASI GLOBAL JADWAL/KEGIATAN DARI FIRESTORE
  const [schedules, setSchedules] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "schedules"),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        list.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
        setSchedules(list);
      },
      (error) => {
        console.error("Gagal sinkronisasi schedules di App.jsx:", error);
      },
    );
    return () => unsub();
  }, []);

  // 4. SINKRONISASI GLOBAL CATATAN / STICKY NOTES DARI FIRESTORE
  const [stickyNotes, setStickyNotes] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "stickyNotes"),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setStickyNotes(list);
      },
      (error) => {
        console.error("Gagal sinkronisasi stickyNotes di App.jsx:", error);
      },
    );
    return () => unsub();
  }, []);

  // 5. SINKRONISASI GLOBAL TARGET TABUNGAN DARI FIRESTORE
  const [savings, setSavings] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "savings"),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setSavings(list);
      },
      (error) => {
        console.error("Gagal sinkronisasi savings di App.jsx:", error);
      },
    );
    return () => unsub();
  }, []);

  // 6. SINKRONISASI GLOBAL AKADEMIK (TRYOUTS & SILABUS) UNTUK PENCARIAN HEADER
  const [tryouts, setTryouts] = useState([]);
  const [utbkSyllabus, setUtbkSyllabus] = useState(() => {
    try {
      const saved = localStorage.getItem("custom_utbk_syllabus");
      return saved ? JSON.parse(saved) : UTBK_SYLLABUS;
    } catch {
      return UTBK_SYLLABUS;
    }
  });
  const [collegeSyllabus, setCollegeSyllabus] = useState(() => {
    try {
      const saved = localStorage.getItem("custom_college_syllabus");
      return saved ? JSON.parse(saved) : STUDENT_SYLLABUS;
    } catch {
      return STUDENT_SYLLABUS;
    }
  });

  useEffect(() => {
    const unsubTryouts = onSnapshot(
      collection(db, "tryouts"),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setTryouts(list);
      },
      (err) => console.error("Gagal sinkronisasi tryouts di App.jsx:", err),
    );

    const unsubUtbk = onSnapshot(
      doc(db, "syllabus_data", "utbk"),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data()?.list) {
          setUtbkSyllabus(docSnap.data().list);
        }
      },
      (err) => console.error("Gagal sinkronisasi utbk syllabus di App.jsx:", err),
    );

    const unsubCollege = onSnapshot(
      doc(db, "syllabus_data", "college"),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data()?.list) {
          setCollegeSyllabus(docSnap.data().list);
        }
      },
      (err) => console.error("Gagal sinkronisasi college syllabus di App.jsx:", err),
    );

    return () => {
      unsubTryouts();
      unsubUtbk();
      unsubCollege();
    };
  }, []);

  // 7. SINKRONISASI CYCLE PERIODS UNTUK INTEGRASI HINT MODE UDZUR DI IBADAH
  const [cyclePeriods, setCyclePeriods] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "cycle_periods"),
      (snapshot) => {
        setCyclePeriods(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {},
    );
    return () => unsub();
  }, []);

  const isPeriodTodayHint = cyclePeriods.some((p) =>
    isDateInRange(todayKey, p.startDate, p.endDate || p.startDate),
  );

  // 8. BACKGROUND PENGINGAT WAKTU SHOLAT 5 WAKTU
  useEffect(() => {
    initPrayerAudioUnlock();

    let active = true;
    let currentTimings = DEFAULT_TIMINGS;
    let loadedDateKey = getTodayDateKey();

    const checkPrayerTime = async () => {
      const settings = getPrayerSettings();
      if (!settings.reminderEnabled) return;
      if (isPeriodTodayHint) return; // Tidak mengganggu saat sedang haid / udzur

      const curDateKey = getTodayDateKey();
      if (curDateKey !== loadedDateKey) {
        await loadTimings(curDateKey);
      }

      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();

      PRAYER_LIST.forEach((p) => {
        const pTime = currentTimings[p.key] || p.defaultTime;
        const pMins = parseTimeToMinutes(pTime);
        // Toleransi 0-3 menit untuk mengantisipasi throttling timer di tab background
        if (nowMins >= pMins && nowMins <= pMins + 3) {
          const notifiedKey = `ibadah_notified_${curDateKey}_${p.key}`;
          if (!localStorage.getItem(notifiedKey)) {
            localStorage.setItem(notifiedKey, "1");
            if (settings.soundEnabled) {
              playAzanAudio();
              notifyAzan(
                `Sudah masuk waktu Sholat ${p.label} (${pTime}). Yuk luangkan waktu sejenak untuk menunaikan sholat.`,
                `Waktunya Sholat ${p.label}`,
              );
            } else {
              notifyInfo(
                `Sudah masuk waktu Sholat ${p.label} (${pTime}). Yuk luangkan waktu sejenak untuk sholat 🌸`,
                `Waktunya Sholat ${p.label} 🕌`,
              );
            }
            sendPrayerDesktopNotification(
              `Waktunya Sholat ${p.label} (${pTime})`,
              "Luangkan waktu sejenak untuk menunaikan sholat.",
            );
          }
        }
      });
    };

    const loadTimings = async (dateKey = getTodayDateKey()) => {
      loadedDateKey = dateKey;
      const settings = getPrayerSettings();
      if (!settings.useAutoSchedule) {
        currentTimings = settings.customTimings || DEFAULT_TIMINGS;
        return;
      }
      try {
        const fetched = await fetchCityPrayerTimings(settings.city, dateKey);
        if (active && fetched) currentTimings = fetched;
      } catch {
        currentTimings = settings.customTimings || DEFAULT_TIMINGS;
      }
    };

    loadTimings().then(() => {
      if (active) checkPrayerTime();
    });

    const timer = setInterval(checkPrayerTime, 20000);
    const onSettingsUpdate = () => loadTimings().then(() => active && checkPrayerTime());
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkPrayerTime();
      }
    };

    window.addEventListener("prayer-settings-updated", onSettingsUpdate);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("focus", onVisibilityOrFocus);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("prayer-settings-updated", onSettingsUpdate);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("focus", onVisibilityOrFocus);
    };
  }, [isPeriodTodayHint]);

  // 3. SHARED STATES LABWRITE
  const [paperKey, setPaperKey] = useState("A4");
  const [paperTemplate, setPaperTemplate] = useState("default");
  const [zoom, setZoom] = useState(1.0);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [elements, setElements] = useState([]);
  const [pagesLayout, setPagesLayout] = useState(() => [
    { rowId: `row_${Date.now()}`, pages: [{ id: `page_${Date.now()}` }] },
  ]);
  const [activePageId, setActivePageId] = useState(pagesLayout[0].pages[0].id);
  const [pagesMarginMap, setPagesMarginMap] = useState({});
  const [rulerConfig, setRulerConfig] = useState({
    lengthCm: 20,
    thickness: 58,
    angle: 0,
    x: 170,
    y: 330,
    pageId: pagesLayout[0].pages[0].id,
  });
  const [showPhysicalRuler, setShowPhysicalRuler] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const pendingTasks = todos.filter((t) => !t.done).length;

  return (
    <div className={`hub-app-wrapper ${isMobileMenuOpen ? "mobile-sidebar-active" : ""}`}>
      {/* Mobile Backdrop Overlay */}
      {isMobileMenuOpen && (
        <div
          className="hub-sidebar-backdrop"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-label="Tutup menu sidebar"
        />
      )}

      <Sidebar
        currentMenu={currentMenu}
        onNavigate={navigateTo}
        isSidebarCollapsed={isSidebarCollapsed}
        setIsSidebarCollapsed={setIsSidebarCollapsed}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        onLogout={onLogout}
      />

      <div className="hub-content-viewport">
        {/* GLOBAL HEADER DENGAN TOMBOL SIMPAN CLOUD & PENCARIAN SEMUA DATA */}
        <Header
          currentMenu={currentMenu}
          pendingTasks={pendingTasks}
          cloudStatus={cloudStatus}
          onSaveCloud={handleSaveCloud}
          isMobileMenuOpen={isMobileMenuOpen}
          onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
          todos={todos}
          financeRecords={financeRecords}
          schedules={schedules}
          stickyNotes={stickyNotes}
          savings={savings}
          tryouts={tryouts}
          utbkSyllabus={utbkSyllabus}
          collegeSyllabus={collegeSyllabus}
          todoViewMode={todoViewMode}
          onChangeTodoViewMode={handleTodoViewModeChange}
          onNavigate={navigateTo}
        />

        {/* VIEWPORT KONTEN HALAMAN */}
        <div className="hub-page-body">
          {currentMenu === "dashboard" && (
            <DashboardPage
              onNavigate={navigateTo}
              warRoomConfig={warRoomConfig}
              setWarRoomConfig={setWarRoomConfig}
              deepWorkMinutes={deepWorkMinutes}
            />
          )}

          {currentMenu === "laporan" && (
            <LabWritePage
              paperKey={paperKey}
              setPaperKey={setPaperKey}
              paperTemplate={paperTemplate}
              setPaperTemplate={setPaperTemplate}
              zoom={zoom}
              setZoom={setZoom}
              panOffset={panOffset}
              setPanOffset={setPanOffset}
              elements={elements}
              setElements={setElements}
              pagesLayout={pagesLayout}
              setPagesLayout={setPagesLayout}
              activePageId={activePageId}
              setActivePageId={setActivePageId}
              pagesMarginMap={pagesMarginMap}
              setPagesMarginMap={setPagesMarginMap}
              rulerConfig={rulerConfig}
              setRulerConfig={setRulerConfig}
              showPhysicalRuler={showPhysicalRuler}
              setShowPhysicalRuler={setShowPhysicalRuler}
              isSidebarOpen={isSidebarOpen}
              setIsSidebarOpen={setIsSidebarOpen}
              cloudStatus={cloudStatus}
              setCloudStatus={setCloudStatus}
              saveRef={labWriteSaveRef}
            />
          )}

          {currentMenu === "todolist" && (
            <TodoPage
              todos={todos}
              setTodos={setTodos}
              deepWorkMinutes={deepWorkMinutes}
              setDeepWorkMinutes={setDeepWorkMinutes}
              viewMode={todoViewMode}
            />
          )}

          {currentMenu === "akademik" && (
            <AcademicPage
              warRoomConfig={warRoomConfig}
            />
          )}

          {currentMenu === "finance" && (
            <FinancePage
              financeRecords={financeRecords}
              setFinanceRecords={setFinanceRecords}
              warRoomConfig={warRoomConfig}
            />
          )}

          {currentMenu === "jadwal" && (
            <SchedulePage
              warRoomConfig={warRoomConfig}
            />
          )}

          {currentMenu === "ibadah" && (
            <WorshipPage
              isPeriodTodayHint={isPeriodTodayHint}
            />
          )}

          {currentMenu === "cycle" && (
            <PeriodTrackerPage />
          )}
        </div>
      </div>
    </div>
  );
}
