// Data kurikulum & definisi subtes terpusat agar fast-refresh dan arsitektur modular tetap bersih.

export const UTBK_SYLLABUS = [
  {
    subtest: "Penalaran Umum (PU)",
    icon: "🧠",
    chapters: [
      { id: "pu_1", name: "Silogisme & Logika Proposisi" },
      { id: "pu_2", name: "Pola Barisan Angka & Huruf" },
      { id: "pu_3", name: "Analisis Kesimpulan & Argumen Kritis" },
      { id: "pu_4", name: "Kausalitas & Hubungan Sebab Akibat" },
    ],
  },
  {
    subtest: "Pengetahuan Kuantitatif (PK)",
    icon: "📐",
    chapters: [
      { id: "pk_1", name: "Aritmatika Dasar & Teori Bilangan" },
      { id: "pk_2", name: "Aljabar, Pertidaksamaan & Persamaan" },
      { id: "pk_3", name: "Geometri Datar, Sudut & Luas Bangun" },
      { id: "pk_4", name: "Statistika Dasar & Teori Peluang" },
    ],
  },
  {
    subtest: "Penalaran Matematika (PM)",
    icon: "📈",
    chapters: [
      { id: "pm_1", name: "Pemodelan Aljabar Kontekstual" },
      { id: "pm_2", name: "Fungsi, Grafik & Interpretasi Kurva" },
      { id: "pm_3", name: "Matriks & Transformasi Geometri" },
      { id: "pm_4", name: "Peluang Majemuk & Kombinatorika" },
    ],
  },
  {
    subtest: "Pemahaman Bacaan & Menulis (PBM)",
    icon: "✍️",
    chapters: [
      { id: "pbm_1", name: "Pedoman EYD V & Penulisan Kata Baku" },
      { id: "pbm_2", name: "Kalimat Efektif & Struktur Subjek-Predikat" },
      { id: "pbm_3", name: "Kepaduan Paragraf & Kalimat Sumbang" },
      { id: "pbm_4", name: "Diksi, Bentuk Terikat & Makna Kata" },
    ],
  },
  {
    subtest: "Pengetahuan & Pemahaman Umum (PPU)",
    icon: "💡",
    chapters: [
      { id: "ppu_1", name: "Hubungan Antar Paragraf & Struktur Makro" },
      { id: "ppu_2", name: "Konsep Antonim, Sinonim & Makna Kontekstual" },
      { id: "ppu_3", name: "Pemahaman Idiom & Frasa Kiasan" },
    ],
  },
  {
    subtest: "Literasi Bahasa Indonesia",
    icon: "📖",
    chapters: [
      { id: "li_1", name: "Ide Pokok, Fakta & Opini dalam Teks" },
      { id: "li_2", name: "Makna Tersirat & Analisis Argumen Penulis" },
      { id: "li_3", name: "Sintesis Informasi Multi-Paragraf" },
    ],
  },
  {
    subtest: "Literasi Bahasa Inggris",
    icon: "🌐",
    chapters: [
      { id: "le_1", name: "Main Idea, Topic & Author's Purpose" },
      { id: "le_2", name: "Contextual Vocabulary & Paraphrasing" },
      { id: "le_3", name: "Inference, Tone & Attitude Analysis" },
    ],
  },
];

export const STUDENT_SYLLABUS = [
  {
    subtest: "Mata Kuliah Inti Semester",
    icon: "⚡",
    chapters: [
      { id: "st_1", name: "Rangkaian Listrik & Hukum Kirchhoff" },
      { id: "st_2", name: "Matematika Teknik & Kalkulus Lanjut" },
      { id: "st_3", name: "Fisika Dasar & Medan Elektromagnetik" },
      { id: "st_4", name: "Dasar Sistem Kontrol & Algoritma" },
    ],
  },
  {
    subtest: "Praktikum Laboratorium",
    icon: "🔬",
    chapters: [
      { id: "lab_1", name: "Laporan Pendahuluan & Pre-Test Modul" },
      { id: "lab_2", name: "Pengambilan Data & Pengukuran Osiloskop" },
      { id: "lab_3", name: "Analisis Data & Pembahasan Grafik" },
      { id: "lab_4", name: "Laporan Akhir & Asistensi Dosen" },
    ],
  },
  {
    subtest: "Persiapan Ujian Semester (UTS/UAS)",
    icon: "📚",
    chapters: [
      { id: "exam_1", name: "Kumpulan Latihan Soal UTS Tahun Lalu" },
      { id: "exam_2", name: "Bedah Catatan Dosen & Teori Kunci" },
      { id: "exam_3", name: "Simulasi Ujian Waktu Terbatas" },
    ],
  },
];

export const MASTERY_STAGES = [
  { stage: 0, label: "Belum", code: "stage-0", emoji: "⚪" },
  { stage: 1, label: "Paham Teori", code: "stage-1", emoji: "🟡" },
  { stage: 2, label: "Latihan Soal", code: "stage-2", emoji: "🔵" },
  { stage: 3, label: "Masteri ✨", code: "stage-3", emoji: "🟢" },
];

export const SUBTEST_DEFS = [
  { key: "pu", label: "Penalaran Umum", short: "PU", icon: "🧠" },
  { key: "pbm", label: "Pemahaman Bacaan & Menulis", short: "PBM", icon: "✍️" },
  { key: "ppu", label: "Pengetahuan & Pemahaman Umum", short: "PPU", icon: "💡" },
  { key: "pk", label: "Pengetahuan Kuantitatif", short: "PK", icon: "📐" },
  { key: "li", label: "Literasi Bahasa Indonesia", short: "LBI", icon: "📖" },
  { key: "le", label: "Literasi Bahasa Inggris", short: "LBE", icon: "🌐" },
  { key: "pm", label: "Penalaran Matematika", short: "PM", icon: "📈" },
];
