import { db } from "../firebase";
import {
  collection,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { addDaysToDateKey, diffDaysBetweenKeys, isDateInRange } from "./cycleUtils";
import { getTodayDateKey } from "./dateUtils";

/**
 * Sinkronisasi status haid satu tanggal ke collection 'cycle_periods'.
 */
export async function syncCyclePeriodForDate(
  dateKey,
  shouldBePeriod,
  periodsList = [],
  confirmedPeriodDay = 1,
  isPeriodEnded = false,
) {
  const matching = (periodsList || []).find((p) =>
    isDateInRange(dateKey, p.startDate, p.endDate),
  );

  const safeDay = Math.max(1, Math.min(14, Number(confirmedPeriodDay) || 1));
  const targetStartDate = addDaysToDateKey(dateKey, -(safeDay - 1));

  const recentThreshold = addDaysToDateKey(getTodayDateKey(), -1);
  const isRecentDate = dateKey >= recentThreshold;

  if (shouldBePeriod) {
    if (matching) {
      const updates = {};
      if (targetStartDate < matching.startDate) {
        updates.startDate = targetStartDate;
      }
      if (isPeriodEnded) {
        updates.endDate = dateKey;
        updates.isOngoing = false;
      }
      if (Object.keys(updates).length > 0) {
        await updateDoc(doc(db, "cycle_periods", matching.id), {
          ...updates,
          updatedAt: Date.now(),
        });
      }
      return;
    }

    const prevDayKey = addDaysToDateKey(dateKey, -1);
    const nextDayKey = addDaysToDateKey(dateKey, 1);

    const leftNeighbor = (periodsList || []).find(
      (p) =>
        p.endDate === prevDayKey ||
        (dateKey > p.endDate &&
          p.isOngoing !== false &&
          (p.startDate === targetStartDate || targetStartDate <= p.endDate) &&
          diffDaysBetweenKeys(p.startDate, dateKey) + 1 <= 14),
    );
    const rightNeighbor = (periodsList || []).find((p) => p.startDate === nextDayKey);

    if (leftNeighbor && rightNeighbor && leftNeighbor.id !== rightNeighbor.id) {
      await updateDoc(doc(db, "cycle_periods", leftNeighbor.id), {
        endDate: isPeriodEnded ? dateKey : rightNeighbor.endDate,
        isOngoing: isPeriodEnded ? false : Boolean(rightNeighbor.isOngoing),
        updatedAt: Date.now(),
      });
      await deleteDoc(doc(db, "cycle_periods", rightNeighbor.id));
    } else if (leftNeighbor) {
      await updateDoc(doc(db, "cycle_periods", leftNeighbor.id), {
        endDate: dateKey,
        isOngoing: isPeriodEnded
          ? false
          : isRecentDate
            ? (leftNeighbor.isOngoing ?? true)
            : false,
        updatedAt: Date.now(),
      });
    } else if (rightNeighbor) {
      await updateDoc(doc(db, "cycle_periods", rightNeighbor.id), {
        startDate: targetStartDate < rightNeighbor.startDate ? targetStartDate : dateKey,
        ...(isPeriodEnded ? { isOngoing: false } : {}),
        updatedAt: Date.now(),
      });
    } else {
      await addDoc(collection(db, "cycle_periods"), {
        startDate: targetStartDate,
        endDate: dateKey,
        isOngoing: isPeriodEnded ? false : isRecentDate,
        notes: "",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    return;
  }

  // Jika dimatikan: hapus/potong tanggal dari periode yang mengandungnya,
  // atau tandai periode sebelumnya selesai jika user mengonfirmasi berhenti haid.
  if (!matching) {
    const leftOngoing = (periodsList || []).find(
      (p) =>
        p.endDate < dateKey &&
        diffDaysBetweenKeys(p.startDate, dateKey) + 1 <= 14 &&
        p.isOngoing === true,
    );
    if (leftOngoing) {
      await updateDoc(doc(db, "cycle_periods", leftOngoing.id), {
        isOngoing: false,
        updatedAt: Date.now(),
      });
    }
    return;
  }
  if (matching.startDate === matching.endDate) {
    await deleteDoc(doc(db, "cycle_periods", matching.id));
  } else if (matching.startDate === dateKey) {
    await updateDoc(doc(db, "cycle_periods", matching.id), {
      startDate: addDaysToDateKey(dateKey, 1),
      updatedAt: Date.now(),
    });
  } else if (matching.endDate === dateKey) {
    await updateDoc(doc(db, "cycle_periods", matching.id), {
      endDate: addDaysToDateKey(dateKey, -1),
      updatedAt: Date.now(),
    });
  } else {
    const oldEnd = matching.endDate;
    await updateDoc(doc(db, "cycle_periods", matching.id), {
      endDate: addDaysToDateKey(dateKey, -1),
      updatedAt: Date.now(),
    });
    await addDoc(collection(db, "cycle_periods"), {
      startDate: addDaysToDateKey(dateKey, 1),
      endDate: oldEnd,
      notes: matching.notes || "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }
}

/**
 * Sinkronisasi status isPeriod di 'cycle_daily_logs' saat periode ditambah, diubah, diselesaikan, atau dihapus.
 */
export async function syncDailyLogsForPeriodChange({
  nextStart = null,
  nextEnd = null,
  isOngoing = false,
  prevStart = null,
  prevEnd = null,
  existingLogsMap = {},
}) {
  const tasks = [];
  const now = Date.now();

  // 1. Bersihkan tanggal lama yang tidak lagi masuk rentang baru (hanya jika log-nya ada)
  if (prevStart && prevEnd && prevEnd >= prevStart) {
    const spanDays = Math.min(31, diffDaysBetweenKeys(prevStart, prevEnd) + 1);
    for (let i = 0; i < spanDays; i += 1) {
      const dKey = addDaysToDateKey(prevStart, i);
      const stillInNext =
        nextStart && nextEnd && isDateInRange(dKey, nextStart, nextEnd);
      if (!stillInNext && existingLogsMap[dKey]) {
        tasks.push(
          setDoc(
            doc(db, "cycle_daily_logs", dKey),
            {
              dateKey: dKey,
              isPeriod: false,
              isPeriodEnd: false,
              updatedAt: now,
            },
            { merge: true },
          ),
        );
      }
    }
  }

  // 2. Tandai seluruh tanggal pada rentang baru sebagai haid (isPeriod: true)
  if (nextStart && nextEnd && nextEnd >= nextStart) {
    const spanDays = Math.min(31, diffDaysBetweenKeys(nextStart, nextEnd) + 1);
    for (let i = 0; i < spanDays; i += 1) {
      const dKey = addDaysToDateKey(nextStart, i);
      tasks.push(
        setDoc(
          doc(db, "cycle_daily_logs", dKey),
          {
            dateKey: dKey,
            isPeriod: true,
            periodDayNumber: i + 1,
            isPeriodEnd: !isOngoing && dKey === nextEnd,
            updatedAt: now,
          },
          { merge: true },
        ),
      );
    }
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

/**
 * Sinkronisasi dua arah: saat haid diubah di Cycle Tracker, update status udzur di Ibadah.
 */
export async function syncWorshipUzurForDate(dateKey, isUzur) {
  await setDoc(
    doc(db, "prayer_logs", dateKey),
    {
      dateKey,
      isUzur: Boolean(isUzur),
      updatedAt: Date.now(),
    },
    { merge: true },
  );
}

/**
 * Sinkronisasi dua arah: saat udzur diubah di Ibadah, update log harian & periode di Cycle Tracker.
 */
export async function syncCycleFromWorshipUzur(dateKey, isUzur, periodsList = []) {
  await setDoc(
    doc(db, "cycle_daily_logs", dateKey),
    {
      dateKey,
      isPeriod: Boolean(isUzur),
      updatedAt: Date.now(),
    },
    { merge: true },
  );
  await syncCyclePeriodForDate(dateKey, Boolean(isUzur), periodsList, 1);
}
