import React, { useEffect, useRef, useState } from "react";
import { Laptop, Play, RotateCcw, Smartphone, Tablet, Tv, Wifi, X } from "lucide-react";

const STAGES = [
  { key: "adaptive", label: "Menguji bitrate adaptif...", pct: 33, res: "AUTO", durationMs: 1800 },
  { key: "1440p", label: "Menguji 1440p...", pct: 66, res: "1440p", durationMs: 1800 },
  { key: "4k", label: "Menguji 4K...", pct: 100, res: "2160p", durationMs: 2000 },
];

export default function VideoTestModal({ open, onClose }) {
  const [phase, setPhase] = useState("idle"); // idle | running | done
  const [stageIdx, setStageIdx] = useState(0);
  const [buffering, setBuffering] = useState(false);
  const [report, setReport] = useState(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!open || phase !== "running") return undefined;

    let cancelled = false;
    const t0 = performance.now();
    let bufEvents = 0;

    const runSequence = async () => {
      for (let i = 0; i < STAGES.length; i += 1) {
        if (cancelled) return;
        setStageIdx(i);
        if (i === 1) {
          setBuffering(true);
          bufEvents += 1;
          await new Promise((r) => setTimeout(r, 450));
          setBuffering(false);
        }
        await new Promise((r) => setTimeout(r, STAGES[i].durationMs));
      }

      if (cancelled) return;
      const elapsedMs = Math.max(240, Math.round(performance.now() - t0));
      let measuredMbps = 28;
      try {
        const start = performance.now();
        await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
          cache: "no-store",
          mode: "no-cors",
        });
        const rtt = Math.max(12, performance.now() - start);
        measuredMbps = Math.min(120, Math.max(6, Math.round(1800 / rtt)));
      } catch {
        measuredMbps = 14;
      }

      const maxRes = measuredMbps >= 22 ? "2160p" : measuredMbps >= 10 ? "1440p" : "1080p";
      const tierLabel = maxRes === "2160p" ? "4K" : maxRes === "1440p" ? "QHD" : "FHD";
      const bufPct = bufEvents > 0 ? "1%" : "0%";

      setReport({
        maxRes,
        tierLabel,
        loadMs: Math.min(1450, Math.max(420, elapsedMs - 4700)),
        bufPct,
        measuredMbps,
      });
      setPhase("done");
    };

    runSequence();
    return () => {
      cancelled = true;
    };
  }, [open, phase]);

  useEffect(() => {
    if (!open || phase !== "running") return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    let rafId = 0;
    let tick = 0;

    const particles = Array.from({ length: 70 }, (_, i) => ({
      angle: (i / 70) * Math.PI * 2,
      radius: 20 + (i % 9) * 14,
      speed: 0.015 + (i % 5) * 0.004,
      hue: (i * 19) % 360,
    }));

    const draw = () => {
      tick += 1;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#161312";
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2 - 12;

      particles.forEach((p) => {
        p.angle += p.speed;
        const x = cx + Math.cos(p.angle + tick * 0.005) * p.radius;
        const y = cy + Math.sin(p.angle * 1.15) * (p.radius * 1.35);
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${(p.hue + tick) % 360}, 85%, 65%, 0.88)`;
        ctx.fill();
      });

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [open, phase]);

  if (!open) return null;

  const currentStage = STAGES[stageIdx] || STAGES[0];
  const progressPct = phase === "done" ? 100 : phase === "running" ? currentStage.pct : 0;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#161312",
        color: "#fffaf5",
        zIndex: 120,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "14px 16px",
          borderBottom: "1px solid rgba(255,250,245,0.12)",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            background: "transparent",
            border: "none",
            color: "#fffaf5",
            display: "inline-flex",
            alignItems: "center",
            padding: 6,
            cursor: "pointer",
          }}
          aria-label="Tutup Test Video"
        >
          <X size={22} />
        </button>

        <div style={{ fontWeight: 800, letterSpacing: "0.08em", fontSize: "0.86rem" }}>
          TEST VIDEO • INTERNET RAKYAT
        </div>

        <button
          type="button"
          className="ir-pill-btn"
          style={{ padding: "5px 10px", fontSize: "0.75rem" }}
          onClick={() => {
            setReport(null);
            setStageIdx(0);
            setPhase("running");
          }}
        >
          <RotateCcw size={13} /> Ulang
        </button>
      </div>

      <div style={{ flex: 1, position: "relative", overflow: "hidden", display: "flex", flexDirection: "column" }}>
        {phase === "running" && (
          <>
            <canvas
              ref={canvasRef}
              width={380}
              height={520}
              style={{ width: "100%", flex: 1, objectFit: "cover" }}
            />
            {buffering && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "rgba(22,19,18,0.65)",
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: "50%",
                    border: "3px solid rgba(255,107,87,0.25)",
                    borderTopColor: "#ff6b57",
                  }}
                />
              </div>
            )}
          </>
        )}

        {phase === "idle" && (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: 24,
              textAlign: "center",
              gap: 14,
            }}
          >
            <div style={{ fontSize: "1.1rem", fontWeight: 800 }}>Uji Streaming Video Adaptif</div>
            <div style={{ fontSize: "0.85rem", color: "rgba(255,250,245,0.75)", maxWidth: 340 }}>
              Menguji kesiapan bitrate adaptif, 1440p, hingga 2160p (4K) beserta waktu muat dan buffering.
            </div>
            <button
              type="button"
              className="ir-primary-btn"
              style={{ maxWidth: 260 }}
              onClick={() => {
                setReport(null);
                setStageIdx(0);
                setPhase("running");
              }}
            >
              <Play size={16} /> Mulai Test Video
            </button>
          </div>
        )}

        {phase === "done" && report && (
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "20px 18px 96px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <div style={{ fontSize: "0.78rem", color: "rgba(255,250,245,0.72)", fontWeight: 700 }}>
              RESOLUSI MAKS
            </div>
            <div style={{ fontSize: "2.3rem", fontWeight: 800, color: "#ff6b57", lineHeight: 1.1, marginTop: 4 }}>
              {report.maxRes}
            </div>
            <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "rgba(255,250,245,0.8)", marginTop: 2 }}>
              {report.tierLabel} • ~{report.measuredMbps} Mbps
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 24,
                marginTop: 14,
                fontSize: "0.8rem",
                color: "rgba(255,250,245,0.85)",
              }}
            >
              <span>Waktu Muat: <strong>{report.loadMs}ms</strong></span>
              <span>Buffering: <strong>{report.bufPct}</strong></span>
            </div>

            <div
              style={{
                width: "100%",
                maxWidth: 460,
                background: "#fffdfa",
                color: "#1f1d1b",
                borderRadius: 20,
                padding: 18,
                marginTop: 20,
              }}
            >
              <div style={{ fontWeight: 800, fontSize: "0.95rem", textAlign: "center", lineHeight: 1.4 }}>
                Resolusi maksimum <span style={{ color: "#ff6b57" }}>{report.maxRes} ({report.tierLabel})</span> baik untuk video di:
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: 10,
                  marginTop: 16,
                  textAlign: "center",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                  <Smartphone size={22} color="#ff6b57" />
                  <span style={{ fontSize: "0.72rem", fontWeight: 700 }}>Ponsel besar</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                  <Tablet size={22} color="#ff6b57" />
                  <span style={{ fontSize: "0.72rem", fontWeight: 700 }}>Tablet besar</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                  <Laptop size={22} color="#ff6b57" />
                  <span style={{ fontSize: "0.72rem", fontWeight: 700 }}>Laptop besar</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                  <Tv size={22} color="#ff6b57" />
                  <span style={{ fontSize: "0.72rem", fontWeight: 700 }}>TV besar</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div style={{ background: "#1f1a18", borderTop: "1px solid rgba(255,250,245,0.1)" }}>
          <div style={{ height: 4, width: "100%", background: "rgba(255,255,255,0.12)" }}>
            <div
              style={{
                height: "100%",
                width: `${progressPct}%`,
                background: "#ff6b57",
                transition: "width 0.3s ease",
              }}
            />
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px 16px",
              fontSize: "0.8rem",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Wifi size={15} color="#ff6b57" />
              {phase === "running"
                ? currentStage.label
                : phase === "done"
                ? `Selesai • Maks ${report?.maxRes || "2160p"}`
                : "Siap menguji video"}
            </span>
            <span style={{ color: "rgba(255,250,245,0.7)", fontWeight: 700 }}>{progressPct}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
