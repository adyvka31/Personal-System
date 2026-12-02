// =========================================================================
// CUSTOM NOTIFICATION DISPATCHER, HELPER & DAILY LOG
// =========================================================================

const DAILY_LOG_STORAGE_KEY = "bubuy_daily_header_notifications";

const getTodayKey = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const getDailyHeaderNotifications = () => {
  if (typeof window === "undefined") return [];
  const todayKey = getTodayKey();
  try {
    const raw = localStorage.getItem(DAILY_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed.dateKey !== todayKey) {
      // Reset otomatis setiap hari berganti
      localStorage.setItem(
        DAILY_LOG_STORAGE_KEY,
        JSON.stringify({ dateKey: todayKey, items: [] }),
      );
      return [];
    }
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch {
    return [];
  }
};

export const clearDailyHeaderNotifications = () => {
  if (typeof window === "undefined") return;
  const todayKey = getTodayKey();
  try {
    localStorage.setItem(
      DAILY_LOG_STORAGE_KEY,
      JSON.stringify({ dateKey: todayKey, items: [] }),
    );
    window.dispatchEvent(new CustomEvent("app-daily-notif-updated"));
  } catch (err) {
    console.warn("Gagal mengosongkan log notifikasi harian:", err);
  }
};

const pushDailyHeaderNotification = ({ id, type, title, message }) => {
  if (typeof window === "undefined") return;
  const todayKey = getTodayKey();
  const existing = getDailyHeaderNotifications();
  const timeStr = new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const entry = {
    id,
    type,
    title,
    message,
    time: `Hari ini, ${timeStr}`,
    createdAt: Date.now(),
    read: false,
  };
  const updated = [entry, ...existing].slice(0, 25);
  try {
    localStorage.setItem(
      DAILY_LOG_STORAGE_KEY,
      JSON.stringify({ dateKey: todayKey, items: updated }),
    );
    window.dispatchEvent(new CustomEvent("app-daily-notif-updated"));
  } catch (err) {
    console.warn("Gagal mengosongkan log notifikasi harian:", err);
  }
};

export const markAllDailyHeaderNotificationsRead = () => {
  if (typeof window === "undefined") return;
  const todayKey = getTodayKey();
  const existing = getDailyHeaderNotifications();
  const updated = existing.map((item) => ({ ...item, read: true }));
  try {
    localStorage.setItem(
      DAILY_LOG_STORAGE_KEY,
      JSON.stringify({ dateKey: todayKey, items: updated }),
    );
    window.dispatchEvent(new CustomEvent("app-daily-notif-updated"));
  } catch (err) {
    console.warn("Gagal mengosongkan log notifikasi harian:", err);
  }
};

export const showNotification = ({
  type = "info", // "success" | "edit" | "delete" | "reset" | "warning" | "error" | "info" | "azan"
  title = "",
  message = "",
  duration = 3800,
  persistent = false,
  isAzan = false,
}) => {
  if (typeof window === "undefined") return;

  const defaultTitles = {
    success: "Berhasil Disimpan ✨",
    edit: "Berhasil Diperbarui ✏️",
    delete: "Berhasil Dihapus 🗑️",
    reset: "Berhasil Direset 🔄",
    warning: "Perhatian 💡",
    error: "Terjadi Kendala ⚠️",
    info: "Pemberitahuan ℹ️",
    azan: "Waktunya Sholat 🕌",
  };

  const resolvedTitle = title || defaultTitles[type] || "Informasi";
  const id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

  pushDailyHeaderNotification({
    id,
    type,
    title: resolvedTitle,
    message,
  });

  const event = new CustomEvent("app-notification", {
    detail: {
      id,
      type,
      title: resolvedTitle,
      message,
      duration,
      persistent: Boolean(persistent),
      isAzan: Boolean(isAzan),
      createdAt: Date.now(),
    },
  });

  window.dispatchEvent(event);
};

export const notifyAzan = (message, title = "Waktunya Sholat 🕌") => {
  showNotification({
    type: "azan",
    title,
    message,
    duration: 0,
    persistent: true,
    isAzan: true,
  });
};

export const notifySuccess = (message, title = "Berhasil Disimpan ✨") => {
  showNotification({ type: "success", title, message, duration: 3800 });
};

export const notifyEdit = (message, title = "Berhasil Diperbarui ✏️") => {
  showNotification({ type: "edit", title, message, duration: 3800 });
};

export const notifyDelete = (message, title = "Data Dihapus 🗑️") => {
  showNotification({ type: "delete", title, message, duration: 3800 });
};

export const notifyReset = (message, title = "Data Direset 🔄") => {
  showNotification({ type: "reset", title, message, duration: 3800 });
};

export const notifyError = (message, title = "Terjadi Kendala ⚠️") => {
  showNotification({ type: "error", title, message, duration: 4500 });
};

export const notifyWarning = (message, title = "Perhatian 💡") => {
  showNotification({ type: "warning", title, message, duration: 4200 });
};

export const notifyInfo = (message, title = "Pemberitahuan ℹ️") => {
  showNotification({ type: "info", title, message, duration: 3800 });
};

// Global interceptor agar alert native otomatis memakai Custom Toast
if (typeof window !== "undefined") {
  window.showNotification = showNotification;
  window.notifySuccess = notifySuccess;
  window.notifyEdit = notifyEdit;
  window.notifyDelete = notifyDelete;
  window.notifyReset = notifyReset;
  window.notifyError = notifyError;
  window.notifyWarning = notifyWarning;
  window.notifyInfo = notifyInfo;

  window.alert = (msg) => {
    const text = String(msg || "");
    const lower = text.toLowerCase();
    const isError = lower.includes("gagal") || lower.includes("error") || lower.includes("tidak mencukupi");
    const isDelete = lower.includes("hapus");
    const isSuccess = lower.includes("berhasil") || lower.includes("sukses");
    const isWarning = lower.includes("minimal") || lower.includes("perlu") || lower.includes("pilih");

    showNotification({
      type: isError ? "error" : isDelete ? "delete" : isSuccess ? "success" : isWarning ? "warning" : "info",
      title: isError ? "Perhatian" : isDelete ? "Data Dihapus" : isSuccess ? "Berhasil! ✨" : "Pemberitahuan",
      message: text,
      duration: 4000,
    });
  };
}
