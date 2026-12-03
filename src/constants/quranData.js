// =========================================================================
// DATA SURAH & PEMBAGIAN JUZ 1–30 AL-QUR'AN (MUSHAF MADINAH / KEMENAG RI)
// =========================================================================

export const QURAN_SURAHS = [
  { number: 1, name: "Al-Fatihah", totalAyat: 7 },
  { number: 2, name: "Al-Baqarah", totalAyat: 286 },
  { number: 3, name: "Ali 'Imran", totalAyat: 200 },
  { number: 4, name: "An-Nisa'", totalAyat: 176 },
  { number: 5, name: "Al-Ma'idah", totalAyat: 120 },
  { number: 6, name: "Al-An'am", totalAyat: 165 },
  { number: 7, name: "Al-A'raf", totalAyat: 206 },
  { number: 8, name: "Al-Anfal", totalAyat: 75 },
  { number: 9, name: "At-Taubah", totalAyat: 129 },
  { number: 10, name: "Yunus", totalAyat: 109 },
  { number: 11, name: "Hud", totalAyat: 123 },
  { number: 12, name: "Yusuf", totalAyat: 111 },
  { number: 13, name: "Ar-Ra'd", totalAyat: 43 },
  { number: 14, name: "Ibrahim", totalAyat: 52 },
  { number: 15, name: "Al-Hijr", totalAyat: 99 },
  { number: 16, name: "An-Nahl", totalAyat: 128 },
  { number: 17, name: "Al-Isra'", totalAyat: 111 },
  { number: 18, name: "Al-Kahf", totalAyat: 110 },
  { number: 19, name: "Maryam", totalAyat: 98 },
  { number: 20, name: "Taha", totalAyat: 135 },
  { number: 21, name: "Al-Anbiya'", totalAyat: 112 },
  { number: 22, name: "Al-Hajj", totalAyat: 78 },
  { number: 23, name: "Al-Mu'minun", totalAyat: 118 },
  { number: 24, name: "An-Nur", totalAyat: 64 },
  { number: 25, name: "Al-Furqan", totalAyat: 77 },
  { number: 26, name: "Asy-Syu'ara'", totalAyat: 227 },
  { number: 27, name: "An-Naml", totalAyat: 93 },
  { number: 28, name: "Al-Qasas", totalAyat: 88 },
  { number: 29, name: "Al-'Ankabut", totalAyat: 69 },
  { number: 30, name: "Ar-Rum", totalAyat: 60 },
  { number: 31, name: "Luqman", totalAyat: 34 },
  { number: 32, name: "As-Sajdah", totalAyat: 30 },
  { number: 33, name: "Al-Ahzab", totalAyat: 73 },
  { number: 34, name: "Saba'", totalAyat: 54 },
  { number: 35, name: "Fatir", totalAyat: 45 },
  { number: 36, name: "Yasin", totalAyat: 83 },
  { number: 37, name: "As-Saffat", totalAyat: 182 },
  { number: 38, name: "Sad", totalAyat: 88 },
  { number: 39, name: "Az-Zumar", totalAyat: 75 },
  { number: 40, name: "Ghafir", totalAyat: 85 },
  { number: 41, name: "Fussilat", totalAyat: 54 },
  { number: 42, name: "Asy-Syura", totalAyat: 53 },
  { number: 43, name: "Az-Zukhruf", totalAyat: 89 },
  { number: 44, name: "Ad-Dukhan", totalAyat: 59 },
  { number: 45, name: "Al-Jasiyah", totalAyat: 37 },
  { number: 46, name: "Al-Ahqaf", totalAyat: 35 },
  { number: 47, name: "Muhammad", totalAyat: 38 },
  { number: 48, name: "Al-Fath", totalAyat: 29 },
  { number: 49, name: "Al-Hujurat", totalAyat: 18 },
  { number: 50, name: "Qaf", totalAyat: 45 },
  { number: 51, name: "Az-Zariyat", totalAyat: 60 },
  { number: 52, name: "At-Tur", totalAyat: 49 },
  { number: 53, name: "An-Najm", totalAyat: 62 },
  { number: 54, name: "Al-Qamar", totalAyat: 55 },
  { number: 55, name: "Ar-Rahman", totalAyat: 78 },
  { number: 56, name: "Al-Waqi'ah", totalAyat: 96 },
  { number: 57, name: "Al-Hadid", totalAyat: 29 },
  { number: 58, name: "Al-Mujadilah", totalAyat: 22 },
  { number: 59, name: "Al-Hasyr", totalAyat: 24 },
  { number: 60, name: "Al-Mumtahanah", totalAyat: 13 },
  { number: 61, name: "As-Saff", totalAyat: 14 },
  { number: 62, name: "Al-Jumu'ah", totalAyat: 11 },
  { number: 63, name: "Al-Munafiqun", totalAyat: 11 },
  { number: 64, name: "At-Tagabun", totalAyat: 18 },
  { number: 65, name: "At-Talaq", totalAyat: 12 },
  { number: 66, name: "At-Tahrim", totalAyat: 12 },
  { number: 67, name: "Al-Mulk", totalAyat: 30 },
  { number: 68, name: "Al-Qalam", totalAyat: 52 },
  { number: 69, name: "Al-Haqqah", totalAyat: 52 },
  { number: 70, name: "Al-Ma'arij", totalAyat: 44 },
  { number: 71, name: "Nuh", totalAyat: 28 },
  { number: 72, name: "Al-Jinn", totalAyat: 28 },
  { number: 73, name: "Al-Muzzammil", totalAyat: 20 },
  { number: 74, name: "Al-Muddassir", totalAyat: 56 },
  { number: 75, name: "Al-Qiyamah", totalAyat: 40 },
  { number: 76, name: "Al-Insan", totalAyat: 31 },
  { number: 77, name: "Al-Mursalat", totalAyat: 50 },
  { number: 78, name: "An-Naba'", totalAyat: 40 },
  { number: 79, name: "An-Nazi'at", totalAyat: 46 },
  { number: 80, name: "'Abasa", totalAyat: 42 },
  { number: 81, name: "At-Takwir", totalAyat: 29 },
  { number: 82, name: "Al-Infitar", totalAyat: 19 },
  { number: 83, name: "Al-Mutaffifin", totalAyat: 36 },
  { number: 84, name: "Al-Insyiqaq", totalAyat: 25 },
  { number: 85, name: "Al-Buruj", totalAyat: 22 },
  { number: 86, name: "At-Tariq", totalAyat: 17 },
  { number: 87, name: "Al-A'la", totalAyat: 19 },
  { number: 88, name: "Al-Ghasyiyah", totalAyat: 26 },
  { number: 89, name: "Al-Fajr", totalAyat: 30 },
  { number: 90, name: "Al-Balad", totalAyat: 20 },
  { number: 91, name: "Asy-Syams", totalAyat: 15 },
  { number: 92, name: "Al-Lail", totalAyat: 21 },
  { number: 93, name: "Ad-Duha", totalAyat: 11 },
  { number: 94, name: "Asy-Syarh", totalAyat: 8 },
  { number: 95, name: "At-Tin", totalAyat: 8 },
  { number: 96, name: "Al-'Alaq", totalAyat: 19 },
  { number: 97, name: "Al-Qadr", totalAyat: 5 },
  { number: 98, name: "Al-Bayyinah", totalAyat: 8 },
  { number: 99, name: "Az-Zalzalah", totalAyat: 8 },
  { number: 100, name: "Al-'Adiyat", totalAyat: 11 },
  { number: 101, name: "Al-Qari'ah", totalAyat: 11 },
  { number: 102, name: "At-Takasur", totalAyat: 8 },
  { number: 103, name: "Al-'Asr", totalAyat: 3 },
  { number: 104, name: "Al-Humazah", totalAyat: 9 },
  { number: 105, name: "Al-Fil", totalAyat: 5 },
  { number: 106, name: "Quraisy", totalAyat: 4 },
  { number: 107, name: "Al-Ma'un", totalAyat: 7 },
  { number: 108, name: "Al-Kausar", totalAyat: 3 },
  { number: 109, name: "Al-Kafirun", totalAyat: 6 },
  { number: 110, name: "An-Nasr", totalAyat: 3 },
  { number: 111, name: "Al-Lahab", totalAyat: 5 },
  { number: 112, name: "Al-Ikhlas", totalAyat: 4 },
  { number: 113, name: "Al-Falaq", totalAyat: 5 },
  { number: 114, name: "An-Nas", totalAyat: 6 },
];

