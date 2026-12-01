import { useState, useEffect, useMemo } from "react";
import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  setDoc,
} from "firebase/firestore";
import {
  notifySuccess,
  notifyEdit,
  notifyDelete,
  notifyReset,
  notifyError,
  notifyWarning,
} from "../utils/notification";
import { askConfirm } from "../utils/confirmDialog";
import { formatIndoDate } from "../utils/dateFormatter";
import ClaySelect from "../components/ClaySelect";

// =========================================================================
// DATA SILABUS UTBK & MATA KULIAH TEKNIK
// =========================================================================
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

const MASTERY_STAGES = [
  { stage: 0, label: "Belum", code: "stage-0", emoji: "⚪" },
  { stage: 1, label: "Paham Teori", code: "stage-1", emoji: "🟡" },
  { stage: 2, label: "Latihan Soal", code: "stage-2", emoji: "🔵" },
  { stage: 3, label: "Masteri ✨", code: "stage-3", emoji: "🟢" },
];

// Definisi 7 Subtes UTBK
const SUBTEST_DEFS = [
  { key: "pu", label: "Penalaran Umum", short: "PU", icon: "🧠" },
  { key: "pbm", label: "Pemahaman Bacaan & Menulis", short: "PBM", icon: "✍️" },
  { key: "ppu", label: "Pengetahuan & Pemahaman Umum", short: "PPU", icon: "💡" },
  { key: "pk", label: "Pengetahuan Kuantitatif", short: "PK", icon: "📐" },
  { key: "li", label: "Literasi Bahasa Indonesia", short: "LBI", icon: "📖" },
  { key: "le", label: "Literasi Bahasa Inggris", short: "LBE", icon: "🌐" },
  { key: "pm", label: "Penalaran Matematika", short: "PM", icon: "📈" },
];

const GRADE_SCALE = {
  "A": 4.0,
  "A-": 3.75,
  "B+": 3.5,
  "B": 3.0,
  "B-": 2.75,
  "C+": 2.5,
  "C": 2.0,
  "D": 1.0,
  "E": 0.0,
};

