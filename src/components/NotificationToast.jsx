import { useState, useEffect } from "react";

export default function NotificationToast() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handleNotification = (e) => {
      if (!e.detail) return;
      const newToast = e.detail;

      setToasts((prev) => [newToast, ...prev].slice(0, 5)); // Maksimal 5 toast sekaligus
    };

    window.addEventListener("app-notification", handleNotification);
    return () => window.removeEventListener("app-notification", handleNotification);
  }, []);

  const handleDismiss = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div className="clay-toast-portal" aria-live="polite">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={() => handleDismiss(toast.id)} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      triggerDismiss();
    }, toast.duration || 4200);

    return () => clearTimeout(timer);
  }, [toast.duration]);

  const triggerDismiss = () => {
    setIsExiting(true);
    setTimeout(() => {
      onDismiss();
    }, 320); // Tunggu animasi exit selesai
  };

  // Status Icons & Theme Styling
  const statusMeta = {
    success: {
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ),
      badgeText: "SUCCESS",
      themeClass: "toast-theme-success",
      accentEmoji: "🌸",
    },
    error: {
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </svg>
      ),
      badgeText: "ERROR",
      themeClass: "toast-theme-error",
      accentEmoji: "🚨",
    },
    warning: {
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      ),
      badgeText: "WARNING",
      themeClass: "toast-theme-warning",
      accentEmoji: "⚠️",
    },
    info: {
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      ),
      badgeText: "INFO",
      themeClass: "toast-theme-info",
      accentEmoji: "💡",
    },
  };

  const currentMeta = statusMeta[toast.type] || statusMeta.info;

  return (
    <div
      className={`clay-toast-card ${currentMeta.themeClass} ${isExiting ? "toast-exit" : "toast-enter"}`}
      role="alert"
    >
      <div className="clay-toast-glow" />

      {/* Kolom Kiri: Icon Status 3D Bubble */}
      <div className="clay-toast-icon-wrap">
        <span className="toast-icon-svg">{currentMeta.icon}</span>
        <span className="toast-emoji-badge">{currentMeta.accentEmoji}</span>
      </div>

      {/* Konten Notifikasi */}
      <div className="clay-toast-content">
        <div className="clay-toast-header-row">
          <span className="toast-status-badge">{currentMeta.badgeText}</span>
          <h5 className="clay-toast-title">{toast.title}</h5>
        </div>
        {toast.message && <p className="clay-toast-message">{toast.message}</p>}
      </div>

      {/* Tombol Tutup Silang */}
      <button
        type="button"
        className="clay-toast-close-btn"
        onClick={triggerDismiss}
        title="Tutup Notifikasi"
      >
        ✕
      </button>

      {/* Progress Bar Durasi Berjalan */}
      <div className="clay-toast-progress-track">
        <div
          className="clay-toast-progress-bar"
          style={{ animationDuration: `${toast.duration || 4200}ms` }}
        />
      </div>
    </div>
  );
}
