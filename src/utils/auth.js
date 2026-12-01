import { getTodayDateKey, getNextLocalMidnightMs } from "./dateUtils";
import {
  constantTimeEqual,
  sha256Hex,
  computeSessionSealSync,
  verifySessionSeal,
  getLoginRateLimitStatus,
  recordFailedLoginAttempt,
  resetLoginRateLimit,
} from "./security";

const SESSION_STORAGE_KEY = "angel_hub_auth_session";
const CREDENTIAL_SALT = "fmtu-hub-2026-v1";
const VALID_EMAIL = "shikaloveadyvka@gmail.com";
// Salted SHA-256 digest: sha256("fmtu-hub-2026-v1:<password>")
const VALID_SALTED_PASSWORD_HASH =
  "9e6a22010dfee5c8ce439e62797244402176c85af103a7705f412e200300bcc2";

function generateNonce() {
  try {
    if (window.crypto && window.crypto.getRandomValues) {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    // fallback
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function verifyCredentials(email, password) {
  const limitStatus = getLoginRateLimitStatus();
  if (limitStatus.blocked) {
    return {
      ok: false,
      blocked: true,
      remainingSeconds: limitStatus.remainingSeconds,
      reason: `Terlalu banyak percobaan gagal. Coba lagi dalam ${limitStatus.remainingSeconds} detik.`,
    };
  }

  const normalizedEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");
  const computedHash = await sha256Hex(`${CREDENTIAL_SALT}:${rawPassword}`);

  const emailMatches = constantTimeEqual(normalizedEmail, VALID_EMAIL);
  const passwordMatches = constantTimeEqual(
    computedHash,
    VALID_SALTED_PASSWORD_HASH,
  );

  if (!emailMatches || !passwordMatches) {
    const attemptInfo = recordFailedLoginAttempt();
    if (attemptInfo.lockedUntil) {
      return {
        ok: false,
        blocked: true,
        remainingSeconds: 60,
        reason:
          "Terlalu banyak percobaan salah (5x). Akun dikunci sementara selama 60 detik.",
      };
    }
    return {
      ok: false,
      blocked: false,
      reason: `Email atau password salah. Sisa percobaan: ${attemptInfo.remainingTries}x.`,
    };
  }

  resetLoginRateLimit();

  return {
    ok: true,
    user: {
      email: VALID_EMAIL,
      name: "Angel",
      displayName: "Angel & Adyvka",
      role: "System & Dream Hub",
      loggedInAt: Date.now(),
    },
  };
}

function readRawSession() {
  try {
    const persistent = localStorage.getItem(SESSION_STORAGE_KEY);
    if (persistent) return JSON.parse(persistent);
    const temporary = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (temporary) return JSON.parse(temporary);
  } catch {
    // abaikan payload korup
  }
  return null;
}

/**
 * Memeriksa sesi aktif dengan validasi ketat:
 * 1. Signature seal cocok (mencegah modifikasi manual di storage browser)
 * 2. Tanggal sesi cocok dengan tanggal hari ini (kadaluarsa otomatis jam 00:00 / ganti hari)
 * 3. Timestamp saat ini < expiresAt (midnight lokal)
 */
export function getAuthSessionStatus() {
  const parsed = readRawSession();
  if (!parsed) {
    return { user: null, expiredByMidnight: false };
  }

  const isSignatureValid =
    constantTimeEqual(parsed.email, VALID_EMAIL) && verifySessionSeal(parsed);

  if (!isSignatureValid) {
    clearAuthSession();
    return { user: null, expiredByMidnight: false };
  }

  const todayKey = getTodayDateKey();
  const now = Date.now();
  const isNewDayOrPastMidnight =
    parsed.sessionDateKey !== todayKey || now >= Number(parsed.expiresAt || 0);

  if (isNewDayOrPastMidnight) {
    clearAuthSession();
    return { user: null, expiredByMidnight: true };
  }

  return { user: parsed, expiredByMidnight: false };
}

export function getAuthSession() {
  return getAuthSessionStatus().user;
}

export function saveAuthSession(user, rememberMe = true) {
  const now = new Date();
  const sessionDateKey = getTodayDateKey();
  const expiresAt = getNextLocalMidnightMs(now);
  const nonce = generateNonce();

  const basePayload = {
    email: user.email,
    name: user.name || "Angel",
    loggedInAt: user.loggedInAt || now.getTime(),
    sessionDateKey,
    expiresAt,
    nonce,
  };

  const payload = JSON.stringify({
    ...basePayload,
    seal: computeSessionSealSync(basePayload),
  });

  if (rememberMe) {
    localStorage.setItem(SESSION_STORAGE_KEY, payload);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } else {
    sessionStorage.setItem(SESSION_STORAGE_KEY, payload);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

export function clearAuthSession() {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  sessionStorage.removeItem(SESSION_STORAGE_KEY);
}
