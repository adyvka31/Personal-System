import { formatDateKey, getTodayDateKey } from "./dateUtils.js";

export const FLOW_LEVELS = [
  { value: "spotting", label: "Bercak (Spotting)", drops: 1 },
  { value: "light", label: "Ringan", drops: 2 },
  { value: "medium", label: "Sedang", drops: 3 },
  { value: "heavy", label: "Deras", drops: 4 },
  { value: "very_heavy", label: "Sangat Deras", drops: 5 },
];

export const MOOD_OPTIONS = [
  { value: "happy", label: "Bahagia", icon: "😊" },
  { value: "calm", label: "Tenang", icon: "😌" },
  { value: "sensitive", label: "Sensitif", icon: "🥺" },
  { value: "irritable", label: "Mudah Marah", icon: "😤" },
  { value: "anxious", label: "Cemas", icon: "😰" },
  { value: "sad", label: "Sedih", icon: "😢" },
  { value: "tired", label: "Lelah / Burnout", icon: "🪫" },
  { value: "energetic", label: "Berenergi", icon: "⚡" },
];

export const SYMPTOM_OPTIONS = [
  { value: "cramps", label: "Kram Perut", icon: "😣" },
  { value: "backache", label: "Nyeri Punggung", icon: "🦴" },
  { value: "headache", label: "Sakit Kepala", icon: "🤕" },
  { value: "tender_breasts", label: "Payudara Nyeri", icon: "💗" },
  { value: "bloating", label: "Perut Kembung", icon: "🫧" },
  { value: "acne", label: "Jerawat", icon: "✨" },
  { value: "nausea", label: "Mual", icon: "🤢" },
  { value: "cravings", label: "Nafsu Makan Naik", icon: "🍫" },
  { value: "dizzy", label: "Pusing", icon: "💫" },
  { value: "fatigue", label: "Lemas", icon: "😴" },
  { value: "insomnia", label: "Susah Tidur", icon: "🌙" },
  { value: "digestive", label: "Gangguan Perut", icon: "🍵" },
  { value: "ovulation_pain", label: "Nyeri Ovulasi", icon: "📍" },
  { value: "spotting_mid", label: "Bercak Ovulasi", icon: "🩸" },
  { value: "high_libido", label: "Gairah / Fokus Naik", icon: "🔥" },
];

export const DISCHARGE_OPTIONS = [
  { value: "none", label: "Tidak Ada" },
  { value: "dry", label: "Kering" },
  { value: "sticky", label: "Lengket" },
  { value: "creamy", label: "Krem (Creamy)" },
  { value: "egg_white", label: "Putih Telur (Subur)" },
  { value: "watery", label: "Berair" },
];

export const LH_TEST_OPTIONS = [
  { value: "none", label: "Belum Tes" },
  { value: "negative", label: "Negatif" },
  { value: "faint", label: "Samar (Menjelang)" },
  { value: "positive", label: "Positif (Lonjakan LH)" },
  { value: "peak", label: "Puncak (Peak LH)" },
];

export const CYCLE_FACTOR_OPTIONS = [
  { value: "sick", label: "Sakit / Demam", icon: "🤒" },
  { value: "sleep_deprived", label: "Begadang / Kurang Tidur", icon: "🥱" },
  { value: "travel", label: "Perjalanan / Jadwal Berubah", icon: "✈️" },
  { value: "intense_exercise", label: "Olahraga Berat", icon: "🏋️" },
  { value: "medication", label: "Obat / Terapi Hormon", icon: "💊" },
];

export const CYCLE_GOAL_OPTIONS = [
  { value: "track_health", label: "Pantau Kesehatan Siklus" },
  { value: "study_rhythm", label: "Ritme Belajar & Energi" },
  { value: "fertility_awareness", label: "Pantau Kesuburan & Ovulasi" },
  { value: "irregular_pcos", label: "Siklus Tidak Teratur / PCOS" },
];

export const PHASE_INFO = {
  menstruation: {
    key: "menstruation",
    title: "Fase Menstruasi",
    badge: "🩸 Menstruasi",
    colorClass: "phase-menstruation",
    summary:
      "Hormon estrogen & progesteron berada di titik terendah. Tubuh sedang meluruhkan dinding rahim.",
    tip: "Perbanyak minum air hangat, kompres perut jika kram, konsumsi makanan kaya zat besi, dan beri ruang istirahat yang cukup.",
  },
  follicular: {
    key: "follicular",
    title: "Fase Folikuler",
    badge: "🌱 Folikuler",
    colorClass: "phase-follicular",
    summary:
      "Estrogen mulai meningkat secara bertahap. Fokus, daya ingat, dan energi fisik cenderung membaik.",
    tip: "Waktu terbaik untuk sesi Deep Work, mempelajari bab materi sulit, dan menyusun target belajar intensif.",
  },
  ovulation: {
    key: "ovulation",
    title: "Fase Ovulasi & Masa Subur",
    badge: "✨ Ovulasi / Subur",
    colorClass: "phase-ovulation",
    summary:
      "Puncak estrogen dan pelepasan sel telur. Suasana hati dan kepercayaan diri biasanya sedang optimal.",
    tip: "Manfaatkan puncak energimu untuk Try Out, latihan soal berat, atau aktivitas produktif lainnya.",
  },
  luteal: {
    key: "luteal",
    title: "Fase Luteal (Pra-Haid)",
    badge: "🌙 Luteal / PMS",
    colorClass: "phase-luteal",
    summary:
      "Progesteron meningkat lalu turun menjelang haid berikutnya, yang dapat memicu gejala PMS atau mudah lelah.",
    tip: "Kurangi kafein berlebih, jaga jam tidur 7–8 jam, dan kerjakan tugas dengan ritme yang lembut & teratur.",
  },
};

const CYCLE_SETTINGS_KEY = "cycle_tracker_settings_v1";

const PMS_SYMPTOM_KEYS = new Set([
  "cramps",
  "backache",
  "headache",
  "tender_breasts",
  "bloating",
  "acne",
  "cravings",
  "fatigue",
  "insomnia",
  "digestive",
]);

const PMS_MOOD_KEYS = new Set([
  "sensitive",
  "irritable",
  "anxious",
  "sad",
  "tired",
]);