export const QURAN_JUZ_RANGES = [
  { juz: 1, start: { surah: 1, ayat: 1 }, end: { surah: 2, ayat: 141 } },
  { juz: 2, start: { surah: 2, ayat: 142 }, end: { surah: 2, ayat: 252 } },
  { juz: 3, start: { surah: 2, ayat: 253 }, end: { surah: 3, ayat: 92 } },
  { juz: 4, start: { surah: 3, ayat: 93 }, end: { surah: 4, ayat: 23 } },
  { juz: 5, start: { surah: 4, ayat: 24 }, end: { surah: 4, ayat: 147 } },
  { juz: 6, start: { surah: 4, ayat: 148 }, end: { surah: 5, ayat: 81 } },
  { juz: 7, start: { surah: 5, ayat: 82 }, end: { surah: 6, ayat: 110 } },
  { juz: 8, start: { surah: 6, ayat: 111 }, end: { surah: 7, ayat: 87 } },
  { juz: 9, start: { surah: 7, ayat: 88 }, end: { surah: 8, ayat: 40 } },
  { juz: 10, start: { surah: 8, ayat: 41 }, end: { surah: 9, ayat: 92 } },
  { juz: 11, start: { surah: 9, ayat: 93 }, end: { surah: 11, ayat: 5 } },
  { juz: 12, start: { surah: 11, ayat: 6 }, end: { surah: 12, ayat: 52 } },
  { juz: 13, start: { surah: 12, ayat: 53 }, end: { surah: 14, ayat: 52 } },
  { juz: 14, start: { surah: 15, ayat: 1 }, end: { surah: 16, ayat: 128 } },
  { juz: 15, start: { surah: 17, ayat: 1 }, end: { surah: 18, ayat: 74 } },
  { juz: 16, start: { surah: 18, ayat: 75 }, end: { surah: 20, ayat: 135 } },
  { juz: 17, start: { surah: 21, ayat: 1 }, end: { surah: 22, ayat: 78 } },
  { juz: 18, start: { surah: 23, ayat: 1 }, end: { surah: 25, ayat: 20 } },
  { juz: 19, start: { surah: 25, ayat: 21 }, end: { surah: 27, ayat: 55 } },
  { juz: 20, start: { surah: 27, ayat: 56 }, end: { surah: 29, ayat: 45 } },
  { juz: 21, start: { surah: 29, ayat: 46 }, end: { surah: 33, ayat: 30 } },
  { juz: 22, start: { surah: 33, ayat: 31 }, end: { surah: 36, ayat: 27 } },
  { juz: 23, start: { surah: 36, ayat: 28 }, end: { surah: 39, ayat: 31 } },
  { juz: 24, start: { surah: 39, ayat: 32 }, end: { surah: 41, ayat: 46 } },
  { juz: 25, start: { surah: 41, ayat: 47 }, end: { surah: 45, ayat: 37 } },
  { juz: 26, start: { surah: 46, ayat: 1 }, end: { surah: 51, ayat: 30 } },
  { juz: 27, start: { surah: 51, ayat: 31 }, end: { surah: 57, ayat: 29 } },
  { juz: 28, start: { surah: 58, ayat: 1 }, end: { surah: 66, ayat: 12 } },
  { juz: 29, start: { surah: 67, ayat: 1 }, end: { surah: 77, ayat: 50 } },
  { juz: 30, start: { surah: 78, ayat: 1 }, end: { surah: 114, ayat: 6 } },
];

