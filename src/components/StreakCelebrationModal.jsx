import { useState, useEffect, useMemo } from "react";
import { subscribeStreakCelebration } from "../utils/streakSystem";
import { formatDateKey, getTodayDateKey } from "../utils/dateUtils";

const WEEK_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function playStreakFanfare() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66]; // D5 - F#5 - A5 - D6

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.2, now + idx * 0.09 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.52);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.56);
    });
  } catch {
    // abaikan jika audio diblokir browser
  }
}

export default function StreakCelebrationModal() {
  const [celebration, setCelebration] = useState(null);

  useEffect(() => {
    return subscribeStreakCelebration((payload) => {
      playStreakFanfare();
      setCelebration(payload);
    });
  }, []);

  useEffect(() => {
    if (!celebration) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setCelebration(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [celebration]);

  const weekStrip = useMemo(() => {
    if (!celebration) return [];
    const activeSet = new Set(celebration.activeDates || []);
    const todayKey = getTodayDateKey();
    const d = new Date();
    const day = d.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + diffToMon);

    return WEEK_LABELS.map((label, idx) => {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + idx);
      const key = formatDateKey(cur);
      return {
        label,
        dateKey: key,
        isToday: key === todayKey,
        isActive: activeSet.has(key),
      };
    });
  }, [celebration]);

  if (!celebration) return null;

  return (
    <div
      className="clay-modal-overlay streak-celebration-overlay"
      onClick={() => setCelebration(null)}
    >
      <div
        className="clay-modal-card streak-celebration-modal fade-in"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="streak-celebration-title"
      >
        <div className="streak-modal-hero">
          <div className="streak-hero-orb" aria-hidden="true">
            <span className="streak-hero-flame">🔥</span>
          </div>
          <div className="streak-hero-number">{celebration.streak}</div>
          <h3 id="streak-celebration-title" className="streak-hero-heading">
            {celebration.streak === 1
              ? "Hari Pertama Streak Menyala!"
              : `${celebration.streak} Hari Streak Beruntun!`}
          </h3>
          <p className="streak-hero-subtitle">
            {celebration.streak > 1
              ? "Konsistensi kamu luar biasa! Api belajarmu terus menyala terang ✨"
              : "Awal yang hebat! Selesaikan tugas atau belajar lagi besok untuk menyambung apinya ✨"}
          </p>
        </div>

        {/* Strip Mingguan Gaya Duolingo */}
        <div className="streak-week-strip-card">
          <div className="streak-week-strip-row">
            {weekStrip.map((item, idx) => {
              const prevActive = idx > 0 && weekStrip[idx - 1].isActive;
              const nextActive =
                idx < weekStrip.length - 1 && weekStrip[idx + 1].isActive;
              return (
                <div key={item.dateKey} className="streak-week-slot">
                  <span
                    className={`streak-week-day-label ${item.isToday ? "is-today" : ""}`}
                  >
                    {item.label}
                  </span>
                  <div
                    className={`streak-week-connector-wrap ${
                      item.isActive ? "active" : ""
                    } ${prevActive ? "conn-left" : ""} ${nextActive ? "conn-right" : ""}`}
                  >
                    <span
                      className={`streak-week-node ${
                        item.isActive ? "lit" : "unlit"
                      } ${item.isToday ? "today-pop" : ""}`}
                    >
                      {item.isActive ? "🔥" : ""}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {celebration.label && (
          <div className="streak-trigger-chip">
            <span>✨ Diselesaikan:</span>
            <strong>{celebration.label}</strong>
          </div>
        )}

        <button
          type="button"
          className="clay-btn-primary streak-celebrate-cta"
          onClick={() => setCelebration(null)}
        >
          Lanjutkan Semangat! 🔥
        </button>
      </div>
    </div>
  );
}
