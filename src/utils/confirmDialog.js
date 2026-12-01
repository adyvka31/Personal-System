// =========================================================================
// CUSTOM CONFIRMATION DIALOG DISPATCHER
// Menggantikan window.confirm() native dengan popup claymorphism di tengah layar
// =========================================================================

/**
 * Membuka popup konfirmasi custom di tengah layar.
 * @param {Object|string} options - Konfigurasi dialog atau pesan string langsung.
 * @returns {Promise<boolean>}
 */
export function askConfirm(options) {
  const config =
    typeof options === "string"
      ? {
          title: "Konfirmasi Tindakan",
          message: options,
          confirmText: "Ya, Lanjutkan",
          cancelText: "Batal",
          variant: "warning",
        }
      : {
          title: options.title || "Konfirmasi Tindakan",
          message: options.message || "Apakah kamu yakin ingin melanjutkan?",
          confirmText: options.confirmText || "Ya, Lanjutkan",
          cancelText: options.cancelText || "Batal",
          variant: options.variant || "danger", // "danger" | "warning" | "info"
        };

  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }

    const event = new CustomEvent("app-confirm-request", {
      detail: {
        id: `confirm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ...config,
        resolve,
      },
    });
    window.dispatchEvent(event);
  });
}
