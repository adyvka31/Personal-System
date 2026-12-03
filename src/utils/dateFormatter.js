const INDO_LONG_FMT = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const INDO_SHORT_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/**
 * Memformat tanggal ke format "Hari, Tanggal Bulan Tahun" (contoh: "Selasa, 1 Desember 2026").
 * Aman dari pergeseran timezone untuk string ISO "YYYY-MM-DD".
 */
export function formatIndoDate(dateInput, fallback = "Baru saja") {
  if (!dateInput) return fallback;

  const str = String(dateInput).trim();
  const dateTimeMatch = str.match(/^(\d{4}-\d{2}-\d{2})\s*[•-]\s*(\d{2}[:.]\d{2})$/);
  if (dateTimeMatch) {
    const [, isoDate, timePart] = dateTimeMatch;
    const [year, month, day] = isoDate.split("-").map(Number);
    const d = new Date(year, month - 1, day);
    if (!isNaN(d.getTime())) {
      return `${INDO_LONG_FMT.format(d)} • ${timePart}`;
    }
  }

  let dateObj;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [year, month, day] = str.split("-").map(Number);
    dateObj = new Date(year, month - 1, day);
  } else {
    dateObj = new Date(dateInput);
  }

  if (isNaN(dateObj.getTime())) {
    return str;
  }

  return INDO_LONG_FMT.format(dateObj);
}

/**
 * Memformat tanggal menjadi "Tanggal Bulan Tahun" (contoh: "1 Desember 2026").
 */
export function formatIndoDateShort(dateInput, fallback = "-") {
  if (!dateInput) return fallback;

  let dateObj;
  if (
    typeof dateInput === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())
  ) {
    const [year, month, day] = dateInput.trim().split("-").map(Number);
    dateObj = new Date(year, month - 1, day);
  } else {
    dateObj = new Date(dateInput);
  }

  if (isNaN(dateObj.getTime())) {
    return String(dateInput);
  }

  return INDO_SHORT_FMT.format(dateObj);
}

const INDO_COMPACT_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function parseDateSafe(dateInput) {
  if (!dateInput) return null;
  const str = String(dateInput).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [year, month, day] = str.split("-").map(Number);
    const d = new Date(year, month - 1, day);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(dateInput);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Memformat tanggal ringkas "13 Des 2026".
 */
export function formatIndoDateCompact(dateInput, fallback = "-") {
  const d = parseDateSafe(dateInput);
  if (!d) return dateInput ? String(dateInput) : fallback;
  return INDO_COMPACT_FMT.format(d);
}

/**
 * Memformat rentang tanggal ringkas (mis. "11–15 Des 2026" atau "28 Nov–2 Des 2026").
 */
export function formatIndoDateRangeCompact(startInput, endInput) {
  const s = parseDateSafe(startInput);
  const e = parseDateSafe(endInput);
  if (!s || !e) return "-";

  const sDay = s.getDate();
  const eDay = e.getDate();
  const sMonth = s.toLocaleDateString("id-ID", { month: "short" });
  const eMonth = e.toLocaleDateString("id-ID", { month: "short" });
  const sYear = s.getFullYear();
  const eYear = e.getFullYear();

  if (sYear === eYear && sMonth === eMonth) {
    return `${sDay}–${eDay} ${sMonth} ${sYear}`;
  }
  if (sYear === eYear) {
    return `${sDay} ${sMonth}–${eDay} ${eMonth} ${sYear}`;
  }
  return `${sDay} ${sMonth} ${sYear}–${eDay} ${eMonth} ${eYear}`;
}
