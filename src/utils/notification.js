// =========================================================================
// CUSTOM NOTIFICATION DISPATCHER & HELPER
// =========================================================================
export const showNotification = ({
  type = "info", // "success" | "error" | "warning" | "info"
  title = "",
  message = "",
  duration = 4200,
}) => {
  if (typeof window === "undefined") return;

  const event = new CustomEvent("app-notification", {
    detail: {
      id: `toast_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      type,
      title: title || (type === "success" ? "Berhasil!" : type === "error" ? "Peringatan" : type === "warning" ? "Perhatian" : "Informasi"),
      message,
      duration,
      createdAt: Date.now(),
    },
  });

  window.dispatchEvent(event);
};

export const notifySuccess = (message, title = "Berhasil Disimpan! ✨") => {
  showNotification({ type: "success", title, message, duration: 4200 });
};

export const notifyError = (message, title = "Terjadi Kendala ⚠️") => {
  showNotification({ type: "error", title, message, duration: 4800 });
};

export const notifyWarning = (message, title = "Perhatian 💡") => {
  showNotification({ type: "warning", title, message, duration: 4500 });
};

export const notifyInfo = (message, title = "Pemberitahuan ℹ️") => {
  showNotification({ type: "info", title, message, duration: 4200 });
};

// Global interceptor agar alert native otomatis memakai Custom Toast
if (typeof window !== "undefined") {
  window.showNotification = showNotification;
  window.notifySuccess = notifySuccess;
  window.notifyError = notifyError;
  window.notifyWarning = notifyWarning;
  window.notifyInfo = notifyInfo;

  window.alert = (msg) => {
    const text = String(msg || "");
    const isError = text.toLowerCase().includes("gagal") || text.toLowerCase().includes("error") || text.toLowerCase().includes("tidak mencukupi");
    const isSuccess = text.toLowerCase().includes("berhasil") || text.toLowerCase().includes("sukses");
    const isWarning = text.toLowerCase().includes("minimal") || text.toLowerCase().includes("perlu") || text.toLowerCase().includes("pilih");

    showNotification({
      type: isError ? "error" : isSuccess ? "success" : isWarning ? "warning" : "info",
      title: isError ? "Perhatian" : isSuccess ? "Berhasil! ✨" : "Pemberitahuan",
      message: text,
      duration: 4500,
    });
  };
}
