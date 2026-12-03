import { useState, useEffect, useMemo } from "react";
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
import {
  formatIndoDate,
  formatIndoDateCompact,
  formatIndoDateRangeCompact,
} from "../utils/dateFormatter";
import { formatDateKey, getTodayDateKey } from "../utils/dateUtils";
import {
  notifySuccess,
  notifyEdit,
  notifyDelete,
  notifyInfo,
  notifyError,
} from "../utils/notification";
import ClaySelect from "../components/ClaySelect";
import {
  FLOW_LEVELS,
  MOOD_OPTIONS,
  SYMPTOM_OPTIONS,
  DISCHARGE_OPTIONS,
  LH_TEST_OPTIONS,
  CYCLE_FACTOR_OPTIONS,
  CYCLE_GOAL_OPTIONS,
  PHASE_INFO,
  getCycleSettings,
  saveCycleSettings,
  addDaysToDateKey,
  diffDaysBetweenKeys,
  isDateInRange,
  computeCycleAnalytics,
  computeDailyLogAnalytics,
  classifyCalendarDate,
} from "../utils/cycleUtils";
import {
  syncCyclePeriodForDate,
  syncDailyLogsForPeriodChange,
  syncWorshipUzurForDate,
} from "../utils/cycleSync";

const DAYS_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const EMPTY_DAILY_LOG = {
  isPeriod: false,
  isPeriodEnd: false,
  confirmedOvulation: false,
  flow: "medium",
  moods: [],
  symptoms: [],
  discharge: "none",
  lhTest: "none",
  bbtTemp: "",
  stressLevel: 2,
  cycleFactors: [],
  painLevel: 0,
  energyLevel: 3,
  sleepHours: 7,
  waterGlasses: 6,
  notes: "",
};