export const JUZ_OPTIONS = QURAN_JUZ_RANGES.map((item) => ({
  value: `Juz ${item.juz}`,
  label: `Juz ${item.juz}`,
}));

export function parseJuzNumber(juzValue) {
  const match = String(juzValue || "").match(/(\d+)/);
  const num = match ? Number(match[1]) : 30;
  if (!Number.isFinite(num) || num < 1 || num > 30) return 30;
  return num;
}

export function normalizeSurahName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/^qs\.?\s*/i, "")
    .replace(/['`’\s-]+/g, "")
    .trim();
}

export function getSurahByName(name) {
  const target = normalizeSurahName(name);
  if (!target) return null;
  return QURAN_SURAHS.find((s) => normalizeSurahName(s.name) === target) || null;
}

/**
 * Mengembalikan seluruh surah beserta rentang ayatnya yang termasuk dalam Juz tertentu (1–30).
 */
export function getSurahsInJuz(juzInput) {
  const juzNum = typeof juzInput === "number" ? juzInput : parseJuzNumber(juzInput);
  const range = QURAN_JUZ_RANGES.find((j) => j.juz === juzNum);
  if (!range) return [];

  const result = [];
  for (let sNum = range.start.surah; sNum <= range.end.surah; sNum += 1) {
    const surah = QURAN_SURAHS[sNum - 1];
    if (!surah) continue;

    const juzStartAyat = sNum === range.start.surah ? range.start.ayat : 1;
    const juzEndAyat = sNum === range.end.surah ? range.end.ayat : surah.totalAyat;

    result.push({
      ...surah,
      juzNumber: juzNum,
      juzLabel: `Juz ${juzNum}`,
      juzStartAyat,
      juzEndAyat,
    });
  }
  return result;
}

export function formatAyatRangeText(startAyat, endAyat) {
  const s = Number(startAyat);
  const e = Number(endAyat);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return "Lengkap";
  return s === e ? `Ayat ${s}` : `Ayat ${s}–${e}`;
}

export function parseAyatRange(ayatRangeStr, fallbackStart = 1, fallbackEnd = 1) {
  const str = String(ayatRangeStr || "").trim();
  const rangeMatch = str.match(/(\d+)\s*[–-]\s*(\d+)/);
  if (rangeMatch) {
    return {
      start: Number(rangeMatch[1]),
      end: Number(rangeMatch[2]),
    };
  }
  const singleMatch = str.match(/(\d+)/);
  if (singleMatch) {
    const num = Number(singleMatch[1]);
    return { start: num, end: num };
  }
  return {
    start: fallbackStart,
    end: fallbackEnd,
  };
}

export function getJuzForSurahAyat(surahNumber, ayatNumber = 1) {
  const found = QURAN_JUZ_RANGES.find((j) => {
    const afterStart =
      surahNumber > j.start.surah ||
      (surahNumber === j.start.surah && ayatNumber >= j.start.ayat);
    const beforeEnd =
      surahNumber < j.end.surah ||
      (surahNumber === j.end.surah && ayatNumber <= j.end.ayat);
    return afterStart && beforeEnd;
  });
  return found ? `Juz ${found.juz}` : "Juz 30";
}
