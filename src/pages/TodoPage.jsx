import { useState, useEffect, useRef } from "react";
import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { askConfirm } from "../utils/confirmDialog";
import { formatIndoDate } from "../utils/dateFormatter";
import {
  notifySuccess,
  notifyEdit,
  notifyDelete,
  notifyReset,
  notifyError,
} from "../utils/notification";
import ClaySelect from "../components/ClaySelect";
import TodoCalendarView from "../components/TodoCalendarView";
import { parseTodoDeadline } from "../utils/dateUtils";
import { igniteStreakActivity } from "../utils/streakSystem";

// =========================================================================
// HELPER NADA DERING (WEB AUDIO API) & NOTIFIKASI DESKTOP
// =========================================================================
function playTimerChime(mode = "focus") {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;

    // Nada lonceng lembut (Focus = naik merdu, Break = turun santai)
    const notes =
      mode === "focus"
        ? [523.25, 659.25, 783.99, 1046.5] // C5 - E5 - G5 - C6
        : [783.99, 659.25, 523.25, 659.25]; // G5 - E5 - C5 - E5

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);

      // Fade-in dan Fade-out lembut (efek bell chime)
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.35, now + idx * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.6);
    });
  } catch (err) {
    console.error("Gagal memutar audio timer:", err);
  }
}

function sendDesktopNotification(title, body) {
  if (!("Notification" in window)) return;

  if (Notification.permission === "granted") {
    new Notification(title, {
      body,
      silent: true,
    });
  } else if (Notification.permission !== "denied") {
    Notification.requestPermission().then((permission) => {
      if (permission === "granted") {
        new Notification(title, { body, silent: true });
      }
    });
  }
}

