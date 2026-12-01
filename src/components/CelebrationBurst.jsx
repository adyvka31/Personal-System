import { useEffect, useRef, useState } from "react";

const CELEBRATION_COLORS = [
  "#b292e3",
  "#f472b6",
  "#34d399",
  "#fbbf24",
  "#60a5fa",
  "#a78bfa",
  "#fb7185",
  "#c084fc",
];

const CELEBRATION_MESSAGES = [
  "💖 Kamu Hebat Banget Hari Ini! Terus Bersinar yaa ✨🎉",
  "🌟 Semangat Terus Sayang! Impianmu Semakin Dekat 💜🚀",
  "🎀 Bangga Banget Sama Usaha Kamu! You're Doing Amazing ✨🌸",
];

function playCelebrationChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.58);
    });
  } catch {
    // abaikan jika audio context diblokir browser
  }
}

export default function CelebrationBurst({ triggerCount }) {
  const canvasRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  const bannerText = triggerCount
    ? CELEBRATION_MESSAGES[(triggerCount - 1) % CELEBRATION_MESSAGES.length]
    : "";

  useEffect(() => {
    if (!triggerCount) return undefined;

    playCelebrationChime();
    const showTimer = setTimeout(() => setIsVisible(true), 0);

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const W = window.innerWidth;
    const H = window.innerHeight;
    const particles = [];

    const spawnBurst = (originX, originY, count, baseAngle, spread) => {
      for (let i = 0; i < count; i += 1) {
        const angle = baseAngle + (Math.random() - 0.5) * spread;
        const speed = 5 + Math.random() * 11;
        const shapes = ["rect", "circle", "heart", "star"];
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.5,
          gravity: 0.24 + Math.random() * 0.12,
          drag: 0.985,
          size: 7 + Math.random() * 7,
          color:
            CELEBRATION_COLORS[
              Math.floor(Math.random() * CELEBRATION_COLORS.length)
            ],
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.24,
          alpha: 1,
        });
      }
    };

    // Meriam konfeti meriah dari kiri, kanan, dan tengah bawah
    spawnBurst(W * 0.12, H * 0.88, 55, -Math.PI * 0.35, Math.PI * 0.45);
    spawnBurst(W * 0.88, H * 0.88, 55, -Math.PI * 0.65, Math.PI * 0.45);
    spawnBurst(W * 0.5, H * 0.82, 70, -Math.PI * 0.5, Math.PI * 0.68);

    const startTime = performance.now();
    let rafId = null;

    const drawHeart = (size) => {
      const s = size * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.4);
      ctx.bezierCurveTo(-s, -s * 0.4, -s * 0.5, -s * 1.1, 0, -s * 0.35);
      ctx.bezierCurveTo(s * 0.5, -s * 1.1, s, -s * 0.4, 0, s * 0.4);
      ctx.fill();
    };

    const drawStar = (size) => {
      const spikes = 5;
      const outer = size * 0.6;
      const inner = size * 0.28;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i += 1) {
        const rad = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / spikes - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
    };

    const tick = (now) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      let alive = 0;
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        if (elapsed > 2200) {
          p.alpha = Math.max(0, p.alpha - 0.028);
        }
        if (p.alpha <= 0 || p.y > window.innerHeight + 60) continue;

        alive += 1;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === "rect") {
          ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        } else if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "heart") {
          drawHeart(p.size);
        } else {
          drawStar(p.size);
        }
        ctx.restore();
      }

      if (alive > 0 && elapsed < 4000) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    rafId = requestAnimationFrame(tick);
    const hideTimer = setTimeout(() => setIsVisible(false), 3400);

    return () => {
      window.removeEventListener("resize", resize);
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [triggerCount]);

  if (!triggerCount) return null;

  return (
    <div className="celebration-overlay-root" aria-live="polite">
      <canvas ref={canvasRef} className="celebration-confetti-canvas" />
      {isVisible && bannerText && (
        <div className="celebration-floating-banner fade-in">
          {bannerText}
        </div>
      )}
    </div>
  );
}
