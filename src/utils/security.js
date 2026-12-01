/**
 * Utilitas keamanan aplikasi:
 * - Constant-time string comparison (mencegah timing side-channel)
 * - SHA-256 hashing (Web Crypto + fallback pure-JS untuk non-HTTPS LAN)
 * - Session integrity signing (anti-tampering localStorage/sessionStorage)
 * - Brute-force rate limiter login
 * - Sanitasi input & URL aman (anti XSS / javascript: injection)
 */

const SESSION_SIGNING_SECRET = "fmtu-session-seal-2026-v1";
const RATE_LIMIT_KEY = "fmtu_login_rate_limit";
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60 * 1000;

export function constantTimeEqual(a, b) {
  const strA = String(a ?? "");
  const strB = String(b ?? "");
  const maxLen = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;
  for (let i = 0; i < maxLen; i += 1) {
    const charA = i < strA.length ? strA.charCodeAt(i) : 0;
    const charB = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= charA ^ charB;
  }
  return diff === 0;
}

// Fallback SHA-256 murni JS ketika window.crypto.subtle tidak tersedia (mis. http://192.168.x.x)
function fallbackSha256Hex(ascii) {
  const rightRotate = (value, amount) =>
    (value >>> amount) | (value << (32 - amount));

  const maxWord = Math.pow(2, 32);
  const words = [];
  const asciiBitLength = ascii.length * 8;

  let hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate += 1) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      primeCounter += 1;
    }
  }

  let input = `${ascii}\x80`;
  while ((input.length % 64) - 56) input += "\x00";
  for (let i = 0; i < input.length; i += 1) {
    const j = input.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength | 0;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash;
    hash = hash.slice(0, 8);

    for (let i = 0; i < 64; i += 1) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);

      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
    }

    for (let i = 0; i < 8; i += 1) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  let result = "";
  for (let i = 0; i < 8; i += 1) {
    for (let j = 3; j + 1; j -= 1) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

export async function sha256Hex(text) {
  const input = String(text ?? "");
  try {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const buf = await window.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // fallback ditangani di bawah
  }
  return fallbackSha256Hex(unescape(encodeURIComponent(input)));
}

export function computeSessionSealSync(payload) {
  const canonical = `${SESSION_SIGNING_SECRET}|${payload.email}|${payload.sessionDateKey}|${payload.expiresAt}|${payload.nonce}`;
  return fallbackSha256Hex(canonical);
}

export function verifySessionSeal(payload) {
  if (
    !payload ||
    typeof payload !== "object" ||
    !payload.seal ||
    !payload.nonce ||
    !payload.sessionDateKey ||
    !payload.expiresAt
  ) {
    return false;
  }
  const expected = computeSessionSealSync(payload);
  return constantTimeEqual(payload.seal, expected);
}

// --- RATE LIMITER ANTI BRUTE-FORCE LOGIN ---
export function getLoginRateLimitStatus() {
  try {
    const raw = sessionStorage.getItem(RATE_LIMIT_KEY);
    if (!raw) return { blocked: false, remainingSeconds: 0, attempts: 0 };
    const parsed = JSON.parse(raw);
    const now = Date.now();
    if (parsed.lockedUntil && now < parsed.lockedUntil) {
      return {
        blocked: true,
        remainingSeconds: Math.ceil((parsed.lockedUntil - now) / 1000),
        attempts: parsed.attempts || MAX_LOGIN_ATTEMPTS,
      };
    }
    if (parsed.lockedUntil && now >= parsed.lockedUntil) {
      sessionStorage.removeItem(RATE_LIMIT_KEY);
      return { blocked: false, remainingSeconds: 0, attempts: 0 };
    }
    return { blocked: false, remainingSeconds: 0, attempts: parsed.attempts || 0 };
  } catch {
    return { blocked: false, remainingSeconds: 0, attempts: 0 };
  }
}

export function recordFailedLoginAttempt() {
  const current = getLoginRateLimitStatus();
  const nextAttempts = (current.attempts || 0) + 1;
  const lockedUntil =
    nextAttempts >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_DURATION_MS : null;

  try {
    sessionStorage.setItem(
      RATE_LIMIT_KEY,
      JSON.stringify({ attempts: nextAttempts, lockedUntil }),
    );
  } catch {
    // abaikan error kuota storage
  }

  return {
    attempts: nextAttempts,
    remainingTries: Math.max(0, MAX_LOGIN_ATTEMPTS - nextAttempts),
    lockedUntil,
  };
}

export function resetLoginRateLimit() {
  try {
    sessionStorage.removeItem(RATE_LIMIT_KEY);
  } catch {
    // abaikan
  }
}

// --- SANITASI INPUT & PAYLOAD ---
export function sanitizeText(value, maxLength = 500) {
  const raw = String(value ?? "");
  let cleaned = "";
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 10 || code === 13 || code === 9) {
      cleaned += raw[i];
    }
  }
  return cleaned.trim().slice(0, maxLength);
}

export function isSafeMediaUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed) || /^blob:/i.test(trimmed)) return true;
  return false;
}