export default function PeriodTrackerPage() {
  const [activeTab, setActiveTab] = useState("kalender"); // "kalender" | "analisis" | "panduan"
  const todayKey = getTodayDateKey();

  // Data Firestore
  const [periods, setPeriods] = useState([]);
  const [dailyLogsMap, setDailyLogsMap] = useState({});
  const [cycleSettings, setCycleSettings] = useState(() => getCycleSettings());
  const [draftSettings, setDraftSettings] = useState(() => getCycleSettings());

  // Kalender & Tanggal Terpilih
  const [calMonthDate, setCalMonthDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  // Form State Daily Check-In (disimpan per dateKey agar tidak perlu setState di useEffect)
  const [draftLogsByDate, setDraftLogsByDate] = useState({});
  const [isSavingLog, setIsSavingLog] = useState(false);

  // Modal Tambah / Edit Periode Haid
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState(null);
  const [periodStartInput, setPeriodStartInput] = useState(todayKey);
  const [periodEndInput, setPeriodEndInput] = useState(todayKey);
  const [periodIsOngoing, setPeriodIsOngoing] = useState(false);
  const [periodNotesInput, setPeriodNotesInput] = useState("");

  // Sinkronisasi Firestore: cycle_periods & cycle_daily_logs
  useEffect(() => {
    const unsubPeriods = onSnapshot(
      collection(db, "cycle_periods"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => String(b.startDate || "").localeCompare(String(a.startDate || "")));
        setPeriods(list);
      },
      (err) => console.error("Gagal sinkronisasi cycle_periods:", err),
    );

    const unsubLogs = onSnapshot(
      collection(db, "cycle_daily_logs"),
      (snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = { id: d.id, ...d.data() };
        });
        setDailyLogsMap(map);
      },
      (err) => console.error("Gagal sinkronisasi cycle_daily_logs:", err),
    );

    return () => {
      unsubPeriods();
      unsubLogs();
    };
  }, []);

  // Analitik & Prediksi Siklus
  const analytics = useMemo(
    () => computeCycleAnalytics(periods, cycleSettings, todayKey, dailyLogsMap),
    [periods, cycleSettings, todayKey, dailyLogsMap],
  );

  // Periode yang mencakup selectedDateKey atau baru saja berlangsung 1-3 hari sebelumnya
  const selectedPeriodContext = useMemo(() => {
    const periodsList = analytics.enrichedPeriods || [];
    const matchingPeriod = periodsList.find((p) =>
      isDateInRange(selectedDateKey, p.startDate, p.endDate),
    );
    const continuablePeriod = !matchingPeriod
      ? [...periodsList]
          .reverse()
          .find(
            (p) =>
              p.startDate <= selectedDateKey &&
              selectedDateKey > p.endDate &&
              diffDaysBetweenKeys(p.startDate, selectedDateKey) + 1 <= 14 &&
              p.isOngoing !== false &&
              (p.isOngoing === true || diffDaysBetweenKeys(p.endDate, selectedDateKey) <= 10),
          )
      : null;

    const activeRefPeriod = matchingPeriod || continuablePeriod;
    const inferredPeriodDay = activeRefPeriod
      ? Math.max(1, Math.min(14, diffDaysBetweenKeys(activeRefPeriod.startDate, selectedDateKey) + 1))
      : 1;
    const inferredIsPeriodEnd = Boolean(
      matchingPeriod &&
        matchingPeriod.isOngoing === false &&
        matchingPeriod.endDate === selectedDateKey,
    );

    return {
      matchingPeriod,
      continuablePeriod,
      inferredPeriodDay,
      inferredIsPeriodEnd,
    };
  }, [analytics.enrichedPeriods, selectedDateKey]);

  // Derive logForm untuk tanggal terpilih dari draft atau data tersimpan
  const logForm = useMemo(() => {
    const draft = draftLogsByDate[selectedDateKey];
    if (draft) return draft;
    const existing = dailyLogsMap[selectedDateKey];
    const isCoveredByPeriod = Boolean(selectedPeriodContext.matchingPeriod);
    return {
      ...EMPTY_DAILY_LOG,
      ...(existing || {}),
      isPeriod: isCoveredByPeriod,
      isPeriodEnd: isCoveredByPeriod
        ? (existing?.isPeriodEnd ?? selectedPeriodContext.inferredIsPeriodEnd)
        : false,
      periodDayNumber: isCoveredByPeriod
        ? selectedPeriodContext.inferredPeriodDay
        : (existing?.periodDayNumber ?? selectedPeriodContext.inferredPeriodDay),
      moods: Array.isArray(existing?.moods) ? existing.moods : [],
      symptoms: Array.isArray(existing?.symptoms) ? existing.symptoms : [],
      cycleFactors: Array.isArray(existing?.cycleFactors) ? existing.cycleFactors : [],
      lhTest: existing?.lhTest || "none",
      bbtTemp: existing?.bbtTemp ?? "",
      stressLevel: existing?.stressLevel ?? 2,
    };
  }, [draftLogsByDate, selectedDateKey, dailyLogsMap, selectedPeriodContext]);

  const setLogForm = (updater) => {
    setDraftLogsByDate((prev) => {
      const existing = dailyLogsMap[selectedDateKey];
      const isCoveredByPeriod = Boolean(selectedPeriodContext.matchingPeriod);
      const base = prev[selectedDateKey] || {
        ...EMPTY_DAILY_LOG,
        ...(existing || {}),
        isPeriod: isCoveredByPeriod,
        isPeriodEnd: isCoveredByPeriod
          ? (existing?.isPeriodEnd ?? selectedPeriodContext.inferredIsPeriodEnd)
          : false,
        periodDayNumber: isCoveredByPeriod
          ? selectedPeriodContext.inferredPeriodDay
          : (existing?.periodDayNumber ?? selectedPeriodContext.inferredPeriodDay),
        moods: Array.isArray(existing?.moods) ? existing.moods : [],
        symptoms: Array.isArray(existing?.symptoms) ? existing.symptoms : [],
        cycleFactors: Array.isArray(existing?.cycleFactors) ? existing.cycleFactors : [],
        lhTest: existing?.lhTest || "none",
        bbtTemp: existing?.bbtTemp ?? "",
        stressLevel: existing?.stressLevel ?? 2,
      };
      const nextVal = typeof updater === "function" ? updater(base) : updater;
      return {
        ...prev,
        [selectedDateKey]: nextVal,
      };
    });
  };

  // Grid Kalender Bulanan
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
      const status = classifyCalendarDate(key, analytics);
      const dayLog = dailyLogsMap[key];
      const hasNotesOrSymptoms = Boolean(
        dayLog &&
          ((dayLog.moods && dayLog.moods.length > 0) ||
            (dayLog.symptoms && dayLog.symptoms.length > 0) ||
            (dayLog.cycleFactors && dayLog.cycleFactors.length > 0) ||
            (dayLog.lhTest && dayLog.lhTest !== "none") ||
            Boolean(dayLog.bbtTemp) ||
            dayLog.confirmedOvulation ||
            dayLog.notes),
      );

      cells.push({
        dateKey: key,
        dayNum: d.getDate(),
        isCurrentMonth: d.getMonth() === month,
        isToday: key === todayKey,
        isSelected: key === selectedDateKey,
        ...status,
        flow: dayLog?.flow || null,
        hasNotesOrSymptoms,
      });
    }
    return cells;
  }, [calMonthDate, analytics, dailyLogsMap, todayKey, selectedDateKey]);

  // Analisis Lengkap Seluruh Log Harian (Nyeri, Energi, Tidur, Air, Aliran, Serviks, Gejala, Mood & PMS)
  const logAnalytics = useMemo(
    () => computeDailyLogAnalytics(dailyLogsMap, analytics),
    [dailyLogsMap, analytics],
  );

  // =========================================================================
  // SINKRONISASI TANGGAL HAID KE COLLECTION 'cycle_periods'
  // =========================================================================
  const syncSingleDatePeriodMembership = async (
    dateKey,
    shouldBePeriod,
    confirmedPeriodDay = 1,
    isPeriodEnded = false,
  ) => {
    await syncCyclePeriodForDate(
      dateKey,
      shouldBePeriod,
      analytics.enrichedPeriods,
      confirmedPeriodDay,
      isPeriodEnded,
    );
  };

  const handleMarkPeriodEndedFromLog = async (targetPeriod) => {
    if (!targetPeriod) return;
    try {
      await updateDoc(doc(db, "cycle_periods", targetPeriod.id), {
        isOngoing: false,
        updatedAt: Date.now(),
      });
      await setDoc(
        doc(db, "cycle_daily_logs", selectedDateKey),
        {
          isPeriod: false,
          isPeriodEnd: false,
          dateKey: selectedDateKey,
          updatedAt: Date.now(),
        },
        { merge: true },
      );
      notifyEdit(
        `Periode haid ditandai selesai pada ${formatIndoDate(targetPeriod.endDate)}.`,
        "Haid Selesai Dicatat 🌸",
      );
    } catch (err) {
      console.error("Gagal menandai haid selesai:", err);
      notifyError("Gagal menandai periode haid selesai.");
    }
  };

  // =========================================================================
  // HANDLER LOG HARIAN
  // =========================================================================
  const toggleMultiOption = (field, val) => {
    setLogForm((prev) => {
      const list = prev[field] || [];
      const exists = list.includes(val);
      return {
        ...prev,
        [field]: exists ? list.filter((x) => x !== val) : [...list, val],
      };
    });
  };

  const handleSaveDailyLog = async (e) => {
    e.preventDefault();
    setIsSavingLog(true);
    try {
      const parsedBbt =
        logForm.bbtTemp !== "" && logForm.bbtTemp !== null && logForm.bbtTemp !== undefined
          ? Number(logForm.bbtTemp)
          : "";
      const payloadToSave = {
        ...logForm,
        bbtTemp:
          typeof parsedBbt === "number" && Number.isFinite(parsedBbt) && parsedBbt > 0
            ? Number(parsedBbt.toFixed(2))
            : "",
        dateKey: selectedDateKey,
        updatedAt: Date.now(),
      };
      await setDoc(
        doc(db, "cycle_daily_logs", selectedDateKey),
        payloadToSave,
        { merge: true },
      );
      await syncSingleDatePeriodMembership(
        selectedDateKey,
        Boolean(logForm.isPeriod),
        logForm.periodDayNumber,
        Boolean(logForm.isPeriod && logForm.isPeriodEnd),
      );
      await syncWorshipUzurForDate(selectedDateKey, Boolean(logForm.isPeriod));
      setDraftLogsByDate((prev) => {
        const next = { ...prev };
        delete next[selectedDateKey];
        return next;
      });
      notifySuccess(
        `Catatan harian ${formatIndoDate(selectedDateKey)} tersimpan!`,
        "Log Siklus Disimpan 🌸",
      );
    } catch (err) {
      console.error("Gagal menyimpan log harian siklus:", err);
      notifyError("Gagal menyimpan catatan harian siklus.");
    } finally {
      setIsSavingLog(false);
    }
  };

  const handleClearDailyLog = async () => {
    const confirmed = await askConfirm({
      title: "Hapus Log Tanggal Ini?",
      message: `Hapus catatan gejala & mood pada ${formatIndoDate(selectedDateKey)}?`,
      confirmText: "Ya, Hapus Log",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "cycle_daily_logs", selectedDateKey));
      await syncSingleDatePeriodMembership(selectedDateKey, false);
      await syncWorshipUzurForDate(selectedDateKey, false);
      setDraftLogsByDate((prev) => {
        const next = { ...prev };
        delete next[selectedDateKey];
        return next;
      });
      notifyDelete("Catatan harian pada tanggal tersebut telah dihapus.", "Log Dihapus 🗑️");
    } catch (err) {
      console.error("Gagal menghapus log harian:", err);
    }
  };

  // =========================================================================
  // HANDLER QUICK START / END PERIOD & MODAL PERIODE CRUD
  // =========================================================================
  const openCreatePeriodModal = (startDefault = todayKey, isOngoingDefault = false) => {
    setEditingPeriodId(null);
    setPeriodStartInput(startDefault);
    const defaultOngoing = Boolean(isOngoingDefault);
    setPeriodIsOngoing(defaultOngoing);
    const learnedLen = Math.max(1, analytics.avgPeriodLength || cycleSettings.defaultPeriodLength || 5);
    setPeriodEndInput(
      defaultOngoing
        ? todayKey >= startDefault
          ? todayKey
          : startDefault
        : addDaysToDateKey(startDefault, learnedLen - 1),
    );
    setPeriodNotesInput("");
    setIsPeriodModalOpen(true);
  };

  const openEditPeriodModal = (p) => {
    setEditingPeriodId(p.id);
    setPeriodStartInput(p.startDate);
    setPeriodEndInput(p.endDate || p.startDate);
    setPeriodIsOngoing(Boolean(p.isOngoing));
    setPeriodNotesInput(p.notes || "");
    setIsPeriodModalOpen(true);
  };

  const handleEndPeriodToday = async () => {
    if (!analytics.activeLoggedPeriod) return;
    const confirmed = await askConfirm({
      title: "Tandai Haid Selesai Hari Ini?",
      message: `Perbarui tanggal selesai periode menjadi ${formatIndoDate(todayKey)}?`,
      confirmText: "Ya, Selesai Hari Ini",
      variant: "edit",
    });
    if (!confirmed) return;

    try {
      const prevStart = analytics.activeLoggedPeriod.startDate;
      const prevEnd = analytics.activeLoggedPeriod.endDate;
      await updateDoc(doc(db, "cycle_periods", analytics.activeLoggedPeriod.id), {
        endDate: todayKey,
        isOngoing: false,
        updatedAt: Date.now(),
      });
      await syncDailyLogsForPeriodChange({
        nextStart: prevStart,
        nextEnd: todayKey,
        isOngoing: false,
        prevStart,
        prevEnd,
        existingLogsMap: dailyLogsMap,
      });
      setDraftLogsByDate({});
      notifyEdit("Tanggal selesai haid diperbarui ke hari ini.", "Periode Diperbarui 🌸");
    } catch (err) {
      console.error("Gagal memperbarui akhir haid:", err);
    }
  };

  const handleSavePeriodModal = async (e) => {
    e.preventDefault();
    if (!periodStartInput) return;
    const resolvedEnd = periodIsOngoing
      ? todayKey >= periodStartInput
        ? todayKey
        : periodStartInput
      : periodEndInput && periodEndInput >= periodStartInput
        ? periodEndInput
        : periodStartInput;

    if (editingPeriodId) {
      const confirmed = await askConfirm({
        title: "Simpan Perubahan Periode?",
        message: periodIsOngoing
          ? `Perbarui periode haid dimulai ${formatIndoDate(periodStartInput)} (masih berlangsung)?`
          : `Perbarui periode haid ${formatIndoDate(periodStartInput)} – ${formatIndoDate(resolvedEnd)}?`,
        confirmText: "Ya, Simpan",
        variant: "edit",
      });
      if (!confirmed) return;

      try {
        const oldPeriod = periods.find((p) => p.id === editingPeriodId);
        await updateDoc(doc(db, "cycle_periods", editingPeriodId), {
          startDate: periodStartInput,
          endDate: resolvedEnd,
          isOngoing: Boolean(periodIsOngoing),
          notes: periodNotesInput.trim(),
          updatedAt: Date.now(),
        });
        await syncDailyLogsForPeriodChange({
          nextStart: periodStartInput,
          nextEnd: resolvedEnd,
          isOngoing: Boolean(periodIsOngoing),
          prevStart: oldPeriod?.startDate || null,
          prevEnd: oldPeriod?.endDate || null,
          existingLogsMap: dailyLogsMap,
        });
        if (
          isDateInRange(todayKey, periodStartInput, resolvedEnd) ||
          (oldPeriod && isDateInRange(todayKey, oldPeriod.startDate, oldPeriod.endDate))
        ) {
          await syncWorshipUzurForDate(
            todayKey,
            isDateInRange(todayKey, periodStartInput, resolvedEnd),
          );
        }
        setDraftLogsByDate({});
        notifyEdit("Data periode haid berhasil diperbarui!", "Periode Diperbarui ✏️");
        setIsPeriodModalOpen(false);
        setEditingPeriodId(null);
      } catch (err) {
        console.error("Gagal memperbarui periode haid:", err);
        notifyError("Gagal memperbarui periode haid.");
      }
      return;
    }

    const confirmed = await askConfirm({
      title: "Catat Periode Haid?",
      message: periodIsOngoing
        ? `Mulai catat periode haid dari ${formatIndoDate(periodStartInput)} (sisa hari diprediksi otomatis)?`
        : `Simpan periode haid dari ${formatIndoDate(periodStartInput)} s/d ${formatIndoDate(resolvedEnd)}?`,
      confirmText: "Ya, Simpan Periode",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "cycle_periods"), {
        startDate: periodStartInput,
        endDate: resolvedEnd,
        isOngoing: Boolean(periodIsOngoing),
        notes: periodNotesInput.trim(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await syncDailyLogsForPeriodChange({
        nextStart: periodStartInput,
        nextEnd: resolvedEnd,
        isOngoing: Boolean(periodIsOngoing),
        existingLogsMap: dailyLogsMap,
      });
      if (isDateInRange(todayKey, periodStartInput, resolvedEnd)) {
        await syncWorshipUzurForDate(todayKey, true);
      }
      setDraftLogsByDate({});
      notifySuccess("Periode haid tercatat! Prediksi siklus otomatis diperbarui.", "Periode Tersimpan 🩸");
      setIsPeriodModalOpen(false);
    } catch (err) {
      console.error("Gagal menambah periode haid:", err);
      notifyError("Gagal menyimpan periode haid.");
    }
  };

  const handleDeletePeriod = async (p) => {
    const confirmed = await askConfirm({
      title: "Hapus Riwayat Periode?",
      message: `Hapus periode haid ${formatIndoDate(p.startDate)} – ${formatIndoDate(p.endDate)}?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteDoc(doc(db, "cycle_periods", p.id));
      await syncDailyLogsForPeriodChange({
        prevStart: p.startDate,
        prevEnd: p.endDate,
        existingLogsMap: dailyLogsMap,
      });
      if (isDateInRange(todayKey, p.startDate, p.endDate)) {
        await syncWorshipUzurForDate(todayKey, false);
      }
      setDraftLogsByDate({});
      notifyDelete("Riwayat periode haid telah dihapus.", "Periode Dihapus 🗑️");
    } catch (err) {
      console.error("Gagal menghapus periode:", err);
    }
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    const cleaned = {
      defaultCycleLength: Math.max(18, Math.min(75, Number(draftSettings.defaultCycleLength) || 28)),
      defaultPeriodLength: Math.max(2, Math.min(12, Number(draftSettings.defaultPeriodLength) || 5)),
      lutealLength: Math.max(9, Math.min(18, Number(draftSettings.lutealLength) || 14)),
      useAutoAverage: Boolean(draftSettings.useAutoAverage),
      useDynamicPrediction: draftSettings.useDynamicPrediction !== false,
      autoLearnLuteal: draftSettings.autoLearnLuteal !== false,
      cycleGoal: draftSettings.cycleGoal || "track_health",
      reminderBeforeDays: Math.max(0, Math.min(7, Number(draftSettings.reminderBeforeDays) || 2)),
      reminderEnabled: Boolean(draftSettings.reminderEnabled),
    };
    saveCycleSettings(cleaned);
    setCycleSettings(cleaned);
    setDraftSettings(cleaned);
    notifyInfo("Pengaturan siklus & prediksi berhasil disimpan.", "Pengaturan Disimpan ⚙️");
  };

  const selectedDateStatus = useMemo(
    () => classifyCalendarDate(selectedDateKey, analytics),
    [selectedDateKey, analytics],
  );

  // Hitung progress SVG ring pada Hero
  const currentPhase = PHASE_INFO[analytics.currentPhaseKey] || PHASE_INFO.follicular;
  const ringProgress = analytics.currentCycleDay
    ? Math.min(100, Math.round((analytics.currentCycleDay / analytics.avgCycleLength) * 100))
    : 0;
  const ringCircumference = 2 * Math.PI * 44;
  const ringDashOffset = ringCircumference - (ringProgress / 100) * ringCircumference;

  return (
    <div className="hub-view-container fade-in">
      {/* 1. HERO STATUS & CYCLE RING BANNER */}
      <div className={`war-room-banner cycle-hero-banner ${currentPhase.colorClass}`}>
        <div className="cycle-hero-ring-wrap">
          <svg className="cycle-ring-svg" viewBox="0 0 108 108">
            <circle className="cycle-ring-track" cx="54" cy="54" r="44" />
            <circle
              className="cycle-ring-fill"
              cx="54"
              cy="54"
              r="44"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
            />
          </svg>
          <div className="cycle-ring-center">
            <span className="cycle-ring-day-label">
              {analytics.currentCycleDay ? "HARI KE" : "SIKLUS"}
            </span>
            <span className="cycle-ring-day-num">
              {analytics.currentCycleDay || "—"}
            </span>
          </div>
        </div>

        <div className="war-room-left" style={{ flex: 1 }}>
          <div className="war-room-badge-row">
            <span className="war-room-mode-pill">🌸 CYCLE & HAID TRACKER</span>
            {analytics.latestPeriod && (
              <span className={`cycle-phase-pill ${currentPhase.colorClass}`}>
                {currentPhase.badge}
              </span>
            )}
            {analytics.predictionMeta?.confidenceScore > 0 && (
              <span
                className="cycle-alert-pill confidence"
                title={`Dihitung dari ${analytics.predictionMeta.completedCyclesCount} siklus & biomarker harian`}
              >
                🎯 Akurasi {analytics.predictionMeta.confidenceScore}%
              </span>
            )}
            {analytics.isInPmsWindow && (
              <span className="cycle-alert-pill pms">
                🌙 Jendela PMS (H-{analytics.pmsLeadDays})
              </span>
            )}
            {analytics.bbtShiftDetected && (
              <span className="cycle-alert-pill fertile">
                🌡️ BBT Shift ({analytics.bbtShiftDetected.coverlineTemp}°C)
              </span>
            )}
            {!analytics.bbtShiftDetected && analytics.lhSurgeDate && (
              <span className="cycle-alert-pill fertile">
                🧪 Lonjakan LH ({formatIndoDate(analytics.lhSurgeDate)})
              </span>
            )}
            {!analytics.bbtShiftDetected &&
              !analytics.lhSurgeDate &&
              analytics.ovulationConfirmedByMucus && (
                <span className="cycle-alert-pill fertile">💧 Sinyal Subur Terdeteksi</span>
              )}
            {analytics.follicularDelayDays > 0 && (
              <span className="cycle-alert-pill delay">
                ⏳ Ovulasi Bergeser +{analytics.follicularDelayDays}h
              </span>
            )}
            {analytics.isUpcomingPeriodAlert && (
              <span className="cycle-alert-pill upcoming">
                🔔 Haid {analytics.daysUntilNextPeriod}h Lagi
              </span>
            )}
          </div>

          <h2 className="war-room-target-title">
            {!analytics.latestPeriod ? (
              "Mulai Catat Siklus Pertamamu"
            ) : analytics.isPeriodToday ? (
              <>
                Hari ke-{diffDaysBetweenKeys(analytics.activeLoggedPeriod.startDate, todayKey) + 1}{" "}
                Menstruasi
                {analytics.predictedActivePeriodEnd
                  ? ` (Perkiraan s.d. ${formatIndoDate(analytics.predictedActivePeriodEnd)})`
                  : ""}
              </>
            ) : analytics.daysUntilNextPeriod > 0 ? (
              <>Haid Berikutnya dalam {analytics.daysUntilNextPeriod} Hari</>
            ) : analytics.daysUntilNextPeriod === 0 ? (
              "Perkiraan Hari Pertama Haid Hari Ini"
            ) : (
              <>
                Telat {Math.abs(analytics.daysUntilNextPeriod)} Hari dari Perkiraan
              </>
            )}
          </h2>

          <p className="war-room-affirmation">
            {analytics.latestPeriod ? (
              <>
                💡 <em>{currentPhase.tip}</em>
                {analytics.follicularDelayDays > 0 && (
                  <span className="cycle-hero-sub-signal">
                    {" "}
                    • Faktor penyesuaian:{" "}
                    {analytics.follicularDelayTriggers.join(", ")}.
                  </span>
                )}
              </>
            ) : (
              "Catat tanggal mulai haid terakhir untuk mengaktifkan prediksi adaptif masa subur, ovulasi, dan jadwal haid berikutnya."
            )}
          </p>
        </div>

        <div className="cycle-hero-cta-col">
          {analytics.isPeriodToday ? (
            <button
              type="button"
              className="clay-btn-primary"
              onClick={handleEndPeriodToday}
            >
              ✓ Tandai Haid Selesai Hari Ini
            </button>
          ) : (
            <button
              type="button"
              className="clay-btn-primary cycle-start-btn"
              onClick={() => openCreatePeriodModal(todayKey, true)}
            >
              🩸 Mulai Haid Hari Ini
            </button>
          )}
          <button
            type="button"
            className="clay-btn-secondary"
            onClick={() => openCreatePeriodModal(selectedDateKey, selectedDateKey === todayKey)}
          >
            + Catat Riwayat Periode
          </button>
        </div>
      </div>

      {/* 2. TOP KPI SUMMARY CARDS */}
      <div className="clay-stats-grid">
        <div
          className="clay-stat-card pink-theme interactive-clay"
          onClick={() => setActiveTab("analisis")}
          title={
            analytics.nextPeriodStart
              ? `Prediksi: ${formatIndoDate(analytics.nextPeriodStart)}`
              : undefined
          }
        >
          <div className="clay-icon-box">🩸</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Prediksi Haid Berikut</span>
            <span className="clay-stat-value" style={{ fontSize: "18px" }}>
              {analytics.nextPeriodStart
                ? formatIndoDateCompact(analytics.nextPeriodStart)
                : "Belum Ada"}
            </span>
            <span className="clay-stat-sub">
              {analytics.nextPeriodStart
                ? analytics.nextPeriodEarliest &&
                  analytics.nextPeriodLatest &&
                  analytics.nextPeriodEarliest !== analytics.nextPeriodLatest
                  ? `Rentang: ${formatIndoDateRangeCompact(analytics.nextPeriodEarliest, analytics.nextPeriodLatest)}`
                  : `Keteraturan: ${analytics.regularity}`
                : "Tambahkan min. 1 periode"}
            </span>
          </div>
        </div>

        <div
          className="clay-stat-card purple-theme interactive-clay"
          onClick={() => setActiveTab("analisis")}
        >
          <div className="clay-icon-box">🔄</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Panjang Siklus Adaptif</span>
            <span className="clay-stat-value">{analytics.avgCycleLength} Hari</span>
            <span className="clay-stat-sub">
              {analytics.predictionMeta?.cycleRange
                ? `Riwayat: ${analytics.predictionMeta.cycleRange.min}–${analytics.predictionMeta.cycleRange.max} hari (${analytics.regularity})`
                : "Normal medis: 21–35 hari"}
            </span>
          </div>
        </div>

        <div
          className="clay-stat-card yellow-theme interactive-clay"
          onClick={() => setActiveTab("analisis")}
        >
          <div className="clay-icon-box">⏱️</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Durasi Haid Dinamis</span>
            <span className="clay-stat-value">{analytics.avgPeriodLength} Hari</span>
            <span className="clay-stat-sub">
              {analytics.predictionMeta?.completedPeriodsCount > 0
                ? `Aktual dari ${analytics.predictionMeta.completedPeriodsCount} periode selesai`
                : "Estimasi awal (menunggu selesai)"}
            </span>
          </div>
        </div>

        <div
          className="clay-stat-card green-theme interactive-clay"
          onClick={() => setActiveTab("kalender")}
          title={
            analytics.ovulationDate
              ? `Ovulasi: ${formatIndoDate(analytics.ovulationDate)} (${analytics.ovulationSource})`
              : undefined
          }
        >
          <div className="clay-icon-box">✨</div>
          <div className="clay-stat-meta">
            <span className="clay-stat-label">Perkiraan Ovulasi & Subur</span>
            <span className="clay-stat-value" style={{ fontSize: "18px" }}>
              {analytics.ovulationDate
                ? formatIndoDateCompact(analytics.ovulationDate)
                : "Menunggu Data"}
            </span>
            <span className="clay-stat-sub">
              {analytics.fertileStart
                ? `Subur: ${formatIndoDateRangeCompact(analytics.fertileStart, analytics.fertileEnd)}`
                : "Jendela subur otomatis dihitung"}
            </span>
          </div>
        </div>
      </div>

      {/* 3. NAVIGATION TABS */}
      <div className="academic-page-top-nav">
        <button
          type="button"
          className={`academic-nav-tab-btn ${activeTab === "kalender" ? "active" : ""}`}
          onClick={() => setActiveTab("kalender")}
        >
          <span className="academic-tab-icon">📅</span>
          <span className="academic-tab-title">Kalender & Log Gejala</span>
        </button>

        <button
          type="button"
          className={`academic-nav-tab-btn ${activeTab === "analisis" ? "active" : ""}`}
          onClick={() => setActiveTab("analisis")}
        >
          <span className="academic-tab-icon">📈</span>
          <span className="academic-tab-title">Riwayat Siklus & Analisis</span>
        </button>

        <button
          type="button"
          className={`academic-nav-tab-btn ${activeTab === "panduan" ? "active" : ""}`}
          onClick={() => setActiveTab("panduan")}
        >
          <span className="academic-tab-icon">⚙️</span>
          <span className="academic-tab-title">Pengaturan & Panduan Fase</span>
        </button>
      </div>

      {/* =====================================================================
          TAB 1: KALENDER SIKLUS & DAILY CHECK-IN
          ===================================================================== */}
      {activeTab === "kalender" && (
        <div className="cycle-calendar-workspace">
          {/* KIRI: KALENDER SIKLUS LENGKAP */}
          <div className="clay-card-3d cycle-calendar-card">
            <div className="todo-cal-toolbar" style={{ marginBottom: "10px" }}>
              <div className="todo-cal-period-group">
                <div className="full-calendar-nav">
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
                  <button
                    type="button"
                    className="todo-cal-today-btn"
                    onClick={() => {
                      const now = new Date();
                      setCalMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
                      setSelectedDateKey(todayKey);
                    }}
                  >
                    Hari Ini
                  </button>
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
                <h3 className="todo-cal-period-title">
                  {calMonthDate.toLocaleDateString("id-ID", {
                    month: "long",
                    year: "numeric",
                  })}
                </h3>
              </div>
            </div>

            <div className="cycle-cal-weekdays">
              {DAYS_SHORT.map((d, i) => (
                <span key={d} className={i === 6 ? "sunday" : ""}>
                  {d}
                </span>
              ))}
            </div>

            <div className="cycle-cal-grid">
              {monthCalendarCells.map((cell) => {
                const statusClass = cell.isLoggedPeriod
                  ? "is-period-logged"
                  : cell.isPredictedPeriod
                    ? "is-period-predicted"
                    : cell.isOvulation
                      ? "is-ovulation"
                      : cell.isFertile
                        ? "is-fertile"
                        : cell.isPms
                          ? "is-pms"
                          : cell.isLuteal
                            ? "is-luteal"
                            : cell.isFollicular
                              ? "is-follicular"
                              : "";

                const phaseTitle = cell.isLoggedPeriod
                  ? "Fase Menstruasi (Tercatat)"
                  : cell.isPredictedPeriod
                    ? "Prediksi Menstruasi"
                    : cell.isOvulation
                      ? "Hari Ovulasi"
                      : cell.isFertile
                        ? "Masa Subur"
                        : cell.isPms
                          ? "Fase Luteal (Jendela PMS)"
                          : cell.isLuteal
                            ? "Fase Luteal"
                            : cell.isFollicular
                              ? "Fase Folikular"
                              : "";

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    title={phaseTitle || undefined}
                    className={`cycle-cal-cell ${
                      !cell.isCurrentMonth ? "muted" : ""
                    } ${cell.isToday ? "is-today" : ""} ${
                      cell.isSelected ? "is-selected" : ""
                    } ${statusClass}`}
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                  >
                    <span className="cycle-cal-num">{cell.dayNum}</span>
                    <div className="cycle-cal-badges">
                      {cell.isLoggedPeriod && <span className="cycle-badge-icon">🩸</span>}
                      {!cell.isLoggedPeriod && cell.isPredictedPeriod && (
                        <span className="cycle-badge-icon">🌸</span>
                      )}
                      {!cell.isLoggedPeriod && cell.isOvulation && (
                        <span className="cycle-badge-icon">🌟</span>
                      )}
                      {!cell.isLoggedPeriod && !cell.isOvulation && cell.isFertile && (
                        <span className="cycle-badge-icon">🌿</span>
                      )}
                      {!cell.isLoggedPeriod &&
                        !cell.isPredictedPeriod &&
                        !cell.isOvulation &&
                        !cell.isFertile &&
                        cell.isFollicular && <span className="cycle-badge-icon">🌷</span>}
                      {!cell.isLoggedPeriod &&
                        !cell.isPredictedPeriod &&
                        !cell.isOvulation &&
                        !cell.isFertile &&
                        cell.isLuteal &&
                        !cell.isPms && <span className="cycle-badge-icon">🍂</span>}
                      {!cell.isLoggedPeriod &&
                        !cell.isPredictedPeriod &&
                        !cell.isOvulation &&
                        !cell.isFertile &&
                        cell.isPms && <span className="cycle-badge-icon">🌙</span>}
                      {cell.hasNotesOrSymptoms && (
                        <span className="cycle-symptom-dot" title="Ada catatan gejala/mood" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* LEGEND KALENDER (4 FASE LENGKAP) */}
            <div className="cycle-cal-legend">
              <span><i className="c-leg logged" /> 🩸 Menstruasi</span>
              <span><i className="c-leg predicted" /> 🌸 Prediksi Haid</span>
              <span><i className="c-leg follicular" /> 🌷 Folikular</span>
              <span><i className="c-leg fertile" /> 🌿 Masa Subur</span>
              <span><i className="c-leg ovulation" /> 🌟 Ovulasi</span>
              <span><i className="c-leg luteal" /> 🍂 Luteal</span>
              <span><i className="c-leg pms" /> 🌙 Jendela PMS</span>
              <span><i className="c-leg dot" /> Catatan</span>
            </div>
          </div>

          {/* KANAN: PANEL LOG HARIAN TANGGAL TERPILIH */}
          <form className="clay-card-3d cycle-daily-log-card" onSubmit={handleSaveDailyLog}>
            <div className="cycle-log-header">
              <div>
                <h3 className="clay-card-title" style={{ fontSize: "17px" }}>
                  Log Harian: {formatIndoDate(selectedDateKey)}
                </h3>
              </div>
              <div className="cycle-log-header-right">
                {selectedDateStatus.phaseKey && PHASE_INFO[selectedDateStatus.phaseKey] && (
                  <span
                    className={`cycle-phase-pill ${PHASE_INFO[selectedDateStatus.phaseKey].colorClass}`}
                  >
                    {PHASE_INFO[selectedDateStatus.phaseKey].badge}
                    {selectedDateStatus.isPms ? " • Jendela PMS" : ""}
                    {selectedDateStatus.isPredictedPeriod && !selectedDateStatus.isLoggedPeriod
                      ? " (Prediksi)"
                      : ""}
                  </span>
                )}
                {dailyLogsMap[selectedDateKey] && (
                  <button
                    type="button"
                    className="hub-btn-icon-danger"
                    onClick={handleClearDailyLog}
                    title="Hapus log tanggal ini"
                  >
                    🗑️
                  </button>
                )}
              </div>
            </div>

            <div className="cycle-daily-log-scroll">
              {/* STATUS HAID, HARI KE- & OVULASI */}
            <div className="cycle-period-toggle-box">
              <div className="cycle-period-top-row">
                <label className="todo-edit-done-toggle" style={{ margin: 0 }}>
                  <input
                    type="checkbox"
                    className="clay-checkbox"
                    checked={Boolean(logForm.isPeriod)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setLogForm((prev) => ({
                        ...prev,
                        isPeriod: checked,
                        isPeriodEnd: checked ? prev.isPeriodEnd : false,
                        periodDayNumber: checked
                          ? prev.periodDayNumber > 1
                            ? prev.periodDayNumber
                            : selectedPeriodContext.inferredPeriodDay
                          : prev.periodDayNumber,
                        confirmedOvulation: checked ? false : prev.confirmedOvulation,
                      }));
                    }}
                  />
                  <span>🩸 Sedang haid</span>
                </label>

                {logForm.isPeriod ? (
                  <div className="cycle-period-day-inline">
                    <span className="cycle-mini-label">Hari ke-</span>
                    <input
                      type="number"
                      min="1"
                      max="14"
                      className="clay-form-input cycle-period-day-input"
                      value={logForm.periodDayNumber ?? 1}
                      onChange={(e) =>
                        setLogForm((prev) => ({
                          ...prev,
                          periodDayNumber: Math.max(1, Math.min(14, Number(e.target.value) || 1)),
                        }))
                      }
                    />
                    <span className="cycle-period-day-hint">
                      {(Number(logForm.periodDayNumber) || 1) > 1
                        ? `Mulai ${formatIndoDate(
                            addDaysToDateKey(
                              selectedDateKey,
                              -((Number(logForm.periodDayNumber) || 1) - 1),
                            ),
                          )}`
                        : "Awal siklus"}
                    </span>
                  </div>
                ) : (
                  <label
                    className="cycle-ovul-confirm-toggle"
                    title="Centang jika hasil tes/tanda tubuh menunjukkan hari ini adalah hari ovulasi sebenarnya"
                  >
                    <input
                      type="checkbox"
                      className="clay-checkbox"
                      checked={Boolean(logForm.confirmedOvulation)}
                      onChange={(e) =>
                        setLogForm((prev) => ({
                          ...prev,
                          confirmedOvulation: e.target.checked,
                        }))
                      }
                    />
                    <span>🌟 Konfirmasi Ovulasi</span>
                  </label>
                )}
              </div>

              {logForm.isPeriod ? (
                <>
                  <div className="cycle-flow-selector">
                    <div className="cycle-flow-pills">
                      {FLOW_LEVELS.map((f) => (
                        <button
                          key={f.value}
                          type="button"
                          className={`cycle-chip-btn flow ${
                            logForm.flow === f.value ? "active" : ""
                          }`}
                          onClick={() =>
                            setLogForm((prev) => ({ ...prev, flow: f.value }))
                          }
                        >
                          {"💧".repeat(Math.min(3, f.drops))} {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="cycle-period-end-row">
                    <label className="todo-edit-done-toggle" style={{ margin: 0 }}>
                      <input
                        type="checkbox"
                        className="clay-checkbox"
                        checked={Boolean(logForm.isPeriodEnd)}
                        onChange={(e) =>
                          setLogForm((prev) => ({
                            ...prev,
                            isPeriodEnd: e.target.checked,
                          }))
                        }
                      />
                      <span>✓ Haid sudah selesai di tanggal ini (hari terakhir)</span>
                    </label>
                  </div>
                </>
              ) : (
                selectedPeriodContext.continuablePeriod &&
                selectedPeriodContext.continuablePeriod.isOngoing !== false && (
                  <div className="cycle-period-end-banner">
                    <span>
                      Haid terakhir tercatat s.d.{" "}
                      <strong>
                        {formatIndoDate(selectedPeriodContext.continuablePeriod.endDate)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      className="cycle-period-end-btn"
                      onClick={() =>
                        handleMarkPeriodEndedFromLog(
                          selectedPeriodContext.continuablePeriod,
                        )
                      }
                    >
                      ✓ Tandai Haid Selesai
                    </button>
                  </div>
                )
              )}
            </div>

            {/* MOOD */}
            <div className="cycle-log-section">
              <span className="cycle-mini-label">Suasana Hati (Mood)</span>
              <div className="cycle-chips-wrap">
                {MOOD_OPTIONS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    className={`cycle-chip-btn mood ${
                      (logForm.moods || []).includes(m.value) ? "active" : ""
                    }`}
                    onClick={() => toggleMultiOption("moods", m.value)}
                  >
                    {m.icon} {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* GEJALA FISIK */}
            <div className="cycle-log-section">
              <span className="cycle-mini-label">Gejala Fisik</span>
              <div className="cycle-chips-wrap">
                {SYMPTOM_OPTIONS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    className={`cycle-chip-btn symptom ${
                      (logForm.symptoms || []).includes(s.value) ? "active" : ""
                    }`}
                    onClick={() => toggleMultiOption("symptoms", s.value)}
                  >
                    {s.icon} {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* NYERI, ENERGI & CAIRAN SERVIKS */}
            <div className="clay-form-row-2">
              <div className="clay-form-group">
                <label className="clay-form-label">
                  Tingkat Nyeri / Kram ({logForm.painLevel}/5)
                </label>
                <div className="cycle-scale-row">
                  {[0, 1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`cycle-scale-btn ${
                        Number(logForm.painLevel) === lvl ? "active" : ""
                      }`}
                      onClick={() =>
                        setLogForm((prev) => ({ ...prev, painLevel: lvl }))
                      }
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">
                  Tingkat Energi ({logForm.energyLevel}/5)
                </label>
                <div className="cycle-scale-row">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`cycle-scale-btn energy ${
                        Number(logForm.energyLevel) === lvl ? "active" : ""
                      }`}
                      onClick={() =>
                        setLogForm((prev) => ({ ...prev, energyLevel: lvl }))
                      }
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="cycle-log-triple-row">
              <div className="clay-form-group">
                <label className="clay-form-label">Cairan Serviks</label>
                <ClaySelect
                  compact
                  value={logForm.discharge || "none"}
                  onChange={(val) =>
                    setLogForm((prev) => ({ ...prev, discharge: val }))
                  }
                  options={DISCHARGE_OPTIONS}
                />
              </div>
              <div className="clay-form-group">
                <label className="clay-form-label">Tes Ovulasi (LH)</label>
                <ClaySelect
                  compact
                  value={logForm.lhTest || "none"}
                  onChange={(val) =>
                    setLogForm((prev) => ({ ...prev, lhTest: val }))
                  }
                  options={LH_TEST_OPTIONS}
                />
              </div>
              <div className="clay-form-group">
                <label className="clay-form-label" title="Suhu tubuh pagi hari sebelum bangun dari kasur">
                  Suhu Basal (°C)
                </label>
                <input
                  type="number"
                  min="35.0"
                  max="38.5"
                  step="0.01"
                  placeholder="36.50"
                  className="clay-form-input"
                  value={logForm.bbtTemp ?? ""}
                  onChange={(e) =>
                    setLogForm((prev) => ({
                      ...prev,
                      bbtTemp: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="cycle-log-triple-row">
              <div className="clay-form-group">
                <label className="clay-form-label">Tidur (Jam)</label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  className="clay-form-input"
                  value={logForm.sleepHours ?? 7}
                  onChange={(e) =>
                    setLogForm((prev) => ({
                      ...prev,
                      sleepHours: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div className="clay-form-group">
                <label className="clay-form-label">Air (Gelas)</label>
                <input
                  type="number"
                  min="0"
                  max="25"
                  className="clay-form-input"
                  value={logForm.waterGlasses ?? 6}
                  onChange={(e) =>
                    setLogForm((prev) => ({
                      ...prev,
                      waterGlasses: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div className="clay-form-group">
                <label className="clay-form-label">
                  Stres ({logForm.stressLevel ?? 2}/5)
                </label>
                <div className="cycle-scale-row">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={`stress_${lvl}`}
                      type="button"
                      className={`cycle-scale-btn stress ${
                        Number(logForm.stressLevel ?? 2) === lvl ? "active" : ""
                      }`}
                      onClick={() =>
                        setLogForm((prev) => ({ ...prev, stressLevel: lvl }))
                      }
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* FAKTOR SIKLUS (MEMENGARUHI OVULASI & BBT) */}
            <div className="cycle-log-section">
              <span className="cycle-mini-label">Faktor Harian (Opsional • Membantu Kalibrasi Ovulasi)</span>
              <div className="cycle-chips-wrap">
                {CYCLE_FACTOR_OPTIONS.map((cf) => (
                  <button
                    key={cf.value}
                    type="button"
                    className={`cycle-chip-btn factor ${
                      (logForm.cycleFactors || []).includes(cf.value) ? "active" : ""
                    }`}
                    onClick={() => toggleMultiOption("cycleFactors", cf.value)}
                  >
                    {cf.icon} {cf.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="clay-form-group">
              <label className="clay-form-label">Catatan Harian</label>
              <textarea
                className="clay-form-input"
                rows={2}
                placeholder="Misal: minum air hangat, nyeri berkurang setelah istirahat..."
                value={logForm.notes || ""}
                onChange={(e) =>
                  setLogForm((prev) => ({ ...prev, notes: e.target.value }))
                }
              />
            </div>
            </div>

            <div className="cycle-daily-log-footer">
              <button
                type="submit"
                className="clay-btn-primary"
                style={{ width: "100%", justifyContent: "center" }}
                disabled={isSavingLog}
              >
                {isSavingLog ? "⏳ Menyimpan..." : "💾 Simpan Log Harian"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =====================================================================
          TAB 2: RIWAYAT SIKLUS & ANALISIS
          ===================================================================== */}
      {activeTab === "analisis" && (
        <div className="cycle-analysis-grid">
          {/* KIRI: RIWAYAT PERIODE HAID */}
          <div className="clay-card-3d">
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Riwayat Periode Menstruasi</h3>
              </div>
              <button
                type="button"
                className="clay-btn-primary"
                onClick={() => openCreatePeriodModal(todayKey, false)}
              >
                + Tambah Periode
              </button>
            </div>

            <div className="cycle-history-list">
              {analytics.enrichedPeriods.length > 0 ? (
                [...analytics.enrichedPeriods].reverse().map((p) => (
                  <div key={p.id} className="cycle-history-item">
                    <div className="cycle-history-info">
                      <div className="cycle-history-dates">
                        <span>🩸 {formatIndoDate(p.startDate)}</span>
                        <span>→</span>
                        <span>
                          {p.isOngoing ? "Masih berlangsung" : formatIndoDate(p.endDate)}
                        </span>
                      </div>
                      <div className="cycle-history-badges">
                        <span className="queue-prio-badge urgent">
                          {p.isOngoing
                            ? `Hari ke-${p.durationDays}`
                            : `Durasi: ${p.durationDays} Hari`}
                        </span>
                        {p.cycleLength ? (
                          <span className="queue-cat-badge">
                            Panjang Siklus: {p.cycleLength} Hari
                          </span>
                        ) : (
                          <span className="cycle-ongoing-pill">Siklus Berjalan</span>
                        )}
                      </div>
                      {p.notes && <p className="ibadah-hafalan-notes">📝 {p.notes}</p>}
                    </div>
                    <div className="todo-row-actions">
                      <button
                        type="button"
                        className="hub-btn-icon-edit"
                        onClick={() => openEditPeriodModal(p)}
                        title="Edit periode haid"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        className="hub-btn-icon-danger"
                        onClick={() => handleDeletePeriod(p)}
                        title="Hapus periode"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="todo-cal-queue-empty">
                  <span>🩸</span>
                  <p>Belum ada riwayat periode haid yang dicatat.</p>
                </div>
              )}
            </div>
          </div>

          {/* 2. KALIBRASI & AKURASI MODEL PREDIKSI */}
          <div className="clay-card-3d cycle-calibration-card">
              <div className="clay-card-header" style={{ marginBottom: "10px" }}>
                <div>
                  <h3 className="clay-card-title">Kalibrasi & Akurasi Model Prediksi</h3>
                </div>
                {analytics.predictionMeta?.confidenceScore > 0 && (
                  <span className="cycle-alert-pill confidence">
                    {analytics.predictionMeta.confidenceScore}% ({analytics.predictionMeta.confidenceLabel})
                  </span>
                )}
              </div>

              {analytics.latestPeriod ? (
                <>
                  <div className="cycle-confidence-track">
                    <div
                      className="cycle-confidence-fill"
                      style={{ width: `${analytics.predictionMeta?.confidenceScore || 0}%` }}
                    />
                  </div>

                  <div className="cycle-calibration-grid">
                    <div className="cycle-cal-param">
                      <span className="cycle-cal-param-label">🔄 Panjang Siklus</span>
                      <strong>{analytics.avgCycleLength} hari</strong>
                      <small>
                        {analytics.predictionMeta?.completedCyclesCount > 0
                          ? `Std dev ±${analytics.predictionMeta.cycleStdDev}h dari ${analytics.predictionMeta.completedCyclesCount} siklus`
                          : "Belum ada siklus selesai"}
                        {analytics.predictionMeta?.missedCyclesDetected > 0
                          ? ` • ${analytics.predictionMeta.missedCyclesDetected} gap diredam`
                          : ""}
                      </small>
                    </div>

                    <div className="cycle-cal-param">
                      <span className="cycle-cal-param-label">🩸 Durasi Menstruasi</span>
                      <strong>{analytics.avgPeriodLength} hari</strong>
                      <small>
                        {analytics.predictionMeta?.flowPredictionNote ||
                          (analytics.predictionMeta?.completedPeriodsCount > 0
                            ? `Belajar dari ${analytics.predictionMeta.completedPeriodsCount} periode selesai`
                            : "Menggunakan estimasi awal")}
                      </small>
                    </div>

                    <div className="cycle-cal-param">
                      <span className="cycle-cal-param-label">🧬 Fase Luteal Pribadi</span>
                      <strong>{analytics.lutealLength} hari</strong>
                      <small>
                        {analytics.predictionMeta?.lutealLearned
                          ? `Dipelajari dari ${analytics.predictionMeta.lutealObservedCount} siklus ber-ovulasi`
                          : "Standar (catat BBT/LH/ovulasi agar terkalibrasi)"}
                      </small>
                    </div>

                    <div className="cycle-cal-param">
                      <span className="cycle-cal-param-label">✨ Sumber Ovulasi Aktif</span>
                      <strong>{analytics.ovulationSource}</strong>
                      <small>
                        {analytics.bbtShiftDetected
                          ? `Coverline ${analytics.bbtShiftDetected.coverlineTemp}°C • naik sejak ${formatIndoDate(analytics.bbtShiftDetected.shiftStartDate)}`
                          : analytics.lhSurgeDate
                            ? `Lonjakan LH pada ${formatIndoDate(analytics.lhSurgeDate)}`
                            : analytics.fertileMucusSignalDate
                              ? `Cairan subur pada ${formatIndoDate(analytics.fertileMucusSignalDate)}`
                              : analytics.follicularDelayDays > 0
                                ? `Bergeser +${analytics.follicularDelayDays}h (${analytics.follicularDelayTriggers.join(", ")})`
                                : "Belum ada biomarker ovulasi siklus ini"}
                      </small>
                    </div>

                    <div className="cycle-cal-param">
                      <span className="cycle-cal-param-label">🌙 Jendela PMS</span>
                      <strong>H-{analytics.pmsLeadDays} s.d. H-1</strong>
                      <small>
                        {analytics.predictionMeta?.pmsLearned
                          ? `Pola pribadi dari ${analytics.predictionMeta.pmsSampleCount} siklus`
                          : "Default (isi log gejala pra-haid agar personal)"}
                      </small>
                    </div>

                    <div className="cycle-cal-param">
                      <span className="cycle-cal-param-label">🌡️ BBT & Stres Rata-rata</span>
                      <strong>
                        {logAnalytics.avgBbt ? `${logAnalytics.avgBbt}°C` : "—"} •{" "}
                        {logAnalytics.avgStress ? `Stres ${logAnalytics.avgStress}/5` : "Stres —"}
                      </strong>
                      <small>
                        {logAnalytics.bbtCountAll > 0
                          ? `${logAnalytics.bbtCountAll} log suhu • ${logAnalytics.lhPositiveCount}x LH positif`
                          : "Isi Suhu Basal & Stres di log harian"}
                      </small>
                    </div>
                  </div>
                </>
              ) : (
                <p className="empty-state-text">
                  Catat minimal 1 periode haid dan log harian untuk mengaktifkan kalibrasi personal.
                </p>
              )}
            </div>

<div className="clay-card-3d cycle-patterns-card">
              <div className="clay-card-header" style={{ marginBottom: "14px" }}>
                <div>
                  <h3 className="clay-card-title">Pola Gejala, Tubuh & Prediksi PMS</h3>
                </div>
              </div>

              {/* Ringkasan Metrik Tubuh (Nyeri, Energi, Tidur, Hidrasi) */}
              <div className="cycle-body-metrics-grid">
                <div className="cycle-body-metric-tile pain">
                  <span className="cycle-metric-label">😣 Rata-rata Nyeri</span>
                  <strong className="cycle-metric-value">
                    {logAnalytics.avgPainPeriod !== null
                      ? `${logAnalytics.avgPainPeriod}/5`
                      : logAnalytics.avgPainAll !== null
                        ? `${logAnalytics.avgPainAll}/5`
                        : "—"}
                  </strong>
                  <span className="cycle-metric-sub">
                    {logAnalytics.peakPainPeriodDay
                      ? `Puncak hari ke-${logAnalytics.peakPainPeriodDay} haid`
                      : "Skala 0–5 saat haid"}
                  </span>
                </div>

                <div className="cycle-body-metric-tile energy">
                  <span className="cycle-metric-label">⚡ Energi Harian</span>
                  <strong className="cycle-metric-value">
                    {logAnalytics.avgEnergyAll !== null ? `${logAnalytics.avgEnergyAll}/5` : "—"}
                  </strong>
                  <span className="cycle-metric-sub">
                    {logAnalytics.avgEnergyPeriod !== null && logAnalytics.avgEnergyNonPeriod !== null
                      ? `Haid ${logAnalytics.avgEnergyPeriod} • Biasa ${logAnalytics.avgEnergyNonPeriod}`
                      : "Skala 1–5"}
                  </span>
                </div>

                <div className="cycle-body-metric-tile sleep">
                  <span className="cycle-metric-label">😴 Durasi Tidur</span>
                  <strong className="cycle-metric-value">
                    {logAnalytics.avgSleepAll !== null ? `${logAnalytics.avgSleepAll} jam` : "—"}
                  </strong>
                  <span className="cycle-metric-sub">
                    {logAnalytics.sleepStatus || "Target ideal 7–9 jam"}
                  </span>
                </div>

                <div className="cycle-body-metric-tile water">
                  <span className="cycle-metric-label">💧 Asupan Air</span>
                  <strong className="cycle-metric-value">
                    {logAnalytics.avgWaterAll !== null ? `${logAnalytics.avgWaterAll} gls` : "—"}
                  </strong>
                  <span className="cycle-metric-sub">
                    {logAnalytics.hydrationPct !== null
                      ? `${logAnalytics.hydrationPct}% target (8 gls)`
                      : "Target 8 gelas/hari"}
                  </span>
                </div>
              </div>

              {/* Ringkasan Aliran Haid, Cairan Serviks & Prediksi PMS */}
              <div className="cycle-insights-banner-row">
                <div className="cycle-insight-chip">
                  <span className="cycle-insight-chip-title">🩸 Aliran Dominan</span>
                  <strong>
                    {logAnalytics.dominantFlow
                      ? `${logAnalytics.dominantFlow.label} (${logAnalytics.dominantFlow.count}x)`
                      : "Belum tercatat"}
                  </strong>
                  {logAnalytics.heavyFlowAlert && (
                    <span className="cycle-insight-warning">⚠️ Terdeteksi aliran deras berulang</span>
                  )}
                </div>

                <div className="cycle-insight-chip">
                  <span className="cycle-insight-chip-title">💧 Cairan Serviks</span>
                  <strong>
                    {logAnalytics.topDischarge
                      ? `${logAnalytics.topDischarge.label} (${logAnalytics.topDischarge.count}x)`
                      : "Belum tercatat"}
                  </strong>
                  <span className="cycle-insight-sub">
                    {logAnalytics.fertileMucusDaysCount > 0
                      ? `${logAnalytics.fertileMucusDaysCount} hari sinyal subur tercatat`
                      : "Bantu akurasi prediksi ovulasi"}
                  </span>
                </div>

                <div className="cycle-insight-chip pms">
                  <span className="cycle-insight-chip-title">🌙 Prediksi Jendela PMS</span>
                  <strong>
                    {analytics.pmsStart && analytics.pmsEnd
                      ? `${formatIndoDate(analytics.pmsStart)} – ${formatIndoDate(analytics.pmsEnd)}`
                      : "Butuh 1 data haid"}
                  </strong>
                  <span className="cycle-insight-sub">
                    {logAnalytics.pmsTopSymptoms.length > 0
                      ? `Sering: ${logAnalytics.pmsTopSymptoms
                          .slice(0, 2)
                          .map((s) => `${s.meta.icon} ${s.meta.label}`)
                          .join(", ")}`
                      : logAnalytics.pmsTopMoods.length > 0
                        ? `Mood: ${logAnalytics.pmsTopMoods
                            .slice(0, 2)
                            .map((m) => `${m.meta.icon} ${m.meta.label}`)
                            .join(", ")}`
                        : `${analytics.pmsLeadDays} hari sebelum haid berikutnya`}
                  </span>
                </div>
              </div>

              <div className="cycle-patterns-split">
                <div>
                  <h4 className="cycle-mini-heading">😣 Gejala Fisik</h4>
                  {logAnalytics.topSymptoms.length > 0 ? (
                    <div className="cycle-pattern-list">
                      {logAnalytics.topSymptoms.map((s) => (
                        <div key={s.key} className="cycle-pattern-row">
                          <span>
                            {s.meta.icon} {s.meta.label}
                          </span>
                          <span className="queue-prio-badge urgent">{s.count}x</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="cycle-muted-note">Belum ada catatan gejala.</p>
                  )}
                </div>

                <div>
                  <h4 className="cycle-mini-heading">😊 Suasana Hati</h4>
                  {logAnalytics.topMoods.length > 0 ? (
                    <div className="cycle-pattern-list">
                      {logAnalytics.topMoods.map((m) => (
                        <div key={m.key} className="cycle-pattern-row">
                          <span>
                            {m.meta.icon} {m.meta.label}
                          </span>
                          <span className="queue-cat-badge">{m.count}x</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="cycle-muted-note">Belum ada catatan mood.</p>
                  )}
                </div>
              </div>
            </div>
            
            <div className="clay-card-3d">
              <div className="clay-card-header" style={{ marginBottom: "12px" }}>
                <div>
                  <h3 className="clay-card-title">Tren Panjang Siklus & Durasi</h3>
                </div>
              </div>

              {analytics.enrichedPeriods.length > 0 ? (
                <div className="cycle-bars-list">
                  {analytics.enrichedPeriods.slice(-6).map((p) => {
                    const cyclePct = p.cycleLength
                      ? Math.min(100, Math.round((p.cycleLength / 45) * 100))
                      : Math.min(100, Math.round((analytics.avgCycleLength / 45) * 100));
                    const durPct = Math.min(100, Math.round((p.durationDays / 12) * 100));
                    return (
                      <div key={`bar_${p.id}`} className="cycle-bar-row">
                        <span className="cycle-bar-date">
                          {new Date(`${p.startDate}T12:00:00`).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                        <div className="cycle-bar-tracks">
                          <div className="cycle-bar-track-wrap">
                            <div
                              className="cycle-bar-fill cycle"
                              style={{ width: `${cyclePct}%` }}
                            />
                            <span>
                              {p.cycleLength ? `${p.cycleLength}h siklus` : "Siklus berjalan"}
                            </span>
                          </div>
                          <div className="cycle-bar-track-wrap">
                            <div
                              className="cycle-bar-fill period"
                              style={{ width: `${durPct}%` }}
                            />
                            <span>{p.durationDays}h haid</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="empty-state-text">
                  Tambahkan riwayat periode untuk melihat grafik tren siklusmu.
                </p>
              )}
            </div>

            
        </div>
      )}

      {/* =====================================================================
          TAB 3: PENGATURAN SIKLUS & PANDUAN FASE
          ===================================================================== */}
      {activeTab === "panduan" && (
        <div className="cycle-settings-guide-grid">
          {/* PENGATURAN SIKLUS */}
          <form className="clay-card-3d" onSubmit={handleSaveSettings}>
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Pengaturan Prediksi Siklus</h3>
              </div>
            </div>

            <div className="clay-modal-form" style={{ padding: 0 }}>
              <div className="clay-form-group">
                <label className="clay-form-label">Tujuan & Karakteristik Siklus</label>
                <ClaySelect
                  value={draftSettings.cycleGoal || "track_health"}
                  onChange={(val) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      cycleGoal: val,
                    }))
                  }
                  options={CYCLE_GOAL_OPTIONS}
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Panjang Siklus Awal / Fallback (Hari)</label>
                  <input
                    type="number"
                    min="18"
                    max="75"
                    className="clay-form-input"
                    value={draftSettings.defaultCycleLength}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        defaultCycleLength: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Durasi Haid Awal / Fallback (Hari)</label>
                  <input
                    type="number"
                    min="2"
                    max="12"
                    className="clay-form-input"
                    value={draftSettings.defaultPeriodLength}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        defaultPeriodLength: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Fase Luteal Fallback (Hari)</label>
                  <input
                    type="number"
                    min="9"
                    max="18"
                    className="clay-form-input"
                    value={draftSettings.lutealLength}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        lutealLength: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Ingatkan H- berapa sebelum haid</label>
                  <input
                    type="number"
                    min="0"
                    max="7"
                    className="clay-form-input"
                    value={draftSettings.reminderBeforeDays}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        reminderBeforeDays: e.target.value,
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
                    checked={Boolean(draftSettings.useAutoAverage)}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        useAutoAverage: e.target.checked,
                      }))
                    }
                  />
                  <span>
                    Pelajari panjang siklus & durasi haid otomatis dari riwayat pribadi
                  </span>
                </label>
              </div>

              <div className="clay-form-group">
                <label className="todo-edit-done-toggle">
                  <input
                    type="checkbox"
                    className="clay-checkbox"
                    checked={draftSettings.useDynamicPrediction !== false}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        useDynamicPrediction: e.target.checked,
                      }))
                    }
                  />
                  <span>
                    Aktifkan kalibrasi dinamis (BBT, Tes LH, cairan serviks, aliran haid, stres & PMS pribadi)
                  </span>
                </label>
              </div>

              <div className="clay-form-group">
                <label className="todo-edit-done-toggle">
                  <input
                    type="checkbox"
                    className="clay-checkbox"
                    checked={draftSettings.autoLearnLuteal !== false}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        autoLearnLuteal: e.target.checked,
                      }))
                    }
                  />
                  <span>
                    Pelajari panjang fase luteal pribadi dari siklus yang memiliki bukti ovulasi
                  </span>
                </label>
              </div>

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
                  <span>Tampilkan pengingat persiapan haid di notifikasi harian</span>
                </label>
              </div>

              <button type="submit" className="clay-btn-primary">
                💾 Simpan Pengaturan Siklus
              </button>
            </div>
          </form>

          {/* PANDUAN 4 FASE SIKLUS */}
          <div className="clay-card-3d">
            <div className="clay-card-header">
              <div>
                <h3 className="clay-card-title">Panduan 4 Fase Siklus & Ritme Belajar</h3>
              </div>
            </div>

            <div className="cycle-phase-cards-grid">
              {Object.values(PHASE_INFO).map((ph) => (
                <div key={ph.key} className={`cycle-phase-guide-card ${ph.colorClass}`}>
                  <div className="cycle-phase-guide-top">
                    <span className={`cycle-phase-pill ${ph.colorClass}`}>
                      {ph.badge}
                    </span>
                    {analytics.currentPhaseKey === ph.key && analytics.latestPeriod && (
                      <span className="cycle-current-tag">Fase Saat Ini</span>
                    )}
                  </div>
                  <h4>{ph.title}</h4>
                  <p>{ph.summary}</p>
                  <div className="cycle-phase-tip-box">
                    <strong>💡 Tips Self-Care & Belajar:</strong> {ph.tip}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL TAMBAH / EDIT PERIODE HAID
          ===================================================================== */}
      {isPeriodModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsPeriodModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">🩸</span>
                <div>
                  <h3 className="clay-card-title">
                    {editingPeriodId ? "Edit Periode Haid" : "Catat Periode Haid"}
                  </h3>
                  <p className="clay-card-subtitle">
                    Tentukan tanggal mulai dan selesai menstruasi
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setIsPeriodModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSavePeriodModal}>
              <div className="clay-form-group">
                <label className="todo-edit-done-toggle">
                  <input
                    type="checkbox"
                    className="clay-checkbox"
                    checked={Boolean(periodIsOngoing)}
                    onChange={(e) => {
                      const nextOngoing = e.target.checked;
                      setPeriodIsOngoing(nextOngoing);
                      if (nextOngoing) {
                        setPeriodEndInput(
                          todayKey >= periodStartInput ? todayKey : periodStartInput,
                        );
                      } else if (periodStartInput) {
                        const learnedLen = Math.max(
                          1,
                          analytics.avgPeriodLength || cycleSettings.defaultPeriodLength || 5,
                        );
                        setPeriodEndInput(addDaysToDateKey(periodStartInput, learnedLen - 1));
                      }
                    }}
                  />
                  <span>
                    🩸 Haid masih berlangsung (jangan kunci durasi; prediksi sisa hari otomatis)
                  </span>
                </label>
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Tanggal Mulai Haid</label>
                  <input
                    type="date"
                    className="clay-form-input"
                    value={periodStartInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPeriodStartInput(val);
                      if (!editingPeriodId && val) {
                        if (periodIsOngoing) {
                          setPeriodEndInput(todayKey >= val ? todayKey : val);
                        } else {
                          const learnedLen = Math.max(
                            1,
                            analytics.avgPeriodLength || cycleSettings.defaultPeriodLength || 5,
                          );
                          setPeriodEndInput(addDaysToDateKey(val, learnedLen - 1));
                        }
                      }
                    }}
                    required
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    {periodIsOngoing
                      ? "Tercatat Sampai (Sementara)"
                      : "Tanggal Selesai (Aktual)"}
                  </label>
                  <input
                    type="date"
                    className="clay-form-input"
                    min={periodStartInput}
                    value={periodEndInput}
                    onChange={(e) => setPeriodEndInput(e.target.value)}
                    disabled={Boolean(periodIsOngoing)}
                    required
                  />
                </div>
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Catatan Periode (Opsional)</label>
                <textarea
                  className="clay-form-input"
                  rows={2}
                  placeholder="Misal: kram di hari pertama, siklus sedikit maju..."
                  value={periodNotesInput}
                  onChange={(e) => setPeriodNotesInput(e.target.value)}
                />
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsPeriodModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  {editingPeriodId ? "Simpan Perubahan" : "Simpan Periode"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
