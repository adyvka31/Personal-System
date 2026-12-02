import { db } from "../firebase";
import {
  collection,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { addDaysToDateKey, isDateInRange } from "./cycleUtils";
import { getTodayDateKey } from "./dateUtils";

/**
 * Sinkronisasi status haid satu tanggal ke collection 'cycle_periods'.
 */
export async function syncCyclePeriodForDate(
  dateKey,
  shouldBePeriod,
  periodsList = [],
  confirmedPeriodDay = 1,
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
      if (targetStartDate < matching.startDate) {
        await updateDoc(doc(db, "cycle_periods", matching.id), {
          startDate: targetStartDate,
          updatedAt: Date.now(),
        });
      }
      return;
    }

    const prevDayKey = addDaysToDateKey(dateKey, -1);
    const nextDayKey = addDaysToDateKey(dateKey, 1);

    const leftNeighbor = (periodsList || []).find((p) => p.endDate === prevDayKey);
    const rightNeighbor = (periodsList || []).find((p) => p.startDate === nextDayKey);

    if (leftNeighbor && rightNeighbor && leftNeighbor.id !== rightNeighbor.id) {
      await updateDoc(doc(db, "cycle_periods", leftNeighbor.id), {
        endDate: rightNeighbor.endDate,
        isOngoing: Boolean(rightNeighbor.isOngoing),
        updatedAt: Date.now(),
      });
      await deleteDoc(doc(db, "cycle_periods", rightNeighbor.id));
    } else if (leftNeighbor) {
      await updateDoc(doc(db, "cycle_periods", leftNeighbor.id), {
        endDate: dateKey,
        isOngoing: isRecentDate ? (leftNeighbor.isOngoing ?? true) : false,
        updatedAt: Date.now(),
      });
    } else if (rightNeighbor) {
      await updateDoc(doc(db, "cycle_periods", rightNeighbor.id), {
        startDate: targetStartDate < rightNeighbor.startDate ? targetStartDate : dateKey,
        updatedAt: Date.now(),
      });
    } else {
      await addDoc(collection(db, "cycle_periods"), {
        startDate: targetStartDate,
        endDate: dateKey,
        isOngoing: isRecentDate,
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
    const prevDayKey = addDaysToDateKey(dateKey, -1);
    const leftOngoing = (periodsList || []).find(
      (p) => p.endDate === prevDayKey && p.isOngoing === true,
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
