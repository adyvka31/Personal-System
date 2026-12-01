import { useState, useMemo } from "react";
import ClaySelect from "./ClaySelect";
import { formatIndoDate } from "../utils/dateFormatter";

const DAYS_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const formatDateKey = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/**
 * Mengurai field deadline ("YYYY-MM-DD • HH:mm" atau "YYYY-MM-DD") menjadi objek tanggal & jam.
 */
export function parseTodoDeadline(deadlineStr, fallbackCreatedAt) {
  const str = String(deadlineStr || "").trim();
  const dateMatch = str.match(/(\d{4}-\d{2}-\d{2})/);
  const timeMatch = str.match(/(\d{2})[:.](\d{2})/);

  let dateKey = "";
  if (dateMatch) {
    dateKey = dateMatch[1];
  } else if (fallbackCreatedAt) {
    dateKey = formatDateKey(new Date(fallbackCreatedAt));
  } else {
    dateKey = formatDateKey(new Date());
  }

  const timeStr = timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : "09:00";
  const hour = timeMatch ? Number(timeMatch[1]) : 9;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;

  return { dateKey, timeStr, hour, minute };
}

export default function TodoCalendarView({
  todos = [],
  onToggleDone,
  onDeleteTodo,
  onOpenCreateModal,
  categories = ["Praktikum", "Kuliah", "Tugas", "Organisasi"],
}) {
  const [calSubMode, setCalSubMode] = useState("month"); // "day" | "week" | "month"
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [viewMonthDate, setViewMonthDate] = useState(() => new Date());
  const [filterCategory, setFilterCategory] = useState("all");
  const [sideTab, setSideTab] = useState("active"); // "active" | "done"
  const [detailTodo, setDetailTodo] = useState(null);

  const todayKey = formatDateKey(new Date());
  const selectedDateKey = formatDateKey(selectedDate);

  // Normalisasi seluruh tugas dengan dateKey & timeStr ter-parse
  const normalizedTodos = useMemo(() => {
    return todos.map((t) => {
      const parsed = parseTodoDeadline(t.deadline, t.createdAt);
      return {
        ...t,
        ...parsed,
      };
    });
  }, [todos]);

  // Filter berdasarkan kategori
  const filteredTodos = useMemo(() => {
    if (filterCategory === "all") return normalizedTodos;
    return normalizedTodos.filter((t) => t.category === filterCategory);
  }, [normalizedTodos, filterCategory]);

  // Map tugas per dateKey untuk akses cepat kalender
  const todosByDate = useMemo(() => {
    const map = {};
    filteredTodos.forEach((t) => {
      if (!map[t.dateKey]) map[t.dateKey] = [];
      map[t.dateKey].push(t);
    });
    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => a.timeStr.localeCompare(b.timeStr));
    });
    return map;
  }, [filteredTodos]);

  // Statistik 3 kartu prioritas atas
  const urgentList = filteredTodos.filter((t) => t.priority === "urgent");
  const mediumList = filteredTodos.filter((t) => t.priority === "medium");
  const lowList = filteredTodos.filter((t) => t.priority === "low");

  const getPct = (list) =>
    list.length > 0
      ? Math.round((list.filter((t) => t.done).length / list.length) * 100)
      : 0;

  // Navigasi Periode (< Hari Ini >)
  const handleNavigate = (dir) => {
    const next = new Date(selectedDate);
    if (calSubMode === "day") {
      next.setDate(next.getDate() + dir);
    } else if (calSubMode === "week") {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setMonth(next.getMonth() + dir);
    }
    setSelectedDate(next);
    setViewMonthDate(new Date(next.getFullYear(), next.getMonth(), 1));
  };

  const handleGoToday = () => {
    const now = new Date();
    setSelectedDate(now);
    setViewMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  // Grid Kalender Bulanan (dinamis: sembunyikan baris terakhir jika seluruhnya milik bulan berikutnya)
  const monthGridCells = useMemo(() => {
    const year = viewMonthDate.getFullYear();
    const month = viewMonthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Senin = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const startDate = new Date(year, month, 1 - startOffset);

    const cells = [];
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(startDate);
      cellDate.setDate(startDate.getDate() + i);
      const key = formatDateKey(cellDate);
      cells.push({
        dateObj: cellDate,
        dateKey: key,
        dayNum: cellDate.getDate(),
        isCurrentMonth: cellDate.getMonth() === month,
        isToday: key === todayKey,
        isSelected: key === selectedDateKey,
        tasks: todosByDate[key] || [],
      });
    }
    return cells;
  }, [viewMonthDate, todayKey, selectedDateKey, todosByDate]);

  // 7 Hari untuk Mode Mingguan
  const weekDays = useMemo(() => {
    const d = new Date(selectedDate);
    const day = d.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + diffToMon);

    return Array.from({ length: 7 }).map((_, idx) => {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + idx);
      const key = formatDateKey(cur);
      return {
        dateObj: cur,
        dateKey: key,
        dayName: DAYS_SHORT[idx],
        fullDayName: cur.toLocaleDateString("id-ID", { weekday: "long" }),
        dateNum: cur.getDate(),
        monthShort: cur.toLocaleDateString("id-ID", { month: "short" }),
        isToday: key === todayKey,
        isSelected: key === selectedDateKey,
        tasks: todosByDate[key] || [],
      };
    });
  }, [selectedDate, todayKey, selectedDateKey, todosByDate]);

  // Judul Periode Toolbar
  const periodTitle = useMemo(() => {
    if (calSubMode === "day") {
      return formatIndoDate(selectedDateKey);
    }
    if (calSubMode === "week") {
      const first = weekDays[0]?.dateObj;
      const last = weekDays[6]?.dateObj;
      if (!first || !last) return "";
      const fStr = first.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
      const lStr = last.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      return `${fStr} – ${lStr}`;
    }
    return viewMonthDate.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
  }, [calSubMode, selectedDateKey, weekDays, viewMonthDate]);

  // Slot Jam Harian (06:00 - 23:00)
  const dailyHours = useMemo(() => {
    return Array.from({ length: 18 }, (_, i) => i + 6);
  }, []);

  const selectedDayTasks = todosByDate[selectedDateKey] || [];
  const currentHour = new Date().getHours();

  // Queue Samping (Aktif vs Selesai)
  const sideQueueTasks = useMemo(() => {
    const list = filteredTodos.filter((t) => (sideTab === "active" ? !t.done : t.done));
    return [...list].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.timeStr.localeCompare(b.timeStr));
  }, [filteredTodos, sideTab]);

  const priorityLabelMap = {
    urgent: "Urgent",
    medium: "Medium",
    low: "Low",
  };

  return (
    <div className="todo-calendar-view-container fade-in">
      {/* 1. TOP PRIORITY KPI PROGRESS STRIP (REFERENSI 1) */}
      <div className="todo-cal-kpi-grid">
        <div className="clay-card-3d todo-cal-kpi-card urgent">
          <div className="todo-cal-kpi-icon urgent">🔥</div>
          <div className="todo-cal-kpi-meta">
            <div className="todo-cal-kpi-top">
              <span className="todo-cal-kpi-label">PRIORITAS URGENT</span>
              <span className="todo-cal-kpi-frac">
                {urgentList.filter((t) => t.done).length}/{urgentList.length} Selesai
              </span>
            </div>
            <div className="todo-col-progress-track">
              <div
                className="todo-col-progress-fill urgent"
                style={{ width: `${getPct(urgentList)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="clay-card-3d todo-cal-kpi-card medium">
          <div className="todo-cal-kpi-icon medium">⚡</div>
          <div className="todo-cal-kpi-meta">
            <div className="todo-cal-kpi-top">
              <span className="todo-cal-kpi-label">PRIORITAS MEDIUM</span>
              <span className="todo-cal-kpi-frac">
                {mediumList.filter((t) => t.done).length}/{mediumList.length} Selesai
              </span>
            </div>
            <div className="todo-col-progress-track">
              <div
                className="todo-col-progress-fill medium"
                style={{ width: `${getPct(mediumList)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="clay-card-3d todo-cal-kpi-card low">
          <div className="todo-cal-kpi-icon low">🌿</div>
          <div className="todo-cal-kpi-meta">
            <div className="todo-cal-kpi-top">
              <span className="todo-cal-kpi-label">PRIORITAS LOW</span>
              <span className="todo-cal-kpi-frac">
                {lowList.filter((t) => t.done).length}/{lowList.length} Selesai
              </span>
            </div>
            <div className="todo-col-progress-track">
              <div
                className="todo-col-progress-fill low"
                style={{ width: `${getPct(lowList)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. MAIN WORKSPACE (LEFT CALENDAR + RIGHT MINI-CAL & TASK QUEUE) */}
      <div className="todo-cal-workspace-layout">
        {/* KIRI: KALENDER UTAMA */}
        <div className="clay-card-3d todo-cal-main-card">
          {/* TOOLBAR KALENDER */}
          <div className="todo-cal-toolbar">
            <div className="todo-cal-period-group">
              <div className="full-calendar-nav">
                <button
                  type="button"
                  className="cal-nav-btn"
                  onClick={() => handleNavigate(-1)}
                  title="Periode Sebelumnya"
                >
                  &lt;
                </button>
                <button
                  type="button"
                  className="todo-cal-today-btn"
                  onClick={handleGoToday}
                  title="Kembali ke Hari Ini"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  className="cal-nav-btn"
                  onClick={() => handleNavigate(1)}
                  title="Periode Selanjutnya"
                >
                  &gt;
                </button>
              </div>
              <h3 className="todo-cal-period-title">{periodTitle}</h3>
            </div>

            <div className="todo-cal-controls-right">
              <div className="pomodoro-mode-switch-group todo-cal-submode-tabs">
                <button
                  type="button"
                  className={`pomodoro-mode-btn ${calSubMode === "day" ? "active" : ""}`}
                  onClick={() => setCalSubMode("day")}
                >
                  Harian
                </button>
                <button
                  type="button"
                  className={`pomodoro-mode-btn ${calSubMode === "week" ? "active" : ""}`}
                  onClick={() => setCalSubMode("week")}
                >
                  Mingguan
                </button>
                <button
                  type="button"
                  className={`pomodoro-mode-btn ${calSubMode === "month" ? "active" : ""}`}
                  onClick={() => setCalSubMode("month")}
                >
                  Bulanan
                </button>
              </div>

              <div className="todo-cal-filter-wrap">
                <ClaySelect
                  compact
                  value={filterCategory}
                  onChange={(val) => setFilterCategory(val)}
                  options={[
                    { value: "all", label: "Semua Kategori" },
                    ...categories.map((c) => ({ value: c, label: c })),
                  ]}
                />
              </div>

              <button
                type="button"
                className="clay-btn-primary todo-cal-add-cta"
                onClick={() => onOpenCreateModal(selectedDateKey, "23:59")}
              >
                + Buat Tugas
              </button>
            </div>
          </div>

          {/* ===============================================================
              SUB-VIEW A: KALENDER BULANAN (REFERENSI 3)
              =============================================================== */}
          {calSubMode === "month" && (
            <div className="todo-cal-month-wrapper">
              <div className="todo-cal-weekdays-header">
                {DAYS_SHORT.map((d, i) => (
                  <span key={d} className={i === 6 ? "sunday" : ""}>
                    {d}
                  </span>
                ))}
              </div>
              <div className="todo-cal-month-grid">
                {monthGridCells.map((cell) => {
                  const visibleTasks = cell.tasks.slice(0, 3);
                  const hiddenCount = Math.max(0, cell.tasks.length - 3);

                  return (
                    <div
                      key={cell.dateKey}
                      className={`todo-cal-month-cell ${
                        !cell.isCurrentMonth ? "other-month" : ""
                      } ${cell.isToday ? "is-today" : ""} ${
                        cell.isSelected ? "is-selected" : ""
                      }`}
                      onClick={() => setSelectedDate(cell.dateObj)}
                    >
                      <div className="todo-cal-cell-top">
                        <span
                          className={`todo-cal-cell-num ${
                            cell.dateObj.getDay() === 0 ? "sunday" : ""
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        <button
                          type="button"
                          className="todo-cal-cell-plus"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDate(cell.dateObj);
                            onOpenCreateModal(cell.dateKey, "23:59");
                          }}
                          title={`Tambah tugas pada ${formatIndoDate(cell.dateKey)}`}
                        >
                          +
                        </button>
                      </div>

                      <div className="todo-cal-cell-tasks">
                        {visibleTasks.map((t) => (
                          <div
                            key={t.id}
                            className={`todo-cal-month-pill priority-${t.priority || "medium"} ${
                              t.done ? "is-done" : ""
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailTodo(t);
                            }}
                            title={`${t.timeStr} • ${t.title} (${t.category})`}
                          >
                            <input
                              type="checkbox"
                              className="todo-cal-mini-check"
                              checked={Boolean(t.done)}
                              onChange={() => onToggleDone(t.id, t.done)}
                              onClick={(e) => e.stopPropagation()}
                            />
                            <span className="pill-time">{t.timeStr}</span>
                            <span className="pill-title">{t.title}</span>
                          </div>
                        ))}
                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            className="todo-cal-more-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDate(cell.dateObj);
                              setCalSubMode("day");
                            }}
                          >
                            +{hiddenCount} tugas lainnya
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===============================================================
              SUB-VIEW B: TIMELINE MINGGUAN (7 HARI)
              =============================================================== */}
          {calSubMode === "week" && (
            <div className="todo-cal-week-grid">
              {weekDays.map((day) => (
                <div
                  key={day.dateKey}
                  className={`todo-cal-week-col ${day.isToday ? "is-today" : ""} ${
                    day.isSelected ? "is-selected" : ""
                  }`}
                  onClick={() => setSelectedDate(day.dateObj)}
                >
                  <div className="todo-cal-week-col-header">
                    <div>
                      <span className="week-col-dayname">{day.fullDayName}</span>
                      <span className="week-col-date">
                        {day.dateNum} {day.monthShort}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="todo-cal-cell-plus"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCreateModal(day.dateKey, "23:59");
                      }}
                      title={`Tambah tugas hari ${day.fullDayName}`}
                    >
                      +
                    </button>
                  </div>

                  <div className="todo-cal-week-col-body">
                    {day.tasks.length > 0 ? (
                      day.tasks.map((t) => (
                        <div
                          key={t.id}
                          className={`todo-cal-week-card priority-${t.priority || "medium"} ${
                            t.done ? "is-done" : ""
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetailTodo(t);
                          }}
                        >
                          <div className="week-card-top">
                            <span className="week-card-time">⏰ {t.timeStr}</span>
                            <input
                              type="checkbox"
                              className="clay-checkbox"
                              checked={Boolean(t.done)}
                              onChange={() => onToggleDone(t.id, t.done)}
                              onClick={(e) => e.stopPropagation()}
                            />
                          </div>
                          <p className={`week-card-title ${t.done ? "done" : ""}`}>
                            {t.title}
                          </p>
                          <div className="week-card-footer">
                            <span className="week-card-cat">{t.category}</span>
                            <button
                              type="button"
                              className="hub-btn-icon-danger todo-cal-mini-del"
                              onClick={(e) => onDeleteTodo(e, t.id)}
                              title="Hapus tugas"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="todo-cal-week-empty">
                        <span>Kosong</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ===============================================================
              SUB-VIEW C: TIMELINE HARIAN PER JAM (REFERENSI 1 & 2)
              =============================================================== */}
          {calSubMode === "day" && (
            <div className="todo-cal-day-timeline">
              <div className="day-timeline-summary-strip">
                <span>
                  📌 Total <strong>{selectedDayTasks.length} Tugas</strong> pada{" "}
                  <strong>{formatIndoDate(selectedDateKey)}</strong>
                </span>
                <span className="day-summary-done">
                  ✅ {selectedDayTasks.filter((t) => t.done).length} Selesai
                </span>
              </div>

              <div className="day-timeline-hours-list">
                {dailyHours.map((hr) => {
                  const hourLabel = `${String(hr).padStart(2, "0")}:00`;
                  const slotTasks = selectedDayTasks.filter((t) => {
                    if (t.hour < 6 && hr === 6) return true;
                    return t.hour === hr;
                  });
                  const isNowHour = selectedDateKey === todayKey && currentHour === hr;

                  return (
                    <div
                      key={hr}
                      className={`day-timeline-hour-row ${isNowHour ? "is-current-hour" : ""}`}
                    >
                      <div className="day-hour-label-col">
                        <span>{hourLabel}</span>
                        {isNowHour && <span className="now-dot" title="Jam saat ini" />}
                      </div>

                      <div className="day-hour-slot-col">
                        {slotTasks.length > 0 ? (
                          <div className="day-slot-cards-stack">
                            {slotTasks.map((t) => (
                              <div
                                key={t.id}
                                className={`day-slot-task-block priority-${t.priority || "medium"} ${
                                  t.done ? "is-done" : ""
                                }`}
                                onClick={() => setDetailTodo(t)}
                              >
                                <div className="slot-block-left">
                                  <input
                                    type="checkbox"
                                    className="clay-checkbox"
                                    checked={Boolean(t.done)}
                                    onChange={() => onToggleDone(t.id, t.done)}
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                  <div className="slot-block-text">
                                    <span className={`slot-block-title ${t.done ? "done" : ""}`}>
                                      {t.title}
                                    </span>
                                    <div className="slot-block-badges">
                                      <span className="slot-cat-pill">🏷️ {t.category}</span>
                                      <span className={`slot-prio-pill ${t.priority}`}>
                                        {priorityLabelMap[t.priority] || "Medium"}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <div className="slot-block-right">
                                  <span className="slot-block-time">⏰ {t.timeStr}</span>
                                  <button
                                    type="button"
                                    className="hub-btn-icon-danger"
                                    onClick={(e) => onDeleteTodo(e, t.id)}
                                    title="Hapus tugas"
                                  >
                                    🗑️
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="day-slot-empty-trigger"
                            onClick={() => onOpenCreateModal(selectedDateKey, hourLabel)}
                          >
                            + Jadwalkan tugas jam {hourLabel}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* KANAN: MINI KALENDER + ANTREAN TUGAS (REFERENSI 1) */}
        <div className="todo-cal-side-panel">
          {/* MINI CALENDAR WIDGET */}
          <div className="clay-card-3d todo-cal-mini-card">
            <div className="todo-cal-mini-header">
              <button
                type="button"
                className="cal-nav-btn"
                onClick={() =>
                  setViewMonthDate(
                    new Date(
                      viewMonthDate.getFullYear(),
                      viewMonthDate.getMonth() - 1,
                      1,
                    ),
                  )
                }
              >
                &lt;
              </button>
              <span className="todo-cal-mini-month">
                {viewMonthDate.toLocaleDateString("id-ID", {
                  month: "long",
                  year: "numeric",
                })}
              </span>
              <button
                type="button"
                className="cal-nav-btn"
                onClick={() =>
                  setViewMonthDate(
                    new Date(
                      viewMonthDate.getFullYear(),
                      viewMonthDate.getMonth() + 1,
                      1,
                    ),
                  )
                }
              >
                &gt;
              </button>
            </div>

            <div className="todo-cal-mini-weekdays">
              {DAYS_SHORT.map((d) => (
                <span key={d}>{d.slice(0, 1)}</span>
              ))}
            </div>

            <div className="todo-cal-mini-grid">
              {monthGridCells.map((cell) => {
                const hasUrgent = cell.tasks.some((t) => !t.done && t.priority === "urgent");
                const hasMedium = cell.tasks.some((t) => !t.done && t.priority === "medium");
                const hasLow = cell.tasks.some((t) => !t.done && t.priority === "low");

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    className={`todo-cal-mini-day ${
                      !cell.isCurrentMonth ? "muted" : ""
                    } ${cell.isToday ? "today" : ""} ${
                      cell.isSelected ? "selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedDate(cell.dateObj);
                      if (cell.dateObj.getMonth() !== viewMonthDate.getMonth()) {
                        setViewMonthDate(
                          new Date(
                            cell.dateObj.getFullYear(),
                            cell.dateObj.getMonth(),
                            1,
                          ),
                        );
                      }
                    }}
                  >
                    <span>{cell.dayNum}</span>
                    {(hasUrgent || hasMedium || hasLow) && (
                      <div className="mini-day-dots">
                        {hasUrgent && <span className="dot urgent" />}
                        {hasMedium && <span className="dot medium" />}
                        {hasLow && <span className="dot low" />}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* QUEUE PANEL (REFERENSI 1) */}
          <div className="clay-card-3d todo-cal-queue-card">
            <div className="pomodoro-mode-switch-group todo-cal-queue-tabs">
              <button
                type="button"
                className={`pomodoro-mode-btn ${sideTab === "active" ? "active" : ""}`}
                onClick={() => setSideTab("active")}
              >
                Belum Selesai ({filteredTodos.filter((t) => !t.done).length})
              </button>
              <button
                type="button"
                className={`pomodoro-mode-btn ${sideTab === "done" ? "active" : ""}`}
                onClick={() => setSideTab("done")}
              >
                Selesai ({filteredTodos.filter((t) => t.done).length})
              </button>
            </div>

            <div className="todo-cal-queue-list">
              {sideQueueTasks.length > 0 ? (
                sideQueueTasks.map((t) => (
                  <div
                    key={t.id}
                    className={`todo-cal-queue-item priority-${t.priority || "medium"} ${
                      t.done ? "is-done" : ""
                    }`}
                    onClick={() => {
                      const [y, m, d] = t.dateKey.split("-").map(Number);
                      if (y && m && d) {
                        const targetD = new Date(y, m - 1, d);
                        setSelectedDate(targetD);
                        setViewMonthDate(new Date(y, m - 1, 1));
                      }
                      setDetailTodo(t);
                    }}
                  >
                    <div className="queue-item-body">
                      <span className={`queue-item-title ${t.done ? "done" : ""}`}>
                        {t.title}
                      </span>
                      <span className="queue-item-meta">
                        📅 {formatIndoDate(t.dateKey)} • ⏰ {t.timeStr}
                      </span>
                      <div className="queue-item-tags">
                        <span className="queue-cat-badge">{t.category}</span>
                        <span className={`queue-prio-badge ${t.priority}`}>
                          {priorityLabelMap[t.priority] || "Medium"}
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      className="clay-checkbox"
                      checked={Boolean(t.done)}
                      onChange={() => onToggleDone(t.id, t.done)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                ))
              ) : (
                <div className="todo-cal-queue-empty">
                  <span>{sideTab === "active" ? "🎉" : "📝"}</span>
                  <p>
                    {sideTab === "active"
                      ? "Semua tugas sudah beres!"
                      : "Belum ada tugas yang selesai."}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              className="clay-btn-primary todo-cal-queue-add-btn"
              onClick={() => onOpenCreateModal(selectedDateKey, "23:59")}
            >
              + Tambah Tugas Baru
            </button>
          </div>
        </div>
      </div>

      {/* MODAL DETAIL TUGAS SAAT DIKLIK DARI KALENDER */}
      {detailTodo && (
        <div
          className="clay-modal-overlay"
          onClick={() => setDetailTodo(null)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">
                  {detailTodo.done ? "✅" : "📌"}
                </span>
                <div>
                  <h3 className="clay-card-title">Detail Tugas</h3>
                  <p className="clay-card-subtitle">
                    {formatIndoDate(detailTodo.dateKey)} • Pukul {detailTodo.timeStr}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="clay-modal-close-btn"
                onClick={() => setDetailTodo(null)}
              >
                ✕
              </button>
            </div>

            <div className="clay-modal-form" style={{ paddingBottom: "8px" }}>
              <div className="todo-cal-detail-card">
                <h4 className={`todo-cal-detail-title ${detailTodo.done ? "done" : ""}`}>
                  {detailTodo.title}
                </h4>
                <div className="todo-cal-detail-meta">
                  <span className="queue-cat-badge">🏷️ {detailTodo.category}</span>
                  <span className={`queue-prio-badge ${detailTodo.priority}`}>
                    🔥 Prioritas: {priorityLabelMap[detailTodo.priority] || "Medium"}
                  </span>
                  <span className={`detail-status-pill ${detailTodo.done ? "done" : "pending"}`}>
                    {detailTodo.done ? "✅ Sudah Selesai" : "⏳ Belum Selesai"}
                  </span>
                </div>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-confirm-danger hub-btn-half"
                  onClick={async (e) => {
                    const targetId = detailTodo.id;
                    setDetailTodo(null);
                    await onDeleteTodo(e, targetId);
                  }}
                >
                  🗑️ Hapus Tugas
                </button>
                <button
                  type="button"
                  className="clay-btn-primary hub-btn-half"
                  onClick={() => {
                    onToggleDone(detailTodo.id, detailTodo.done);
                    setDetailTodo(null);
                  }}
                >
                  {detailTodo.done ? "Tandai Belum Selesai" : "✓ Tandai Selesai"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
