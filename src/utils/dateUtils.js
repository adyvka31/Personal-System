/**
 * Utilitas tanggal lokal konsisten (tanpa pergeseran zona waktu UTC).
 */

export function formatDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return formatDateKey(new Date());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getTodayDateKey() {
  return formatDateKey(new Date());
}

/**
 * Mengembalikan timestamp milidetik tepat pukul 00:00:00.000 hari berikutnya (waktu lokal).
 */
export function getNextLocalMidnightMs(fromDate = new Date()) {
  const next = new Date(fromDate);
  next.setHours(24, 0, 0, 0);
  return next.getTime();
}

export function msUntilNextLocalMidnight(fromDate = new Date()) {
  return Math.max(1000, getNextLocalMidnightMs(fromDate) - fromDate.getTime());
}

export function parseTodoDeadline(deadlineStr, fallbackCreatedAt) {
  const str = String(deadlineStr || "").trim();
  const dateMatch = str.match(/(\d{4}-\d{2}-\d{2})/);
  const timeMatch = str.match(/(\d{2})[:.](\d{2})/);

  const dateKey = dateMatch
    ? dateMatch[1]
    : fallbackCreatedAt
      ? formatDateKey(new Date(fallbackCreatedAt))
      : getTodayDateKey();

  const timeStr = timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : "09:00";
  const hour = timeMatch ? Number(timeMatch[1]) : 9;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;

  return { dateKey, timeStr, hour, minute };
}
