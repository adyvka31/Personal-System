import { useState, useEffect, useCallback } from "react";
import { stopAzanAudio, playAzanAudio } from "../utils/prayerUtils";

export default function NotificationToast() {
  const [activeToast, setActiveToast] = useState(null);
  const [azanToast, setAzanToast] = useState(null);

  useEffect(() => {
    const handleNotification = (e) => {
      if (!e.detail) return;
      if (e.detail.isAzan || e.detail.persistent) {
        setAzanToast(e.detail);
        return;
      }
      // Maksimal 1 notifikasi non-azan aktif; notifikasi baru otomatis menggantikan yang lama
      setActiveToast(e.detail);
    };

    window.addEventListener("app-notification", handleNotification);
    return () => window.removeEventListener("app-notification", handleNotification);
  }, []);

  if (!activeToast && !azanToast) return null;

  return (
    <div className="clay-toast-portal" aria-live="polite">
      {azanToast && (
        <ToastItem
          key={azanToast.id}
          toast={azanToast}
          onDismiss={() =>
            setAzanToast((curr) => (curr && curr.id === azanToast.id ? null : curr))
          }
        />
      )}
      {activeToast && (
        <ToastItem
          key={activeToast.id}
          toast={activeToast}
          onDismiss={() =>
            setActiveToast((curr) => (curr && curr.id === activeToast.id ? null : curr))
          }
        />
      )}
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  const [isExiting, setIsExiting] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const triggerDismiss = useCallback(() => {
    setIsExiting(true);
    setTimeout(() => {
      onDismiss();
    }, 280);
  }, [onDismiss]);

  useEffect(() => {
    if (toast.persistent || toast.isAzan) {
      const handleAzanEnd = () => {
        triggerDismiss();
      };
      const handleAutoplayBlocked = () => {
        setAutoplayBlocked(true);
      };
      const handlePlaybackStarted = () => {
        setAutoplayBlocked(false);
      };
      window.addEventListener("azan-playback-ended", handleAzanEnd);
      window.addEventListener("azan-playback-stopped", handleAzanEnd);
      window.addEventListener("azan-autoplay-blocked", handleAutoplayBlocked);
      window.addEventListener("azan-playback-started", handlePlaybackStarted);
      return () => {
        window.removeEventListener("azan-playback-ended", handleAzanEnd);
        window.removeEventListener("azan-playback-stopped", handleAzanEnd);
        window.removeEventListener("azan-autoplay-blocked", handleAutoplayBlocked);
        window.removeEventListener("azan-playback-started", handlePlaybackStarted);
      };
    }

    const timer = setTimeout(() => {
      triggerDismiss();
    }, toast.duration || 3800);

    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, toast.persistent, toast.isAzan, triggerDismiss]);

  const handleCloseOrStop = () => {
    if (toast.isAzan) {
      stopAzanAudio();
    }
    triggerDismiss();
  };

  // Status Icons & Theme Styling disesuaikan per action
  const statusMeta = {
    success: {
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ),
      badgeText: "TERSIMPAN",
      themeClass: "toast-theme-success",
      accentEmoji: "✨",
    },
    edit: {
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      ),
      badgeText: "DIPERBARUI",
      themeClass: "toast-theme-edit",
      accentEmoji: "✏️",
    },
    delete: {
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      ),
      badgeText: "TERHAPUS",
      themeClass: "toast-theme-delete",
      accentEmoji: "🗑️",
    },
    reset: {
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="23 4 23 10 17 10" />
          <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
        </svg>
      ),
      badgeText: "DIRESET",
      themeClass: "toast-theme-warning",
      accentEmoji: "🔄",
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
      badgeText: "PERHATIAN",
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
    azan: {
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      ),
      badgeText: "AZAN",
      themeClass: "toast-theme-azan",
      accentEmoji: "🕌",
    },
  };

  const meta = statusMeta[toast.type] || statusMeta.info;

  return (
    <div
      className={`clay-toast-card ${meta.themeClass} ${isExiting ? "toast-exit" : "toast-enter"}`}
      role="alert"
    >
      <div className="clay-toast-icon-wrap">
        {meta.icon}
        <span className="toast-emoji-badge">{meta.accentEmoji}</span>
      </div>

      <div className="clay-toast-content">
        <div className="clay-toast-header-row">
          <span className="toast-status-badge">{meta.badgeText}</span>
          <h4 className="clay-toast-title">{toast.title}</h4>
        </div>
        {toast.message && <p className="clay-toast-message">{toast.message}</p>}
        {toast.isAzan && (
          <div className="toast-azan-actions">
            <span className="toast-azan-playing-label">
              <i className="toast-azan-live-dot" />
              {autoplayBlocked
                ? "Suara otomatis diblokir browser — ketuk Putar:"
                : "Azan sedang berkumandang..."}
            </span>
            {autoplayBlocked ? (
              <button
                type="button"
                className="toast-azan-stop-btn"
                onClick={() => {
                  setAutoplayBlocked(false);
                  playAzanAudio();
                }}
              >
                🔊 Putar Azan
              </button>
            ) : (
              <button
                type="button"
                className="toast-azan-stop-btn"
                onClick={handleCloseOrStop}
              >
                ⏹ Stop Azan
              </button>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        className="clay-toast-close-btn"
        onClick={handleCloseOrStop}
        aria-label={toast.isAzan ? "Stop Azan & Tutup" : "Tutup Notifikasi"}
        title={toast.isAzan ? "Stop Azan" : "Tutup"}
      >
        ✕
      </button>

      {/* Progress Bar Countdown (atau indikator live azan untuk toast persisten) */}
      <div className="clay-toast-progress-track">
        {toast.persistent || toast.isAzan ? (
          <div className="toast-azan-live-bar" />
        ) : (
          <div
            className="clay-toast-progress-bar"
            style={{ animationDuration: `${toast.duration || 3800}ms` }}
          />
        )}
      </div>
    </div>
  );
}
