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
      return `${d.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })} • ${timePart}`;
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

  return dateObj.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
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

  return dateObj.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
