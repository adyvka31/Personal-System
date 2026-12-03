import { useState, useEffect, useMemo } from "react";
import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  updateDoc,
  doc,
} from "firebase/firestore";
import {
  notifySuccess,
  notifyEdit,
  notifyDelete,
  notifyReset,
  notifyWarning,
  notifyError,
} from "../utils/notification";
import { askConfirm } from "../utils/confirmDialog";
import { formatIndoDate } from "../utils/dateFormatter";
import { formatDateKey } from "../utils/dateUtils";
import ClaySelect from "../components/ClaySelect";

const SCHEDULE_WEEK_DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const getNowTimestamp = () => Date.now();
const INDO_DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const DEFAULT_COURSE_TEMPLATES = [
  {
    id: "tpl_1",
    name: "Rangkaian Listrik & Lab",
    room: "Lab Elektro 302",
    lecturer: "Dr. Ir. Budi Santoso",
    startTime: "08:00",
    endTime: "10:30",
    minAttendance: 75,
    defaultEquipments: ["Jas Laboratorium", "Modul Praktikum", "Kalkulator Scientific"],
  },
  {
    id: "tpl_2",
    name: "Matematika Teknik & Kalkulus",
    room: "Gedung F Lt. 3",
    lecturer: "Prof. Hendra Wijaya",
    startTime: "10:45",
    endTime: "13:15",
    minAttendance: 75,
    defaultEquipments: ["Buku Catatan", "Tugas Mandiri"],
  },
  {
    id: "tpl_3",
    name: "Fisika Dasar & Medan Elektromagnetik",
    room: "Lab Fisika 101",
    lecturer: "Dra. Siti Rahmawati, M.Si",
    startTime: "13:30",
    endTime: "16:00",
    minAttendance: 80,
    defaultEquipments: ["Jas Lab", "Buku Laporan Sementara"],
  },
];

const getDefaultEquipments = (type) => {
  if (type === "general") {
    return [];
  }
  return [
    { id: "eq_1", label: "Jas Lab / Pakaian Rapi", checked: false },
    { id: "eq_2", label: "Modul Praktikum / Catatan", checked: false },
    { id: "eq_3", label: "Kartu Ujian / Peserta", checked: false },
  ];
};