export default function AcademicPage({ warRoomConfig = {} }) {
  // 1. STATE NAVIGASI TAB: "syllabus" | "tryout" | "gpa"
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem("academic_active_tab") || "syllabus";
  });

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    localStorage.setItem("academic_active_tab", tabKey);
  };

  useEffect(() => {
    const onTabSwitch = (e) => {
      if (e.detail) {
        setActiveTab(e.detail);
        localStorage.setItem("academic_active_tab", e.detail);
      }
    };
    window.addEventListener("academic-tab-switch", onTabSwitch);
    return () => window.removeEventListener("academic-tab-switch", onTabSwitch);
  }, []);

  // =========================================================================
  // STATE 1: SILABUS MASTERI (CUSTOMIZABLE CRUD & SYNC)
  // =========================================================================
  const [syllabusCategory, setSyllabusCategory] = useState("utbk"); // "utbk" | "student"

  const [utbkList, setUtbkList] = useState(() => {
    try {
      const saved = localStorage.getItem("custom_utbk_syllabus");
      return saved ? JSON.parse(saved) : UTBK_SYLLABUS;
    } catch {
      return UTBK_SYLLABUS;
    }
  });

  const [collegeList, setCollegeList] = useState(() => {
    try {
      const saved = localStorage.getItem("custom_college_syllabus");
      return saved ? JSON.parse(saved) : STUDENT_SYLLABUS;
    } catch {
      return STUDENT_SYLLABUS;
    }
  });

  // Modal State untuk Tambah/Edit Bab & Subtes Silabus
  const [syllabusModal, setSyllabusModal] = useState({
    isOpen: false,
    type: "addChapter", // "addChapter" | "editChapter" | "addSubtest"
    subtestIdx: null,
    chapterId: null,
    name: "",
    icon: "📚",
  });

  const [syllabusMastery, setSyllabusMastery] = useState(() => {
    try {
      const saved = localStorage.getItem("syllabus_mastery");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // 1. Sinkronisasi Real-Time Silabus Custom dari Firestore
  useEffect(() => {
    const unsubUtbk = onSnapshot(
      doc(db, "syllabus_data", "utbk"),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data()?.list) {
          setUtbkList(docSnap.data().list);
          localStorage.setItem("custom_utbk_syllabus", JSON.stringify(docSnap.data().list));
        }
      },
      (err) => console.error("Gagal sinkronisasi silabus UTBK:", err)
    );

    const unsubCollege = onSnapshot(
      doc(db, "syllabus_data", "college"),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data()?.list) {
          setCollegeList(docSnap.data().list);
          localStorage.setItem("custom_college_syllabus", JSON.stringify(docSnap.data().list));
        }
      },
      (err) => console.error("Gagal sinkronisasi silabus Kuliah:", err)
    );

    const unsubMastery = onSnapshot(
      doc(db, "syllabus", "user_mastery"),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data && data.mastery) {
            setSyllabusMastery(data.mastery);
            localStorage.setItem("syllabus_mastery", JSON.stringify(data.mastery));
          }
        }
      },
      (err) => console.error("Gagal sinkronisasi masteri silabus:", err)
    );

    return () => {
      unsubUtbk();
      unsubCollege();
      unsubMastery();
    };
  }, []);

  const saveSyllabusList = async (category, newList) => {
    if (category === "utbk") {
      setUtbkList(newList);
      localStorage.setItem("custom_utbk_syllabus", JSON.stringify(newList));
      try {
        await setDoc(doc(db, "syllabus_data", "utbk"), { list: newList }, { merge: true });
      } catch (err) {
        console.error("Gagal simpan silabus UTBK:", err);
      }
    } else {
      setCollegeList(newList);
      localStorage.setItem("custom_college_syllabus", JSON.stringify(newList));
      try {
        await setDoc(doc(db, "syllabus_data", "college"), { list: newList }, { merge: true });
      } catch (err) {
        console.error("Gagal simpan silabus Kuliah:", err);
      }
    }
  };

  const handleCycleChapter = async (chapterId) => {
    const currentStage = syllabusMastery[chapterId] || 0;
    const nextStage = (currentStage + 1) % 4;
    const updated = {
      ...syllabusMastery,
      [chapterId]: nextStage,
    };
    setSyllabusMastery(updated);
    localStorage.setItem("syllabus_mastery", JSON.stringify(updated));
    try {
      await setDoc(doc(db, "syllabus", "user_mastery"), { mastery: updated }, { merge: true });
    } catch (err) {
      console.error("Gagal update masteri silabus:", err);
    }
  };

  const handleAddChapterSubmit = async (e) => {
    e.preventDefault();
    const { subtestIdx, name } = syllabusModal;
    if (!name.trim() || subtestIdx === null) return;

    const confirmed = await askConfirm({
      title: "Tambah Bab Materi?",
      message: `Tambahkan bab "${name.trim()}" ke kategori ${currentSyllabus[subtestIdx]?.subtest || "silabus"}?`,
      confirmText: "Ya, Tambahkan",
      variant: "add",
    });
    if (!confirmed) return;

    const list = syllabusCategory === "utbk" ? [...utbkList] : [...collegeList];
    const sub = { ...list[subtestIdx] };
    const newCh = {
      id: `ch_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: name.trim(),
    };
    sub.chapters = [...(sub.chapters || []), newCh];
    list[subtestIdx] = sub;

    await saveSyllabusList(syllabusCategory, list);
    notifySuccess(`Bab "${name.trim()}" berhasil ditambahkan.`, "Bab Ditambahkan ✨");
    setSyllabusModal({ isOpen: false, type: "addChapter", subtestIdx: null, chapterId: null, name: "", icon: "📚" });
  };

  const handleEditChapterSubmit = async (e) => {
    e.preventDefault();
    const { subtestIdx, chapterId, name } = syllabusModal;
    if (!name.trim() || subtestIdx === null || !chapterId) return;

    const confirmed = await askConfirm({
      title: "Simpan Perubahan Bab?",
      message: `Ubah nama bab menjadi "${name.trim()}"?`,
      confirmText: "Ya, Perbarui",
      variant: "edit",
    });
    if (!confirmed) return;

    const list = syllabusCategory === "utbk" ? [...utbkList] : [...collegeList];
    const sub = { ...list[subtestIdx] };
    sub.chapters = (sub.chapters || []).map((c) =>
      c.id === chapterId ? { ...c, name: name.trim() } : c
    );
    list[subtestIdx] = sub;

    await saveSyllabusList(syllabusCategory, list);
    notifyEdit(`Bab berhasil diperbarui menjadi "${name.trim()}".`, "Bab Diperbarui ✏️");
    setSyllabusModal({ isOpen: false, type: "editChapter", subtestIdx: null, chapterId: null, name: "", icon: "📚" });
  };

  const handleDeleteChapter = async (subtestIdx, chapterId, chapterName) => {
    const confirmed = await askConfirm({
      title: "Hapus Bab Materi?",
      message: `Bab "${chapterName}" akan dihapus dari silabus belajarmu.`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;

    const list = syllabusCategory === "utbk" ? [...utbkList] : [...collegeList];
    const sub = { ...list[subtestIdx] };
    sub.chapters = (sub.chapters || []).filter((c) => c.id !== chapterId);
    list[subtestIdx] = sub;

    await saveSyllabusList(syllabusCategory, list);

    const updatedMastery = { ...syllabusMastery };
    delete updatedMastery[chapterId];
    setSyllabusMastery(updatedMastery);
    try {
      await setDoc(doc(db, "syllabus", "user_mastery"), { mastery: updatedMastery }, { merge: true });
    } catch {}

    notifyDelete(`Bab "${chapterName}" berhasil dihapus.`, "Bab Dihapus 🗑️");
  };

  const handleAddSubtestSubmit = async (e) => {
    e.preventDefault();
    const { name, icon } = syllabusModal;
    if (!name.trim()) return;

    const confirmed = await askConfirm({
      title: "Tambah Kategori Subtes?",
      message: `Buat kategori baru "${name.trim()}" pada daftar silabus?`,
      confirmText: "Ya, Buat Subtes",
      variant: "add",
    });
    if (!confirmed) return;

    const list = syllabusCategory === "utbk" ? [...utbkList] : [...collegeList];
    const newSub = {
      subtest: name.trim(),
      icon: icon.trim() || "📚",
      chapters: [],
    };
    const updated = [...list, newSub];

    await saveSyllabusList(syllabusCategory, updated);
    notifySuccess(`Kategori "${name.trim()}" berhasil dibuat.`, "Subtes Ditambahkan ✨");
    setSyllabusModal({ isOpen: false, type: "addSubtest", subtestIdx: null, chapterId: null, name: "", icon: "📚" });
  };

  const handleDeleteSubtest = async (subtestIdx, subtestTitle) => {
    const confirmed = await askConfirm({
      title: "Hapus Kategori Subtes?",
      message: `Seluruh kategori subtes "${subtestTitle}" beserta semua bab di dalamnya akan dihapus.`,
      confirmText: "Ya, Hapus Subtes",
      variant: "danger",
    });
    if (!confirmed) return;

    const list = syllabusCategory === "utbk" ? [...utbkList] : [...collegeList];
    const updated = list.filter((_, idx) => idx !== subtestIdx);

    await saveSyllabusList(syllabusCategory, updated);
    notifyDelete(`Subtes "${subtestTitle}" berhasil dihapus.`, "Subtes Dihapus 🗑️");
  };

  const handleResetSyllabusToDefault = async () => {
    const confirmed = await askConfirm({
      title: "Reset Silabus ke Default?",
      message: "Kembalikan silabus kategori ini ke kurikulum default awal? Seluruh bab kustom akan direset.",
      confirmText: "Ya, Reset Silabus",
      variant: "warning",
    });
    if (!confirmed) return;

    if (syllabusCategory === "utbk") {
      await saveSyllabusList("utbk", UTBK_SYLLABUS);
    } else {
      await saveSyllabusList("student", STUDENT_SYLLABUS);
    }
    notifyReset("Silabus berhasil dikembalikan ke kurikulum standar.", "Silabus Direset 🔄");
  };

  const currentSyllabus = syllabusCategory === "utbk" ? utbkList : collegeList;
  const allCurrentChapters = currentSyllabus.flatMap((s) => s.chapters || []);
  const totalChapters = allCurrentChapters.length;
  const masteredCount = allCurrentChapters.filter(
    (c) => (syllabusMastery[c.id] || 0) === 3
  ).length;
  const inProgressCount = allCurrentChapters.filter(
    (c) => (syllabusMastery[c.id] || 0) > 0 && (syllabusMastery[c.id] || 0) < 3
  ).length;
  const masteryPercentage = totalChapters > 0 ? Math.round((masteredCount / totalChapters) * 100) : 0;

  // =========================================================================
  // STATE 2: TRACKER SKOR TRY OUT
  // =========================================================================
  const [tryoutsList, setTryoutsList] = useState([]);
  const [isToModalOpen, setIsToModalOpen] = useState(false);
  const [toTitle, setToTitle] = useState("");
  const [toDate, setToDate] = useState(new Date().toISOString().split("T")[0]);
  const [toPu, setToPu] = useState("");
  const [toPbm, setToPbm] = useState("");
  const [toPpu, setToPpu] = useState("");
  const [toPk, setToPk] = useState("");
  const [toLi, setToLi] = useState("");
  const [toLe, setToLe] = useState("");
  const [toPm, setToPm] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "tryouts"),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setTryoutsList(list);
      },
      (err) => console.error("Gagal sinkronisasi tryouts:", err)
    );
    return () => unsub();
  }, []);

  const handleSaveTryout = async (e) => {
    e.preventDefault();
    if (!toTitle.trim()) return;

    const scoresObj = {
      pu: Number(toPu) || 0,
      pbm: Number(toPbm) || 0,
      ppu: Number(toPpu) || 0,
      pk: Number(toPk) || 0,
      li: Number(toLi) || 0,
      le: Number(toLe) || 0,
      pm: Number(toPm) || 0,
    };

    const avg = Math.round(
      Object.values(scoresObj).reduce((a, b) => a + b, 0) / 7
    );

    const confirmed = await askConfirm({
      title: "Simpan Skor Try Out?",
      message: `Rekam skor "${toTitle.trim()}" dengan rata-rata ${avg} pts ke riwayat Try Out?`,
      confirmText: "Ya, Simpan Skor",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "tryouts"), {
        title: toTitle.trim(),
        date: toDate || new Date().toISOString().split("T")[0],
        scores: scoresObj,
        averageScore: avg,
        createdAt: Date.now(),
      });

      const savedTitle = toTitle.trim();
      setToTitle("");
      setToDate(new Date().toISOString().split("T")[0]);
      setToPu("");
      setToPbm("");
      setToPpu("");
      setToPk("");
      setToLi("");
      setToLe("");
      setToPm("");
      setIsToModalOpen(false);

      notifySuccess(
        `Skor "${savedTitle}" (Rata-rata: ${avg} pts) berhasil disimpan! 🎯`,
        "Try Out Berhasil Direkam ✨"
      );
    } catch (err) {
      console.error("Gagal menyimpan tryout:", err);
      notifyError("Gagal menyimpan data tryout. Silakan periksa koneksi internet.", "Gagal Menyimpan");
    }
  };

  const handleDeleteTryout = async (id) => {
    const confirmed = await askConfirm({
      title: "Hapus Catatan Try Out?",
      message: "Data skor Try Out ini akan dihapus secara permanen dari riwayatmu.",
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (confirmed) {
      try {
        await deleteDoc(doc(db, "tryouts", id));
        notifyDelete("Data Try Out berhasil dihapus dari sistem!", "Try Out Dihapus 🗑️");
      } catch (err) {
        console.error("Gagal menghapus tryout:", err);
        notifyError("Gagal menghapus data Try Out.", "Gagal Hapus");
      }
    }
  };

  // Preview skor rata-rata langsung di modal input
  const liveModalAvg = useMemo(() => {
    const scores = [toPu, toPbm, toPpu, toPk, toLi, toLe, toPm].map((v) => Number(v) || 0);
    const sum = scores.reduce((a, b) => a + b, 0);
    return Math.round(sum / 7);
  }, [toPu, toPbm, toPpu, toPk, toLi, toLe, toPm]);

  const latestTryout = tryoutsList[0] || null;
  const targetScore = warRoomConfig.targetScore || 750;

  // Analisis Gap & Titik Lemah Subtes
  let subtestRankings = [];
  if (latestTryout && latestTryout.scores) {
    subtestRankings = SUBTEST_DEFS.map((def) => ({
      key: def.key,
      label: def.label,
      short: def.short,
      icon: def.icon,
      score: Number(latestTryout.scores[def.key] || 0),
      gap: Number(latestTryout.scores[def.key] || 0) - targetScore,
    })).sort((a, b) => a.score - b.score);
  }

  const weakestSubtest = subtestRankings.length > 0 ? subtestRankings[0] : null;
  const strongestSubtest = subtestRankings.length > 0 ? subtestRankings[subtestRankings.length - 1] : null;

  // Metrik Statistik Keseluruhan TO
  const overallAvgScore = tryoutsList.length > 0
    ? Math.round(tryoutsList.reduce((acc, to) => acc + (to.averageScore || 0), 0) / tryoutsList.length)
    : 0;
  const highestScore = tryoutsList.reduce((max, to) => Math.max(max, to.averageScore || 0), 0);
  const passedTryoutsCount = tryoutsList.filter((to) => (to.averageScore || 0) >= targetScore).length;

  // =========================================================================
  // STATE 3: SIMULATOR IPK SEMESTER
  // =========================================================================
  const [gpaCourses, setGpaCourses] = useState(() => {
    try {
      const saved = localStorage.getItem("gpa_courses");
      return saved
        ? JSON.parse(saved)
        : [
            { id: "1", name: "Rangkaian Listrik", sks: 3, grade: "A" },
            { id: "2", name: "Matematika Teknik", sks: 3, grade: "A-" },
            { id: "3", name: "Praktikum Fisika Dasar", sks: 2, grade: "A" },
            { id: "4", name: "Dasar Sistem Komputer", sks: 3, grade: "B+" },
            { id: "5", name: "Pendidikan Pancasila", sks: 2, grade: "A" },
          ];
    } catch {
      return [];
    }
  });

  const [prevIpk, setPrevIpk] = useState(() => localStorage.getItem("gpa_prev_ipk") || "3.65");
  const [prevSks, setPrevSks] = useState(() => localStorage.getItem("gpa_prev_sks") || "38");

  useEffect(() => {
    localStorage.setItem("gpa_courses", JSON.stringify(gpaCourses));
    window.dispatchEvent(new CustomEvent("academic-data-updated"));
  }, [gpaCourses]);

  useEffect(() => {
    localStorage.setItem("gpa_prev_ipk", prevIpk);
  }, [prevIpk]);

  useEffect(() => {
    localStorage.setItem("gpa_prev_sks", prevSks);
  }, [prevSks]);

  const [isGpaModalOpen, setIsGpaModalOpen] = useState(false);
  const [gpaFormMode, setGpaFormMode] = useState("add"); // "add" | "edit"
  const [editingGpaId, setEditingGpaId] = useState(null);
  const [gpaNameInput, setGpaNameInput] = useState("");
  const [gpaSksInput, setGpaSksInput] = useState(3);
  const [gpaGradeInput, setGpaGradeInput] = useState("A");

  const handleOpenAddGpaModal = () => {
    setGpaFormMode("add");
    setEditingGpaId(null);
    setGpaNameInput("");
    setGpaSksInput(3);
    setGpaGradeInput("A");
    setIsGpaModalOpen(true);
  };

  const handleOpenEditGpaModal = (course) => {
    setGpaFormMode("edit");
    setEditingGpaId(course.id);
    setGpaNameInput(course.name || "");
    setGpaSksInput(Number(course.sks) || 3);
    setGpaGradeInput(course.grade || "A");
    setIsGpaModalOpen(true);
  };

  const handleSaveGpaCourseModal = async (e) => {
    e.preventDefault();
    if (!gpaNameInput.trim()) return;

    const isEdit = gpaFormMode === "edit" && editingGpaId;
    const confirmed = await askConfirm({
      title: isEdit ? "Simpan Perubahan Matkul?" : "Tambah Mata Kuliah?",
      message: isEdit
        ? `Perbarui data "${gpaNameInput.trim()}" (${gpaSksInput} SKS, Target ${gpaGradeInput})?`
        : `Tambahkan "${gpaNameInput.trim()}" (${gpaSksInput} SKS, Target ${gpaGradeInput}) ke simulasi IPK?`,
      confirmText: isEdit ? "Ya, Perbarui" : "Ya, Tambahkan",
      variant: isEdit ? "edit" : "add",
    });
    if (!confirmed) return;

    if (isEdit) {
      setGpaCourses(
        gpaCourses.map((c) =>
          c.id === editingGpaId
            ? {
                ...c,
                name: gpaNameInput.trim(),
                sks: Number(gpaSksInput) || 1,
                grade: gpaGradeInput,
              }
            : c
        )
      );
      notifyEdit(`Mata kuliah "${gpaNameInput.trim()}" berhasil diperbarui!`, "Matkul Diperbarui ✏️");
    } else {
      const newCourse = {
        id: `course_${Date.now()}`,
        name: gpaNameInput.trim(),
        sks: Number(gpaSksInput) || 1,
        grade: gpaGradeInput,
      };
      setGpaCourses([...gpaCourses, newCourse]);
      notifySuccess(`Mata kuliah "${gpaNameInput.trim()}" ditambahkan ke simulasi!`, "Matkul Ditambahkan ✨");
    }

    setIsGpaModalOpen(false);
  };

  const handleUpdateGpaCourse = (id, field, value) => {
    setGpaCourses(
      gpaCourses.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleDeleteGpaCourse = async (id, name) => {
    const confirmed = await askConfirm({
      title: "Hapus Mata Kuliah?",
      message: `Hapus "${name || "mata kuliah ini"}" dari tabel simulasi IPK semester?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;
    setGpaCourses(gpaCourses.filter((c) => c.id !== id));
    notifyDelete(`Mata kuliah "${name || ""}" dihapus dari simulasi.`, "Matkul Dihapus 🗑️");
  };

  // Perhitungan IPK & IPS
  const totalSksSemester = gpaCourses.reduce((sum, c) => sum + Number(c.sks || 0), 0);
  const totalQualityPoints = gpaCourses.reduce(
    (sum, c) => sum + (Number(c.sks || 0) * (GRADE_SCALE[c.grade] || 0)),
    0
  );
  const projectedIps = totalSksSemester > 0 ? (totalQualityPoints / totalSksSemester).toFixed(2) : "0.00";

  const numPrevSks = Number(prevSks) || 0;
  const numPrevIpk = Number(prevIpk) || 0;
  const totalCombinedSks = numPrevSks + totalSksSemester;
  const projectedCumulativeIpk =
    totalCombinedSks > 0
      ? (((numPrevIpk * numPrevSks) + totalQualityPoints) / totalCombinedSks).toFixed(2)
      : projectedIps;

  return (
    <div className="hub-view-container academic-view-container fade-in">
      {/* =========================================================================
          🔥 SECTION TAB TOP NAV (100% WIDTH DENGAN SPACE-BETWEEN ANTARA 3 TAB)
          ========================================================================= */}
      <div className="academic-page-top-nav">
        <button
          type="button"
          className={`academic-nav-tab-btn ${activeTab === "syllabus" ? "active" : ""}`}
          onClick={() => handleTabChange("syllabus")}
        >
          <span className="academic-tab-icon">📚</span>
          <span className="academic-tab-title">Silabus Masteri Soal</span>
        </button>

        <button
          type="button"
          className={`academic-nav-tab-btn ${activeTab === "tryout" ? "active" : ""}`}
          onClick={() => handleTabChange("tryout")}
        >
          <span className="academic-tab-icon">📈</span>
          <span className="academic-tab-title">Tracker Skor Try Out</span>
        </button>

        <button
          type="button"
          className={`academic-nav-tab-btn ${activeTab === "gpa" ? "active" : ""}`}
          onClick={() => handleTabChange("gpa")}
        >
          <span className="academic-tab-icon">🎓</span>
          <span className="academic-tab-title">Simulator IPK Semester</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: SILABUS & MASTERI BANK SOAL
          ========================================================================= */}
      {activeTab === "syllabus" && (
        <div className="syllabus-tracker-container fade-in">
          {/* Header Dashboard Silabus Masteri (Desain Hub Terstruktur) */}
          <div className="clay-card-3d syllabus-hero-hub">
            {/* Baris 1: 2 Button Tab Saja (Silabus UTBK SNBT dan Kuliah & Praktikum) */}
            <div className="syllabus-hub-top-switcher">
              <div className="pomodoro-mode-switch-group syllabus-cat-switcher-group">
                <button
                  type="button"
                  className={`pomodoro-mode-btn ${syllabusCategory === "utbk" ? "active" : ""}`}
                  onClick={() => setSyllabusCategory("utbk")}
                >
                  🎯 Silabus UTBK SNBT
                </button>
                <button
                  type="button"
                  className={`pomodoro-mode-btn ${syllabusCategory === "student" ? "active" : ""}`}
                  onClick={() => setSyllabusCategory("student")}
                >
                  ⚡ Kuliah & Praktikum
                </button>
              </div>

              <div className="syllabus-top-actions">
                <button
                  type="button"
                  className="clay-btn-primary syllabus-add-subtest-btn"
                  onClick={() =>
                    setSyllabusModal({
                      isOpen: true,
                      type: "addSubtest",
                      subtestIdx: null,
                      chapterId: null,
                      name: "",
                      icon: "📚",
                    })
                  }
                >
                  + Tambah Subtes / Matkul
                </button>
                <button
                  type="button"
                  className="syllabus-reset-btn"
                  onClick={handleResetSyllabusToDefault}
                  title="Kembalikan silabus ke kurikulum standar awal"
                >
                  🔄 Reset Standar
                </button>
              </div>
            </div>

            {/* Baris 2: 3 Pilar Metrik Silabus (Mengisi Seluruh Lebar, Tanpa Ruang Kosong) */}
            <div className="syllabus-kpi-grid">
              <div className="syllabus-kpi-card green-pill">
                <span className="kpi-icon">🟢</span>
                <div className="kpi-info">
                  <span className="kpi-label">Bab Masteri</span>
                  <span className="kpi-value">{masteredCount} Bab</span>
                  <span className="kpi-sub">Paham konsep & siap hadapi ujian</span>
                </div>
              </div>

              <div className="syllabus-kpi-card blue-pill">
                <span className="kpi-icon">🔵</span>
                <div className="kpi-info">
                  <span className="kpi-label">Sedang Dipelajari</span>
                  <span className="kpi-value">{inProgressCount} Bab</span>
                  <span className="kpi-sub">Latihan soal & drill intensif</span>
                </div>
              </div>

              <div className="syllabus-kpi-card gray-pill">
                <span className="kpi-icon">⚪</span>
                <div className="kpi-info">
                  <span className="kpi-label">Belum Dimulai</span>
                  <span className="kpi-value">{totalChapters - masteredCount - inProgressCount} Bab</span>
                  <span className="kpi-sub">Antrean target belajar berikutnya</span>
                </div>
              </div>
            </div>

            {/* Baris 3: Full-width Progress Bar & Panduan Status Tahapan */}
            <div className="syllabus-hub-progress-area">
              <div className="syllabus-progress-header">
                <span className="progress-label">Total Penyelesaian Silabus</span>
                <span className="progress-fraction">
                  <strong>{masteredCount}</strong> / {totalChapters} Bab Selesai ({masteryPercentage}%)
                </span>
              </div>
              <div className="todo-col-progress-track syllabus-track">
                <div
                  className="todo-col-progress-fill syllabus-fill"
                  style={{ width: `${masteryPercentage}%` }}
                />
              </div>

              {/* Panduan Tahapan Klik (Legend Micro-Chips) */}
              <div className="syllabus-legend-bar">
                <span className="legend-hint-title">Alur Klik Status:</span>
                <div className="legend-chips-flow">
                  <span className="legend-step-chip step-0">⚪ 0. Belum Mulai</span>
                  <span className="legend-arrow">➔</span>
                  <span className="legend-step-chip step-1">🟡 1. Paham Teori</span>
                  <span className="legend-arrow">➔</span>
                  <span className="legend-step-chip step-2">🔵 2. Latihan Soal</span>
                  <span className="legend-arrow">➔</span>
                  <span className="legend-step-chip step-3">🟢 3. Masteri ✨</span>
                </div>
              </div>
            </div>
          </div>

          {/* Grid Subtes & Bab Silabus */}
          <div className="syllabus-subtests-grid">
            {currentSyllabus.map((sub, sIdx) => {
              const chapters = sub.chapters || [];
              const subMastered = chapters.filter((c) => (syllabusMastery[c.id] || 0) === 3).length;
              const subPct = chapters.length > 0 ? Math.round((subMastered / chapters.length) * 100) : 0;

              return (
                <div key={sIdx} className="clay-card-3d syllabus-subtest-card">
                  <div className="subtest-card-header">
                    <div className="subtest-title-wrap">
                      <span className="subtest-icon">{sub.icon}</span>
                      <h4 className="subtest-title">{sub.subtest}</h4>
                    </div>
                    <div className="subtest-header-actions">
                      <span className="subtest-count-pill">
                        {subMastered}/{chapters.length} ({subPct}%)
                      </span>
                      <button
                        type="button"
                        className="subtest-action-pill-btn add-btn"
                        onClick={() =>
                          setSyllabusModal({
                            isOpen: true,
                            type: "addChapter",
                            subtestIdx: sIdx,
                            chapterId: null,
                            name: "",
                            icon: "📚",
                          })
                        }
                        title={`Tambah bab materi baru ke ${sub.subtest}`}
                      >
                        + Bab
                      </button>
                      <button
                        type="button"
                        className="hub-btn-icon-danger"
                        onClick={() => handleDeleteSubtest(sIdx, sub.subtest)}
                        title="Hapus subtes ini"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  <div className="subtest-chapters-list">
                    {chapters.length > 0 ? (
                      chapters.map((ch) => {
                        const stageIdx = syllabusMastery[ch.id] || 0;
                        const stageObj = MASTERY_STAGES[stageIdx] || MASTERY_STAGES[0];

                        return (
                          <div key={ch.id} className="syllabus-chapter-row">
                            <span
                              className="chapter-name"
                              onClick={() => handleCycleChapter(ch.id)}
                              title="Klik untuk ubah status pemahaman bab ini"
                            >
                              {ch.name}
                            </span>
                            <div className="chapter-action-group">
                              <button
                                type="button"
                                className={`stage-cycle-btn ${stageObj.code}`}
                                onClick={() => handleCycleChapter(ch.id)}
                                title="Klik untuk ubah status pemahaman bab ini"
                              >
                                <span className="stage-emoji">{stageObj.emoji}</span>
                                <span className="stage-label">{stageObj.label}</span>
                              </button>
                              <button
                                type="button"
                                className="hub-btn-icon-edit"
                                onClick={() =>
                                  setSyllabusModal({
                                    isOpen: true,
                                    type: "editChapter",
                                    subtestIdx: sIdx,
                                    chapterId: ch.id,
                                    name: ch.name,
                                    icon: "📚",
                                  })
                                }
                                title="Edit nama bab materi"
                              >
                                ✏️
                              </button>
                              <button
                                type="button"
                                className="hub-btn-icon-danger"
                                onClick={() => handleDeleteChapter(sIdx, ch.id, ch.name)}
                                title="Hapus bab materi"
                              >
                                🗑️
                              </button>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="subtest-empty-chapters">
                        <span>Belum ada bab materi.</span>
                        <button
                          type="button"
                          className="subtest-quick-add-link"
                          onClick={() =>
                            setSyllabusModal({
                              isOpen: true,
                              type: "addChapter",
                              subtestIdx: sIdx,
                              chapterId: null,
                              name: "",
                              icon: "📚",
                            })
                          }
                        >
                          + Tambah Bab Pertama
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: TRACKER SKOR TRY OUT (LAYOUT BERSIH, RAPI & MODERN)
          ========================================================================= */}
      {activeTab === "tryout" && (
        <div className="tryout-tracker-container fade-in">
          {/* 1. WAR ROOM BANNER (SEIMBANG & PROPORSIONAL DENGAN CLAYMORPHIC SYSTEM) */}
          <div className="war-room-banner interactive-clay to-warroom-hero-v3">
            <div className="war-room-left">
              <div className="war-room-badge-row">
                <span className="war-room-mode-pill">🏛️ WAR ROOM UTBK & MANDIRI</span>
                <span className="to-target-score-pill">
                  🎯 Target Kelolosan: <strong>{targetScore} pts</strong>
                </span>
              </div>
              <h2 className="war-room-target-title">
                {warRoomConfig.targetUniv || warRoomConfig.campus || "Universitas Pendidikan Indonesia"}
                <span className="war-room-target-sub"> — {warRoomConfig.targetMajor || warRoomConfig.major || "PGPAUD"}</span>
              </h2>
            </div>

            <div className="to-warroom-right-cluster">
              <div className="to-status-benchmark-tile">
                <span className="tile-mini-label">Status TO Terakhir:</span>
                <span className={`tile-status-badge ${latestTryout && latestTryout.averageScore >= targetScore ? "pass" : "drill"}`}>
                  {latestTryout
                    ? latestTryout.averageScore >= targetScore
                      ? "🎉 Lolos Target!"
                      : `Kurang ${targetScore - latestTryout.averageScore} pts`
                    : "Belum Ada TO"}
                </span>
                <span className="tile-score-sub">
                  {latestTryout ? `Skor: ${latestTryout.averageScore} pts` : "Mulai uji analisismu"}
                </span>
              </div>
            </div>
          </div>

          {/* 2. STATS GRID (KONSISTEN 100% PERSIS DENGAN SECTION STATS LAINNYA) */}
          <div className="clay-stats-grid">
            <div className="clay-stat-card purple-theme interactive-clay">
              <div className="clay-icon-box">📊</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Total Try Out</span>
                <span className="hub-stat-value">{tryoutsList.length} TO</span>
                <span className="clay-stat-sub">{passedTryoutsCount} Lolos Target</span>
              </div>
            </div>

            <div className="clay-stat-card green-theme interactive-clay">
              <div className="clay-icon-box">⭐</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Rata-Rata Seluruh TO</span>
                <span className="hub-stat-value font-income">{overallAvgScore} pts</span>
                <span className="clay-stat-sub">Skor rata-rata kumulatif</span>
              </div>
            </div>

            <div className="clay-stat-card pink-theme interactive-clay">
              <div className="clay-icon-box">🏆</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Skor Tertinggi (PB)</span>
                <span className="hub-stat-value">{highestScore} pts</span>
                <span className="clay-stat-sub">Pencapaian terbaik</span>
              </div>
            </div>

            <div className="clay-stat-card yellow-theme interactive-clay">
              <div className="clay-icon-box">🎯</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Status TO Terakhir</span>
                <span className={`hub-stat-value ${latestTryout && latestTryout.averageScore >= targetScore ? "font-income" : ""}`} style={{ fontSize: "16px" }}>
                  {latestTryout ? `${latestTryout.averageScore} pts` : "Belum Ada"}
                </span>
                <span className="clay-stat-sub">
                  {latestTryout
                    ? latestTryout.averageScore >= targetScore
                      ? "🎉 Lolos Target!"
                      : `Kurang ${targetScore - latestTryout.averageScore} pts`
                    : "Input TO pertamamu"}
                </span>
              </div>
            </div>
          </div>

          {/* 3. GAP ANALYSIS & BREAKDOWN LENGKAP 7 SUBTES */}
          {latestTryout ? (
            <div className="clay-card-3d to-gap-section-card">
              <div className="to-gap-section-header">
                <div className="to-gap-title-group">
                  <div className="to-gap-title-row">
                    <span className="to-gap-icon">🔍</span>
                    <h4 className="to-gap-heading">
                      Analisis Subtes & Titik Lemah (TO Terakhir)
                    </h4>
                    <span className={`to-status-pill ${latestTryout.averageScore >= targetScore ? "passed" : "below"}`}>
                      {latestTryout.averageScore >= targetScore
                        ? "🎉 Target Lolos!"
                        : `Selisih: ${latestTryout.averageScore - targetScore} pts`}
                    </span>
                  </div>
                  <span className="to-gap-subtext">
                    <strong>{latestTryout.title}</strong> • {formatIndoDate(latestTryout.date)} • Skor Rata-Rata: <strong>{latestTryout.averageScore} pts</strong>
                  </span>
                </div>
              </div>

              {/* 2 Kotak Highlight: Titik Lemah & Terkuat */}
              <div className="to-focus-row">
                {weakestSubtest && (
                  <div className="to-focus-box weak">
                    <div className="to-focus-header">
                      <span className="to-focus-badge weak">🚨 Titik Lemah Terbesar</span>
                      <span className="to-focus-score weak">{weakestSubtest.score} pts</span>
                    </div>
                    <strong className="to-focus-name">{weakestSubtest.label} ({weakestSubtest.short})</strong>
                    <p className="to-focus-desc">
                      Prioritaskan latihan soal dan drill materi dasar pada subtes ini minggu ini untuk mendongkrak rata-rata skor kelolosan!
                    </p>
                  </div>
                )}

                {strongestSubtest && (
                  <div className="to-focus-box strong">
                    <div className="to-focus-header">
                      <span className="to-focus-badge strong">⭐ Subtes Terkuat</span>
                      <span className="to-focus-score strong">{strongestSubtest.score} pts</span>
                    </div>
                    <strong className="to-focus-name">{strongestSubtest.label} ({strongestSubtest.short})</strong>
                    <p className="to-focus-desc">
                      Penguasaan konsep pada subtes ini sangat baik. Pertahankan kecepatan pengerjaan dan konsistensi akurasi jawaban!
                    </p>
                  </div>
                )}
              </div>

              {/* Visual Breakdown Semua 7 Subtes Terhadap Target (Grid Visual Modern) */}
              <div className="to-subtests-breakdown-container">
                <div className="to-breakdown-header-row">
                  <h5 className="to-breakdown-title">
                    Distribusi Performa 7 Subtes vs Target Kelolosan ({targetScore} pts)
                  </h5>
                  <span className="to-breakdown-sub">Skor skala 0 - 1000 pts</span>
                </div>

                <div className="to-subtests-visual-grid">
                  {SUBTEST_DEFS.map((def) => {
                    const score = latestTryout.scores ? Number(latestTryout.scores[def.key] || 0) : 0;
                    const isPass = score >= targetScore;
                    const isNear = !isPass && score >= targetScore - 60;
                    const pct = Math.min(100, Math.round((score / 1000) * 100));

                    return (
                      <div key={def.key} className={`to-subtest-card-tile ${isPass ? "pass" : isNear ? "near" : "weak"}`}>
                        <div className="to-tile-top">
                          <div className="to-tile-badge-group">
                            <span className="to-tile-icon">{def.icon}</span>
                            <span className="to-tile-code">{def.short}</span>
                            <span className="to-tile-name">{def.label}</span>
                          </div>
                          <div className="to-tile-score-group">
                            <span className="to-tile-score">{score} pts</span>
                            <span className={`to-tile-diff ${isPass ? "pass" : "drill"}`}>
                              {score >= targetScore ? `+${score - targetScore}` : `${score - targetScore}`}
                            </span>
                          </div>
                        </div>

                        <div className="to-tile-track">
                          <div
                            className={`to-tile-fill ${isPass ? "fill-pass" : isNear ? "fill-near" : "fill-weak"}`}
                            style={{ width: `${pct}%` }}
                          />
                          <div
                            className="to-tile-target-line"
                            style={{ left: `${(targetScore / 1000) * 100}%` }}
                            title={`Target: ${targetScore} pts`}
                          />
                        </div>

                        <div className="to-tile-footer">
                          <span className={`to-tile-status-tag ${isPass ? "pass" : isNear ? "near" : "weak"}`}>
                            {isPass ? "✅ Di Atas Target" : isNear ? "⚡ Mendekati Target" : "🚨 Perlu Drill Khusus"}
                          </span>
                          <span className="to-tile-pct-text">{pct}% dari 1000</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {/* 4. TABEL RIWAYAT PENGERJAAN TRY OUT (PERSIS TABEL KEUANGAN, TANPA TAB) */}
          <div
            className="clay-card-3d finance-full-width-col to-table-full-col"
            style={{ marginTop: "24px", marginBottom: "20px" }}
          >
            <div className="finance-section-top-bar">
              <div>
                <h3 className="clay-card-title">Riwayat Pengerjaan Try Out</h3>
              </div>
              <button
                type="button"
                className="clay-btn-primary"
                onClick={() => setIsToModalOpen(true)}
              >
                + Input Skor Try Out Baru
              </button>
            </div>

            <div className="clay-todo-scroll-box" style={{ maxHeight: "420px" }}>
              {tryoutsList.length > 0 ? (
                <div className="hub-finance-table">
                  {tryoutsList.map((to, idx) => {
                    const isTargetPass = (to.averageScore || 0) >= targetScore;
                    const prevTo = tryoutsList[idx + 1];
                    const scoreDiff = prevTo ? (to.averageScore || 0) - (prevTo.averageScore || 0) : null;
                    const passingSubtestsCount = to.scores
                      ? SUBTEST_DEFS.filter((d) => Number(to.scores[d.key] || 0) >= targetScore).length
                      : 0;

                    return (
                      <div key={to.id} className={`hub-finance-row ${isTargetPass ? "income" : "expense"}`}>
                        <div className="fin-row-left">
                          <div className="fin-item-icon-badge">
                            {isTargetPass ? "🎯" : "⚡"}
                          </div>
                          <div className="fin-item-details">
                            <span className="fin-item-title">{to.title}</span>
                            <div className="fin-meta-row">
                              <span className={`fin-type-pill ${isTargetPass ? "income" : "expense"}`}>
                                {isTargetPass ? "Lolos Target" : "Perlu Drill"}
                              </span>
                              <span className="fin-item-date">📅 {formatIndoDate(to.date)}</span>
                              <span className="to-table-subtests-summary">
                                🎯 <strong>{passingSubtestsCount}/7 Subtes</strong> Lolos Target ({targetScore} pts)
                              </span>
                            </div>

                            {/* Chips 7 Subtes Ringkas */}
                            <div className="to-table-subtest-chips">
                              {SUBTEST_DEFS.map((def) => {
                                const val = to.scores ? Number(to.scores[def.key] || 0) : 0;
                                const isValPass = val >= targetScore;
                                return (
                                  <span
                                    key={def.key}
                                    className={`to-mini-chip ${isValPass ? "pass" : "drill"}`}
                                    title={`${def.label}: ${val} pts`}
                                  >
                                    <strong>{def.short}</strong>: {val}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="fin-row-right">
                          <div className="to-row-score-wrap">
                            <span className={`fin-item-amount ${isTargetPass ? "income" : "expense"}`}>
                              {to.averageScore} pts
                            </span>
                            {scoreDiff !== null && (
                              <span className={`to-item-trend-pill ${scoreDiff >= 0 ? "up" : "down"}`}>
                                {scoreDiff >= 0 ? `+${scoreDiff}` : scoreDiff} pts
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            className="hub-btn-icon-danger"
                            onClick={() => handleDeleteTryout(to.id)}
                            title="Hapus data TO ini"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="empty-state-text">
                  Belum ada riwayat pengerjaan Try Out. Klik tombol "+ Input Skor Try Out Baru" di atas untuk merekam hasil Try Out pertamamu dan melihat analisis lengkapnya!
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: SIMULATOR IPK SEMESTER
          ========================================================================= */}
      {activeTab === "gpa" && (
        <div className="gpa-simulator-container fade-in">
          {/* Header Summary Cards */}
          <div className="clay-stats-grid gpa-stats-grid">
            <div className="clay-stat-card purple-theme interactive-clay">
              <div className="clay-icon-box">📚</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Total SKS Semester</span>
                <span className="hub-stat-value">{totalSksSemester} SKS</span>
                <span className="clay-stat-sub">{gpaCourses.length} Mata Kuliah Terdaftar</span>
              </div>
            </div>

            <div className="clay-stat-card green-theme interactive-clay">
              <div className="clay-icon-box">🎯</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Proyeksi IPS Semester Ini</span>
                <span className="hub-stat-value font-income">{projectedIps}</span>
                <span className="clay-stat-sub">Indeks Prestasi Semester</span>
              </div>
            </div>

            <div className="clay-stat-card pink-theme interactive-clay">
              <div className="clay-icon-box">🏆</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Proyeksi IPK Kumulatif</span>
                <span className="hub-stat-value">{projectedCumulativeIpk}</span>
                <span className="clay-stat-sub">
                  {Number(projectedCumulativeIpk) >= 3.51
                    ? "Predikat Cumlaude"
                    : Number(projectedCumulativeIpk) >= 3.0
                    ? "Sangat Memuaskan"
                    : "Memuaskan"}
                </span>
              </div>
            </div>
          </div>

          {/* Input IPK Semester Sebelumnya */}
          <div className="clay-card-3d gpa-prev-card">
            <div className="gpa-prev-inputs-row">
              <div className="gpa-prev-group">
                <label className="gpa-prev-label">IPK Kumulatif Semester Lalu:</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="4.00"
                  className="clay-form-input gpa-prev-input"
                  value={prevIpk}
                  onChange={(e) => setPrevIpk(e.target.value)}
                />
              </div>

              <div className="gpa-prev-group">
                <label className="gpa-prev-label">Total SKS Lalu yang Sudah Ditempuh:</label>
                <input
                  type="number"
                  min="0"
                  max="160"
                  className="clay-form-input gpa-prev-input"
                  value={prevSks}
                  onChange={(e) => setPrevSks(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Tabel Mata Kuliah Simulasi */}
          <div className="clay-card-3d gpa-courses-card">
            <div className="finance-section-top-bar">
              <div>
                <h3 className="clay-card-title">Mata Kuliah Semester Berjalan</h3>
              </div>
              <button
                type="button"
                className="clay-btn-primary"
                onClick={handleOpenAddGpaModal}
              >
                + Tambah Matkul
              </button>
            </div>

            <div className="gpa-table-wrap">
              <table className="gpa-table">
                <thead>
                  <tr>
                    <th className="th-course-name">Nama Mata Kuliah</th>
                    <th className="th-sks" style={{ width: "110px", textAlign: "center" }}>Bobot SKS</th>
                    <th className="th-grade" style={{ width: "150px", textAlign: "center" }}>Target Nilai</th>
                    <th className="th-points" style={{ width: "110px", textAlign: "center" }}>Poin Bobot</th>
                    <th className="th-action" style={{ width: "100px", textAlign: "center" }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {gpaCourses.map((c) => {
                    const weight = GRADE_SCALE[c.grade] || 0;
                    const points = (Number(c.sks || 0) * weight).toFixed(1);
                    return (
                      <tr key={c.id}>
                        <td>
                          <input
                            type="text"
                            className="clay-form-input gpa-row-input"
                            placeholder="Contoh: Kalkulus 1..."
                            value={c.name}
                            onChange={(e) => handleUpdateGpaCourse(c.id, "name", e.target.value)}
                          />
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <input
                            type="number"
                            min="1"
                            max="6"
                            className="clay-form-input gpa-row-input gpa-sks-input"
                            value={c.sks}
                            onChange={(e) => handleUpdateGpaCourse(c.id, "sks", e.target.value)}
                          />
                        </td>
                        <td>
                          <ClaySelect
                            compact
                            value={c.grade}
                            onChange={(val) => handleUpdateGpaCourse(c.id, "grade", val)}
                            options={[
                              { value: "A", label: "A (4.00)" },
                              { value: "A-", label: "A- (3.75)" },
                              { value: "B+", label: "B+ (3.50)" },
                              { value: "B", label: "B (3.00)" },
                              { value: "B-", label: "B- (2.75)" },
                              { value: "C+", label: "C+ (2.50)" },
                              { value: "C", label: "C (2.00)" },
                              { value: "D", label: "D (1.00)" },
                              { value: "E", label: "E (0.00)" },
                            ]}
                          />
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <span className="gpa-points-pill">
                            {points} pts
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                            <button
                              type="button"
                              className="hub-btn-icon-edit"
                              onClick={() => handleOpenEditGpaModal(c)}
                              title="Edit mata kuliah ini"
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              className="hub-btn-icon-danger"
                              onClick={() => handleDeleteGpaCourse(c.id, c.name)}
                              title="Hapus baris mata kuliah ini"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL INPUT SKOR TRY OUT BARU (DENGAN LIVE PREVIEW RATA-RATA)
          ========================================================================= */}
      {isToModalOpen && (
        <div className="clay-modal-overlay" onClick={() => setIsToModalOpen(false)}>
          <div className="clay-modal-card to-modal-card-v2" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">📈</span>
                <div>
                  <h3 className="clay-card-title">Input Skor Try Out Baru</h3>
                  <p className="clay-card-subtitle">
                    Rekam nilai 7 subtes UTBK kamu untuk evaluasi gap kelolosan
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setIsToModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveTryout}>
              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Nama / Judul Try Out</label>
                  <input
                    type="text"
                    className="clay-form-input"
                    placeholder="Misal: TO Akbar Saintek 1..."
                    value={toTitle}
                    onChange={(e) => setToTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-form-label">Tanggal Pengerjaan</label>
                  <input
                    type="date"
                    className="clay-form-input"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="to-modal-live-preview">
                <div className="to-live-label">
                  <span>Proyeksi Rata-Rata:</span>
                  <strong className={`to-live-score ${liveModalAvg >= targetScore ? "pass" : "drill"}`}>
                    {liveModalAvg} pts
                  </strong>
                </div>
                <span className={`to-live-status ${liveModalAvg >= targetScore ? "pass" : "drill"}`}>
                  {liveModalAvg >= targetScore
                    ? `🎉 Lolos Target (${targetScore} pts)`
                    : `⚠️ Kurang ${targetScore - liveModalAvg} pts dari target`}
                </span>
              </div>

              <div className="to-form-subtests-title">
                <span>Nilai 7 Subtes UTBK (Skala 0 - 1000)</span>
              </div>

              <div className="to-form-subtests-grid-v2">
                <div className="clay-form-group">
                  <label className="clay-form-label">🧠 Penalaran Umum (PU)</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    className="clay-form-input"
                    placeholder="650"
                    value={toPu}
                    onChange={(e) => setToPu(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-form-label">✍️ Pemahaman Bacaan (PBM)</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    className="clay-form-input"
                    placeholder="680"
                    value={toPbm}
                    onChange={(e) => setToPbm(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-form-label">💡 Pengetahuan Umum (PPU)</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    className="clay-form-input"
                    placeholder="620"
                    value={toPpu}
                    onChange={(e) => setToPpu(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-form-label">📐 Pengetahuan Kuantitatif (PK)</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    className="clay-form-input"
                    placeholder="590"
                    value={toPk}
                    onChange={(e) => setToPk(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-form-label">📖 Literasi B. Indonesia (LBI)</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    className="clay-form-input"
                    placeholder="710"
                    value={toLi}
                    onChange={(e) => setToLi(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-form-label">🌐 Literasi B. Inggris (LBE)</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    className="clay-form-input"
                    placeholder="660"
                    value={toLe}
                    onChange={(e) => setToLe(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-form-label">📈 Penalaran Matematika (PM)</label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    className="clay-form-input"
                    placeholder="640"
                    value={toPm}
                    onChange={(e) => setToPm(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsToModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Simpan Skor TO 🎯
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL TAMBAH / EDIT BAB & SUBTES SILABUS (CUSTOMIZABLE)
          ========================================================================= */}
      {syllabusModal.isOpen && (
        <div className="clay-modal-overlay" onClick={() => setSyllabusModal({ ...syllabusModal, isOpen: false })}>
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">
                  {syllabusModal.type === "addSubtest" ? "📚" : "✍️"}
                </span>
                <div>
                  <h3 className="clay-card-title">
                    {syllabusModal.type === "addChapter"
                      ? "Tambah Bab Materi Baru"
                      : syllabusModal.type === "editChapter"
                      ? "Edit Nama Bab Materi"
                      : "Tambah Subtes / Kategori Baru"}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setSyllabusModal({ ...syllabusModal, isOpen: false })}
              >
                ✕
              </button>
            </div>

            <form
              className="clay-modal-form"
              onSubmit={
                syllabusModal.type === "addChapter"
                  ? handleAddChapterSubmit
                  : syllabusModal.type === "editChapter"
                  ? handleEditChapterSubmit
                  : handleAddSubtestSubmit
              }
            >
              {syllabusModal.type === "addSubtest" && (
                <div className="clay-form-group">
                  <label className="clay-form-label">Icon Emoji</label>
                  <input
                    type="text"
                    maxLength={4}
                    className="clay-form-input"
                    value={syllabusModal.icon}
                    onChange={(e) => setSyllabusModal({ ...syllabusModal, icon: e.target.value })}
                    placeholder="📚"
                    required
                  />
                </div>
              )}

              <div className="clay-form-group">
                <label className="clay-form-label">
                  {syllabusModal.type === "addSubtest" ? "Nama Subtes / Mata Kuliah" : "Nama Bab Materi"}
                </label>
                <input
                  type="text"
                  className="clay-form-input"
                  value={syllabusModal.name}
                  onChange={(e) => setSyllabusModal({ ...syllabusModal, name: e.target.value })}
                  placeholder={
                    syllabusModal.type === "addSubtest"
                      ? "Contoh: Fisika Kuantum & Optik"
                      : "Contoh: Logika & Penalaran Deduktif"
                  }
                  autoFocus
                  required
                />
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setSyllabusModal({ ...syllabusModal, isOpen: false })}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  {syllabusModal.type === "editChapter" ? "Simpan Perubahan" : "Simpan Materi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL TAMBAH / EDIT MATA KULIAH SIMULATOR IPK
          ========================================================================= */}
      {isGpaModalOpen && (
        <div className="clay-modal-overlay" onClick={() => setIsGpaModalOpen(false)}>
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">
                  {gpaFormMode === "edit" ? "✏️" : "🎓"}
                </span>
                <div>
                  <h3 className="clay-card-title">
                    {gpaFormMode === "edit" ? "Edit Mata Kuliah" : "Tambah Mata Kuliah Baru"}
                  </h3>
                  <p className="clay-card-subtitle">
                    Masukkan detail mata kuliah, bobot SKS, dan target nilai untuk simulasi IPK
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setIsGpaModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveGpaCourseModal}>
              <div className="clay-form-group">
                <label className="clay-form-label">Nama Mata Kuliah</label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="Contoh: Kalkulus Teknik, Rangkaian Listrik..."
                  value={gpaNameInput}
                  onChange={(e) => setGpaNameInput(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Bobot SKS (1 - 6)</label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    className="clay-form-input"
                    value={gpaSksInput}
                    onChange={(e) => setGpaSksInput(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-form-label">Target Nilai</label>
                  <ClaySelect
                    value={gpaGradeInput}
                    onChange={(val) => setGpaGradeInput(val)}
                    options={[
                      { value: "A", label: "A (4.00)" },
                      { value: "A-", label: "A- (3.75)" },
                      { value: "B+", label: "B+ (3.50)" },
                      { value: "B", label: "B (3.00)" },
                      { value: "B-", label: "B- (2.75)" },
                      { value: "C+", label: "C+ (2.50)" },
                      { value: "C", label: "C (2.00)" },
                      { value: "D", label: "D (1.00)" },
                      { value: "E", label: "E (0.00)" },
                    ]}
                  />
                </div>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsGpaModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  {gpaFormMode === "edit" ? "Simpan Perubahan" : "Tambah Mata Kuliah"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
