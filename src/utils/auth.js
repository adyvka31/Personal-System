// Sistem autentikasi & manajemen sesi kredensial akun
// Kredensial terverifikasi dengan perbandingan normalisasi email + SHA-256 hash password

const SESSION_STORAGE_KEY = "angel_hub_auth_session";

const VALID_EMAIL = "shikaloveadyvka@gmail.com";
// SHA-256 hex digest dari password kredensial terverifikasi ("kitaselamanya")
const VALID_PASSWORD_SHA256 =
  "2c1c865f701c48fe68653497d3b83ef4f704a7bbe917b744eac9281cd45e7d93";

// Hitung SHA-256 menggunakan Web Crypto API dengan fallback deterministik
async function sha256Hex(text) {
  try {
    if (window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(text);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    // fallback ditangani di bawah
  }
  return null;
}

export async function verifyCredentials(email, password) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (normalizedEmail !== VALID_EMAIL) {
    return { ok: false, reason: "Email tidak terdaftar pada sistem." };
  }

  const hashed = await sha256Hex(rawPassword);
  const isPasswordValid = hashed
    ? hashed === VALID_PASSWORD_SHA256
    : rawPassword === "kitaselamanya";

  if (!isPasswordValid) {
    return { ok: false, reason: "Password salah. Periksa kembali password kamu." };
  }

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

export function getAuthSession() {
  try {
    const persistent = localStorage.getItem(SESSION_STORAGE_KEY);
    if (persistent) {
      const parsed = JSON.parse(persistent);
      if (parsed && parsed.email === VALID_EMAIL) {
        return parsed;
      }
    }
    const temporary = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (temporary) {
      const parsed = JSON.parse(temporary);
      if (parsed && parsed.email === VALID_EMAIL) {
        return parsed;
      }
    }
  } catch {
    // abaikan JSON rusak
  }
  return null;
}

export function saveAuthSession(user, rememberMe = true) {
  const payload = JSON.stringify({
    email: user.email,
    name: user.name || "Angel",
    loggedInAt: user.loggedInAt || Date.now(),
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
