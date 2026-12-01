import { useState, useEffect } from "react";
import loginIllustration from "../assets/login-illustration.png";
import { verifyCredentials, saveAuthSession } from "../utils/auth";
import { getLoginRateLimitStatus, sanitizeText } from "../utils/security";
import { notifySuccess, notifyError, notifyInfo } from "../utils/notification";
import { askConfirm } from "../utils/confirmDialog";

export default function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [shakeCard, setShakeCard] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(
    () => getLoginRateLimitStatus().remainingSeconds || 0,
  );

  useEffect(() => {
    if (lockoutSeconds <= 0) return undefined;
    const timer = setInterval(() => {
      const next = getLoginRateLimitStatus().remainingSeconds || 0;
      setLockoutSeconds(next);
      if (next <= 0) setErrorMsg("");
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const triggerShake = () => {
    setShakeCard(true);
    setTimeout(() => setShakeCard(false), 450);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const cleanEmail = sanitizeText(email, 120);

    if (!cleanEmail || !password) {
      setErrorMsg("Email dan password wajib diisi terlebih dahulu.");
      triggerShake();
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await verifyCredentials(cleanEmail, password);
      if (!result.ok) {
        if (result.remainingSeconds) {
          setLockoutSeconds(result.remainingSeconds);
        }
        setErrorMsg(result.reason);
        triggerShake();
        notifyError(result.reason, "Gagal Masuk");
        return;
      }

      saveAuthSession(result.user, rememberMe);
      notifySuccess(
        `Selamat datang kembali, ${result.user.name}! 🩷`,
        "Login Berhasil ✨",
      );
      if (onLoginSuccess) {
        onLoginSuccess(result.user);
      }
    } catch (err) {
      console.error("Login error:", err);
      setErrorMsg("Terjadi kesalahan saat memverifikasi akun.");
      triggerShake();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    const wantsHint = await askConfirm({
      title: "Lupa Password Akun?",
      message:
        "Akun ini adalah hub pribadi khusus untuk Angel. Hubungi Adyvka jika perlu mengatur ulang akses, atau periksa kembali catatan password kesayangan kalian.",
      confirmText: "Mengerti 💜",
      cancelText: "Tutup",
      variant: "edit",
    });
    if (wantsHint) {
      notifyInfo(
        "Gunakan email akun terdaftar milikmu untuk masuk ke System & Dream Hub.",
        "Info Akses Akun 🔑",
      );
    }
  };

  return (
    <div className="login-page-fullscreen fade-in">
      {/* BACKGROUND 3D FULL 1 HALAMAN (SEAMLESS EDGE-TO-EDGE) */}
      <div className="login-illustration-backdrop" aria-hidden="true">
        <img
          src={loginIllustration}
          alt=""
          className="login-illustration-img"
        />
        <div className="login-illustration-fade" />
      </div>

      {/* PANEL KANAN: KARTU FORM LOGIN MENGAMBANG SEPERTI REFERENSI */}
      <section className="login-form-pane">
        <div className={`login-form-card ${shakeCard ? "shake-error" : ""}`}>
            <div className="login-form-header">
              <h2 className="login-form-title">Masuk ke Akunmu</h2>
              <p className="login-form-subtitle">
                Semoga bermanfaat buat kamu, incess! 💜
              </p>
            </div>

            <form className="login-form-body" onSubmit={handleSubmit} noValidate>
              {/* FIELD EMAIL (Menggunakan style .clay-form-input yang konsisten) */}
              <div className="clay-form-group">
                <label className="clay-form-label" htmlFor="login-email">
                  Alamat Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  className="clay-form-input"
                  placeholder="Masukkan email kamu..."
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg("");
                  }}
                  autoComplete="email"
                  disabled={lockoutSeconds > 0}
                  autoFocus
                />
              </div>

              {/* FIELD PASSWORD (Menggunakan style .clay-form-input yang konsisten) */}
              <div className="clay-form-group">
                <label className="clay-form-label" htmlFor="login-password">
                  Password
                </label>
                <div className="login-password-wrap">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    className="clay-form-input login-password-input"
                    placeholder="Masukkan password..."
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    autoComplete="current-password"
                    disabled={lockoutSeconds > 0}
                  />
                  <button
                    type="button"
                    className="login-eye-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Sembunyikan password" : "Lihat password"
                    }
                    title={showPassword ? "Sembunyikan" : "Tampilkan password"}
                  >
                    {showPassword ? (
                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* REMEMBER ME & FORGOT PASSWORD */}
              <div className="login-options-row">
                <label className="login-remember-label">
                  <input
                    type="checkbox"
                    className="clay-checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Ingat sesi saya</span>
                </label>
                <button
                  type="button"
                  className="login-forgot-link"
                  onClick={handleForgotPassword}
                >
                  Lupa password?
                </button>
              </div>

              {/* ERROR FEEDBACK */}
              {errorMsg && (
                <div className="login-error-banner" role="alert">
                  <span>⚠️</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* SUBMIT CTA */}
              <button
                type="submit"
                className="clay-btn-primary login-submit-btn"
                disabled={isSubmitting || lockoutSeconds > 0}
              >
                {lockoutSeconds > 0
                  ? `Tunggu ${lockoutSeconds} detik...`
                  : isSubmitting
                    ? "Memverifikasi..."
                    : "Masuk Sekarang ✨"}
              </button>
            </form>

            <p className="login-bottom-note">
              Dibuat penuh semangat oleh{" "}
              <strong className="login-note-accent">Adyvka, kesayangan kamu</strong> 🩷
            </p>
        </div>
      </section>
    </div>
  );
}