export default function SchedulePage() {
  const [currentViewDate, setCurrentViewDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());

  // State Jadwal Kuliah dari Cloud Firestore
  const [scheduleList, setScheduleList] = useState([]);

  // State Expand Checklist Perlengkapan per Card
  const [expandedChecklist, setExpandedChecklist] = useState({});

  // State Modal Single Jadwal
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [singleTargetDateKey, setSingleTargetDateKey] = useState("");
  const [singleTargetDayName, setSingleTargetDayName] = useState("Senin");

  // State Form Jadwal (Shared Tambah & Rutin)
  const [courseType, setCourseType] = useState("lecture"); // 'lecture' | 'general'
  const [courseName, setCourseName] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:30");
  const [courseRoom, setCourseRoom] = useState("");
  const [courseLecturer, setCourseLecturer] = useState("");
  const [minAttendance, setMinAttendance] = useState(75);
  const [formEquipments, setFormEquipments] = useState([]);
  const [newEquipInput, setNewEquipInput] = useState("");
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  // State Modal Jadwal Rutin & Massal
  const [isRoutineModalOpen, setIsRoutineModalOpen] = useState(false);
  const [routineMode, setRoutineMode] = useState("range"); // 'range' | 'day_pattern' | 'custom_dates'
  const [routineStartDate, setRoutineStartDate] = useState(
    formatDateKey(new Date()),
  );
  const [routineEndDate, setRoutineEndDate] = useState(
    formatDateKey(new Date()),
  );
  const [selectedPatternDays, setSelectedPatternDays] = useState(["Senin"]);
  const [customSelectedDates, setCustomSelectedDates] = useState([]);

  // State Modal Salin Jadwal
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [itemToCopy, setItemToCopy] = useState(null);
  const [copyMode, setCopyMode] = useState("range");
  const [copyStartDate, setCopyStartDate] = useState(formatDateKey(new Date()));
  const [copyEndDate, setCopyEndDate] = useState(formatDateKey(new Date()));
  const [copyPatternDays, setCopyPatternDays] = useState(["Senin"]);
  const [copyCustomDates, setCopyCustomDates] = useState([]);

  // State Modal Edit Jadwal Penuh
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editCourseName, setEditCourseName] = useState("");
  const [editCourseType, setEditCourseType] = useState("lecture");
  const [editStartTime, setEditStartTime] = useState("08:00");
  const [editEndTime, setEditEndTime] = useState("10:30");
  const [editCourseRoom, setEditCourseRoom] = useState("");
  const [editCourseLecturer, setEditCourseLecturer] = useState("");
  const [editMinAttendance, setEditMinAttendance] = useState(75);
  const [editDateKey, setEditDateKey] = useState("");
  const [editEquipments, setEditEquipments] = useState([]);
  const [editNewEquipInput, setEditNewEquipInput] = useState("");

  // State Template Mata Kuliah (Katalog Template)
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [courseTemplates, setCourseTemplates] = useState(() => {
    try {
      const saved = localStorage.getItem("course_templates");
      return saved ? JSON.parse(saved) : DEFAULT_COURSE_TEMPLATES;
    } catch {
      return DEFAULT_COURSE_TEMPLATES;
    }
  });
  const [tplName, setTplName] = useState("");
  const [tplRoom, setTplRoom] = useState("");
  const [tplLecturer, setTplLecturer] = useState("");
  const [tplStartTime, setTplStartTime] = useState("08:00");
  const [tplEndTime, setTplEndTime] = useState("10:30");
  const [tplMinAttendance, setTplMinAttendance] = useState(75);
  const [tplEquipments, setTplEquipments] = useState([]);
  const [tplEquipInput, setTplEquipInput] = useState("");

  // State Quick Add Inline Perlengkapan per Card
  const [inlineEquipInput, setInlineEquipInput] = useState({});

  // State Drag & Drop Pindah Hari Jadwal / Kegiatan
  const [draggingScheduleId, setDraggingScheduleId] = useState(null);
  const [draggingSourceDateKey, setDraggingSourceDateKey] = useState(null);
  const [dragOverScheduleKey, setDragOverScheduleKey] = useState(null);

  // 1. SINKRONISASI REALTIME DARI KOLEKSI 'schedules'
  useEffect(() => {
    const schedulesRef = collection(db, "schedules");
    const unsubscribe = onSnapshot(
      schedulesRef,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        data.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
        setScheduleList(data);
      },
      (error) => {
        console.error("Gagal menyinkronkan data jadwal:", error);
      },
    );

    return () => unsubscribe();
  }, []);

  // 1b. SINKRONISASI REALTIME DARI KOLEKSI 'course_templates'
  useEffect(() => {
    const templatesRef = collection(db, "course_templates");
    const unsubscribe = onSnapshot(
      templatesRef,
      (snapshot) => {
        if (!snapshot.empty) {
          const tpls = snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          }));
          setCourseTemplates(tpls);
          try {
            localStorage.setItem("course_templates", JSON.stringify(tpls));
          } catch (storageErr) {
            console.warn("Gagal menyimpan template ke localStorage:", storageErr);
          }
        }
      },
      (error) => {
        console.error("Gagal menyinkronkan data template:", error);
      },
    );

    return () => unsubscribe();
  }, []);

  // 2. LOGIKA KALENDER NYATA (BULAN & HARI)
  const year = currentViewDate.getFullYear();
  const month = currentViewDate.getMonth();

  const currentMonthYearText = currentViewDate.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayWeekIndex = (new Date(year, month, 1).getDay() + 6) % 7;

  const handlePrevMonth = () => {
    setCurrentViewDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentViewDate(new Date(year, month + 1, 1));
  };

  const handleSelectDay = (dayNum) => {
    const newSelected = new Date(year, month, dayNum);
    setSelectedDate(newSelected);
  };

  const selectedDateKey = formatDateKey(selectedDate);

  // 3. LOGIKA 6 KARTU HARIAN MINGGU INI (SENIN - SABTU)
  const currentWeekDays = useMemo(() => {
    const d = new Date(selectedDate);
    const day = d.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + diffToMonday);

    const week = [];
    for (let i = 0; i < 6; i++) {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + i);
      const key = formatDateKey(cur);
      const dayName = SCHEDULE_WEEK_DAYS[i];

      const classesForThisDay = scheduleList.filter((item) => {
        if (item.date) return item.date === key;
        return item.day?.toLowerCase() === dayName.toLowerCase();
      });

      week.push({
        dayName,
        dateObj: cur,
        dateKey: key,
        dateDisplay: cur.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
        classes: classesForThisDay,
      });
    }
    return week;
  }, [selectedDate, scheduleList]);

  // 4. HELPER UNTUK MENGAMBIL PERLENGKAPAN KEGIATAN
  const getItemEquipments = (item) => {
    if (Array.isArray(item.equipments) && item.equipments.length > 0) {
      return item.equipments;
    }
    // Backward-compatibility untuk legacy checklist
    if (item.checklist && typeof item.checklist === "object") {
      const legacyMap = {
        jasLab: "Jas Lab / Pakaian Rapi",
        modul: "Modul Praktikum / Latihan Soal",
        kartu: "Kartu Ujian / KRS / Kartu Peserta",
        alatTulis: "Kalkulator / Stopwatch & Alat Tulis",
      };
      return Object.entries(item.checklist).map(([k, v]) => ({
        id: k,
        label: legacyMap[k] || k,
        checked: Boolean(v),
      }));
    }
    // Default perlengkapan untuk tipe kuliah
    if (!item.type || item.type === "lecture") {
      return getDefaultEquipments("lecture");
    }
    return [];
  };

  // Toggle checklist perlengkapan di card
  const handleToggleEquipment = async (itemId, eqId) => {
    const item = scheduleList.find((s) => s.id === itemId);
    if (!item) return;
    const currentList = getItemEquipments(item);
    const updated = currentList.map((eq) =>
      eq.id === eqId ? { ...eq, checked: !eq.checked } : eq,
    );
    try {
      await updateDoc(doc(db, "schedules", itemId), {
        equipments: updated,
      });
    } catch (err) {
      console.error("Gagal toggle perlengkapan:", err);
    }
  };

  // Hapus perlengkapan langsung dari card
  const handleDeleteEquipment = async (itemId, eqId) => {
    const item = scheduleList.find((s) => s.id === itemId);
    if (!item) return;
    const currentList = getItemEquipments(item);
    const targetEq = currentList.find((eq) => eq.id === eqId);

    const confirmed = await askConfirm({
      title: "Hapus Perlengkapan?",
      message: `Hapus "${targetEq?.label || "item perlengkapan"}" dari daftar bawaan?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;

    const updated = currentList.filter((eq) => eq.id !== eqId);
    try {
      await updateDoc(doc(db, "schedules", itemId), {
        equipments: updated,
      });
      notifyDelete(
        `Item "${targetEq?.label || "perlengkapan"}" telah dihapus.`,
        "Perlengkapan Dihapus 🗑️",
      );
    } catch (err) {
      console.error("Gagal menghapus perlengkapan:", err);
      notifyError("Terjadi kesalahan saat menghapus perlengkapan.");
    }
  };

  // Quick add inline perlengkapan di card
  const handleAddInlineEquipment = async (itemId) => {
    const inputVal = (inlineEquipInput[itemId] || "").trim();
    if (!inputVal) return;
    const item = scheduleList.find((s) => s.id === itemId);
    if (!item) return;

    const confirmed = await askConfirm({
      title: "Tambah Perlengkapan?",
      message: `Tambahkan "${inputVal}" ke daftar perlengkapan "${item.course}"?`,
      confirmText: "Ya, Tambahkan",
      variant: "add",
    });
    if (!confirmed) return;

    const currentList = getItemEquipments(item);
    const newItem = {
      id: `eq_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      label: inputVal,
      checked: false,
    };
    const updated = [...currentList, newItem];
    try {
      await updateDoc(doc(db, "schedules", itemId), {
        equipments: updated,
      });
      setInlineEquipInput((prev) => ({ ...prev, [itemId]: "" }));
      notifySuccess(
        `Item "${inputVal}" berhasil ditambahkan.`,
        "Perlengkapan Ditambahkan ✨",
      );
    } catch (err) {
      console.error("Gagal menambah perlengkapan:", err);
      notifyError("Terjadi kesalahan saat menambah perlengkapan.");
    }
  };

  // 5. FITUR PRESENSI MUTUALLY EXCLUSIVE & BUFFER AKUMULASI (Senior PM View)
  const handleSetSessionAttendance = async (itemId, status) => {
    const item = scheduleList.find((s) => s.id === itemId);
    if (!item) return;

    const currentStatus =
      item.attendanceStatus ||
      (Number(item.hadir) > 0
        ? "hadir"
        : Number(item.izin) > 0
          ? "izin"
          : Number(item.alpha) > 0
            ? "alpha"
            : null);

    const newStatus = currentStatus === status ? null : status;
    const confirmed = await askConfirm({
      title: newStatus ? `Catat Presensi "${newStatus.toUpperCase()}"?` : "Batalkan Presensi Sesi Ini?",
      message: newStatus
        ? `Tandai kehadiran "${item.course}" sebagai ${newStatus.toUpperCase()}?`
        : `Hapus catatan status presensi untuk sesi "${item.course}"?`,
      confirmText: newStatus ? "Ya, Catat" : "Ya, Batalkan",
      variant: newStatus ? "edit" : "warning",
    });
    if (!confirmed) return;

    try {
      await updateDoc(doc(db, "schedules", itemId), {
        attendanceStatus: newStatus,
        hadir: newStatus === "hadir" ? 1 : 0,
        izin: newStatus === "izin" ? 1 : 0,
        alpha: newStatus === "alpha" ? 1 : 0,
      });
      if (newStatus) {
        notifyEdit(
          `Presensi sesi "${item.course}": ${newStatus.toUpperCase()}`,
          "Presensi Dicatat ✅",
        );
      } else {
        notifyReset(
          `Status presensi sesi "${item.course}" telah dibatalkan.`,
          "Presensi Dibatalkan 🔄",
        );
      }
    } catch (err) {
      console.error("Gagal update presensi:", err);
      notifyError("Terjadi kesalahan saat mencatat presensi.", "Gagal Presensi");
    }
  };

  // 6. TOGGLE STATUS SELESAI UNTUK KEGIATAN KESEHARIAN / UMUM
  const handleToggleActivityCompletion = async (itemId, currentCompleted) => {
    const item = scheduleList.find((s) => s.id === itemId);
    const nextVal = !currentCompleted;
    const confirmed = await askConfirm({
      title: nextVal ? "Tandai Kegiatan Selesai?" : "Batalkan Status Selesai?",
      message: nextVal
        ? `Tandai "${item?.course || "kegiatan ini"}" sudah selesai dilakukan?`
        : `Kembalikan status "${item?.course || "kegiatan ini"}" menjadi terjadwal?`,
      confirmText: "Ya, Konfirmasi",
      variant: nextVal ? "add" : "warning",
    });
    if (!confirmed) return;

    try {
      await updateDoc(doc(db, "schedules", itemId), {
        isCompleted: nextVal,
      });
      if (nextVal) {
        notifySuccess(
          `Kegiatan "${item?.course || ""}" telah ditandai selesai 🎉`,
          "Kegiatan Selesai ✨",
        );
      } else {
        notifyReset("Status kegiatan dikembalikan ke Terjadwal.", "Status Diubah 🔄");
      }
    } catch (err) {
      console.error("Gagal toggle status kegiatan:", err);
    }
  };

  // 7. HITUNG AKUMULASI KEHADIRAN MATA KULIAH (TOTAL SESI SEJAUH INI)
  const getCourseAttendanceSummary = (courseName, targetMinPct = 75) => {
    if (!courseName) return null;
    const normalizedName = courseName.trim().toLowerCase();

    const matchingSessions = scheduleList.filter((s) => {
      const isLecture = !s.type || s.type === "lecture";
      return (
        isLecture && (s.course || "").trim().toLowerCase() === normalizedName
      );
    });

    let hadirCount = 0;
    let izinCount = 0;
    let alphaCount = 0;

    matchingSessions.forEach((s) => {
      const st =
        s.attendanceStatus ||
        (Number(s.hadir) > 0
          ? "hadir"
          : Number(s.izin) > 0
            ? "izin"
            : Number(s.alpha) > 0
              ? "alpha"
              : null);
      if (st === "hadir") hadirCount++;
      else if (st === "izin") izinCount++;
      else if (st === "alpha") alphaCount++;
    });

    const totalSessionsRecorded = hadirCount + izinCount + alphaCount;
    const currentPct =
      totalSessionsRecorded > 0
        ? Math.round((hadirCount / totalSessionsRecorded) * 100)
        : 100;

    const minPct = Number(targetMinPct) || 75;
    let statusClass = "status-aman";
    let statusLabel = `🟢 Aman (${currentPct}%)`;
    let hint = `Target minimal ${minPct}% tercapai`;

    if (totalSessionsRecorded === 0) {
      statusClass = "status-aman";
      statusLabel = "🟢 Belum Ada Sesi";
      hint = `Target minimal kehadiran: ${minPct}%`;
    } else if (currentPct < minPct) {
      statusClass = "status-bahaya";
      statusLabel = `🔴 Bahaya UAS (${currentPct}%)`;
      hint = `Di bawah syarat minimal ${minPct}%!`;
    } else if (currentPct - minPct <= 5) {
      statusClass = "status-waspada";
      statusLabel = `🟡 Waspada (${currentPct}%)`;
      hint = `Mepet batas minimal ${minPct}%!`;
    }

    return {
      totalRecorded: totalSessionsRecorded,
      hadirCount,
      izinCount,
      alphaCount,
      currentPct,
      minPct,
      statusClass,
      statusLabel,
      hint,
      totalCourseSessions: matchingSessions.length,
    };
  };

  // 8. TEMPLATE MATA KULIAH HANDLER
  const handleSelectCourseTemplate = (tplId, isEdit = false) => {
    const tpl = courseTemplates.find((t) => t.id === tplId);
    if (!tpl) return;

    if (isEdit) {
      setEditCourseName(tpl.name);
      setEditCourseRoom(tpl.room || "");
      setEditCourseLecturer(tpl.lecturer || "");
      if (tpl.startTime) setEditStartTime(tpl.startTime);
      if (tpl.endTime) setEditEndTime(tpl.endTime);
      if (tpl.minAttendance) setEditMinAttendance(tpl.minAttendance);
      if (tpl.defaultEquipments && Array.isArray(tpl.defaultEquipments)) {
        setEditEquipments(
          tpl.defaultEquipments.map((label, idx) => ({
            id: `eq_tpl_${idx}_${Date.now()}`,
            label,
            checked: false,
          })),
        );
      }
    } else {
      setSelectedTemplateId(tplId);
      setCourseName(tpl.name);
      setCourseRoom(tpl.room || "");
      setCourseLecturer(tpl.lecturer || "");
      if (tpl.startTime) setStartTime(tpl.startTime);
      if (tpl.endTime) setEndTime(tpl.endTime);
      if (tpl.minAttendance) setMinAttendance(tpl.minAttendance);
      if (tpl.defaultEquipments && Array.isArray(tpl.defaultEquipments)) {
        setFormEquipments(
          tpl.defaultEquipments.map((label, idx) => ({
            id: `eq_tpl_${idx}_${Date.now()}`,
            label,
            checked: false,
          })),
        );
      }
    }
  };

  const handleSaveNewCourseTemplate = async (e) => {
    e.preventDefault();
    if (!tplName.trim()) return;

    const confirmed = await askConfirm({
      title: "Simpan Template Mata Kuliah?",
      message: `Tambahkan "${tplName.trim()}" ke Katalog Template Mata Kuliah?`,
      confirmText: "Ya, Simpan Template",
      variant: "add",
    });
    if (!confirmed) return;

    const newTemplate = {
      name: tplName.trim(),
      room: tplRoom.trim() || "Ruang Kelas",
      lecturer: tplLecturer.trim() || "Dosen Pengampu",
      startTime: tplStartTime,
      endTime: tplEndTime,
      minAttendance: Number(tplMinAttendance) || 75,
      defaultEquipments: tplEquipments
        .map((eq) => (typeof eq === "string" ? eq : eq.label))
        .filter(Boolean),
      createdAt: Date.now(),
    };

    try {
      const docRef = await addDoc(
        collection(db, "course_templates"),
        newTemplate,
      );
      const updatedTpls = [
        ...courseTemplates,
        { id: docRef.id, ...newTemplate },
      ];
      setCourseTemplates(updatedTpls);
      localStorage.setItem("course_templates", JSON.stringify(updatedTpls));

      setTplName("");
      setTplRoom("");
      setTplLecturer("");
      setTplEquipments([]);
      setTplEquipInput("");
      notifySuccess(
        `Template "${newTemplate.name}" berhasil ditambahkan ke katalog!`,
        "Template Tersimpan ✨",
      );
    } catch (err) {
      console.error("Gagal simpan template di Firestore:", err);
      const localTpl = { id: `tpl_${Date.now()}`, ...newTemplate };
      const updatedTpls = [...courseTemplates, localTpl];
      setCourseTemplates(updatedTpls);
      localStorage.setItem("course_templates", JSON.stringify(updatedTpls));
      notifySuccess(
        `Template "${newTemplate.name}" berhasil disimpan secara lokal!`,
        "Template Tersimpan ✨",
      );
    }
  };

  const handleDeleteCourseTemplate = async (tplId) => {
    const targetTpl = courseTemplates.find((t) => t.id === tplId);
    const confirmed = await askConfirm({
      title: "Hapus Template Mata Kuliah?",
      message: `Template "${targetTpl?.name || "ini"}" akan dihapus dari katalog.`,
      confirmText: "Ya, Hapus Template",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "course_templates", tplId));
    } catch (err) {
      console.log("Delete template doc err:", err);
    }
    const updated = courseTemplates.filter((t) => t.id !== tplId);
    setCourseTemplates(updated);
    localStorage.setItem("course_templates", JSON.stringify(updated));
    notifyDelete(
      `Template "${targetTpl?.name || ""}" berhasil dihapus.`,
      "Template Dihapus 🗑️",
    );
  };

  // 9. HANDLER TAMBAH JADWAL TUNGGAL
  const handleOpenSingleModal = (dayName, dateKey) => {
    setSingleTargetDayName(dayName);
    setSingleTargetDateKey(dateKey);
    setCourseType("lecture");
    setSelectedTemplateId("");
    setCourseName("");
    setStartTime("08:00");
    setEndTime("10:30");
    setCourseRoom("");
    setCourseLecturer("");
    setMinAttendance(75);
    setFormEquipments(getDefaultEquipments("lecture"));
    setNewEquipInput("");
    setSaveAsTemplate(false);
    setIsSingleModalOpen(true);
  };

  const handleSaveSingleSchedule = async (e) => {
    e.preventDefault();
    if (!courseName.trim()) return;

    const confirmed = await askConfirm({
      title: "Tambahkan Jadwal Ini?",
      message: `Simpan jadwal "${courseName.trim()}" pada ${formatIndoDate(singleTargetDateKey, singleTargetDayName)}?`,
      confirmText: "Ya, Simpan Jadwal",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      const formattedTime = `${startTime} - ${endTime}`;
      const docData = {
        day: singleTargetDayName,
        date: singleTargetDateKey,
        course: courseName.trim(),
        type: courseType,
        time: formattedTime,
        startTime,
        endTime,
        room:
          courseRoom.trim() ||
          (courseType === "lecture" ? "Ruang Kelas" : "Lokasi Kegiatan"),
        lecturer:
          courseLecturer.trim() ||
          (courseType === "lecture" ? "Dosen Pengampu" : "Penanggung Jawab"),
        minAttendance:
          courseType === "lecture" ? Number(minAttendance) || 75 : null,
        attendanceStatus: null,
        hadir: 0,
        izin: 0,
        alpha: 0,
        isCompleted: false,
        equipments: formEquipments,
        createdAt: Date.now(),
      };

      await addDoc(collection(db, "schedules"), docData);

      if (courseType === "lecture" && saveAsTemplate) {
        const newTpl = {
          name: courseName.trim(),
          room: courseRoom.trim() || "Ruang Kelas",
          lecturer: courseLecturer.trim() || "Dosen Pengampu",
          startTime,
          endTime,
          minAttendance: Number(minAttendance) || 75,
          defaultEquipments: formEquipments.map((eq) => eq.label),
          createdAt: getNowTimestamp(),
        };
        try {
          const docRef = await addDoc(
            collection(db, "course_templates"),
            newTpl,
          );
          const updated = [...courseTemplates, { id: docRef.id, ...newTpl }];
          setCourseTemplates(updated);
          localStorage.setItem("course_templates", JSON.stringify(updated));
        } catch (tErr) {
          console.log("Save template error:", tErr);
        }
      }

      setIsSingleModalOpen(false);
      notifySuccess(
        `Berhasil menambahkan "${courseName.trim()}" ke kalender!`,
        "Jadwal Ditambahkan ✨",
      );
    } catch (err) {
      console.error("Gagal menyimpan jadwal:", err);
      notifyError("Terjadi kesalahan saat menyimpan jadwal.", "Gagal Menyimpan");
    }
  };

  // 10. HELPER MENYELESAIKAN TARGET TANGGAL
  const resolveTargetDates = (mode, start, end, patternDays, customDates) => {
    const resolved = [];

    if (mode === "range") {
      const s = new Date(start);
      const e = new Date(end);
      const cur = new Date(s);
      while (cur <= e) {
        resolved.push(new Date(cur));
        cur.setDate(cur.getDate() + 1);
      }
    } else if (mode === "day_pattern") {
      const s = new Date(start);
      const e = new Date(end);
      const cur = new Date(s);
      while (cur <= e) {
        const dayName = INDO_DAY_NAMES[cur.getDay()];
        if (patternDays.includes(dayName)) {
          resolved.push(new Date(cur));
        }
        cur.setDate(cur.getDate() + 1);
      }
    } else if (mode === "custom_dates") {
      customDates.forEach((dNum) => {
        resolved.push(new Date(year, month, dNum));
      });
    }
    return resolved;
  };

  // 11. HANDLER TAMBAH JADWAL RUTIN / MASSAL
  const handleOpenRoutineModal = () => {
    setCourseType("lecture");
    setSelectedTemplateId("");
    setCourseName("");
    setStartTime("08:00");
    setEndTime("10:30");
    setCourseRoom("");
    setCourseLecturer("");
    setMinAttendance(75);
    setFormEquipments(getDefaultEquipments("lecture"));
    setNewEquipInput("");
    setSaveAsTemplate(false);
    setRoutineStartDate(selectedDateKey);
    setRoutineEndDate(selectedDateKey);
    setSelectedPatternDays(["Senin"]);
    setCustomSelectedDates([selectedDate.getDate()]);
    setIsRoutineModalOpen(true);
  };

  const handleSaveRoutineSchedule = async (e) => {
    e.preventDefault();
    if (!courseName.trim()) return;

    const targetDates = resolveTargetDates(
      routineMode,
      routineStartDate,
      routineEndDate,
      selectedPatternDays,
      customSelectedDates,
    );

    if (targetDates.length === 0) {
      notifyWarning(
        "Pilih minimal 1 tanggal untuk mengisi jadwal!",
        "Pilih Tanggal",
      );
      return;
    }

    const confirmed = await askConfirm({
      title: "Terapkan Jadwal Rutin?",
      message: `Tambahkan "${courseName.trim()}" ke ${targetDates.length} tanggal sekaligus?`,
      confirmText: "Ya, Terapkan",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      const formattedTime = `${startTime} - ${endTime}`;
      const promises = targetDates.map((target) => {
        const dKey = formatDateKey(target);
        const dName = INDO_DAY_NAMES[target.getDay()];
        return addDoc(collection(db, "schedules"), {
          course: courseName.trim(),
          type: courseType,
          time: formattedTime,
          startTime,
          endTime,
          room:
            courseRoom.trim() ||
            (courseType === "lecture" ? "Ruang Kelas" : "Lokasi Kegiatan"),
          lecturer:
            courseLecturer.trim() ||
            (courseType === "lecture" ? "Dosen Pengampu" : "Penanggung Jawab"),
          minAttendance:
            courseType === "lecture" ? Number(minAttendance) || 75 : null,
          attendanceStatus: null,
          hadir: 0,
          izin: 0,
          alpha: 0,
          isCompleted: false,
          equipments: formEquipments,
          date: dKey,
          day: dName,
          createdAt: Date.now(),
        });
      });

      await Promise.all(promises);

      if (courseType === "lecture" && saveAsTemplate) {
        const newTpl = {
          name: courseName.trim(),
          room: courseRoom.trim() || "Ruang Kelas",
          lecturer: courseLecturer.trim() || "Dosen Pengampu",
          startTime,
          endTime,
          minAttendance: Number(minAttendance) || 75,
          defaultEquipments: formEquipments.map((eq) => eq.label),
          createdAt: getNowTimestamp(),
        };
        try {
          const docRef = await addDoc(
            collection(db, "course_templates"),
            newTpl,
          );
          const updated = [...courseTemplates, { id: docRef.id, ...newTpl }];
          setCourseTemplates(updated);
          localStorage.setItem("course_templates", JSON.stringify(updated));
        } catch (tErr) {
          console.log("Save template error:", tErr);
        }
      }

      setIsRoutineModalOpen(false);
      notifySuccess(
        `Berhasil menambahkan jadwal ke ${targetDates.length} tanggal!`,
        "Jadwal Rutin Tersimpan ✨",
      );
    } catch (err) {
      console.error("Gagal menyimpan jadwal rutin:", err);
      notifyError(
        "Terjadi kesalahan saat menyimpan jadwal rutin.",
        "Gagal Menyimpan",
      );
    }
  };

  // 12. HANDLER SALIN JADWAL (COPY & PASTE)
  const handleOpenCopyModal = (item) => {
    setItemToCopy(item);
    setCopyStartDate(selectedDateKey);
    setCopyEndDate(selectedDateKey);
    setCopyPatternDays(["Senin"]);
    setCopyCustomDates([selectedDate.getDate()]);
    setIsCopyModalOpen(true);
  };

  const handleSaveCopySchedule = async (e) => {
    e.preventDefault();
    if (!itemToCopy) return;

    const targetDates = resolveTargetDates(
      copyMode,
      copyStartDate,
      copyEndDate,
      copyPatternDays,
      copyCustomDates,
    );

    if (targetDates.length === 0) {
      notifyWarning("Pilih minimal 1 tanggal tujuan salin!", "Pilih Tanggal");
      return;
    }

    const confirmed = await askConfirm({
      title: "Salin & Tempel Jadwal?",
      message: `Gandakan "${itemToCopy.course}" ke ${targetDates.length} tanggal tujuan?`,
      confirmText: "Ya, Salin Jadwal",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      const promises = targetDates.map((target) => {
        const dKey = formatDateKey(target);
        const dName = INDO_DAY_NAMES[target.getDay()];
        return addDoc(collection(db, "schedules"), {
          course: itemToCopy.course,
          type: itemToCopy.type || "lecture",
          time: itemToCopy.time,
          startTime: itemToCopy.startTime || "",
          endTime: itemToCopy.endTime || "",
          room: itemToCopy.room,
          lecturer: itemToCopy.lecturer,
          minAttendance:
            itemToCopy.minAttendance ||
            (itemToCopy.type === "lecture" ? 75 : null),
          attendanceStatus: null,
          hadir: 0,
          izin: 0,
          alpha: 0,
          isCompleted: false,
          equipments: getItemEquipments(itemToCopy).map((eq) => ({
            ...eq,
            checked: false,
          })),
          date: dKey,
          day: dName,
          createdAt: Date.now(),
        });
      });

      await Promise.all(promises);
      setIsCopyModalOpen(false);
      notifySuccess(
        `Jadwal "${itemToCopy.course}" berhasil disalin ke ${targetDates.length} tanggal!`,
        "Jadwal Disalin ✨",
      );
    } catch (err) {
      console.error("Gagal menyalin jadwal:", err);
      notifyError("Terjadi kesalahan saat menyalin jadwal.", "Gagal Menyalin");
    }
  };

  // 13. HANDLER EDIT JADWAL PENUH (ALL DATA CAN BE EDITED)
  const handleOpenEditModal = (item) => {
    setEditingItem(item);
    setEditCourseName(item.course || "");
    setEditCourseType(item.type || "lecture");
    const [sTime, eTime] = (item.time || "08:00 - 10:30").split(" - ");
    setEditStartTime(item.startTime || sTime || "08:00");
    setEditEndTime(item.endTime || eTime || "10:30");
    setEditCourseRoom(item.room || "");
    setEditCourseLecturer(item.lecturer || "");
    setEditMinAttendance(item.minAttendance || 75);
    setEditDateKey(item.date || selectedDateKey);
    setEditEquipments(getItemEquipments(item));
    setEditNewEquipInput("");
    setIsEditModalOpen(true);
  };

  const handleSaveEditSchedule = async (e) => {
    e.preventDefault();
    if (!editingItem || !editCourseName.trim()) return;

    const confirmed = await askConfirm({
      title: "Simpan Perubahan Jadwal?",
      message: `Perbarui seluruh data untuk "${editCourseName.trim()}"?`,
      confirmText: "Ya, Perbarui",
      variant: "edit",
    });
    if (!confirmed) return;

    try {
      const d = new Date(editDateKey);
      const dayName = !isNaN(d.getTime())
        ? INDO_DAY_NAMES[d.getDay()]
        : editingItem.day;

      await updateDoc(doc(db, "schedules", editingItem.id), {
        course: editCourseName.trim(),
        type: editCourseType,
        time: `${editStartTime} - ${editEndTime}`,
        startTime: editStartTime,
        endTime: editEndTime,
        room:
          editCourseRoom.trim() ||
          (editCourseType === "lecture" ? "Ruang Kelas" : "Lokasi Kegiatan"),
        lecturer:
          editCourseLecturer.trim() ||
          (editCourseType === "lecture" ? "Dosen Pengampu" : "Penanggung Jawab"),
        minAttendance:
          editCourseType === "lecture"
            ? Number(editMinAttendance) || 75
            : null,
        date: editDateKey,
        day: dayName,
        equipments: editEquipments,
        updatedAt: Date.now(),
      });

      setIsEditModalOpen(false);
      setEditingItem(null);
      notifyEdit(
        `Seluruh perubahan "${editCourseName.trim()}" berhasil disimpan!`,
        "Jadwal Diperbarui ✏️",
      );
    } catch (err) {
      console.error("Gagal update jadwal:", err);
      notifyError("Terjadi kesalahan saat memperbarui jadwal.", "Gagal Memperbarui");
    }
  };

  // 14. HAPUS JADWAL
  const handleDeleteScheduleItem = async (itemId) => {
    const item = scheduleList.find((s) => s.id === itemId);
    const confirmed = await askConfirm({
      title: "Hapus Jadwal Kegiatan?",
      message: `Jadwal "${item?.course || "ini"}" akan dihapus secara permanen dari kalender.`,
      confirmText: "Ya, Hapus Jadwal",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "schedules", itemId));
      notifyDelete(
        `Jadwal "${item?.course || "kegiatan"}" telah dihapus.`,
        "Jadwal Dihapus 🗑️",
      );
    } catch (error) {
      console.error("Gagal menghapus jadwal:", error);
      notifyError(error.message, "Gagal Menghapus");
    }
  };

  const togglePatternDay = (day, currentList, setList) => {
    if (currentList.includes(day)) {
      setList(currentList.filter((d) => d !== day));
    } else {
      setList([...currentList, day]);
    }
  };

  const toggleCustomDate = (dayNum, currentList, setList) => {
    if (currentList.includes(dayNum)) {
      setList(currentList.filter((d) => d !== dayNum));
    } else {
      setList([...currentList, dayNum].sort((a, b) => a - b));
    }
  };

  const toggleExpandChecklist = (itemId) => {
    setExpandedChecklist((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  // 15. DRAG & DROP PINDAH HARI / TANGGAL JADWAL & KEGIATAN
  const getIndoDayNameFromKey = (dateKey, fallbackDay = "Senin") => {
    const [y, m, d] = String(dateKey || "").split("-").map(Number);
    if (!y || !m || !d) return fallbackDay;
    const localDate = new Date(y, m - 1, d);
    return Number.isNaN(localDate.getTime())
      ? fallbackDay
      : INDO_DAY_NAMES[localDate.getDay()];
  };

  const handleMoveScheduleToDate = async (
    itemId,
    targetDateKey,
    targetDayNameOverride,
    sourceDateKeyOverride,
  ) => {
    const item = scheduleList.find((s) => s.id === itemId);
    if (!item || !targetDateKey) return false;

    const currentItemDate = item.date || sourceDateKeyOverride || "";
    if (currentItemDate === targetDateKey) return false;

    const targetDayName =
      targetDayNameOverride || getIndoDayNameFromKey(targetDateKey, item.day);
    const updatedAt = getNowTimestamp();
    const previousList = scheduleList;

    setScheduleList((prev) => {
      const updated = prev.map((s) =>
        s.id === itemId
          ? {
              ...s,
              date: targetDateKey,
              day: targetDayName,
              updatedAt,
            }
          : s,
      );
      updated.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
      return updated;
    });

    try {
      await updateDoc(doc(db, "schedules", itemId), {
        date: targetDateKey,
        day: targetDayName,
        updatedAt,
      });
      notifyEdit(
        `Jadwal "${item.course}" dipindahkan ke ${targetDayName}, ${formatIndoDate(targetDateKey)}.`,
        "Hari Jadwal Diubah 📅",
      );
      return true;
    } catch (err) {
      console.error("Gagal memindahkan hari jadwal:", err);
      setScheduleList(previousList);
      notifyError("Gagal memindahkan jadwal ke server. Coba lagi yaa.");
      return false;
    }
  };

  const handleScheduleDragStart = (e, item, sourceDateKey) => {
    if (e.target.closest("input, button, select, textarea, label, a")) {
      e.preventDefault();
      return;
    }
    setDraggingScheduleId(item.id);
    setDraggingSourceDateKey(sourceDateKey);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData(
        "text/plain",
        JSON.stringify({ id: item.id, sourceDateKey }),
      );
    }
  };

  const handleScheduleDragEnd = () => {
    setDraggingScheduleId(null);
    setDraggingSourceDateKey(null);
    setDragOverScheduleKey(null);
  };

  const handleScheduleZoneDragOver = (e, dropKey) => {
    if (!draggingScheduleId && !e.dataTransfer?.types?.includes("text/plain")) {
      return;
    }
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = "move";
    }
    if (dragOverScheduleKey !== dropKey) {
      setDragOverScheduleKey(dropKey);
    }
  };

  const handleScheduleZoneDragLeave = (e, dropKey) => {
    if (
      e.currentTarget &&
      e.relatedTarget &&
      e.currentTarget.contains(e.relatedTarget)
    ) {
      return;
    }
    setDragOverScheduleKey((prev) => (prev === dropKey ? null : prev));
  };

  const handleDropScheduleOnDate = async (
    e,
    targetDateKey,
    targetDayNameOverride,
  ) => {
    e.preventDefault();
    let itemId = draggingScheduleId;
    let sourceDateKey = draggingSourceDateKey;

    if (!itemId && e.dataTransfer) {
      try {
        const raw = e.dataTransfer.getData("text/plain");
        const parsed = JSON.parse(raw);
        if (parsed?.id) {
          itemId = parsed.id;
          sourceDateKey = parsed.sourceDateKey || sourceDateKey;
        }
      } catch {
        itemId = e.dataTransfer.getData("text/plain");
      }
    }

    setDragOverScheduleKey(null);
    setDraggingScheduleId(null);
    setDraggingSourceDateKey(null);

    if (!itemId) return;
    await handleMoveScheduleToDate(
      itemId,
      targetDateKey,
      targetDayNameOverride,
      sourceDateKey,
    );
  };

  return (
    <div className="hub-view-container fade-in">
      {/* 1. SECTION KALENDER AKADEMIK */}
      <div className="clay-card-3d schedule-full-calendar-card">
        <div className="full-calendar-header">
          <div className="full-calendar-title-group">
            <div className="calendar-clay-icon-badge-pink">📅</div>
            <div>
              <h3 className="clay-card-title">Kalender Bubuy</h3>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <button
              className="pomodoro-reset-btn"
              onClick={() => setIsTemplateModalOpen(true)}
              title="Katalog Template Mata Kuliah & Jadwal"
            >
              🎓 Template Matkul
            </button>
            <button
              className="clay-btn-primary"
              onClick={handleOpenRoutineModal}
              title="Isi jadwal langsung ke banyak tanggal sekaligus"
            >
              🗓️ Jadwal Rutin
            </button>

            <div className="full-calendar-nav">
              <button
                className="cal-nav-btn"
                onClick={handlePrevMonth}
                title="Bulan Sebelumnya"
              >
                &lt;
              </button>
              <span className="full-calendar-month-text">
                {currentMonthYearText}
              </span>
              <button
                className="cal-nav-btn"
                onClick={handleNextMonth}
                title="Bulan Selanjutnya"
              >
                &gt;
              </button>
            </div>
          </div>
        </div>

        <div className="full-calendar-grid">
          <div className="full-cal-days-header">
            <span>Senin</span>
            <span>Selasa</span>
            <span>Rabu</span>
            <span>Kamis</span>
            <span>Jumat</span>
            <span>Sabtu</span>
            <span className="sunday">Minggu</span>
          </div>

          <div className="full-cal-dates-grid">
            {Array.from({ length: firstDayWeekIndex }).map((_, padIdx) => (
              <div
                key={`empty-${padIdx}`}
                className="full-cal-date-cell empty-pad-cell"
              />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const thisDate = new Date(year, month, dayNum);
              const dayOfWeek = thisDate.getDay();
              const isSunday = dayOfWeek === 0;
              const thisKey = formatDateKey(thisDate);

              const isSelected = selectedDateKey === thisKey;
              const hasClassOnThisDate = scheduleList.some(
                (s) => s.date === thisKey,
              );
              const calDropKey = `cal:${thisKey}`;
              const isCalDragOver = dragOverScheduleKey === calDropKey;

              return (
                <div
                  key={dayNum}
                  className={`full-cal-date-cell ${isSunday ? "sunday" : ""} ${isSelected ? "selected" : ""} ${
                    isCalDragOver ? "is-drag-over" : ""
                  }`}
                  onClick={() => handleSelectDay(dayNum)}
                  onDragOver={(e) => handleScheduleZoneDragOver(e, calDropKey)}
                  onDragLeave={(e) => handleScheduleZoneDragLeave(e, calDropKey)}
                  onDrop={(e) =>
                    handleDropScheduleOnDate(e, thisKey, INDO_DAY_NAMES[dayOfWeek])
                  }
                  title={`Jadwal ${dayNum} ${currentMonthYearText}`}
                >
                  <span className="full-cal-date-number">{dayNum}</span>
                  {hasClassOnThisDate && (
                    <span className="full-cal-event-dot" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. 6 KARTU HARIAN MINGGU TERPILIH */}
      <div className="schedule-cards-grid">
        {currentWeekDays.map((dayData, idx) => {
          const isSelectedDayCard = selectedDateKey === dayData.dateKey;
          const dayDropKey = `day:${dayData.dateKey}`;
          const isDayDragOver = dragOverScheduleKey === dayDropKey;

          return (
            <div
              key={idx}
              className={`clay-card-3d schedule-day-card ${
                isSelectedDayCard ? "active-focus-day" : ""
              } ${isDayDragOver ? "is-drag-over" : ""}`}
              onDragOver={(e) => handleScheduleZoneDragOver(e, dayDropKey)}
              onDragLeave={(e) => handleScheduleZoneDragLeave(e, dayDropKey)}
              onDrop={(e) =>
                handleDropScheduleOnDate(e, dayData.dateKey, dayData.dayName)
              }
            >
              <div className="schedule-day-card-header">
                <div className="day-title-group">
                  <span className="day-badge-dot" />
                  <div>
                    <div className="day-title-top-row">
                      <h4 className="schedule-day-title">{dayData.dayName}</h4>
                      <span className="day-classes-count">
                        {dayData.classes.length} Kegiatan
                      </span>
                    </div>
                    <span className="day-card-date-sub">
                      {dayData.dateDisplay}
                    </span>
                  </div>
                </div>
                <button
                  className="clay-btn-add-schedule"
                  onClick={() =>
                    handleOpenSingleModal(dayData.dayName, dayData.dateKey)
                  }
                  title={`Tambah jadwal hari ${dayData.dayName} (${dayData.dateDisplay})`}
                >
                  + Tambah
                </button>
              </div>

              <div className="schedule-classes-container">
                {dayData.classes.length > 0 ? (
                  dayData.classes.map((c) => {
                    const isLecture = !c.type || c.type === "lecture";
                    const isChecklistOpen = Boolean(expandedChecklist[c.id]);
                    const eqList = getItemEquipments(c);
                    const readyEqCount = eqList.filter((eq) => eq.checked).length;

                    // Attendance state for lecture
                    const currentAtt =
                      c.attendanceStatus ||
                      (Number(c.hadir) > 0
                        ? "hadir"
                        : Number(c.izin) > 0
                          ? "izin"
                          : Number(c.alpha) > 0
                            ? "alpha"
                            : null);

                    const summary = isLecture
                      ? getCourseAttendanceSummary(c.course, c.minAttendance || 75)
                      : null;

                    return (
                      <div
                        key={c.id}
                        draggable
                        onDragStart={(e) =>
                          handleScheduleDragStart(e, c, dayData.dateKey)
                        }
                        onDragEnd={handleScheduleDragEnd}
                        className={`clay-schedule-item ${
                          draggingScheduleId === c.id ? "is-dragging" : ""
                        }`}
                        title="Seret ke kartu hari lain atau tanggal kalender di atas untuk memindahkan jadwal"
                      >
                        <div className="sched-item-top-row">
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                            <span
                              className={`sched-type-pill ${isLecture ? "lecture" : "general"}`}
                            >
                              {isLecture ? "🎓 Matkul" : "📌 Kegiatan"}
                            </span>
                            <span className="clay-sched-badge-time">
                              ⏰ {c.time}
                            </span>
                          </div>

                          <div style={{ display: "flex", gap: "5px" }}>
                            <button
                              className="hub-btn-icon-edit"
                              onClick={() => handleOpenEditModal(c)}
                              title="Edit jadwal lengkap"
                            >
                              ✏️
                            </button>
                            <button
                              className="hub-btn-icon-copy"
                              onClick={() => handleOpenCopyModal(c)}
                              title="Salin jadwal ini"
                            >
                              📋
                            </button>
                            <button
                              className="hub-btn-icon-danger"
                              onClick={() => handleDeleteScheduleItem(c.id)}
                              title="Hapus jadwal ini"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>

                        <h5 className="clay-sched-course">{c.course}</h5>
                        <div className="clay-sched-meta-row">
                          <span className="sched-meta-pill">
                            📍 {c.room || (isLecture ? "Ruang Kelas" : "Lokasi Kegiatan")}
                          </span>
                          <span className="sched-meta-pill">
                            {isLecture ? "👨‍🏫" : "👤"}{" "}
                            {c.lecturer || (isLecture ? "Dosen Pengampu" : "Penanggung Jawab")}
                          </span>
                        </div>

                        {/* CASE A: MATA KULIAH / PRAKTIKUM (PRESENSI & BUFFER SYARAT KEHADIRAN) */}
                        {isLecture && summary && (
                          <div className="attendance-tracker-box">
                            <div className="attendance-header-row">
                              <span className="att-box-title">Presensi Sesi Ini</span>
                              <span className={`att-status-badge ${summary.statusClass}`}>
                                {summary.statusLabel}
                              </span>
                            </div>

                            {/* Mutually Exclusive Segmented Toggle Buttons */}
                            <div className="attendance-segmented-toggle">
                              <button
                                type="button"
                                className={`att-segment-btn hadir ${currentAtt === "hadir" ? "active" : ""}`}
                                onClick={() => handleSetSessionAttendance(c.id, "hadir")}
                                title="Pilih Hadir (Maksimal 1 kali)"
                              >
                                {currentAtt === "hadir" ? "✅ Hadir" : "Hadir"}
                              </button>
                              <button
                                type="button"
                                className={`att-segment-btn izin ${currentAtt === "izin" ? "active" : ""}`}
                                onClick={() => handleSetSessionAttendance(c.id, "izin")}
                                title="Pilih Izin/Sakit"
                              >
                                {currentAtt === "izin" ? "🟡 Izin" : "Izin"}
                              </button>
                              <button
                                type="button"
                                className={`att-segment-btn alpha ${currentAtt === "alpha" ? "active" : ""}`}
                                onClick={() => handleSetSessionAttendance(c.id, "alpha")}
                                title="Pilih Alpha"
                              >
                                {currentAtt === "alpha" ? "🔴 Alpha" : "Alpha"}
                              </button>
                            </div>

                            <div className="attendance-footer-buffer">
                              <span className="att-buffer-hint">
                                🛡️ {summary.hint} ({summary.hadirCount}/{summary.totalRecorded} Sesi Hadir)
                              </span>
                              {currentAtt && (
                                <button
                                  type="button"
                                  className="att-btn-reset"
                                  onClick={() => handleSetSessionAttendance(c.id, currentAtt)}
                                  title="Batalkan presensi sesi ini"
                                >
                                  Batalkan
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* CASE B: KEGIATAN KESEHARIAN / UMUM (VOLUNTEER, GYM, DLL) */}
                        {!isLecture && (
                          <div className="general-activity-status-box">
                            <div className="gen-act-info">
                              <span className="gen-act-tag">Status Aktivitas</span>
                              <span
                                className={`gen-status-pill ${c.isCompleted ? "completed" : "pending"}`}
                              >
                                {c.isCompleted ? "✅ Selesai" : "⏳ Terjadwal"}
                              </span>
                            </div>
                            <button
                              type="button"
                              className={`general-complete-btn ${c.isCompleted ? "completed" : ""}`}
                              onClick={() => handleToggleActivityCompletion(c.id, c.isCompleted)}
                            >
                              {c.isCompleted ? "✓ Selesai Dilakukan" : "Tandai Selesai"}
                            </button>
                          </div>
                        )}

                        {/* DYNAMIC CHECKLIST PERLENGKAPAN KEGIATAN */}
                        <div className="preflight-checklist-box">
                          <button
                            type="button"
                            className="preflight-toggle-btn"
                            onClick={() => toggleExpandChecklist(c.id)}
                          >
                            <span className="preflight-icon">🎒</span>
                            <span className="preflight-toggle-text">
                              Perlengkapan Kegiatan
                            </span>
                            <span
                              className={`preflight-count-pill ${readyEqCount === eqList.length && eqList.length > 0 ? "ready-all" : ""}`}
                            >
                              {readyEqCount}/{eqList.length} Siap
                            </span>
                            <span className="preflight-arrow">
                              {isChecklistOpen ? "▲" : "▼"}
                            </span>
                          </button>

                          {isChecklistOpen && (
                            <div className="preflight-items-list">
                              {eqList.length > 0 ? (
                                eqList.map((eq) => (
                                  <div
                                    key={eq.id}
                                    className="preflight-item-row-dynamic"
                                  >
                                    <label className="preflight-item-row-left">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(eq.checked)}
                                        onChange={() =>
                                          handleToggleEquipment(c.id, eq.id)
                                        }
                                        className="clay-checkbox"
                                      />
                                      <span
                                        className={`preflight-item-label ${eq.checked ? "checked" : ""}`}
                                      >
                                        {eq.label}
                                      </span>
                                    </label>
                                    <button
                                      type="button"
                                      className="preflight-item-del-btn"
                                      onClick={() =>
                                        handleDeleteEquipment(c.id, eq.id)
                                      }
                                      title="Hapus perlengkapan ini"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ))
                              ) : (
                                <span className="preflight-no-items">
                                  Belum ada perlengkapan yang dicatat.
                                </span>
                              )}

                              {/* Quick Add Inline */}
                              <div className="preflight-quick-add-row">
                                <input
                                  type="text"
                                  draggable
                                  onDragStart={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  className="preflight-quick-add-input"
                                  placeholder="+ Tambah perlengkapan..."
                                  value={inlineEquipInput[c.id] || ""}
                                  onChange={(e) =>
                                    setInlineEquipInput((prev) => ({
                                      ...prev,
                                      [c.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleAddInlineEquipment(c.id);
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  className="preflight-quick-add-btn"
                                  onClick={() => handleAddInlineEquipment(c.id)}
                                  title="Tambah perlengkapan"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="schedule-empty-state">
                    <span className="empty-sched-icon">
                      {isDayDragOver ? "📥" : "✨"}
                    </span>
                    <p className="empty-sched-text">
                      {isDayDragOver
                        ? `Lepas untuk pindah ke hari ${dayData.dayName}`
                        : "Tidak ada jadwal di hari ini."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. MODAL TAMBAH JADWAL TUNGGAL */}
      {isSingleModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsSingleModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">🗓️</span>
                <div>
                  <h3 className="clay-card-title">Tambah Jadwal Baru</h3>
                  <p className="clay-card-subtitle">
                    Untuk{" "}
                    <strong>
                      {formatIndoDate(singleTargetDateKey, singleTargetDayName)}
                    </strong>
                  </p>
                </div>
              </div>
              <button
                className="clay-modal-close-btn"
                onClick={() => setIsSingleModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form
              className="clay-modal-form"
              onSubmit={handleSaveSingleSchedule}
            >
              {/* SWITCHER TIPE KEGIATAN */}
              <div className="clay-form-group">
                <label className="clay-form-label">Tipe Kegiatan</label>
                <div className="schedule-tabs-group">
                  <button
                    type="button"
                    className={`schedule-tab-btn ${courseType === "lecture" ? "active" : ""}`}
                    onClick={() => {
                      setCourseType("lecture");
                      if (formEquipments.length === 0)
                        setFormEquipments(getDefaultEquipments("lecture"));
                    }}
                  >
                    🎓 Mata Kuliah / Praktikum
                  </button>
                  <button
                    type="button"
                    className={`schedule-tab-btn ${courseType === "general" ? "active" : ""}`}
                    onClick={() => {
                      setCourseType("general");
                      setSelectedTemplateId("");
                    }}
                  >
                    📌 Kegiatan Keseharian / Umum
                  </button>
                </div>
              </div>

              {/* TEMPLATE PICKER UNTUK MATA KULIAH */}
              {courseType === "lecture" && courseTemplates.length > 0 && (
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    ⚡ Gunakan Template Mata Kuliah (Opsional)
                  </label>
                  <ClaySelect
                    value={selectedTemplateId}
                    onChange={(val) => handleSelectCourseTemplate(val, false)}
                    placeholder="-- Buat Baru / Pilih Template --"
                    options={[
                      { value: "", label: "-- Buat Baru / Pilih Template --" },
                      ...courseTemplates.map((t) => ({
                        value: t.id,
                        label: `${t.name} (${t.room || "Lab/Kelas"} • Min ${t.minAttendance || 75}%)`,
                      })),
                    ]}
                  />
                </div>
              )}

              <div className="clay-form-group">
                <label className="clay-form-label">
                  {courseType === "lecture"
                    ? "Nama Mata Kuliah / Praktikum"
                    : "Nama Kegiatan / Acara"}
                </label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder={
                    courseType === "lecture"
                      ? "Rangkaian Listrik & Lab..."
                      : "Volunteer Donor Darah / Gym..."
                  }
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Jam Masuk / Mulai</label>
                  <input
                    type="time"
                    className="clay-form-input"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Jam Selesai</label>
                  <input
                    type="time"
                    className="clay-form-input"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    {courseType === "lecture"
                      ? "Ruangan / Lab"
                      : "Lokasi / Tempat"}
                  </label>
                  <input
                    type="text"
                    className="clay-form-input"
                    placeholder={
                      courseType === "lecture"
                        ? "Lab Elektro 302"
                        : "Gedung Serbaguna / Online"
                    }
                    value={courseRoom}
                    onChange={(e) => setCourseRoom(e.target.value)}
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    {courseType === "lecture"
                      ? "Dosen Pengampu"
                      : "Penanggung Jawab / Partner"}
                  </label>
                  <input
                    type="text"
                    className="clay-form-input"
                    placeholder={
                      courseType === "lecture"
                        ? "Dr. Ir. Budi Santoso"
                        : "Ketua Panitia / Mandiri"
                    }
                    value={courseLecturer}
                    onChange={(e) => setCourseLecturer(e.target.value)}
                  />
                </div>
              </div>

              {/* TARGET MINIMAL KEHADIRAN (HANYA MATA KULIAH) */}
              {courseType === "lecture" && (
                <div className="clay-form-group">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "4px",
                    }}
                  >
                    <label className="clay-form-label" style={{ margin: 0 }}>
                      Syarat Minimal Kehadiran (%)
                    </label>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: "800",
                        color: "#7c3aed",
                      }}
                    >
                      {minAttendance}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    step="5"
                    value={minAttendance}
                    onChange={(e) => setMinAttendance(Number(e.target.value))}
                    style={{ width: "100%", accentColor: "#7c3aed" }}
                  />
                </div>
              )}

              {/* PERLENGKAPAN KEGIATAN */}
              <div className="clay-form-group">
                <label className="clay-form-label">
                  🎒 Perlengkapan yang Harus Dibawa
                </label>
                <div className="modal-equip-tags-container">
                  {formEquipments.map((eq, idx) => (
                    <span key={eq.id || idx} className="modal-equip-tag">
                      {eq.label}
                      <button
                        type="button"
                        className="modal-equip-del"
                        onClick={() =>
                          setFormEquipments(
                            formEquipments.filter((_, i) => i !== idx),
                          )
                        }
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                  {formEquipments.length === 0 && (
                    <span
                      style={{
                        fontSize: "11px",
                        color: "#94a3b8",
                        fontStyle: "italic",
                      }}
                    >
                      Belum ada perlengkapan khusus.
                    </span>
                  )}
                </div>
                <div className="modal-equip-input-row">
                  <input
                    type="text"
                    className="clay-form-input modal-equip-input"
                    placeholder="+ Tambah nama perlengkapan..."
                    value={newEquipInput}
                    onChange={(e) => setNewEquipInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (newEquipInput.trim()) {
                          setFormEquipments([
                            ...formEquipments,
                            {
                              id: `eq_${Date.now()}`,
                              label: newEquipInput.trim(),
                              checked: false,
                            },
                          ]);
                          setNewEquipInput("");
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="clay-btn-secondary modal-equip-add-btn"
                    onClick={() => {
                      if (newEquipInput.trim()) {
                        setFormEquipments([
                          ...formEquipments,
                          {
                            id: `eq_${Date.now()}`,
                            label: newEquipInput.trim(),
                            checked: false,
                          },
                        ]);
                        setNewEquipInput("");
                      }
                    }}
                  >
                    + Tambah
                  </button>
                </div>
              </div>

              {/* CHECKBOX SIMPAN SEBAGAI TEMPLATE */}
              {courseType === "lecture" && (
                <label
                  className="preflight-item-row"
                  style={{ marginTop: "4px" }}
                >
                  <input
                    type="checkbox"
                    checked={saveAsTemplate}
                    onChange={(e) => setSaveAsTemplate(e.target.checked)}
                    className="clay-checkbox"
                  />
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: "600",
                      color: "#554160",
                    }}
                  >
                    💾 Simpan ke Katalog Template Mata Kuliah
                  </span>
                </label>
              )}

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsSingleModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Simpan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL TAMBAH JADWAL RUTIN / MASSAL */}
      {isRoutineModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsRoutineModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">⚡</span>
                <div>
                  <h3 className="clay-card-title">
                    Tambah Jadwal Rutin & Massal
                  </h3>
                </div>
              </div>
              <button
                className="clay-modal-close-btn"
                onClick={() => setIsRoutineModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form
              className="clay-modal-form"
              onSubmit={handleSaveRoutineSchedule}
            >
              {/* SWITCHER TIPE KEGIATAN */}
              <div className="clay-form-group">
                <label className="clay-form-label">Tipe Kegiatan</label>
                <div className="schedule-tabs-group">
                  <button
                    type="button"
                    className={`schedule-tab-btn ${courseType === "lecture" ? "active" : ""}`}
                    onClick={() => {
                      setCourseType("lecture");
                      if (formEquipments.length === 0)
                        setFormEquipments(getDefaultEquipments("lecture"));
                    }}
                  >
                    🎓 Mata Kuliah / Praktikum
                  </button>
                  <button
                    type="button"
                    className={`schedule-tab-btn ${courseType === "general" ? "active" : ""}`}
                    onClick={() => {
                      setCourseType("general");
                      setSelectedTemplateId("");
                    }}
                  >
                    📌 Kegiatan Keseharian / Umum
                  </button>
                </div>
              </div>

              {/* TEMPLATE PICKER UNTUK MATA KULIAH */}
              {courseType === "lecture" && courseTemplates.length > 0 && (
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    ⚡ Gunakan Template Mata Kuliah (Opsional)
                  </label>
                  <ClaySelect
                    value={selectedTemplateId}
                    onChange={(val) => handleSelectCourseTemplate(val, false)}
                    placeholder="-- Buat Baru / Pilih Template --"
                    options={[
                      { value: "", label: "-- Buat Baru / Pilih Template --" },
                      ...courseTemplates.map((t) => ({
                        value: t.id,
                        label: `${t.name} (${t.room || "Lab/Kelas"} • Min ${t.minAttendance || 75}%)`,
                      })),
                    ]}
                  />
                </div>
              )}

              <div className="clay-form-group">
                <label className="clay-form-label">
                  {courseType === "lecture"
                    ? "Nama Mata Kuliah / Praktikum"
                    : "Nama Kegiatan / Acara"}
                </label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder={
                    courseType === "lecture"
                      ? "Praktikum Fisika Dasar..."
                      : "Kegiatan Volunteer / Organisasi..."
                  }
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Jam Masuk / Mulai</label>
                  <input
                    type="time"
                    className="clay-form-input"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Jam Selesai</label>
                  <input
                    type="time"
                    className="clay-form-input"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    {courseType === "lecture"
                      ? "Ruangan / Lab"
                      : "Lokasi / Tempat"}
                  </label>
                  <input
                    type="text"
                    className="clay-form-input"
                    placeholder={
                      courseType === "lecture" ? "Lab Fisika" : "Gedung PKM / Lapangan"
                    }
                    value={courseRoom}
                    onChange={(e) => setCourseRoom(e.target.value)}
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    {courseType === "lecture"
                      ? "Dosen Pengampu"
                      : "Penanggung Jawab / Partner"}
                  </label>
                  <input
                    type="text"
                    className="clay-form-input"
                    placeholder={
                      courseType === "lecture"
                        ? "Drs. Wahyudi"
                        : "Ketua BEM / Mandiri"
                    }
                    value={courseLecturer}
                    onChange={(e) => setCourseLecturer(e.target.value)}
                  />
                </div>
              </div>

              {/* TARGET MINIMAL KEHADIRAN (HANYA MATA KULIAH) */}
              {courseType === "lecture" && (
                <div className="clay-form-group">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "4px",
                    }}
                  >
                    <label className="clay-form-label" style={{ margin: 0 }}>
                      Syarat Minimal Kehadiran (%)
                    </label>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: "800",
                        color: "#7c3aed",
                      }}
                    >
                      {minAttendance}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    step="5"
                    value={minAttendance}
                    onChange={(e) => setMinAttendance(Number(e.target.value))}
                    style={{ width: "100%", accentColor: "#7c3aed" }}
                  />
                </div>
              )}

              {/* PERLENGKAPAN KEGIATAN */}
              <div className="clay-form-group">
                <label className="clay-form-label">
                  🎒 Perlengkapan yang Harus Dibawa
                </label>
                <div className="modal-equip-tags-container">
                  {formEquipments.map((eq, idx) => (
                    <span key={eq.id || idx} className="modal-equip-tag">
                      {eq.label}
                      <button
                        type="button"
                        className="modal-equip-del"
                        onClick={() =>
                          setFormEquipments(
                            formEquipments.filter((_, i) => i !== idx),
                          )
                        }
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                  {formEquipments.length === 0 && (
                    <span
                      style={{
                        fontSize: "11px",
                        color: "#94a3b8",
                        fontStyle: "italic",
                      }}
                    >
                      Belum ada perlengkapan khusus.
                    </span>
                  )}
                </div>
                <div className="modal-equip-input-row">
                  <input
                    type="text"
                    className="clay-form-input modal-equip-input"
                    placeholder="+ Tambah nama perlengkapan..."
                    value={newEquipInput}
                    onChange={(e) => setNewEquipInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (newEquipInput.trim()) {
                          setFormEquipments([
                            ...formEquipments,
                            {
                              id: `eq_${Date.now()}`,
                              label: newEquipInput.trim(),
                              checked: false,
                            },
                          ]);
                          setNewEquipInput("");
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="clay-btn-secondary modal-equip-add-btn"
                    onClick={() => {
                      if (newEquipInput.trim()) {
                        setFormEquipments([
                          ...formEquipments,
                          {
                            id: `eq_${Date.now()}`,
                            label: newEquipInput.trim(),
                            checked: false,
                          },
                        ]);
                        setNewEquipInput("");
                      }
                    }}
                  >
                    + Tambah
                  </button>
                </div>
              </div>

              {/* CHECKBOX SIMPAN SEBAGAI TEMPLATE */}
              {courseType === "lecture" && (
                <label
                  className="preflight-item-row"
                  style={{ marginTop: "4px" }}
                >
                  <input
                    type="checkbox"
                    checked={saveAsTemplate}
                    onChange={(e) => setSaveAsTemplate(e.target.checked)}
                    className="clay-checkbox"
                  />
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: "600",
                      color: "#554160",
                    }}
                  >
                    💾 Simpan ke Katalog Template Mata Kuliah
                  </span>
                </label>
              )}

              {/* TAB METODE TANGGAL */}
              <div className="clay-form-group">
                <label className="clay-form-label">
                  Pilihan Metode Pengisian Tanggal
                </label>
                <div className="schedule-tabs-group">
                  <button
                    type="button"
                    className={`schedule-tab-btn ${routineMode === "range" ? "active" : ""}`}
                    onClick={() => setRoutineMode("range")}
                  >
                    Rentang (Tgl 1-5)
                  </button>
                  <button
                    type="button"
                    className={`schedule-tab-btn ${routineMode === "day_pattern" ? "active" : ""}`}
                    onClick={() => setRoutineMode("day_pattern")}
                  >
                    Hari Tertentu
                  </button>
                  <button
                    type="button"
                    className={`schedule-tab-btn ${routineMode === "custom_dates" ? "active" : ""}`}
                    onClick={() => setRoutineMode("custom_dates")}
                  >
                    Pilih Tgl Bebas
                  </button>
                </div>
              </div>

              {/* 1. Mode Rentang */}
              {routineMode === "range" && (
                <div className="clay-form-row-2">
                  <div className="clay-form-group">
                    <label className="clay-form-label">Dari Tanggal</label>
                    <input
                      type="date"
                      className="clay-form-input"
                      value={routineStartDate}
                      onChange={(e) => setRoutineStartDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="clay-form-group">
                    <label className="clay-form-label">Sampai Tanggal</label>
                    <input
                      type="date"
                      className="clay-form-input"
                      value={routineEndDate}
                      onChange={(e) => setRoutineEndDate(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              {/* 2. Mode Pola Hari Tertentu */}
              {routineMode === "day_pattern" && (
                <>
                  <div className="clay-form-row-2">
                    <div className="clay-form-group">
                      <label className="clay-form-label">Mulai</label>
                      <input
                        type="date"
                        className="clay-form-input"
                        value={routineStartDate}
                        onChange={(e) => setRoutineStartDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="clay-form-group">
                      <label className="clay-form-label">Selesai</label>
                      <input
                        type="date"
                        className="clay-form-input"
                        value={routineEndDate}
                        onChange={(e) => setRoutineEndDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="clay-form-group">
                    <label className="clay-form-label">
                      Pilih Hari yang Diisi
                    </label>
                    <div className="pill-checkbox-group">
                      {SCHEDULE_WEEK_DAYS.map((dName) => (
                        <button
                          key={dName}
                          type="button"
                          className={`pill-chip-btn ${selectedPatternDays.includes(dName) ? "active" : ""}`}
                          onClick={() =>
                            togglePatternDay(
                              dName,
                              selectedPatternDays,
                              setSelectedPatternDays,
                            )
                          }
                        >
                          {dName}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* 3. Mode Tanggal Bebas di Bulan Ini */}
              {routineMode === "custom_dates" && (
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    Pilih Tanggal yang Ingin Diisi ({currentMonthYearText})
                  </label>
                  <div className="date-numbers-chip-grid">
                    {Array.from({ length: daysInMonth }).map((_, dIdx) => {
                      const dNum = dIdx + 1;
                      const isChecked = customSelectedDates.includes(dNum);
                      return (
                        <button
                          key={dNum}
                          type="button"
                          className={`date-chip-btn ${isChecked ? "active" : ""}`}
                          onClick={() =>
                            toggleCustomDate(
                              dNum,
                              customSelectedDates,
                              setCustomSelectedDates,
                            )
                          }
                        >
                          {dNum}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsRoutineModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Terapkan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL SALIN / GANDAKAN JADWAL */}
      {isCopyModalOpen && itemToCopy && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsCopyModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">📋</span>
                <div>
                  <h3 className="clay-card-title">Salin Jadwal Kuliah</h3>
                  <p className="clay-card-subtitle">
                    Gandakan mata kuliah <strong>"{itemToCopy.course}"</strong>{" "}
                    ({itemToCopy.time})
                  </p>
                </div>
              </div>
              <button
                className="clay-modal-close-btn"
                onClick={() => setIsCopyModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveCopySchedule}>
              <div className="clay-form-group">
                <label className="clay-form-label">
                  Tujuan Salin / Duplikasi
                </label>
                <div className="schedule-tabs-group">
                  <button
                    type="button"
                    className={`schedule-tab-btn ${copyMode === "range" ? "active" : ""}`}
                    onClick={() => setCopyMode("range")}
                  >
                    Rentang (Tgl 1-5)
                  </button>
                  <button
                    type="button"
                    className={`schedule-tab-btn ${copyMode === "day_pattern" ? "active" : ""}`}
                    onClick={() => setCopyMode("day_pattern")}
                  >
                    Hari Tertentu
                  </button>
                  <button
                    type="button"
                    className={`schedule-tab-btn ${copyMode === "custom_dates" ? "active" : ""}`}
                    onClick={() => setCopyMode("custom_dates")}
                  >
                    Pilih Tgl Bebas
                  </button>
                </div>
              </div>

              {/* Mode Rentang */}
              {copyMode === "range" && (
                <div className="clay-form-row-2">
                  <div className="clay-form-group">
                    <label className="clay-form-label">Dari Tanggal</label>
                    <input
                      type="date"
                      className="clay-form-input"
                      value={copyStartDate}
                      onChange={(e) => setCopyStartDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="clay-form-group">
                    <label className="clay-form-label">Sampai Tanggal</label>
                    <input
                      type="date"
                      className="clay-form-input"
                      value={copyEndDate}
                      onChange={(e) => setCopyEndDate(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              {/* Mode Pola Hari */}
              {copyMode === "day_pattern" && (
                <>
                  <div className="clay-form-row-2">
                    <div className="clay-form-group">
                      <label className="clay-form-label">Mulai</label>
                      <input
                        type="date"
                        className="clay-form-input"
                        value={copyStartDate}
                        onChange={(e) => setCopyStartDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="clay-form-group">
                      <label className="clay-form-label">Selesai</label>
                      <input
                        type="date"
                        className="clay-form-input"
                        value={copyEndDate}
                        onChange={(e) => setCopyEndDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="clay-form-group">
                    <label className="clay-form-label">
                      Pilih Hari untuk Di-paste
                    </label>
                    <div className="pill-checkbox-group">
                      {SCHEDULE_WEEK_DAYS.map((dName) => (
                        <button
                          key={dName}
                          type="button"
                          className={`pill-chip-btn ${copyPatternDays.includes(dName) ? "active" : ""}`}
                          onClick={() =>
                            togglePatternDay(
                              dName,
                              copyPatternDays,
                              setCopyPatternDays,
                            )
                          }
                        >
                          {dName}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Mode Tanggal Bebas */}
              {copyMode === "custom_dates" && (
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    Pilih Tanggal Tujuan Paste ({currentMonthYearText})
                  </label>
                  <div className="date-numbers-chip-grid">
                    {Array.from({ length: daysInMonth }).map((_, dIdx) => {
                      const dNum = dIdx + 1;
                      const isChecked = copyCustomDates.includes(dNum);
                      return (
                        <button
                          key={dNum}
                          type="button"
                          className={`date-chip-btn ${isChecked ? "active" : ""}`}
                          onClick={() =>
                            toggleCustomDate(
                              dNum,
                              copyCustomDates,
                              setCopyCustomDates,
                            )
                          }
                        >
                          {dNum}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsCopyModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Tempel & Salin Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. MODAL EDIT JADWAL LENGKAP (ALL DATA CAN BE EDITED) */}
      {isEditModalOpen && editingItem && (
        <div
          className="clay-modal-overlay"
          onClick={() => {
            setIsEditModalOpen(false);
            setEditingItem(null);
          }}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">✏️</span>
                <div>
                  <h3 className="clay-card-title">Edit Jadwal & Kegiatan</h3>
                  <p className="clay-card-subtitle">
                    Perbarui seluruh data jadwal, ruangan, dosen, hingga
                    perlengkapan
                  </p>
                </div>
              </div>
              <button
                className="clay-modal-close-btn"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingItem(null);
                }}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveEditSchedule}>
              {/* TIPE KEGIATAN */}
              <div className="clay-form-group">
                <label className="clay-form-label">Tipe Kegiatan</label>
                <div className="schedule-tabs-group">
                  <button
                    type="button"
                    className={`schedule-tab-btn ${editCourseType === "lecture" ? "active" : ""}`}
                    onClick={() => setEditCourseType("lecture")}
                  >
                    🎓 Mata Kuliah / Praktikum
                  </button>
                  <button
                    type="button"
                    className={`schedule-tab-btn ${editCourseType === "general" ? "active" : ""}`}
                    onClick={() => setEditCourseType("general")}
                  >
                    📌 Kegiatan Keseharian / Umum
                  </button>
                </div>
              </div>

              {/* OPSIONAL TEMPLATE SELECTOR */}
              {editCourseType === "lecture" && courseTemplates.length > 0 && (
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    ⚡ Terapkan Dari Template Mata Kuliah
                  </label>
                  <ClaySelect
                    value=""
                    onChange={(val) => {
                      if (val) {
                        handleSelectCourseTemplate(val, true);
                      }
                    }}
                    placeholder="-- Pilih Template untuk Mengganti Data --"
                    options={[
                      { value: "", label: "-- Pilih Template untuk Mengganti Data --" },
                      ...courseTemplates.map((t) => ({
                        value: t.id,
                        label: `${t.name} (${t.room || "Ruang"} • Min ${t.minAttendance || 75}%)`,
                      })),
                    ]}
                  />
                </div>
              )}

              <div className="clay-form-group">
                <label className="clay-form-label">
                  {editCourseType === "lecture"
                    ? "Nama Mata Kuliah / Praktikum"
                    : "Nama Kegiatan / Agenda"}
                </label>
                <input
                  type="text"
                  className="clay-form-input"
                  value={editCourseName}
                  onChange={(e) => setEditCourseName(e.target.value)}
                  required
                />
              </div>

              {/* TANGGAL KEGIATAN (BISA DIPINDAHKAN JADWALNYA) */}
              <div className="clay-form-group">
                <label className="clay-form-label">Tanggal Pelaksanaan</label>
                <input
                  type="date"
                  className="clay-form-input"
                  value={editDateKey}
                  onChange={(e) => setEditDateKey(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Jam Mulai</label>
                  <input
                    type="time"
                    className="clay-form-input"
                    value={editStartTime}
                    onChange={(e) => setEditStartTime(e.target.value)}
                    required
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Jam Selesai</label>
                  <input
                    type="time"
                    className="clay-form-input"
                    value={editEndTime}
                    onChange={(e) => setEditEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    {editCourseType === "lecture"
                      ? "Ruangan / Lab"
                      : "Lokasi / Tempat"}
                  </label>
                  <input
                    type="text"
                    className="clay-form-input"
                    value={editCourseRoom}
                    onChange={(e) => setEditCourseRoom(e.target.value)}
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">
                    {editCourseType === "lecture"
                      ? "Dosen Pengampu"
                      : "Penanggung Jawab / Partner"}
                  </label>
                  <input
                    type="text"
                    className="clay-form-input"
                    value={editCourseLecturer}
                    onChange={(e) => setEditCourseLecturer(e.target.value)}
                  />
                </div>
              </div>

              {/* SYARAT MINIMAL KEHADIRAN (HANYA MATA KULIAH) */}
              {editCourseType === "lecture" && (
                <div className="clay-form-group">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "4px",
                    }}
                  >
                    <label className="clay-form-label" style={{ margin: 0 }}>
                      Syarat Minimal Kehadiran (%)
                    </label>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: "800",
                        color: "#7c3aed",
                      }}
                    >
                      {editMinAttendance}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    step="5"
                    value={editMinAttendance}
                    onChange={(e) =>
                      setEditMinAttendance(Number(e.target.value))
                    }
                    style={{ width: "100%", accentColor: "#7c3aed" }}
                  />
                </div>
              )}

              {/* DAFTAR PERLENGKAPAN KEGIATAN */}
              <div className="clay-form-group">
                <label className="clay-form-label">
                  🎒 Perlengkapan yang Harus Dibawa
                </label>
                <div className="modal-equip-tags-container">
                  {editEquipments.map((eq, idx) => (
                    <span key={eq.id || idx} className="modal-equip-tag">
                      {eq.label}
                      <button
                        type="button"
                        className="modal-equip-del"
                        onClick={() =>
                          setEditEquipments(
                            editEquipments.filter((_, i) => i !== idx),
                          )
                        }
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                  {editEquipments.length === 0 && (
                    <span
                      style={{
                        fontSize: "11px",
                        color: "#94a3b8",
                        fontStyle: "italic",
                      }}
                    >
                      Belum ada perlengkapan yang dicatat.
                    </span>
                  )}
                </div>

                <div className="modal-equip-input-row">
                  <input
                    type="text"
                    className="clay-form-input modal-equip-input"
                    placeholder="+ Tambah nama perlengkapan..."
                    value={editNewEquipInput}
                    onChange={(e) => setEditNewEquipInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (editNewEquipInput.trim()) {
                          setEditEquipments([
                            ...editEquipments,
                            {
                              id: `eq_${Date.now()}`,
                              label: editNewEquipInput.trim(),
                              checked: false,
                            },
                          ]);
                          setEditNewEquipInput("");
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="clay-btn-secondary modal-equip-add-btn"
                    onClick={() => {
                      if (editNewEquipInput.trim()) {
                        setEditEquipments([
                          ...editEquipments,
                          {
                            id: `eq_${Date.now()}`,
                            label: editNewEquipInput.trim(),
                            checked: false,
                          },
                        ]);
                        setEditNewEquipInput("");
                      }
                    }}
                  >
                    + Tambah
                  </button>
                </div>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingItem(null);
                  }}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. MODAL KATALOG TEMPLATE MATA KULIAH */}
      {isTemplateModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsTemplateModalOpen(false)}
        >
          <div
            className="clay-modal-card template-manager-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">🎓</span>
                <div>
                  <h3 className="clay-card-title">Katalog Template Mata Kuliah</h3>
                </div>
              </div>
              <button
                className="clay-modal-close-btn"
                onClick={() => setIsTemplateModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="template-manager-body">
              {/* SECTION A: FORM TAMBAH TEMPLATE BARU */}
              <div className="template-add-form-card">
                <h4 className="template-section-subhead">
                  ➕ Buat Template Mata Kuliah Baru
                </h4>
                <form
                  className="clay-modal-form"
                  onSubmit={handleSaveNewCourseTemplate}
                >
                  <div className="clay-form-group">
                    <label className="clay-form-label">
                      Nama Mata Kuliah / Praktikum
                    </label>
                    <input
                      type="text"
                      className="clay-form-input"
                      placeholder="Teknik Digital & Lab..."
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="clay-form-row-2">
                    <div className="clay-form-group">
                      <label className="clay-form-label">Ruangan Standar</label>
                      <input
                        type="text"
                        className="clay-form-input"
                        placeholder="Lab Komputer 3"
                        value={tplRoom}
                        onChange={(e) => setTplRoom(e.target.value)}
                      />
                    </div>
                    <div className="clay-form-group">
                      <label className="clay-form-label">Dosen Pengampu</label>
                      <input
                        type="text"
                        className="clay-form-input"
                        placeholder="Ir. H. Gunawan, M.Sc"
                        value={tplLecturer}
                        onChange={(e) => setTplLecturer(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="clay-form-row-2">
                    <div className="clay-form-group">
                      <label className="clay-form-label">Jam Masuk Standar</label>
                      <input
                        type="time"
                        className="clay-form-input"
                        value={tplStartTime}
                        onChange={(e) => setTplStartTime(e.target.value)}
                        required
                      />
                    </div>
                    <div className="clay-form-group">
                      <label className="clay-form-label">Jam Selesai</label>
                      <input
                        type="time"
                        className="clay-form-input"
                        value={tplEndTime}
                        onChange={(e) => setTplEndTime(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="clay-form-group">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <label className="clay-form-label">
                        Syarat Minimal Kehadiran UAS
                      </label>
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: "800",
                          color: "#7c3aed",
                        }}
                      >
                        {tplMinAttendance}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="50"
                      max="100"
                      step="5"
                      value={tplMinAttendance}
                      onChange={(e) =>
                        setTplMinAttendance(Number(e.target.value))
                      }
                      style={{ width: "100%", accentColor: "#7c3aed" }}
                    />
                  </div>

                  {/* DEFAULT PERLENGKAPAN UNTUK TEMPLATE */}
                  <div className="clay-form-group">
                    <label className="clay-form-label">
                      🎒 Perlengkapan Bawaan Template
                    </label>
                    <div className="modal-equip-tags-container">
                      {tplEquipments.map((eqLabel, idx) => (
                        <span key={idx} className="modal-equip-tag">
                          {eqLabel}
                          <button
                            type="button"
                            className="modal-equip-del"
                            onClick={() =>
                              setTplEquipments(
                                tplEquipments.filter((_, i) => i !== idx),
                              )
                            }
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                      {tplEquipments.length === 0 && (
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#94a3b8",
                            fontStyle: "italic",
                          }}
                        >
                          Belum ada perlengkapan bawaan.
                        </span>
                      )}
                    </div>

                    <div className="modal-equip-input-row">
                      <input
                        type="text"
                        className="clay-form-input modal-equip-input"
                        placeholder="+ Contoh: Modul, Jas Lab, Kalkulator..."
                        value={tplEquipInput}
                        onChange={(e) => setTplEquipInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (tplEquipInput.trim()) {
                              setTplEquipments([
                                ...tplEquipments,
                                tplEquipInput.trim(),
                              ]);
                              setTplEquipInput("");
                            }
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="clay-btn-secondary modal-equip-add-btn"
                        onClick={() => {
                          if (tplEquipInput.trim()) {
                            setTplEquipments([
                              ...tplEquipments,
                              tplEquipInput.trim(),
                            ]);
                            setTplEquipInput("");
                          }
                        }}
                      >
                        + Tambah
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="clay-btn-primary tpl-submit-btn"
                  >
                    <span className="btn-icon">💾</span> Simpan ke Katalog Template
                  </button>
                </form>
              </div>

              {/* SECTION B: DAFTAR TEMPLATE TERSIMPAN */}
              <div className="template-list-section">
                <h4 className="template-section-subhead">
                  📚 Template Tersimpan ({courseTemplates.length})
                </h4>
                <div className="template-cards-list">
                  {courseTemplates.map((t) => (
                    <div key={t.id} className="template-item-card">
                      <div className="tpl-card-header">
                        <div>
                          <h5 className="tpl-card-title">{t.name}</h5>
                          <div className="tpl-card-meta">
                            <span>📍 {t.room || "Ruang Kelas"}</span>
                            <span>•</span>
                            <span>👨‍🏫 {t.lecturer || "Dosen"}</span>
                            <span>•</span>
                            <span>⏰ {t.startTime || "08:00"} - {t.endTime || "10:30"}</span>
                          </div>
                        </div>
                        <span className="tpl-min-badge">
                          Min: {t.minAttendance || 75}%
                        </span>
                      </div>

                      {t.defaultEquipments && t.defaultEquipments.length > 0 && (
                        <div className="tpl-equip-chips-row">
                          <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: "600" }}>
                            🎒 Bawaan:
                          </span>
                          {t.defaultEquipments.map((eq, i) => (
                            <span key={i} className="tpl-equip-chip">
                              {typeof eq === "string" ? eq : eq.label}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="tpl-card-actions">
                        <button
                          type="button"
                          className="tpl-del-btn"
                          onClick={() => handleDeleteCourseTemplate(t.id)}
                          title="Hapus template ini"
                        >
                          🗑️ Hapus Template
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
