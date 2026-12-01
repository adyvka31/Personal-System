import { useState, useEffect, useCallback } from "react";

export default function ConfirmDialog() {
  const [dialog, setDialog] = useState(null);

  const handleClose = useCallback(
    (result) => {
      if (dialog?.resolve) {
        dialog.resolve(result);
      }
      setDialog(null);
    },
    [dialog],
  );

  useEffect(() => {
    const handleConfirmRequest = (e) => {
      if (!e.detail) return;
      setDialog(e.detail);
    };

    window.addEventListener("app-confirm-request", handleConfirmRequest);
    return () =>
      window.removeEventListener("app-confirm-request", handleConfirmRequest);
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClose(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog, handleClose]);

  if (!dialog) return null;

  const variantMeta = {
    danger: {
      icon: "🗑️",
      badgeClass: "confirm-badge-danger",
      confirmBtnClass: "clay-btn-confirm-danger",
    },
    warning: {
      icon: "🔄",
      badgeClass: "confirm-badge-warning",
      confirmBtnClass: "clay-btn-primary",
    },
    add: {
      icon: "➕",
      badgeClass: "confirm-badge-add",
      confirmBtnClass: "clay-btn-primary",
    },
    edit: {
      icon: "✏️",
      badgeClass: "confirm-badge-info",
      confirmBtnClass: "clay-btn-primary",
    },
    info: {
      icon: "💾",
      badgeClass: "confirm-badge-info",
      confirmBtnClass: "clay-btn-primary",
    },
  };

  const meta = variantMeta[dialog.variant] || variantMeta.info;

  return (
    <div
      className="clay-confirm-overlay"
      onClick={() => handleClose(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="clay-confirm-title"
    >
      <div
        className="clay-confirm-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="clay-confirm-body">
          <div className={`clay-confirm-icon-badge ${meta.badgeClass}`}>
            <span>{meta.icon}</span>
          </div>
          <h3 id="clay-confirm-title" className="clay-confirm-title">
            {dialog.title}
          </h3>
          <p className="clay-confirm-message">{dialog.message}</p>
        </div>

        <div className="clay-confirm-actions">
          <button
            type="button"
            className="pomodoro-reset-btn hub-btn-half"
            onClick={() => handleClose(false)}
          >
            {dialog.cancelText || "Batal"}
          </button>
          <button
            type="button"
            className={`${meta.confirmBtnClass} hub-btn-half`}
            onClick={() => handleClose(true)}
            autoFocus
          >
            {dialog.confirmText || "Ya, Lanjutkan"}
          </button>
        </div>
      </div>
    </div>
  );
}