export default function TodoPage({
  todos = [],
  setTodos,
  deepWorkMinutes = 0,
  setDeepWorkMinutes,
  viewMode = "kanban",
}) {
  // State Drag & Drop Kanban Prioritas
  const [draggingKanbanTodoId, setDraggingKanbanTodoId] = useState(null);
  const [dragOverPriority, setDragOverPriority] = useState(null);
  const wasKanbanDraggingRef = useRef(false);

  // State Modal Tambah / Edit Tugas
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTodoId, setEditingTodoId] = useState(null);
  const [newTodoTitle, setNewTodoTitle] = useState("");
  const [newTodoDate, setNewTodoDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [newTodoTime, setNewTodoTime] = useState("23:59");
  const [newTodoPriority, setNewTodoPriority] = useState("urgent");
  const [newTodoCategory, setNewTodoCategory] = useState("Belajar UTBK");
  const [newTodoDone, setNewTodoDone] = useState(false);
  const [newTodoNotes, setNewTodoNotes] = useState("");

  const handleAddDeepWork = (mins) => {
    if (setDeepWorkMinutes) {
      setDeepWorkMinutes((prev) => Math.max(0, prev + mins));
    }
  };

  const handleResetDeepWork = async () => {
    const confirmed = await askConfirm({
      title: "Reset Jam Fokus?",
      message: "Catatan durasi jam fokus hari ini akan direset ke 0.",
      confirmText: "Ya, Reset",
      variant: "warning",
    });
    if (confirmed) {
      if (setDeepWorkMinutes) {
        setDeepWorkMinutes(0);
      }
      notifyReset("Catatan jam fokus hari ini telah direset.", "Jam Fokus Direset 🔄");
    }
  };

  // State Timer & Stopwatch
  const [timerMode, setTimerMode] = useState("focus");
  const [durations, setDurations] = useState({
    focus: 25,
    shortBreak: 5,
  });
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  // State Edit Durasi Timer
  const [isEditingDuration, setIsEditingDuration] = useState(false);
  const [inputMinutes, setInputMinutes] = useState(25);

  // State Quick Sticky Notes
  const [notes, setNotes] = useState([]);
  const [newNoteText, setNewNoteText] = useState("");
  const [newNoteColor, setNewNoteColor] = useState("yellow");

  const PRIORITIES = [
    { value: "urgent", label: "Urgent" },
    { value: "medium", label: "Medium" },
    { value: "low", label: "Low" },
  ];
  const CATEGORIES = [
    "Belajar UTBK",
    "Try Out & Soal",
    "Kuliah & Praktikum",
    "Tugas & Laporan",
    "Skill & Portofolio",
    "Organisasi & Event",
    "Rutinitas & Pribadi",
  ];
  const allCategoryOptions = Array.from(
    new Set([...CATEGORIES, ...todos.map((t) => t.category).filter(Boolean)]),
  );

  // 1. IZIN NOTIFIKASI BROWSER SAAT HALAMAN DIBUKA
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  // 2. SINKRONISASI REALTIME TODOS DARI FIRESTORE
  useEffect(() => {
    const todosRef = collection(db, "todos");
    const unsubscribe = onSnapshot(
      todosRef,
      (snapshot) => {
        const dataList = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        dataList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        if (setTodos) {
          setTodos(dataList);
        }
      },
      (error) => {
        console.error("Gagal menyinkronkan data todos:", error);
      },
    );

    return () => unsubscribe();
  }, [setTodos]);

  // 3. SINKRONISASI REALTIME STICKY NOTES DARI FIRESTORE
  useEffect(() => {
    const notesRef = collection(db, "stickyNotes");
    const unsubscribe = onSnapshot(
      notesRef,
      (snapshot) => {
        const notesList = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        notesList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setNotes(notesList);
      },
      (error) => {
        console.error("Gagal menyinkronkan data sticky notes:", error);
      },
    );

    return () => unsubscribe();
  }, []);

  // 4. INTERVAL TIMER & STOPWATCH (DENGAN NADA DERING & NOTIFIKASI SELESAI)
  useEffect(() => {
    let interval = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        if (timerMode === "stopwatch") {
          setStopwatchSeconds((prev) => prev + 1);
        } else {
          setTimeLeft((prev) => {
            if (prev <= 1) {
              setIsTimerRunning(false);

              // Eksekusi Bunyi Dering, Notifikasi Desktop & Nyalakan Streak
              if (timerMode === "focus") {
                const sessionMins = durations.focus || 25;
                if (setDeepWorkMinutes) {
                  setDeepWorkMinutes((prev) => prev + sessionMins);
                }
                igniteStreakActivity({
                  source: "pomodoro",
                  label: `Deep Work Pomodoro (${sessionMins} menit)`,
                });
                playTimerChime("focus");
                sendDesktopNotification(
                  "Sesi Fokus Selesai! 🎉",
                  `Kerja bagus sayang! Kamu bertambah +${sessionMins} menit fokus belajar murni. Istirahat sejenak yaa 🌸`,
                );
              } else if (timerMode === "shortBreak") {
                playTimerChime("break");
                sendDesktopNotification(
                  "Waktu Rehat Selesai! ⚡",
                  "Waktunya kembali fokus. Semangat belajarnya sayang ✨",
                );
              }

              return 0;
            }
            return prev - 1;
          });
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerMode, durations.focus, setDeepWorkMinutes]);

  const handleSwitchMode = (modeKey) => {
    setIsTimerRunning(false);
    setIsEditingDuration(false);
    setTimerMode(modeKey);
    if (modeKey === "stopwatch") {
      setStopwatchSeconds(0);
    } else {
      setTimeLeft(durations[modeKey] * 60);
      setInputMinutes(durations[modeKey]);
    }
  };

  const handleResetTimer = async () => {
    const confirmed = await askConfirm({
      title: "Reset Focus Timer?",
      message: "Waktu timer saat ini akan dikembalikan ke durasi awal.",
      confirmText: "Ya, Reset",
      variant: "warning",
    });
    if (!confirmed) return;

    setIsTimerRunning(false);
    if (timerMode === "stopwatch") {
      setStopwatchSeconds(0);
    } else {
      setTimeLeft(durations[timerMode] * 60);
    }
    notifyReset("Timer fokus telah direset ke waktu awal.", "Timer Direset 🔄");
  };

  const handleRecordStopwatchSession = async () => {
    if (stopwatchSeconds < 60) return;
    const learnedMins = Math.max(1, Math.floor(stopwatchSeconds / 60));
    const confirmed = await askConfirm({
      title: "Catat Sesi Belajar Timer?",
      message: `Simpan ${learnedMins} menit belajar menggunakan Timer dan nyalakan streak harianmu?`,
      confirmText: "Ya, Catat & Nyalakan",
      variant: "add",
    });
    if (!confirmed) return;

    setIsTimerRunning(false);
    setStopwatchSeconds(0);
    if (setDeepWorkMinutes) {
      setDeepWorkMinutes((prev) => Math.max(0, prev + learnedMins));
    }
    await igniteStreakActivity({
      source: "timer",
      label: `Belajar dengan Timer (${learnedMins} menit)`,
    });
  };

  const handleSaveDuration = async (e) => {
    e.preventDefault();
    const validMinutes = Math.max(1, Math.min(180, Number(inputMinutes) || 1));
    const confirmed = await askConfirm({
      title: "Ubah Durasi Timer?",
      message: `Ubah durasi timer menjadi ${validMinutes} menit?`,
      confirmText: "Ya, Ubah Durasi",
      variant: "edit",
    });
    if (!confirmed) return;

    setDurations((prev) => ({ ...prev, [timerMode]: validMinutes }));
    setTimeLeft(validMinutes * 60);
    setIsEditingDuration(false);
    setIsTimerRunning(false);
    notifyEdit(`Durasi timer berhasil diubah menjadi ${validMinutes} menit.`, "Durasi Diperbarui ✏️");
  };

  const formatTimer = (totalSeconds) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleOpenModalWithPriority = (priority) => {
    setEditingTodoId(null);
    setNewTodoPriority(priority);
    setNewTodoTitle("");
    setNewTodoDate(new Date().toISOString().split("T")[0]);
    setNewTodoTime("23:59");
    setNewTodoCategory("Belajar UTBK");
    setNewTodoDone(false);
    setNewTodoNotes("");
    setIsModalOpen(true);
  };

  const handleOpenModalAtDate = (dateKey, timeStr = "23:59") => {
    setEditingTodoId(null);
    setNewTodoDate(dateKey || new Date().toISOString().split("T")[0]);
    setNewTodoTime(timeStr || "23:59");
    setNewTodoPriority("urgent");
    setNewTodoCategory("Belajar UTBK");
    setNewTodoTitle("");
    setNewTodoDone(false);
    setNewTodoNotes("");
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (todo) => {
    if (!todo) return;
    const parsed = parseTodoDeadline(todo.deadline, todo.createdAt);
    setEditingTodoId(todo.id);
    setNewTodoTitle(todo.title || "");
    setNewTodoDate(parsed.dateKey);
    setNewTodoTime(parsed.timeStr || "23:59");
    setNewTodoPriority(todo.priority || "medium");
    setNewTodoCategory(todo.category || "Belajar UTBK");
    setNewTodoDone(Boolean(todo.done));
    setNewTodoNotes(todo.notes || "");
    setIsModalOpen(true);
  };

  // 5. TAMBAH / EDIT TUGAS KE FIRESTORE
  const handleSaveTodo = async (e) => {
    e.preventDefault();
    if (!newTodoTitle.trim()) return;

    const formattedDeadline = `${newTodoDate} • ${newTodoTime}`;

    if (editingTodoId) {
      const existing = todos.find((t) => t.id === editingTodoId);
      const confirmed = await askConfirm({
        title: "Simpan Perubahan Tugas?",
        message: `Perbarui data tugas "${newTodoTitle.trim()}"?`,
        confirmText: "Ya, Simpan Perubahan",
        variant: "edit",
      });
      if (!confirmed) return;

      try {
        await updateDoc(doc(db, "todos", editingTodoId), {
          title: newTodoTitle.trim(),
          deadline: formattedDeadline,
          priority: newTodoPriority,
          category: newTodoCategory,
          done: Boolean(newTodoDone),
          notes: newTodoNotes.trim(),
          updatedAt: Date.now(),
        });

        if (newTodoDone && !existing?.done) {
          await igniteStreakActivity({
            source: "todo",
            label: newTodoTitle.trim(),
          });
        }

        notifyEdit(
          `Tugas "${newTodoTitle.trim()}" berhasil diperbarui!`,
          "Tugas Diperbarui ✏️",
        );
        setEditingTodoId(null);
        setNewTodoTitle("");
        setNewTodoNotes("");
        setIsModalOpen(false);
      } catch (error) {
        console.error("Gagal memperbarui tugas di Firestore:", error);
        notifyError("Gagal memperbarui tugas ke server. Coba lagi yaa.");
      }
      return;
    }

    const confirmed = await askConfirm({
      title: "Tambahkan Tugas Baru?",
      message: `Tambahkan "${newTodoTitle.trim()}" ke kolom ${newTodoPriority.toUpperCase()}?`,
      confirmText: "Ya, Tambahkan",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "todos"), {
        title: newTodoTitle.trim(),
        deadline: formattedDeadline,
        priority: newTodoPriority,
        category: newTodoCategory,
        done: false,
        notes: newTodoNotes.trim(),
        createdAt: Date.now(),
      });
      notifySuccess(`Tugas "${newTodoTitle.trim()}" ditambahkan ke To-Do List!`, "Tugas Ditambahkan ✨");
      setNewTodoTitle("");
      setNewTodoNotes("");
      setIsModalOpen(false);
    } catch (error) {
      console.error("Gagal menambahkan tugas ke Firestore:", error);
      notifyError("Gagal menambahkan tugas ke server. Coba lagi yaa.");
    }
  };

  // 6. UPDATE STATUS SELESAI (CHECKBOX) + TRIGGER STREAK HARIAN
  const handleToggleDone = async (id, currentDoneStatus) => {
    const nextDone = !currentDoneStatus;
    const targetTodo = todos.find((t) => t.id === id);
    try {
      const todoRef = doc(db, "todos", id);
      await updateDoc(todoRef, {
        done: nextDone,
      });
      if (nextDone) {
        await igniteStreakActivity({
          source: "todo",
          label: targetTodo?.title || "Tugas To-Do selesai",
        });
      }
    } catch (error) {
      console.error("Gagal memperbarui status tugas:", error);
    }
  };

  // 6b. UBAH JADWAL / DEADLINE TUGAS LANGSUNG (DRAG & DROP KALENDER)
  const handleRescheduleTodo = async (id, nextDateKey, nextTimeStr) => {
    const targetTodo = todos.find((t) => t.id === id);
    if (!targetTodo) return false;

    const currentParsed = parseTodoDeadline(
      targetTodo.deadline,
      targetTodo.createdAt,
    );
    const resolvedDate = nextDateKey || currentParsed.dateKey;
    const resolvedTime = nextTimeStr || currentParsed.timeStr;

    if (
      resolvedDate === currentParsed.dateKey &&
      resolvedTime === currentParsed.timeStr
    ) {
      return false;
    }

    const nextDeadline = `${resolvedDate} • ${resolvedTime}`;
    const previousTodos = todos;

    if (setTodos) {
      setTodos((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, deadline: nextDeadline } : t,
        ),
      );
    }

    try {
      await updateDoc(doc(db, "todos", id), {
        deadline: nextDeadline,
      });
      notifyEdit(
        `Jadwal "${targetTodo.title}" dipindahkan ke ${formatIndoDate(nextDeadline)}.`,
        "Jadwal Diubah 📅",
      );
      return true;
    } catch (error) {
      console.error("Gagal memperbarui jadwal tugas:", error);
      if (setTodos) {
        setTodos(previousTodos);
      }
      notifyError("Gagal menyimpan perubahan jadwal ke server. Coba lagi yaa.");
      return false;
    }
  };

  // 6c. UBAH PRIORITAS TUGAS LANGSUNG (DRAG & DROP KANBAN)
  const handleChangeTodoPriority = async (id, nextPriority) => {
    const targetTodo = todos.find((t) => t.id === id);
    if (!targetTodo || targetTodo.priority === nextPriority) return false;

    const priorityLabelMap = {
      urgent: "Urgent",
      medium: "Medium",
      low: "Low",
    };
    const previousTodos = todos;

    if (setTodos) {
      setTodos((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, priority: nextPriority } : t,
        ),
      );
    }

    try {
      await updateDoc(doc(db, "todos", id), {
        priority: nextPriority,
      });
      notifyEdit(
        `Prioritas "${targetTodo.title}" dipindahkan ke ${priorityLabelMap[nextPriority] || nextPriority}.`,
        "Prioritas Diubah 🎯",
      );
      return true;
    } catch (error) {
      console.error("Gagal memperbarui prioritas tugas:", error);
      if (setTodos) {
        setTodos(previousTodos);
      }
      notifyError("Gagal memperbarui prioritas ke server. Coba lagi yaa.");
      return false;
    }
  };

  const handleKanbanDragStart = (e, todo) => {
    if (e.target.closest("input, button, select, textarea")) {
      e.preventDefault();
      return;
    }
    wasKanbanDraggingRef.current = true;
    setDraggingKanbanTodoId(todo.id);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", todo.id);
    }
  };

  const handleKanbanDragEnd = () => {
    setDraggingKanbanTodoId(null);
    setDragOverPriority(null);
    setTimeout(() => {
      wasKanbanDraggingRef.current = false;
    }, 80);
  };

  const handlePriorityDragOver = (e, priorityKey) => {
    if (!draggingKanbanTodoId && !e.dataTransfer?.types?.includes("text/plain")) {
      return;
    }
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = "move";
    }
    if (dragOverPriority !== priorityKey) {
      setDragOverPriority(priorityKey);
    }
  };

  const handlePriorityDragLeave = (e, priorityKey) => {
    if (
      e.currentTarget &&
      e.relatedTarget &&
      e.currentTarget.contains(e.relatedTarget)
    ) {
      return;
    }
    setDragOverPriority((prev) => (prev === priorityKey ? null : prev));
  };

  const handleDropOnPriorityColumn = async (e, priorityKey) => {
    e.preventDefault();
    const todoId = draggingKanbanTodoId || e.dataTransfer?.getData("text/plain");
    setDragOverPriority(null);
    setDraggingKanbanTodoId(null);
    if (!todoId) return;
    await handleChangeTodoPriority(todoId, priorityKey);
  };

  // 7. HAPUS TUGAS DARI FIRESTORE (PERMANEN DI KANBAN & KALENDER)
  const handleDeleteTodo = async (e, id) => {
    if (e && typeof e.stopPropagation === "function") {
      e.stopPropagation();
    }
    const targetTodo = todos.find((t) => t.id === id);
    const confirmed = await askConfirm({
      title: "Hapus Tugas?",
      message: `Yakin ingin menghapus tugas "${targetTodo?.title || "ini"}" secara permanen? Tugas juga akan dihapus dari Kalender.`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;

    const previousTodos = todos;
    if (setTodos) {
      setTodos((prev) => prev.filter((t) => t.id !== id));
    }

    try {
      await deleteDoc(doc(db, "todos", id));
      notifyDelete(
        `Tugas "${targetTodo?.title || ""}" telah dihapus permanen dari Kanban & Kalender.`,
        "Tugas Dihapus 🗑️",
      );
    } catch (error) {
      console.error("Gagal menghapus tugas:", error);
      if (setTodos) {
        setTodos(previousTodos);
      }
      notifyError("Gagal menghapus tugas dari server. Coba lagi yaa.");
    }
  };

  // 8. TAMBAH STICKY NOTE KE FIRESTORE
  const handleAddNote = async (e) => {
    if (e) e.preventDefault();
    if (!newNoteText.trim()) return;

    const confirmed = await askConfirm({
      title: "Simpan Catatan Sticky Note?",
      message: `Tempelkan catatan "${newNoteText.trim()}" ke papan memo?`,
      confirmText: "Ya, Tempel Memo",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "stickyNotes"), {
        text: newNoteText.trim(),
        color: newNoteColor,
        date: new Date().toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
        createdAt: Date.now(),
      });
      notifySuccess("Sticky Note berhasil ditempel ke papan memo!", "Memo Disimpan ✨");
      setNewNoteText("");
    } catch (error) {
      console.error("Gagal menambahkan memo ke Firestore:", error);
    }
  };

  // 9. HAPUS STICKY NOTE DARI FIRESTORE
  const handleDeleteNote = async (id) => {
    const confirmed = await askConfirm({
      title: "Hapus Sticky Note?",
      message: "Catatan memo ini akan dihapus secara permanen.",
      confirmText: "Ya, Hapus Memo",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "stickyNotes", id));
      notifyDelete("Sticky Note telah dihapus dari papan memo.", "Memo Dihapus 🗑️");
    } catch (error) {
      console.error("Gagal menghapus memo:", error);
    }
  };

  // Kanban hanya menampilkan tugas yang belum selesai (!t.done), history tetap tersimpan di Calendar view
  const activeKanbanTodos = todos.filter((t) => !t.done);
  const urgentList = activeKanbanTodos.filter((t) => t.priority === "urgent");
  const mediumList = activeKanbanTodos.filter((t) => t.priority === "medium");
  const lowList = activeKanbanTodos.filter((t) => t.priority === "low");

  const allUrgentList = todos.filter((t) => t.priority === "urgent");
  const allMediumList = todos.filter((t) => t.priority === "medium");
  const allLowList = todos.filter((t) => t.priority === "low");

  const calcProgress = (list) => {
    if (!list.length) return 0;
    const completed = list.filter((t) => t.done).length;
    return Math.round((completed / list.length) * 100);
  };

  const renderTodoList = (list, allListForPrio, priorityKey) => {
    const priorityLabelMap = {
      urgent: "Urgent",
      medium: "Medium",
      low: "Low",
    };
    const isDropTarget = dragOverPriority === priorityKey;

    if (list.length === 0) {
      const hasCompletedHistory = allListForPrio.some((t) => t.done);
      return (
        <p className={`empty-state-text ${isDropTarget ? "kanban-drop-hint" : ""}`}>
          {isDropTarget
            ? `📥 Lepas untuk pindahkan ke ${priorityLabelMap[priorityKey]}`
            : hasCompletedHistory
              ? `🎉 Semua tugas ${priorityLabelMap[priorityKey]} sudah selesai! Riwayat tersimpan di Kalender.`
              : "Belum ada tugas aktif di kategori ini."}
        </p>
      );
    }
    return (
      <div className="hub-todo-full-list">
        {list.map((todo) => (
          <div
            key={todo.id}
            draggable
            onDragStart={(e) => handleKanbanDragStart(e, todo)}
            onDragEnd={handleKanbanDragEnd}
            className={`clay-todo-row ${todo.done ? "completed-row" : ""} ${
              draggingKanbanTodoId === todo.id ? "is-dragging" : ""
            }`}
            onClick={() => {
              if (wasKanbanDraggingRef.current) return;
              handleToggleDone(todo.id, todo.done);
            }}
            title="Centang jika selesai (otomatis pindah ke riwayat Kalender), atau seret untuk pindah prioritas"
          >
            <input
              type="checkbox"
              className="clay-checkbox"
              checked={Boolean(todo.done)}
              onChange={() => handleToggleDone(todo.id, todo.done)}
              onClick={(e) => e.stopPropagation()}
            />
            <div className="todo-text-group">
              <span className={`clay-todo-text ${todo.done ? "done" : ""}`}>
                {todo.title}
              </span>
              <span className="todo-deadline">
                🏷️ {todo.category} • 📅 {formatIndoDate(todo.deadline, "Tanpa tenggat")}
              </span>
              {todo.notes && (
                <span className="todo-row-note-preview">📝 {todo.notes}</span>
              )}
            </div>
            <div className="todo-row-actions" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="hub-btn-icon-edit"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenEditModal(todo);
                }}
                title="Edit tugas"
              >
                ✏️
              </button>
              <button
                type="button"
                className="hub-btn-icon-danger"
                onClick={(e) => handleDeleteTodo(e, todo.id)}
                title="Hapus tugas"
              >
                🗑️
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="hub-view-container fade-in">
      {viewMode === "calendar" ? (
        <TodoCalendarView
          todos={todos}
          onToggleDone={handleToggleDone}
          onDeleteTodo={handleDeleteTodo}
          onEditTodo={handleOpenEditModal}
          onRescheduleTodo={handleRescheduleTodo}
          onOpenCreateModal={handleOpenModalAtDate}
          categories={allCategoryOptions}
        />
      ) : (
        <>
          {/* 1. 3 KOLOM KANBAN (HANYA TUGAS AKTIF / BELUM SELESAI) */}
          <div className="todo-3-columns-grid">
            {[
              {
                key: "urgent",
                label: "Urgent",
                activeList: urgentList,
                allList: allUrgentList,
              },
              {
                key: "medium",
                label: "Medium",
                activeList: mediumList,
                allList: allMediumList,
              },
              {
                key: "low",
                label: "Low",
                activeList: lowList,
                allList: allLowList,
              },
            ].map((col) => (
              <div
                key={col.key}
                className={`clay-card-3d todo-column-card ${col.key}-col ${
                  dragOverPriority === col.key ? "is-drag-over" : ""
                }`}
                onDragOver={(e) => handlePriorityDragOver(e, col.key)}
                onDragLeave={(e) => handlePriorityDragLeave(e, col.key)}
                onDrop={(e) => handleDropOnPriorityColumn(e, col.key)}
              >
                <div className="todo-col-header-group">
                  <div className="todo-col-header-top">
                    <div className="todo-col-title-wrap">
                      <span className={`todo-priority-dot ${col.key}`} />
                      <h4 className="todo-col-title">{col.label}</h4>
                      <span className={`todo-count-badge ${col.key}`}>
                        {col.activeList.length} Aktif
                      </span>
                    </div>
                    <button
                      type="button"
                      className={`todo-col-add-btn ${col.key}`}
                      onClick={() => handleOpenModalWithPriority(col.key)}
                      title={`Tambah tugas ${col.label}`}
                    >
                      + Tambah Tugas
                    </button>
                  </div>

                  <div className="todo-col-progress-box">
                    <div className="todo-col-progress-meta">
                      <span>
                        {col.allList.filter((t) => t.done).length}/{col.allList.length}{" "}
                        Selesai
                      </span>
                      <span className="todo-col-progress-percent">
                        {calcProgress(col.allList)}%
                      </span>
                    </div>
                    <div className="todo-col-progress-track">
                      <div
                        className={`todo-col-progress-fill ${col.key}`}
                        style={{ width: `${calcProgress(col.allList)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="clay-todo-scroll-box">
                  {renderTodoList(col.activeList, col.allList, col.key)}
                </div>
              </div>
            ))}
          </div>

      {/* 2. SECTION BAWAH (60% STICKY NOTES : 40% FOCUS TIMER / STOPWATCH) */}
      <div className="todo-bottom-row-60-40">
        {/* KIRI (60%): QUICK STICKY NOTES */}
        <div className="clay-card-3d todo-notes-half-card">
          <div className="finance-section-top-bar">
            <div>
              <h3 className="clay-card-title">Quick Sticky Notes</h3>
            </div>
          </div>

          <form className="quick-note-inline-form" onSubmit={handleAddNote}>
            <textarea
              className="clay-form-input quick-note-input quick-note-textarea"
              placeholder="Tulis catatan kamu disini sayang... (Enter untuk baris baru)"
              value={newNoteText}
              onChange={(e) => setNewNoteText(e.target.value)}
              rows={1}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  handleAddNote(e);
                }
              }}
            />
            <div className="note-color-picker-group">
              {[
                { key: "yellow", bg: "#fef08a" },
                { key: "pink", bg: "#fbcfe8" },
                { key: "green", bg: "#d1f9e4" },
                { key: "purple", bg: "#e3ccff" },
              ].map((c) => (
                <button
                  type="button"
                  key={c.key}
                  className={`note-color-dot ${newNoteColor === c.key ? "selected" : ""}`}
                  style={{ backgroundColor: c.bg }}
                  onClick={() => setNewNoteColor(c.key)}
                />
              ))}
            </div>
            <button
              type="submit"
              className="clay-btn-primary"
              style={{
                padding: "8px 14px",
                fontSize: "11px",
                whiteSpace: "nowrap",
              }}
            >
              + Sematkan
            </button>
          </form>

          <div className="sticky-notes-scroll-list">
            {notes.map((n) => (
              <div key={n.id} className={`sticky-note-card ${n.color}`}>
                <div className="sticky-note-header">
                  <span className="sticky-note-date">📅 {n.date}</span>
                  <button
                    className="sticky-note-delete"
                    onClick={() => handleDeleteNote(n.id)}
                    title="Hapus Catatan"
                  >
                    ✕
                  </button>
                </div>
                <p
                  className="sticky-note-body"
                  style={{ whiteSpace: "pre-wrap" }}
                >
                  {n.text}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* KANAN (40%): FOCUS TIMER & STOPWATCH */}
        <div className="clay-card-3d todo-pomodoro-half-card">
          <div className="finance-section-top-bar">
            <div>
              <h3 className="clay-card-title">
                {timerMode === "stopwatch" ? "Stopwatch" : "Focus Timer"}
              </h3>
            </div>
          </div>

          <div className="pomodoro-widget-content">
            <div className="pomodoro-mode-switch-group">
              <button
                className={`pomodoro-mode-btn ${timerMode === "focus" ? "active" : ""}`}
                onClick={() => handleSwitchMode("focus")}
              >
                Fokus ({durations.focus}m)
              </button>
              <button
                className={`pomodoro-mode-btn ${timerMode === "shortBreak" ? "active" : ""}`}
                onClick={() => handleSwitchMode("shortBreak")}
              >
                Istirahat ({durations.shortBreak}m)
              </button>
              <button
                className={`pomodoro-mode-btn stopwatch-tab ${timerMode === "stopwatch" ? "active" : ""}`}
                onClick={() => handleSwitchMode("stopwatch")}
              >
                Stopwatch
              </button>
            </div>

            <div className="pomodoro-display-box">
              {isEditingDuration ? (
                <form
                  className="pomodoro-edit-duration-form"
                  onSubmit={handleSaveDuration}
                >
                  <span className="edit-duration-title">
                    Atur Waktu {timerMode === "focus" ? "Fokus" : "Rehat"}
                  </span>
                  <div className="edit-duration-inputs-wrap">
                    <input
                      type="number"
                      min="1"
                      max="180"
                      className="clay-form-input edit-duration-input"
                      value={inputMinutes}
                      onChange={(e) => setInputMinutes(e.target.value)}
                      autoFocus
                    />
                    <span className="edit-unit-label">Menit</span>
                  </div>
                  <div className="edit-duration-actions">
                    <button
                      type="button"
                      className="clay-btn-secondary"
                      style={{ padding: "5px 12px", fontSize: "11px" }}
                      onClick={() => setIsEditingDuration(false)}
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="clay-btn-primary"
                      style={{ padding: "5px 14px", fontSize: "11px" }}
                    >
                      Simpan
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="pomodoro-digits-row">
                    <span className="pomodoro-digits">
                      {timerMode === "stopwatch"
                        ? formatTimer(stopwatchSeconds)
                        : formatTimer(timeLeft)}
                    </span>
                    {timerMode !== "stopwatch" && !isTimerRunning && (
                      <button
                        className="pomodoro-edit-trigger-btn"
                        onClick={() => {
                          setInputMinutes(durations[timerMode]);
                          setIsEditingDuration(true);
                        }}
                        title="Ubah durasi menit"
                      >
                        ✏️
                      </button>
                    )}
                  </div>
                  <span className="pomodoro-status-text">
                    {isTimerRunning
                      ? timerMode === "stopwatch"
                        ? "Stopwatch sedang berjalan..."
                        : "Sesi sedang berlangsung... Tetap fokus!"
                      : timerMode === "stopwatch"
                        ? "Mulai hitung waktu kamu"
                        : "Klik ✏️ di atas buat ubah menit durasi"}
                  </span>
                </>
              )}
            </div>

            <div className="pomodoro-controls-row">
              <button
                className={`clay-btn-primary pomodoro-action-btn ${isTimerRunning ? "running" : ""}`}
                onClick={() => setIsTimerRunning(!isTimerRunning)}
              >
                {isTimerRunning ? "⏸ Jeda" : "▶ Mulai"}
              </button>
              {timerMode === "stopwatch" && stopwatchSeconds >= 60 && (
                <button
                  type="button"
                  className="clay-btn-primary pomodoro-record-btn"
                  onClick={handleRecordStopwatchSession}
                  title="Catat sesi belajar Timer ke Jam Fokus & Nyalakan Streak"
                >
                  ✅ Catat ({Math.floor(stopwatchSeconds / 60)}m)
                </button>
              )}
              <button
                className="pomodoro-reset-btn"
                onClick={handleResetTimer}
                title="Reset waktu"
              >
                🔄 Reset
              </button>
            </div>

            {/* =========================================================================
                ⏱ 4. POMODORO "DEEP WORK" HOURS TRACKER WIDGET
                ========================================================================= */}
            <div className="deep-work-tracker-card">
              <div className="deep-work-meta-row">
                <span className="deep-work-icon">⚡</span>
                <div className="deep-work-labels">
                  <span className="deep-work-title">Jam Fokus Murni Hari Ini</span>
                  <span className="deep-work-hours">
                    {(deepWorkMinutes / 60).toFixed(1)} <small>Jam</small>
                  </span>
                </div>
                <button
                  type="button"
                  className="deep-work-reset-btn"
                  onClick={handleResetDeepWork}
                  title="Reset Jam Fokus Hari Ini"
                >
                  Reset
                </button>
              </div>

              {/* Progress Bar Target 5 Jam Belajar */}
              <div className="todo-col-progress-box" style={{ marginTop: "8px" }}>
                <div className="todo-col-progress-meta">
                  <span>Target: 5.0 Jam Belajar</span>
                  <span className="todo-col-progress-percent">
                    {Math.min(100, Math.round(((deepWorkMinutes / 60) / 5) * 100))}%
                  </span>
                </div>
                <div className="todo-col-progress-track">
                  <div
                    className="todo-col-progress-fill urgent"
                    style={{ width: `${Math.min(100, Math.round(((deepWorkMinutes / 60) / 5) * 100))}%` }}
                  />
                </div>
              </div>

              {/* Quick Manual Add */}
              <div className="deep-work-quick-add">
                <span className="deep-work-quick-label">Catat Belajar Offline:</span>
                <div className="deep-work-btns-row">
                  <button type="button" className="deep-work-pill-btn" onClick={() => handleAddDeepWork(15)}>
                    +15m
                  </button>
                  <button type="button" className="deep-work-pill-btn" onClick={() => handleAddDeepWork(30)}>
                    +30m
                  </button>
                  <button type="button" className="deep-work-pill-btn" onClick={() => handleAddDeepWork(60)}>
                    +1 Jam
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
        </>
      )}

      {/* 3. MODAL POPUP TAMBAH / EDIT TUGAS */}
      {isModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => {
            setIsModalOpen(false);
            setEditingTodoId(null);
          }}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">
                  {editingTodoId ? "✏️" : "📋"}
                </span>
                <div>
                  <h3 className="clay-card-title">
                    {editingTodoId ? "Edit Tugas" : "Buat Tugas Baru"}
                  </h3>
                  <p className="clay-card-subtitle">
                    {editingTodoId
                      ? "Perbarui seluruh rincian tugas atau jadwal"
                      : "Target belajar gap year hingga aktivitas kuliah"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingTodoId(null);
                }}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleSaveTodo}>
              <div className="clay-form-group">
                <label className="clay-form-label">
                  Nama Tugas / Target Belajar
                </label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="Review Penalaran Matematika / Laporan Praktikum..."
                  value={newTodoTitle}
                  onChange={(e) => setNewTodoTitle(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-row-2">
                <div className="clay-form-group">
                  <label className="clay-form-label">Tanggal Deadline</label>
                  <input
                    type="date"
                    className="clay-form-input"
                    value={newTodoDate}
                    onChange={(e) => setNewTodoDate(e.target.value)}
                    required
                  />
                </div>
                <div className="clay-form-group">
                  <label className="clay-form-label">Jam Deadline</label>
                  <input
                    type="time"
                    className="clay-form-input"
                    value={newTodoTime}
                    onChange={(e) => setNewTodoTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="clay-form-row-2">
                {/* Dropdown Prioritas (Portal) */}
                <div className="clay-form-group">
                  <label className="clay-form-label">Prioritas</label>
                  <ClaySelect
                    value={newTodoPriority}
                    onChange={(val) => setNewTodoPriority(val)}
                    options={PRIORITIES}
                  />
                </div>

                {/* Dropdown Kategori (Portal) */}
                <div className="clay-form-group">
                  <label className="clay-form-label">Kategori</label>
                  <ClaySelect
                    value={newTodoCategory}
                    onChange={(val) => setNewTodoCategory(val)}
                    options={allCategoryOptions.map((c) => ({ value: c, label: c }))}
                  />
                </div>
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  className="clay-form-input"
                  rows={2}
                  placeholder="Detail materi, link latihan, atau catatan penting..."
                  value={newTodoNotes}
                  onChange={(e) => setNewTodoNotes(e.target.value)}
                />
              </div>

              {editingTodoId && (
                <div className="clay-form-group">
                  <label className="todo-edit-done-toggle">
                    <input
                      type="checkbox"
                      className="clay-checkbox"
                      checked={Boolean(newTodoDone)}
                      onChange={(e) => setNewTodoDone(e.target.checked)}
                    />
                    <span>
                      Tandai tugas sudah selesai (tersimpan di riwayat Kalender)
                    </span>
                  </label>
                </div>
              )}

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingTodoId(null);
                  }}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  {editingTodoId ? "Simpan Perubahan" : "Simpan Tugas"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