export function getCycleSettings() {
  const defaults = {
    defaultCycleLength: 28,
    defaultPeriodLength: 5,
    lutealLength: 14,
    useAutoAverage: true,
    useDynamicPrediction: true,
    autoLearnLuteal: true,
    cycleGoal: "track_health",
    reminderBeforeDays: 2,
    reminderEnabled: true,
  };
  try {
    const raw = localStorage.getItem(CYCLE_SETTINGS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveCycleSettings(next) {
  try {
    localStorage.setItem(CYCLE_SETTINGS_KEY, JSON.stringify(next));
  } catch (err) {
    console.warn("Gagal menyimpan pengaturan siklus:", err);
  }
}

export function parseDateKeyToLocal(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return new Date();
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDaysToDateKey(dateKey, offsetDays) {
  const d = parseDateKeyToLocal(dateKey);
  d.setDate(d.getDate() + offsetDays);
  return formatDateKey(d);
}

export function diffDaysBetweenKeys(startKey, endKey) {
  if (!startKey || !endKey) return 0;
  const a = parseDateKeyToLocal(startKey);
  const b = parseDateKeyToLocal(endKey);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function isDateInRange(dateKey, startKey, endKey) {
  if (!dateKey || !startKey) return false;
  const resolvedEnd = endKey || startKey;
  return dateKey >= startKey && dateKey <= resolvedEnd;
}

function computeMedian(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function computeWeightedAverage(values) {
  if (!values.length) return 0;
  let weightedSum = 0;
  let totalWeight = 0;
  values.forEach((val, idx) => {
    const weight = Math.exp(0.3 * idx);
    weightedSum += val * weight;
    totalWeight += weight;
  });
  return Math.round(weightedSum / totalWeight);
}

/**
 * Statistik adaptif dengan pembobotan eksponensial (siklus terbaru lebih kuat)
 * serta redaman outlier & deteksi potensi siklus terlewat.
 */
function computeRobustCycleStats(values, isIrregularMode = false) {
  if (!values.length) {
    return {
      mean: null,
      stdDev: 0,
      min: null,
      max: null,
      count: 0,
      outliersDamped: 0,
      missedCyclesDetected: 0,
    };
  }
  const recent = values.slice(-12);
  if (recent.length === 1) {
    const v = Math.round(recent[0]);
    return {
      mean: v,
      stdDev: 2,
      min: v,
      max: v,
      count: 1,
      outliersDamped: 0,
      missedCyclesDetected: 0,
    };
  }

  const med = computeMedian(recent);
  const deviations = recent.map((v) => Math.abs(v - med));
  const mad = Math.max(1.5, computeMedian(deviations));

  let weightedSum = 0;
  let totalWeight = 0;
  let outliersDamped = 0;
  let missedCyclesDetected = 0;
  const cleanForSpread = [];

  recent.forEach((val, idx) => {
    const recencyWeight = Math.exp(0.32 * idx);
    const dist = Math.abs(val - med);
    let outlierFactor = 1;

    // Deteksi siklus terlewat (~2x panjang siklus normal saat >= 3 data tersedia)
    if (!isIrregularMode && recent.length >= 3 && val >= med * 1.75 && val >= 42) {
      outlierFactor = 0.08;
      missedCyclesDetected += 1;
    } else if (!isIrregularMode && dist > Math.max(6, 2.5 * mad)) {
      outlierFactor = Math.max(0.25, 6 / dist);
      outliersDamped += 1;
    } else {
      cleanForSpread.push(val);
    }

    const w = recencyWeight * outlierFactor;
    weightedSum += val * w;
    totalWeight += w;
  });

  const mean = Math.round(weightedSum / (totalWeight || 1));
  const spreadSource = cleanForSpread.length >= 2 ? cleanForSpread : recent;

  let varSum = 0;
  let varWeight = 0;
  spreadSource.forEach((val, idx) => {
    const w = Math.exp(0.25 * idx);
    varSum += w * Math.pow(val - mean, 2);
    varWeight += w;
  });
  const stdDev = Number(Math.sqrt(varSum / (varWeight || 1)).toFixed(1));

  return {
    mean,
    stdDev,
    min: Math.min(...spreadSource),
    max: Math.max(...spreadSource),
    count: recent.length,
    outliersDamped,
    missedCyclesDetected,
  };
}

/**
 * Deteksi pergeseran suhu basal (Aturan 3-over-6 Symptothermal).
 * Mengabaikan hari ketika pengguna menandai sakit/demam.
 */
function detectBbtOvulationInSpan(dailyLogsMap, startKey, endKey) {
  const logs = Object.values(dailyLogsMap || {})
    .filter((log) => {
      if (!log || !log.dateKey) return false;
      if (log.dateKey <= startKey || log.dateKey > endKey) return false;
      const temp = Number(log.bbtTemp);
      if (!Number.isFinite(temp) || temp < 35.0 || temp > 38.5) return false;
      if (Array.isArray(log.cycleFactors) && log.cycleFactors.includes("sick")) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  if (logs.length < 7) return null;

  for (let i = 4; i <= logs.length - 3; i += 1) {
    const candidate = logs[i];
    const cycleDay = diffDaysBetweenKeys(startKey, candidate.dateKey) + 1;
    if (cycleDay < 8) continue;

    // Ambil maksimal 6 pembacaan suhu sebelumnya dalam rentang 10 hari
    const priorWindowStart = addDaysToDateKey(candidate.dateKey, -10);
    const baselineLogs = logs
      .slice(0, i)
      .filter((l) => l.dateKey >= priorWindowStart)
      .slice(-6);

    if (baselineLogs.length < 4) continue;

    const nextThree = [logs[i], logs[i + 1], logs[i + 2]];
    if (diffDaysBetweenKeys(nextThree[0].dateKey, nextThree[2].dateKey) > 4) {
      continue;
    }

    const baselineTemps = baselineLogs.map((l) => Number(l.bbtTemp));
    const baselineMax = Math.max(...baselineTemps);
    const baselineAvg =
      baselineTemps.reduce((acc, t) => acc + t, 0) / baselineTemps.length;

    const shiftTemps = nextThree.map((l) => Number(l.bbtTemp));
    const shiftAvg = shiftTemps.reduce((acc, t) => acc + t, 0) / 3;

    const allAboveBaseline = shiftTemps.every((t) => t >= baselineMax + 0.1);
    const clearThermalRise =
      shiftTemps[2] >= baselineMax + 0.18 || shiftAvg >= baselineAvg + 0.22;

    if (allAboveBaseline && clearThermalRise) {
      return {
        ovulationDate: addDaysToDateKey(candidate.dateKey, -1),
        shiftStartDate: candidate.dateKey,
        coverlineTemp: Number((baselineMax + 0.05).toFixed(2)),
        baselineAvg: Number(baselineAvg.toFixed(2)),
        shiftAvg: Number(shiftAvg.toFixed(2)),
      };
    }
  }

  return null;
}

/**
 * Deteksi tanggal ovulasi pada satu siklus [cycleStart..cycleEnd]
 * dengan memprioritaskan biomarker paling akurat dari data pengguna.
 */
function detectOvulationForCycle(
  dailyLogsMap,
  cycleStart,
  cycleEnd,
  expectedCycleLength,
  isCurrentCycle = false,
  todayKey = getTodayDateKey(),
) {
  const upperBound = isCurrentCycle && todayKey < cycleEnd ? todayKey : cycleEnd;
  const cycleLogs = Object.values(dailyLogsMap || {})
    .filter(
      (log) =>
        log &&
        log.dateKey &&
        log.dateKey > cycleStart &&
        log.dateKey <= (isCurrentCycle ? cycleEnd : upperBound),
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  // 1. Konfirmasi manual pengguna
  const manualLogs = cycleLogs.filter((l) => l.confirmedOvulation === true);
  if (manualLogs.length > 0) {
    const picked = manualLogs[manualLogs.length - 1];
    return {
      date: picked.dateKey,
      source: "Konfirmasi Pengguna",
      signalType: "user",
      confidence: 98,
      isConfirmed: true,
    };
  }

  // 2. BBT Thermal Shift (3-over-6)
  const bbtShift = detectBbtOvulationInSpan(
    dailyLogsMap,
    cycleStart,
    isCurrentCycle ? todayKey : cycleEnd,
  );
  if (bbtShift) {
    return {
      date: bbtShift.ovulationDate,
      source: "Suhu Basal (BBT)",
      signalType: "bbt",
      confidence: 94,
      isConfirmed: true,
      bbtMeta: bbtShift,
    };
  }

  // 3. Tes Ovulasi (LH Surge)
  const lhPeakLogs = cycleLogs.filter(
    (l) => l.dateKey <= upperBound && (l.lhTest === "peak" || l.lhTest === "positive"),
  );
  if (lhPeakLogs.length > 0) {
    const peakOnly = lhPeakLogs.filter((l) => l.lhTest === "peak");
    const chosenLh =
      peakOnly.length > 0
        ? peakOnly[peakOnly.length - 1]
        : lhPeakLogs[lhPeakLogs.length - 1];
    const predictedOvul = addDaysToDateKey(chosenLh.dateKey, 1);
    return {
      date: predictedOvul,
      source: "Tes Ovulasi (LH)",
      signalType: "lh",
      confidence: chosenLh.lhTest === "peak" ? 91 : 87,
      isConfirmed: true,
      lhSurgeDate: chosenLh.dateKey,
      lhType: chosenLh.lhTest,
    };
  }

  // 4. Cairan Serviks Subur (egg_white / watery)
  const maxPhysiologicalDay = Math.max(20, expectedCycleLength - 6);
  const mucusLogs = cycleLogs.filter((l) => {
    if (l.dateKey > upperBound) return false;
    if (l.discharge !== "egg_white" && l.discharge !== "watery") return false;
    const cDay = diffDaysBetweenKeys(cycleStart, l.dateKey) + 1;
    return cDay >= 7 && cDay <= maxPhysiologicalDay;
  });

  if (mucusLogs.length > 0) {
    const eggWhiteLogs = mucusLogs.filter((l) => l.discharge === "egg_white");
    const targetList = eggWhiteLogs.length > 0 ? eggWhiteLogs : mucusLogs;
    const lastMucus = targetList[targetList.length - 1];

    // Cek apakah sudah terjadi pergeseran ke cairan non-subur setelah puncak egg_white
    const dryUpLog = cycleLogs.find(
      (l) =>
        l.dateKey > lastMucus.dateKey &&
        l.dateKey <= upperBound &&
        (l.discharge === "dry" || l.discharge === "sticky" || l.discharge === "creamy"),
    );

    const isEggWhite = lastMucus.discharge === "egg_white";
    const ovulDate =
      isEggWhite && dryUpLog
        ? lastMucus.dateKey
        : addDaysToDateKey(lastMucus.dateKey, 1);

    return {
      date: ovulDate,
      source: isEggWhite ? "Cairan Serviks (Putih Telur)" : "Cairan Serviks (Berair)",
      signalType: "mucus",
      confidence: isEggWhite ? (dryUpLog ? 84 : 78) : 72,
      isConfirmed: Boolean(isEggWhite && dryUpLog),
      mucusDate: lastMucus.dateKey,
      mucusType: lastMucus.discharge,
    };
  }

  // 5. Gejala sekunder ovulasi (nyeri ovulasi / bercak tengah siklus / libido tinggi)
  const secondaryLogs = cycleLogs.filter((l) => {
    if (l.dateKey > upperBound) return false;
    const cDay = diffDaysBetweenKeys(cycleStart, l.dateKey) + 1;
    if (cDay < 8 || cDay > maxPhysiologicalDay) return false;
    const syms = l.symptoms || [];
    return (
      syms.includes("ovulation_pain") ||
      syms.includes("spotting_mid") ||
      (syms.includes("high_libido") && Number(l.energyLevel) >= 4)
    );
  });

  if (secondaryLogs.length > 0) {
    const lastSec = secondaryLogs[secondaryLogs.length - 1];
    return {
      date: lastSec.dateKey,
      source: "Sinyal Gejala Ovulasi",
      signalType: "symptom",
      confidence: 66,
      isConfirmed: false,
    };
  }

  return null;
}

/**
 * Mempelajari panjang fase luteal pribadi pengguna dari siklus-siklus sebelumnya
 * yang memiliki bukti ovulasi (Konfirmasi / BBT / LH / Mucus).
 */
function learnPersonalLutealLength(enrichedPeriods, dailyLogsMap, defaultLuteal, avgCycleLength) {
  const observed = [];
  for (let i = 0; i < enrichedPeriods.length - 1; i += 1) {
    const cur = enrichedPeriods[i];
    const next = enrichedPeriods[i + 1];
    const spanEnd = addDaysToDateKey(next.startDate, -1);
    const det = detectOvulationForCycle(
      dailyLogsMap,
      cur.startDate,
      spanEnd,
      cur.cycleLength || avgCycleLength,
      false,
      spanEnd,
    );
    if (det && det.date && det.signalType !== "symptom") {
      const luteal = diffDaysBetweenKeys(det.date, next.startDate);
      if (luteal >= 9 && luteal <= 18) {
        observed.push(luteal);
      }
    }
  }

  if (observed.length === 0) {
    return {
      lutealLength: defaultLuteal,
      observedCount: 0,
      observedValues: [],
      isLearned: false,
    };
  }

  return {
    lutealLength: computeWeightedAverage(observed.slice(-6)),
    observedCount: observed.length,
    observedValues: observed,
    isLearned: true,
  };
}

/**
 * Mempelajari berapa hari sebelum haid gejala/mood PMS pengguna biasanya muncul.
 */
function learnPersonalPmsLeadDays(enrichedPeriods, dailyLogsMap) {
  if (!enrichedPeriods.length) return { leadDays: 5, isLearned: false, sampleCount: 0 };

  const observedLeads = [];
  enrichedPeriods.forEach((p) => {
    let earliestLead = null;
    for (let lead = 10; lead >= 2; lead -= 1) {
      const checkKey = addDaysToDateKey(p.startDate, -lead);
      const log = dailyLogsMap[checkKey];
      if (!log || log.isPeriod) continue;

      const hasPmsSymptom = (log.symptoms || []).some((s) => PMS_SYMPTOM_KEYS.has(s));
      const hasPmsMood = (log.moods || []).some((m) => PMS_MOOD_KEYS.has(m));
      const hasPhysicalDip =
        (typeof log.painLevel === "number" && log.painLevel >= 2) ||
        (typeof log.energyLevel === "number" && log.energyLevel <= 2);

      if (hasPmsSymptom || hasPmsMood || hasPhysicalDip) {
        earliestLead = lead;
        break;
      }
    }
    if (earliestLead !== null) {
      observedLeads.push(earliestLead);
    }
  });

  if (observedLeads.length === 0) {
    return { leadDays: 5, isLearned: false, sampleCount: 0 };
  }

  const learned = Math.max(2, Math.min(9, computeWeightedAverage(observedLeads.slice(-6))));
  return {
    leadDays: learned,
    isLearned: true,
    sampleCount: observedLeads.length,
  };
}

/**
 * Estimasi pergeseran ovulasi di fase folikuler akibat stres tinggi, sakit, atau kurang tidur berat.
 */
function computeFollicularDisruptionDelay(dailyLogsMap, cycleStart, untilDate) {
  let points = 0;
  const triggers = new Set();

  Object.values(dailyLogsMap || {}).forEach((log) => {
    if (!log || !log.dateKey) return;
    if (log.dateKey < cycleStart || log.dateKey > untilDate) return;
    if (log.isPeriod) return;

    if (typeof log.stressLevel === "number" && log.stressLevel >= 4) {
      points += log.stressLevel === 5 ? 1.0 : 0.65;
      triggers.add("stres tinggi");
    }
    const factors = Array.isArray(log.cycleFactors) ? log.cycleFactors : [];
    if (factors.includes("sick")) {
      points += 1.1;
      triggers.add("sakit/demam");
    }
    if (factors.includes("travel")) {
      points += 0.7;
      triggers.add("perjalanan");
    }
    if (factors.includes("intense_exercise")) {
      points += 0.6;
      triggers.add("olahraga berat");
    }
    if (
      factors.includes("sleep_deprived") ||
      (typeof log.sleepHours === "number" && log.sleepHours > 0 && log.sleepHours < 5.5)
    ) {
      points += 0.45;
      triggers.add("kurang tidur");
    }
  });

  const delayDays = Math.min(5, Math.floor(points / 1.5));
  return {
    delayDays,
    triggers: Array.from(triggers),
  };
}

/**
 * Prediksi akhir haid berjalan berbasis riwayat durasi pribadi, status ongoing,
 * penghentian eksplisit di log harian, serta kurva intensitas aliran (flow).
 */
function computeFlowAwareActivePeriodEnd(
  latestPeriod,
  avgPeriodLength,
  dailyLogsMap,
  todayKey,
) {
  if (!latestPeriod) {
    return {
      predictedActivePeriodEnd: null,
      isExplicitlyStopped: false,
      flowExtensionDays: 0,
      note: null,
    };
  }

  // Cek apakah user sudah mengisi log isPeriod: false setelah latestPeriod.endDate
  const stoppedLogAfterPeriod = Object.values(dailyLogsMap || {}).some(
    (log) =>
      log &&
      log.dateKey &&
      log.dateKey > latestPeriod.endDate &&
      log.dateKey <= todayKey &&
      log.isPeriod === false,
  );

  if (latestPeriod.isOngoing === false || stoppedLogAfterPeriod) {
    return {
      predictedActivePeriodEnd: null,
      isExplicitlyStopped: true,
      flowExtensionDays: 0,
      note: "Periode telah ditandai selesai",
    };
  }

  // Hanya prediksi sisa hari jika periode masih baru/berlangsung (endDate >= kemarin atau isOngoing === true)
  const isPotentiallyActive =
    latestPeriod.isOngoing === true ||
    latestPeriod.endDate >= addDaysToDateKey(todayKey, -1);

  if (!isPotentiallyActive) {
    return {
      predictedActivePeriodEnd: null,
      isExplicitlyStopped: false,
      flowExtensionDays: 0,
      note: null,
    };
  }

  let targetDuration = Math.max(1, avgPeriodLength);
  let flowExtensionDays = 0;
  let note = `Berdasarkan rata-rata ${avgPeriodLength} hari`;

  const periodFlowLogs = Object.values(dailyLogsMap || {})
    .filter(
      (log) =>
        log &&
        log.dateKey &&
        log.dateKey >= latestPeriod.startDate &&
        log.dateKey <= latestPeriod.endDate &&
        log.isPeriod !== false,
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  if (periodFlowLogs.length > 0) {
    const lastLog = periodFlowLogs[periodFlowLogs.length - 1];
    const loggedDayNum = diffDaysBetweenKeys(latestPeriod.startDate, lastLog.dateKey) + 1;
    const hadHeavierEarlier = periodFlowLogs.some(
      (l) => l.flow === "medium" || l.flow === "heavy" || l.flow === "very_heavy",
    );

    if (lastLog.flow === "very_heavy" && loggedDayNum >= targetDuration - 1) {
      flowExtensionDays = 2;
      targetDuration = Math.min(12, Math.max(targetDuration, loggedDayNum) + 2);
      note = "Diperpanjang +2h karena aliran masih sangat deras";
    } else if (lastLog.flow === "heavy" && loggedDayNum >= targetDuration - 1) {
      flowExtensionDays = 1;
      targetDuration = Math.min(12, Math.max(targetDuration, loggedDayNum) + 1);
      note = "Diperpanjang +1h karena aliran masih deras";
    } else if (lastLog.flow === "spotting" && loggedDayNum >= 2 && hadHeavierEarlier) {
      const taperEnd = Math.min(targetDuration, loggedDayNum + 1);
      targetDuration = Math.max(loggedDayNum, taperEnd);
      note = "Aliran mulai bercak (segera selesai)";
    }
  }

  const expectedEnd = addDaysToDateKey(latestPeriod.startDate, targetDuration - 1);
  if (expectedEnd > latestPeriod.endDate && expectedEnd >= todayKey) {
    return {
      predictedActivePeriodEnd: expectedEnd,
      isExplicitlyStopped: false,
      flowExtensionDays,
      note,
    };
  }

  return {
    predictedActivePeriodEnd: null,
    isExplicitlyStopped: false,
    flowExtensionDays,
    note,
  };
}

export function computeCycleAnalytics(
  periods = [],
  settings = getCycleSettings(),
  todayKey = getTodayDateKey(),
  dailyLogsMap = {},
) {
  const sortedAsc = [...periods]
    .filter((p) => p && p.startDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const enrichedPeriods = sortedAsc.map((p, idx) => {
    const resolvedEnd =
      p.endDate && p.endDate >= p.startDate ? p.endDate : p.startDate;
    const durationDays = diffDaysBetweenKeys(p.startDate, resolvedEnd) + 1;
    const nextPeriod = sortedAsc[idx + 1];
    const cycleLength = nextPeriod
      ? diffDaysBetweenKeys(p.startDate, nextPeriod.startDate)
      : null;

    return {
      ...p,
      endDate: resolvedEnd,
      durationDays,
      cycleLength,
    };
  });

  const validCycleLengths = enrichedPeriods
    .map((p) => p.cycleLength)
    .filter((len) => typeof len === "number" && len >= 18 && len <= 75);

  const defaultCycleLen = Number(settings.defaultCycleLength) || 28;
  const defaultPeriodLen = Number(settings.defaultPeriodLength) || 5;
  const defaultLutealLen = Number(settings.lutealLength) || 14;
  const isIrregularMode = settings.cycleGoal === "irregular_pcos";
  const useDynamic = settings.useDynamicPrediction !== false;

  const latestIdx = enrichedPeriods.length - 1;

  // Hitung durasi haid hanya dari periode yang benar-benar sudah selesai
  const completedDurations = enrichedPeriods
    .filter((p, idx) => {
      if (p.isOngoing === true) return false;
      if (idx === latestIdx) {
        const stoppedAfter = Object.values(dailyLogsMap || {}).some(
          (l) =>
            l &&
            l.dateKey &&
            l.dateKey > p.endDate &&
            l.dateKey <= todayKey &&
            l.isPeriod === false,
        );
        const isActiveRecent =
          p.endDate >= addDaysToDateKey(todayKey, -1) &&
          !stoppedAfter &&
          p.isOngoing !== false &&
          p.durationDays <= 2;
        if (isActiveRecent) return false;
      }
      return true;
    })
    .map((p) => p.durationDays)
    .filter((d) => typeof d === "number" && d >= 1 && d <= 15);

  const cycleStats = computeRobustCycleStats(validCycleLengths, isIrregularMode);

  const avgCycleLength =
    settings.useAutoAverage && cycleStats.mean !== null
      ? cycleStats.mean
      : defaultCycleLen;

  const avgPeriodLength =
    settings.useAutoAverage && completedDurations.length > 0
      ? computeWeightedAverage(completedDurations.slice(-8))
      : defaultPeriodLen;

  // Pembelajaran fase luteal pribadi
  const lutealProfile =
    useDynamic && settings.autoLearnLuteal !== false
      ? learnPersonalLutealLength(
          enrichedPeriods,
          dailyLogsMap,
          defaultLutealLen,
          avgCycleLength,
        )
      : {
          lutealLength: defaultLutealLen,
          observedCount: 0,
          observedValues: [],
          isLearned: false,
        };

  const lutealLength = lutealProfile.lutealLength;

  // Pembelajaran jendela PMS pribadi
  const pmsProfile = useDynamic
    ? learnPersonalPmsLeadDays(enrichedPeriods, dailyLogsMap)
    : { leadDays: 5, isLearned: false, sampleCount: 0 };
  const pmsLeadDays = pmsProfile.leadDays;

  let regularity = "Perlu Data";
  if (validCycleLengths.length >= 2) {
    const spread = (cycleStats.max ?? 0) - (cycleStats.min ?? 0);
    if (spread <= 4) regularity = "Teratur";
    else if (spread <= 8) regularity = "Cukup Teratur";
    else regularity = "Bervariasi";
  } else if (enrichedPeriods.length === 1) {
    regularity = "Data Awal";
  }

  const latestPeriod =
    enrichedPeriods.length > 0 ? enrichedPeriods[enrichedPeriods.length - 1] : null;

  const activeLoggedPeriod = enrichedPeriods.find((p) =>
    isDateInRange(todayKey, p.startDate, p.endDate),
  );

  // Cek apakah hari ini termasuk prediksi haid berjalan (misal baru hari ke-1)
  const flowPrediction = computeFlowAwareActivePeriodEnd(
    latestPeriod,
    avgPeriodLength,
    dailyLogsMap,
    todayKey,
  );
  const predictedActivePeriodEnd = flowPrediction.predictedActivePeriodEnd;

  const isPeriodToday = Boolean(activeLoggedPeriod);

  let currentCycleDay = null;
  let nextPeriodStart = null;
  let nextPeriodEnd = null;
  let nextPeriodEarliest = null;
  let nextPeriodLatest = null;
  let daysUntilNextPeriod = null;
  let ovulationDate = null;
  let fertileStart = null;
  let fertileEnd = null;
  let pmsStart = null;
  let pmsEnd = null;
  let isInPmsWindow = false;
  let isUpcomingPeriodAlert = false;
  let fertileMucusSignalDate = null;
  let fertileMucusSignalType = null;
  let ovulationConfirmedByMucus = false;
  let ovulationConfirmedByUser = false;
  let confirmedOvulationDate = null;
  let ovulationSource = "Estimasi Siklus";
  let ovulationSignalType = "calendar";
  let bbtShiftDetected = null;
  let lhSurgeDate = null;
  let follicularDelayDays = 0;
  let follicularDelayTriggers = [];
  let currentPhaseKey = "follicular";
  let futureWindows = [];
  let cycleTimeline = [];

  // Bangun timeline historis untuk setiap siklus lampau agar kalender masa lalu akurat
  for (let i = 0; i < enrichedPeriods.length - 1; i += 1) {
    const cur = enrichedPeriods[i];
    const nextP = enrichedPeriods[i + 1];
    const spanEnd = addDaysToDateKey(nextP.startDate, -1);
    const det = useDynamic
      ? detectOvulationForCycle(
          dailyLogsMap,
          cur.startDate,
          spanEnd,
          cur.cycleLength || avgCycleLength,
          false,
          spanEnd,
        )
      : null;
    const ovulDate =
      det?.date || addDaysToDateKey(nextP.startDate, -lutealLength);
    const fertS = addDaysToDateKey(ovulDate, -5);
    const fertE = addDaysToDateKey(ovulDate, 1);
    const histPmsS = addDaysToDateKey(nextP.startDate, -pmsLeadDays);
    const histPmsE = addDaysToDateKey(nextP.startDate, -1);

    cycleTimeline.push({
      periodStart: cur.startDate,
      periodEnd: cur.endDate,
      nextStart: nextP.startDate,
      ovulDate,
      fertS,
      fertE,
      pmsStart: histPmsS,
      pmsEnd: histPmsE,
      ovulationSource: det?.source || "Estimasi Luteal",
    });
  }

  if (latestPeriod) {
    currentCycleDay = Math.max(
      1,
      diffDaysBetweenKeys(latestPeriod.startDate, todayKey) + 1,
    );

    // Baseline prediksi haid berikutnya
    let baselineNextPeriodStart = addDaysToDateKey(
      latestPeriod.startDate,
      avgCycleLength,
    );

    // Cek seluruh sinyal ovulasi pada siklus berjalan
    const searchHorizonEnd = addDaysToDateKey(
      latestPeriod.startDate,
      Math.max(avgCycleLength + 20, currentCycleDay + 14),
    );
    const currentOvulDet = useDynamic
      ? detectOvulationForCycle(
          dailyLogsMap,
          latestPeriod.startDate,
          searchHorizonEnd,
          avgCycleLength,
          true,
          todayKey,
        )
      : null;

    if (!currentOvulDet || !currentOvulDet.isConfirmed) {
      const priorOvulDateEst = addDaysToDateKey(
        baselineNextPeriodStart,
        -lutealLength,
      );
      const disruption = useDynamic
        ? computeFollicularDisruptionDelay(
            dailyLogsMap,
            latestPeriod.startDate,
            priorOvulDateEst < todayKey ? priorOvulDateEst : todayKey,
          )
        : { delayDays: 0, triggers: [] };
      follicularDelayDays = disruption.delayDays;
      follicularDelayTriggers = disruption.triggers;
    }

    if (currentOvulDet) {
      ovulationDate = currentOvulDet.date;
      ovulationSource = currentOvulDet.source;
      ovulationSignalType = currentOvulDet.signalType;

      if (currentOvulDet.signalType === "user") {
        ovulationConfirmedByUser = true;
        confirmedOvulationDate = currentOvulDet.date;
      } else if (currentOvulDet.signalType === "bbt") {
        bbtShiftDetected = currentOvulDet.bbtMeta;
        confirmedOvulationDate = currentOvulDet.date;
      } else if (currentOvulDet.signalType === "lh") {
        lhSurgeDate = currentOvulDet.lhSurgeDate;
        confirmedOvulationDate = currentOvulDet.date;
      } else if (currentOvulDet.signalType === "mucus") {
        fertileMucusSignalDate = currentOvulDet.mucusDate;
        fertileMucusSignalType = currentOvulDet.mucusType;
        ovulationConfirmedByMucus = true;
      }

      // Jika ovulasi terkonfirmasi (User / BBT / LH / Peak Mucus selesai),
      // haid berikutnya bergeser mengikuti panjang fase luteal pribadi!
      if (currentOvulDet.isConfirmed) {
        nextPeriodStart = addDaysToDateKey(ovulationDate, lutealLength);
      } else if (currentOvulDet.signalType === "mucus") {
        // Sinyal mukus aktif menggeser ovulasi & sedikit menyempurnakan perkiraan haid
        nextPeriodStart = addDaysToDateKey(ovulationDate, lutealLength);
      } else {
        nextPeriodStart = addDaysToDateKey(
          baselineNextPeriodStart,
          follicularDelayDays,
        );
      }
    } else {
      nextPeriodStart = addDaysToDateKey(
        baselineNextPeriodStart,
        follicularDelayDays,
      );
      ovulationDate = addDaysToDateKey(nextPeriodStart, -lutealLength);
      ovulationSource =
        follicularDelayDays > 0
          ? `Estimasi (+${follicularDelayDays}h faktor harian)`
          : lutealProfile.isLearned
            ? `Pola Luteal Pribadi (${lutealLength}h)`
            : "Estimasi Siklus";
    }

    fertileStart = addDaysToDateKey(ovulationDate, -5);
    fertileEnd = addDaysToDateKey(ovulationDate, 1);
    nextPeriodEnd = addDaysToDateKey(nextPeriodStart, avgPeriodLength - 1);
    daysUntilNextPeriod = diffDaysBetweenKeys(todayKey, nextPeriodStart);

    // Hitung rentang ketidakpastian (Confidence Window)
    const uncertaintyMargin =
      currentOvulDet?.isConfirmed
        ? 1
        : validCycleLengths.length >= 2
          ? Math.max(1, Math.min(5, Math.round(cycleStats.stdDev)))
          : 2;
    nextPeriodEarliest = addDaysToDateKey(nextPeriodStart, -uncertaintyMargin);
    nextPeriodLatest = addDaysToDateKey(nextPeriodStart, uncertaintyMargin);

    pmsStart = addDaysToDateKey(nextPeriodStart, -pmsLeadDays);
    pmsEnd = addDaysToDateKey(nextPeriodStart, -1);
    isInPmsWindow = !isPeriodToday && isDateInRange(todayKey, pmsStart, pmsEnd);

    const reminderDays = Number(settings.reminderBeforeDays) || 2;
    isUpcomingPeriodAlert =
      Boolean(settings.reminderEnabled) &&
      !isPeriodToday &&
      daysUntilNextPeriod >= 0 &&
      daysUntilNextPeriod <= reminderDays;

    // Susun prediksi 4 siklus ke depan (siklus 0 = siklus berjalan yg sudah dikalibrasi)
    futureWindows.push({
      predStart: nextPeriodStart,
      predEnd: nextPeriodEnd,
      ovul: ovulationDate,
      fertS: fertileStart,
      fertE: fertileEnd,
      pmsStart,
      pmsEnd,
    });

    for (let cycleIdx = 1; cycleIdx <= 3; cycleIdx += 1) {
      const predStart = addDaysToDateKey(
        nextPeriodStart,
        avgCycleLength * cycleIdx,
      );
      const predEnd = addDaysToDateKey(predStart, avgPeriodLength - 1);
      const ovul = addDaysToDateKey(predStart, -lutealLength);
      const fertS = addDaysToDateKey(ovul, -5);
      const fertE = addDaysToDateKey(ovul, 1);
      futureWindows.push({
        predStart,
        predEnd,
        ovul,
        fertS,
        fertE,
        pmsStart: addDaysToDateKey(predStart, -pmsLeadDays),
        pmsEnd: addDaysToDateKey(predStart, -1),
      });
    }

    // Tambahkan siklus berjalan ke timeline untuk klasifikasi kalender seragam
    const activePeriodEffectiveEnd =
      predictedActivePeriodEnd && predictedActivePeriodEnd > latestPeriod.endDate
        ? predictedActivePeriodEnd
        : latestPeriod.endDate;

    cycleTimeline.push({
      periodStart: latestPeriod.startDate,
      periodEnd: activePeriodEffectiveEnd,
      nextStart: nextPeriodStart,
      ovulDate: ovulationDate,
      fertS: fertileStart,
      fertE: fertileEnd,
      pmsStart,
      pmsEnd,
      ovulationSource,
    });

    // Penentuan fase hari ini berbasis kondisi aktual & biomarker (bukan cuma hari ke-1..5)
    const isPredictedMenstruationToday =
      Boolean(predictedActivePeriodEnd) &&
      isDateInRange(todayKey, latestPeriod.startDate, predictedActivePeriodEnd);

    if (isPeriodToday || isPredictedMenstruationToday) {
      currentPhaseKey = "menstruation";
    } else if (isDateInRange(todayKey, fertileStart, fertileEnd)) {
      currentPhaseKey = "ovulation";
    } else if (todayKey > fertileEnd) {
      currentPhaseKey = "luteal";
    } else {
      currentPhaseKey = "follicular";
    }
  }

  // Hitung skor kepercayaan prediksi (0-98%) berdasarkan kelengkapan data user
  let confidenceScore = 0;
  if (enrichedPeriods.length > 0) {
    confidenceScore = 32;
    if (validCycleLengths.length >= 1) confidenceScore += 12;
    if (validCycleLengths.length >= 3) confidenceScore += 10;
    if (validCycleLengths.length >= 5) confidenceScore += 6;

    if (validCycleLengths.length >= 2) {
      if (cycleStats.stdDev <= 2) confidenceScore += 14;
      else if (cycleStats.stdDev <= 4) confidenceScore += 9;
      else if (cycleStats.stdDev <= 7) confidenceScore += 4;
    }

    if (lutealProfile.isLearned) confidenceScore += 8;
    if (pmsProfile.isLearned) confidenceScore += 4;

    if (ovulationConfirmedByUser || bbtShiftDetected || lhSurgeDate) {
      confidenceScore += 14;
    } else if (ovulationConfirmedByMucus) {
      confidenceScore += 8;
    }

    const currentCycleLogCount = latestPeriod
      ? Object.values(dailyLogsMap || {}).filter(
          (l) => l && l.dateKey && l.dateKey >= latestPeriod.startDate && l.dateKey <= todayKey,
        ).length
      : 0;
    if (currentCycleLogCount >= 5) confidenceScore += 4;

    confidenceScore = Math.min(98, confidenceScore);
  }

  const confidenceLabel =
    confidenceScore >= 80
      ? "Sangat Tinggi"
      : confidenceScore >= 60
        ? "Tinggi"
        : confidenceScore >= 40
          ? "Sedang"
          : "Data Awal";

  const predictionMeta = {
    confidenceScore,
    confidenceLabel,
    completedCyclesCount: validCycleLengths.length,
    completedPeriodsCount: completedDurations.length,
    cycleStdDev: cycleStats.stdDev,
    cycleRange:
      cycleStats.min !== null && cycleStats.max !== null
        ? { min: cycleStats.min, max: cycleStats.max }
        : null,
    outliersDamped: cycleStats.outliersDamped,
    missedCyclesDetected: cycleStats.missedCyclesDetected,
    nextPeriodEarliest,
    nextPeriodLatest,
    lutealLearned: lutealProfile.isLearned,
    lutealObservedCount: lutealProfile.observedCount,
    pmsLeadDays,
    pmsLearned: pmsProfile.isLearned,
    pmsSampleCount: pmsProfile.sampleCount,
    ovulationSource,
    ovulationSignalType,
    bbtShiftDetected,
    lhSurgeDate,
    follicularDelayDays,
    follicularDelayTriggers,
    flowPredictionNote: flowPrediction.note,
    flowExtensionDays: flowPrediction.flowExtensionDays,
    isPeriodExplicitlyStopped: flowPrediction.isExplicitlyStopped,
  };

  return {
    enrichedPeriods,
    latestPeriod,
    activeLoggedPeriod,
    isPeriodToday,
    avgCycleLength,
    avgPeriodLength,
    lutealLength,
    pmsLeadDays,
    regularity,
    currentCycleDay,
    nextPeriodStart,
    nextPeriodEnd,
    nextPeriodEarliest,
    nextPeriodLatest,
    daysUntilNextPeriod,
    ovulationDate,
    fertileStart,
    fertileEnd,
    pmsStart,
    pmsEnd,
    isInPmsWindow,
    isUpcomingPeriodAlert,
    fertileMucusSignalDate,
    fertileMucusSignalType,
    ovulationConfirmedByMucus,
    ovulationConfirmedByUser,
    confirmedOvulationDate,
    ovulationSource,
    bbtShiftDetected,
    lhSurgeDate,
    follicularDelayDays,
    follicularDelayTriggers,
    predictedActivePeriodEnd,
    currentPhaseKey,
    futureWindows,
    cycleTimeline,
    predictionMeta,
  };
}

/**
 * Menghitung analitik lengkap dari seluruh log harian:
 * Nyeri, Energi, Tidur, Air Minum, Suhu Basal, Stres, Intensitas Aliran, Cairan Serviks, serta Prediksi PMS.
 */
export function computeDailyLogAnalytics(dailyLogsMap = {}, analytics = null) {
  const logs = Object.values(dailyLogsMap || {}).filter(Boolean);
  const totalLogs = logs.length;

  const symptomCounts = {};
  const moodCounts = {};
  const pmsSymptomCounts = {};
  const pmsMoodCounts = {};
  const flowCounts = {
    spotting: 0,
    light: 0,
    medium: 0,
    heavy: 0,
    very_heavy: 0,
  };
  const dischargeCounts = {};

  let painSumAll = 0;
  let painCountAll = 0;
  let painSumPeriod = 0;
  let painCountPeriod = 0;
  const painByPeriodDay = {};

  let energySumAll = 0;
  let energyCountAll = 0;
  let energySumPeriod = 0;
  let energyCountPeriod = 0;
  let energySumNonPeriod = 0;
  let energyCountNonPeriod = 0;

  let sleepSumAll = 0;
  let sleepCountAll = 0;
  let sleepSumPeriod = 0;
  let sleepCountPeriod = 0;

  let waterSumAll = 0;
  let waterCountAll = 0;
  let waterSumPeriod = 0;
  let waterCountPeriod = 0;

  let bbtSumAll = 0;
  let bbtCountAll = 0;
  let stressSumAll = 0;
  let stressCountAll = 0;
  let lhPositiveCount = 0;

  let periodLogDays = 0;
  let fertileMucusDaysCount = 0;
  let heavyStreak = 0;
  let maxHeavyStreak = 0;

  const sortedAscLogs = [...logs].sort((a, b) =>
    String(a.dateKey || "").localeCompare(String(b.dateKey || "")),
  );
  const enrichedPeriods = analytics?.enrichedPeriods || [];
  const pmsLeadWindow = analytics?.pmsLeadDays || 5;

  sortedAscLogs.forEach((log) => {
    const matchedPeriod = enrichedPeriods.find((p) =>
      isDateInRange(log.dateKey, p.startDate, p.endDate),
    );
    const isPeriodDay = Boolean(log.isPeriod || matchedPeriod);

    if (isPeriodDay) {
      periodLogDays += 1;
      const flowKey = log.flow || "medium";
      if (flowCounts[flowKey] !== undefined) {
        flowCounts[flowKey] += 1;
      }
      if (flowKey === "very_heavy") {
        heavyStreak += 1;
        maxHeavyStreak = Math.max(maxHeavyStreak, heavyStreak);
      } else {
        heavyStreak = 0;
      }
    } else {
      heavyStreak = 0;
    }

    if (typeof log.painLevel === "number") {
      painSumAll += log.painLevel;
      painCountAll += 1;
      if (isPeriodDay) {
        painSumPeriod += log.painLevel;
        painCountPeriod += 1;
        if (matchedPeriod) {
          const pDay = diffDaysBetweenKeys(matchedPeriod.startDate, log.dateKey) + 1;
          if (!painByPeriodDay[pDay]) painByPeriodDay[pDay] = { sum: 0, count: 0 };
          painByPeriodDay[pDay].sum += log.painLevel;
          painByPeriodDay[pDay].count += 1;
        }
      }
    }

    if (typeof log.energyLevel === "number") {
      energySumAll += log.energyLevel;
      energyCountAll += 1;
      if (isPeriodDay) {
        energySumPeriod += log.energyLevel;
        energyCountPeriod += 1;
      } else {
        energySumNonPeriod += log.energyLevel;
        energyCountNonPeriod += 1;
      }
    }

    if (typeof log.sleepHours === "number" && log.sleepHours > 0) {
      sleepSumAll += log.sleepHours;
      sleepCountAll += 1;
      if (isPeriodDay) {
        sleepSumPeriod += log.sleepHours;
        sleepCountPeriod += 1;
      }
    }

    if (typeof log.waterGlasses === "number" && log.waterGlasses >= 0) {
      waterSumAll += log.waterGlasses;
      waterCountAll += 1;
      if (isPeriodDay) {
        waterSumPeriod += log.waterGlasses;
        waterCountPeriod += 1;
      }
    }

    const tempVal = Number(log.bbtTemp);
    if (Number.isFinite(tempVal) && tempVal >= 35.0 && tempVal <= 38.5) {
      bbtSumAll += tempVal;
      bbtCountAll += 1;
    }

    if (typeof log.stressLevel === "number" && log.stressLevel >= 1) {
      stressSumAll += log.stressLevel;
      stressCountAll += 1;
    }

    if (log.lhTest === "positive" || log.lhTest === "peak") {
      lhPositiveCount += 1;
    }

    if (log.discharge && log.discharge !== "none") {
      dischargeCounts[log.discharge] = (dischargeCounts[log.discharge] || 0) + 1;
      if (log.discharge === "egg_white" || log.discharge === "watery") {
        fertileMucusDaysCount += 1;
      }
    }

    const isPmsDay = enrichedPeriods.some((p) => {
      const diff = diffDaysBetweenKeys(log.dateKey, p.startDate);
      return diff >= 1 && diff <= Math.max(5, pmsLeadWindow);
    });

    (log.symptoms || []).forEach((s) => {
      symptomCounts[s] = (symptomCounts[s] || 0) + 1;
      if (isPmsDay) pmsSymptomCounts[s] = (pmsSymptomCounts[s] || 0) + 1;
    });

    (log.moods || []).forEach((m) => {
      moodCounts[m] = (moodCounts[m] || 0) + 1;
      if (isPmsDay) pmsMoodCounts[m] = (pmsMoodCounts[m] || 0) + 1;
    });
  });

  const mapTop = (countsObj, optionsList, limit = 5) =>
    Object.entries(countsObj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key, count]) => ({
        key,
        count,
        meta: optionsList.find((o) => o.value === key) || { label: key, icon: "•" },
      }));

  let peakPainPeriodDay = null;
  let highestDayPainAvg = -1;
  Object.entries(painByPeriodDay).forEach(([dayStr, stat]) => {
    const avg = stat.sum / stat.count;
    if (avg > highestDayPainAvg) {
      highestDayPainAvg = avg;
      peakPainPeriodDay = Number(dayStr);
    }
  });

  const avgPainAll =
    painCountAll > 0 ? Number((painSumAll / painCountAll).toFixed(1)) : null;
  const avgPainPeriod =
    painCountPeriod > 0
      ? Number((painSumPeriod / painCountPeriod).toFixed(1))
      : avgPainAll;
  const avgEnergyAll =
    energyCountAll > 0 ? Number((energySumAll / energyCountAll).toFixed(1)) : null;
  const avgEnergyPeriod =
    energyCountPeriod > 0
      ? Number((energySumPeriod / energyCountPeriod).toFixed(1))
      : null;
  const avgEnergyNonPeriod =
    energyCountNonPeriod > 0
      ? Number((energySumNonPeriod / energyCountNonPeriod).toFixed(1))
      : null;
  const avgSleepAll =
    sleepCountAll > 0 ? Number((sleepSumAll / sleepCountAll).toFixed(1)) : null;
  const avgSleepPeriod =
    sleepCountPeriod > 0
      ? Number((sleepSumPeriod / sleepCountPeriod).toFixed(1))
      : avgSleepAll;
  const avgWaterAll =
    waterCountAll > 0 ? Number((waterSumAll / waterCountAll).toFixed(1)) : null;
  const avgWaterPeriod =
    waterCountPeriod > 0
      ? Number((waterSumPeriod / waterCountPeriod).toFixed(1))
      : avgWaterAll;
  const avgBbt =
    bbtCountAll > 0 ? Number((bbtSumAll / bbtCountAll).toFixed(2)) : null;
  const avgStress =
    stressCountAll > 0 ? Number((stressSumAll / stressCountAll).toFixed(1)) : null;

  let sleepStatus = "Belum Ada Data";
  if (avgSleepAll !== null) {
    if (avgSleepAll < 7) sleepStatus = "Kurang (<7 jam)";
    else if (avgSleepAll <= 9) sleepStatus = "Ideal (7–9 jam)";
    else sleepStatus = "Cukup (>9 jam)";
  }

  const dominantFlowEntry = Object.entries(flowCounts)
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])[0];
  const dominantFlow = dominantFlowEntry
    ? {
        key: dominantFlowEntry[0],
        label:
          FLOW_LEVELS.find((f) => f.value === dominantFlowEntry[0])?.label ||
          dominantFlowEntry[0],
        count: dominantFlowEntry[1],
      }
    : null;

  const topDischargeEntry = Object.entries(dischargeCounts).sort((a, b) => b[1] - a[1])[0];
  const topDischarge = topDischargeEntry
    ? {
        key: topDischargeEntry[0],
        label:
          DISCHARGE_OPTIONS.find((d) => d.value === topDischargeEntry[0])?.label ||
          topDischargeEntry[0],
        count: topDischargeEntry[1],
      }
    : null;

  return {
    totalLogs,
    periodLogDays,
    avgPainAll,
    avgPainPeriod,
    peakPainPeriodDay,
    avgEnergyAll,
    avgEnergyPeriod,
    avgEnergyNonPeriod,
    avgSleepAll,
    avgSleepPeriod,
    sleepStatus,
    avgWaterAll,
    avgWaterPeriod,
    hydrationPct: avgWaterAll !== null ? Math.min(100, Math.round((avgWaterAll / 8) * 100)) : null,
    avgBbt,
    bbtCountAll,
    avgStress,
    lhPositiveCount,
    flowCounts,
    dominantFlow,
    heavyFlowAlert: maxHeavyStreak >= 3,
    dischargeCounts,
    topDischarge,
    fertileMucusDaysCount,
    topSymptoms: mapTop(symptomCounts, SYMPTOM_OPTIONS, 5),
    topMoods: mapTop(moodCounts, MOOD_OPTIONS, 5),
    pmsTopSymptoms: mapTop(pmsSymptomCounts, SYMPTOM_OPTIONS, 3),
    pmsTopMoods: mapTop(pmsMoodCounts, MOOD_OPTIONS, 3),
  };
}

export function classifyCalendarDate(dateKey, analytics) {
  if (!analytics) {
    return {
      isLoggedPeriod: false,
      isPredictedPeriod: false,
      isOvulation: false,
      isFertile: false,
      isFollicular: false,
      isLuteal: false,
      isPms: false,
      phaseKey: null,
    };
  }

  const isLoggedPeriod = (analytics.enrichedPeriods || []).some((p) =>
    isDateInRange(dateKey, p.startDate, p.endDate),
  );

  let isPredictedPeriod = false;
  let isOvulation = false;
  let isFertile = false;
  let isFollicular = false;
  let isLuteal = false;
  let isPms = false;

  if (!isLoggedPeriod) {
    // Prediksi sisa hari haid untuk siklus berjalan (dinamis dari panjang haid & aliran)
    if (
      analytics.latestPeriod &&
      analytics.predictedActivePeriodEnd &&
      dateKey > analytics.latestPeriod.endDate &&
      dateKey <= analytics.predictedActivePeriodEnd
    ) {
      isPredictedPeriod = true;
    }

    const future = analytics.futureWindows || [];
    for (const w of future) {
      if (isDateInRange(dateKey, w.predStart, w.predEnd)) {
        isPredictedPeriod = true;
      }
      if (dateKey === w.ovul) {
        isOvulation = true;
      }
      if (isDateInRange(dateKey, w.fertS, w.fertE)) {
        isFertile = true;
      }
      if (w.pmsStart && w.pmsEnd && isDateInRange(dateKey, w.pmsStart, w.pmsEnd)) {
        isPms = true;
      }
    }

    // Cek juga timeline siklus historis & berjalan (termasuk deteksi BBT/LH/mucus historis)
    const timeline = analytics.cycleTimeline || [];
    for (const span of timeline) {
      if (dateKey === span.ovulDate) {
        isOvulation = true;
      }
      if (isDateInRange(dateKey, span.fertS, span.fertE)) {
        isFertile = true;
      }
      if (
        !isPredictedPeriod &&
        !isOvulation &&
        !isFertile &&
        dateKey > span.periodEnd &&
        dateKey < span.nextStart
      ) {
        if (dateKey < span.fertS) {
          isFollicular = true;
        } else if (dateKey > span.fertE) {
          isLuteal = true;
          if (
            span.pmsStart &&
            span.pmsEnd &&
            isDateInRange(dateKey, span.pmsStart, span.pmsEnd)
          ) {
            isPms = true;
          }
        }
      }
    }

    // Klasifikasikan Folikular & Luteal untuk siklus prediksi masa depan ke-2..4
    if (!isPredictedPeriod && !isOvulation && !isFertile && !isFollicular && !isLuteal) {
      for (let i = 0; i < future.length; i += 1) {
        const w = future[i];
        const nextStart =
          i + 1 < future.length
            ? future[i + 1].predStart
            : addDaysToDateKey(w.predStart, analytics.avgCycleLength);
        if (dateKey > w.predEnd && dateKey < nextStart) {
          const nextOvul =
            i + 1 < future.length
              ? future[i + 1].ovul
              : addDaysToDateKey(nextStart, -(analytics.lutealLength || 14));
          const nextFertS =
            i + 1 < future.length ? future[i + 1].fertS : addDaysToDateKey(nextOvul, -5);
          const nextFertE =
            i + 1 < future.length ? future[i + 1].fertE : addDaysToDateKey(nextOvul, 1);

          if (dateKey < nextFertS) {
            isFollicular = true;
          } else if (dateKey > nextFertE) {
            isLuteal = true;
            const nextPmsS =
              i + 1 < future.length
                ? future[i + 1].pmsStart
                : addDaysToDateKey(nextStart, -(analytics.pmsLeadDays || 5));
            const nextPmsE = addDaysToDateKey(nextStart, -1);
            if (isDateInRange(dateKey, nextPmsS, nextPmsE)) {
              isPms = true;
            }
          }
          break;
        }
      }
    }
  }

  let phaseKey = null;
  if (isLoggedPeriod || isPredictedPeriod) phaseKey = "menstruation";
  else if (isOvulation || isFertile) phaseKey = "ovulation";
  else if (isFollicular) phaseKey = "follicular";
  else if (isLuteal) phaseKey = "luteal";

  return {
    isLoggedPeriod,
    isPredictedPeriod,
    isOvulation,
    isFertile,
    isFollicular,
    isLuteal,
    isPms,
    phaseKey,
  };
}
