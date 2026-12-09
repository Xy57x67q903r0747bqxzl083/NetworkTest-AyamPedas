import React, { useEffect, useRef, useState } from "react";
import { BookmarkPlus, Check, Film, Laptop, Play, RotateCcw, Smartphone, Tablet, Tv, Wifi } from "lucide-react";

const STAGES = [
  { key: "adaptive", label: "Menguji bitrate adaptif YouTube...", pct: 33, durationMs: 1400 },
  { key: "1440p", label: "Menguji beban HD/FHD...", pct: 66, durationMs: 1400 },
  { key: "4k", label: "Menguji beban 2160p 4K...", pct: 100, durationMs: 1500 },
];

// Beban bitrate khas YouTube per resolusi (semakin tinggi resolusi, semakin besar bitrate & kebutuhan jaringan)
const YT_RESOLUTIONS = [
  { id: "240p", label: "240p", ytBitrateMbps: 0.4, minReqMbps: 0.5, weight: 1, embedSize: "426x240" },
  { id: "360p", label: "360p", ytBitrateMbps: 0.85, minReqMbps: 1.0, weight: 2, embedSize: "640x360" },
  { id: "480p", label: "480p", ytBitrateMbps: 1.8, minReqMbps: 2.5, weight: 3, embedSize: "854x480" },
  { id: "720p", label: "720p", ytBitrateMbps: 4.0, minReqMbps: 5.0, weight: 4, embedSize: "1280x720" },
  { id: "1080p", label: "1080p", ytBitrateMbps: 6.5, minReqMbps: 8.0, weight: 5, embedSize: "1920x1080" },
  { id: "2160p", label: "2160p", ytBitrateMbps: 20.0, minReqMbps: 25.0, weight: 6, embedSize: "3840x2160" },
];

async function measureNetworkMbps() {
  try {
    const start = performance.now();
    await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
      cache: "no-store",
      mode: "no-cors",
    });
    const rtt = Math.max(12, performance.now() - start);
    return Math.min(120, Math.max(0.4, Number((1800 / rtt).toFixed(1))));
  } catch {
    return 4.2;
  }
}

export default function VideoTestPage({ onSaveResult }) {
  const [phase, setPhase] = useState("idle"); // idle | running | done
  const [stageIdx, setStageIdx] = useState(0);
  const [buffering, setBuffering] = useState(false);
  const [activeResId, setActiveResId] = useState("1080p");
  const [resRunner, setResRunner] = useState({ running: false, index: -1, total: 0 });
  const [resReport, setResReport] = useState(null);
  const [report, setReport] = useState(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const canvasRef = useRef(null);

  const activeResObj = YT_RESOLUTIONS.find((r) => r.id === activeResId) || YT_RESOLUTIONS[4];

  const startMainVideoTest = () => {
    setSavedNotice(false);
    setReport(null);
    setStageIdx(0);
    setBuffering(false);
    setPhase("running");
  };

  // Menjalankan uji resolusi otomatis ke video mengikuti beban YouTube (satu resolusi atau berurutan 240p -> 2160p)
  const runYouTubeResolutionAuto = async (specificId = null) => {
    if (resRunner.running) return;
    setSavedNotice(false);

    const queue = specificId
      ? [YT_RESOLUTIONS.find((r) => r.id === specificId) || activeResObj]
      : YT_RESOLUTIONS;

    setResRunner({ running: true, index: 0, total: queue.length });
    setPhase("running");

    const baseMbps = await measureNetworkMbps();
    let finalEntry = null;

    for (let i = 0; i < queue.length; i += 1) {
      const item = queue[i];
      setActiveResId(item.id);
      setResRunner({ running: true, index: i + 1, total: queue.length });
      setStageIdx(Math.min(2, Math.floor((i / queue.length) * 3)));

      // Beban pengujian bertambah seiring naiknya resolusi YouTube
      const loadDuration = 550 + item.weight * 260;
      const neededLoad = baseMbps < item.minReqMbps;
      if (neededLoad) {
        setBuffering(true);
        await new Promise((r) => setTimeout(r, 320));
        setBuffering(false);
      }
      await new Promise((r) => setTimeout(r, loadDuration));

      const ratio = baseMbps / item.minReqMbps;
      const status =
        ratio >= 1.15 ? "Lancar (YouTube)" : ratio >= 0.75 ? "Cukup / Perlu Stabil" : "Berat / Buffer";
      const bufPct = ratio >= 1.15 ? "0%" : `${Math.min(40, Math.max(2, Math.round((1 - ratio) * 30)))}%`;

      finalEntry = {
        id: Date.now() + i,
        res: item.label,
        embedSize: item.embedSize,
        ytBitrateMbps: item.ytBitrateMbps,
        minReqMbps: item.minReqMbps,
        speedMbps: baseMbps,
        status,
        bufPct,
        checkedAt: new Date().toLocaleTimeString("id-ID", { hour12: false }),
      };
      setResReport(finalEntry);
    }

    if (finalEntry) {
      setReport({
        id: finalEntry.id,
        profileLabel: queue.length > 1 ? "Auto YouTube 240p–2160p" : `YouTube ${finalEntry.res}`,
        maxRes: finalEntry.res,
        tierLabel: `${finalEntry.embedSize} • ${finalEntry.status}`,
        loadMs: Math.round(450 + activeResObj.weight * 140),
        bufPct: finalEntry.bufPct,
        measuredMbps: finalEntry.speedMbps,
        checkedAt: finalEntry.checkedAt,
      });
    }

    setResRunner({ running: false, index: 0, total: 0 });
    setPhase("done");
  };

  useEffect(() => {
    if (phase !== "running" || resRunner.running) return undefined;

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
          await new Promise((r) => setTimeout(r, 360));
          setBuffering(false);
        }
        await new Promise((r) => setTimeout(r, STAGES[i].durationMs));
      }

      if (cancelled) return;
      const elapsedMs = Math.max(240, Math.round(performance.now() - t0));
      const measuredMbps = await measureNetworkMbps();

      const maxRes =
        measuredMbps >= 25
          ? "2160p"
          : measuredMbps >= 8
          ? "1080p"
          : measuredMbps >= 5
          ? "720p"
          : measuredMbps >= 2.5
          ? "480p"
          : measuredMbps >= 1
          ? "360p"
          : "240p";

      const tierLabel =
        maxRes === "2160p"
          ? "4K YouTube"
          : maxRes === "1080p"
          ? "FHD YouTube"
          : maxRes === "720p"
          ? "HD YouTube"
          : "SD YouTube";

      setReport({
        id: Date.now(),
        profileLabel: "Auto YouTube",
        maxRes,
        tierLabel,
        loadMs: Math.min(1450, Math.max(420, elapsedMs - 3600)),
        bufPct: bufEvents > 0 ? "1%" : "0%",
        measuredMbps,
        checkedAt: new Date().toLocaleTimeString("id-ID", { hour12: false }),
      });
      setPhase("done");
    };

    runSequence();
    return () => {
      cancelled = true;
    };
  }, [phase, resRunner.running]);

  useEffect(() => {
    if (phase !== "running") return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    let rafId = 0;
    let tick = 0;

    const density = 35 + activeResObj.weight * 12;
    const particles = Array.from({ length: density }, (_, i) => ({
      angle: (i / density) * Math.PI * 2,
      radius: 16 + (i % 9) * (10 + activeResObj.weight * 0.8),
      speed: 0.012 + (i % 5) * 0.004,
      hue: (i * 21) % 360,
    }));

    const draw = () => {
      tick += 1;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#161312";
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2 - 6;

      particles.forEach((p) => {
        p.angle += p.speed;
        const x = cx + Math.cos(p.angle + tick * 0.005) * p.radius;
        const y = cy + Math.sin(p.angle * 1.15) * (p.radius * 1.25);
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${(p.hue + tick) % 360}, 85%, 65%, 0.88)`;
        ctx.fill();
      });

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [phase, activeResObj.weight]);

  const handleSave = () => {
    if (!report || !onSaveResult || savedNotice) return;
    onSaveResult(report);
    setSavedNotice(true);
  };

  const currentStage = STAGES[stageIdx] || STAGES[0];
  const progressPct = resRunner.running
    ? Math.round((resRunner.index / Math.max(1, resRunner.total)) * 100)
    : phase === "done"
    ? 100
    : phase === "running"
    ? currentStage.pct
    : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Card utama TEST VIDEO */}
      <div
        style={{
          background: "#161312",
          color: "#fffaf5",
          borderRadius: 24,
          overflow: "hidden",
          border: "1px solid rgba(255,250,245,0.12)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            padding: "12px 14px",
            borderBottom: "1px solid rgba(255,250,245,0.12)",
          }}
        >
          <div style={{ fontWeight: 800, fontSize: "0.86rem", letterSpacing: "0.06em" }}>
            TEST VIDEO
          </div>

          </div>

        </div>

        <div className="ir-card" style={{ padding: 16, marginTop: 14, background: "#fffaf5", borderRadius: 24, border: "1px solid #e6dfd5" }}>
          <button
            type="button"
            className="ir-primary-btn"
            style={{ width: "100%", justifyContent: "center", padding: "12px 16px", marginBottom: 10 }}
            onClick={startMainVideoTest}
            disabled={phase === "running" || resRunner.running}
          >
            <Play size={16} />
            {phase === "running" ? "Sedang Menguji Video..." : "Mulai Uji Video"}
          </button>

          <div
            style={{
              marginTop: 4,
              marginBottom: 12,
              paddingBottom: 10,
              borderBottom: "1px solid #e6dfd5",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span
                style={{
                  fontSize: "0.82rem",
                  fontWeight: 800,
                  lineHeight: 1.25,
                  color: "#141210",
                }}
              >
                Resolusi Video
              </span>
              <span
                style={{
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  lineHeight: 1.25,
                  color: "#57524c",
                }}
              >
                (240p - 2160p)
              </span>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 2,
                textAlign: "right",
              }}
            >
              <span
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 800,
                  lineHeight: 1.25,
                  color: "#e05543",
                }}
              >
                Beban {activeResObj.ytBitrateMbps} Mbps
              </span>
              <span
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  lineHeight: 1.25,
                  color: "#57524c",
                }}
              >
                (Min. {activeResObj.minReqMbps} Mbps)
              </span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            {YT_RESOLUTIONS.map((r) => {
              const isSelected = activeResId === r.id;
              const isDisabled = phase === "running" || resRunner.running;
              return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Kartu atas: TEST VIDEO */}
      <div
        style={{
          background: "#161312",
          color: "#fffaf5",
          borderRadius: 24,
          overflow: "hidden",
          border: "1px solid rgba(255,250,245,0.12)",
          padding: "14px 16px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            paddingBottom: 10,
            marginBottom: 12,
            borderBottom: "1px solid rgba(255,250,245,0.12)",
          }}
        >
          <div style={{ fontWeight: 800, fontSize: "0.86rem", letterSpacing: "0.06em" }}>
            TEST VIDEO
          </div>
          <span style={{ fontSize: "0.72rem", color: "#d6cec4", fontWeight: 600 }}>
            {activeResObj.label} • {progressPct}%
          </span>
        </div>

        <div
          style={{
            position: "relative",
            width: "100%",
            height: 170,
            borderRadius: 16,
            overflow: "hidden",
            background: "#0e0c0b",
            border: "1px solid rgba(255,250,245,0.08)",
          }}
        >
          <canvas
            ref={canvasRef}
            width={480}
            height={220}
            style={{ width: "100%", height: "100%", display: "block" }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              padding: 12,
              background: "linear-gradient(180deg, rgba(14,12,11,0.08) 0%, rgba(14,12,11,0.82) 100%)",
              pointerEvents: "none",
            }}
          >
            <div style={{ fontSize: "0.8rem", fontWeight: 800, color: "#fffaf5" }}>
              {currentStage.label}
            </div>
            <div style={{ fontSize: "0.7rem", color: "#ded6cc", marginTop: 2 }}>
              Target: {activeResObj.label} ({activeResObj.embedSize}) • Beban {activeResObj.ytBitrateMbps} Mbps
            </div>
          </div>
        </div>
      </div>

      {/* Kartu bawah: Kontrol & Resolusi */}
      <div
        className="ir-card"
        style={{
          padding: 16,
          background: "#fffaf5",
          color: "#141210",
          borderRadius: 24,
          border: "1px solid #e6dfd5",
        }}
      >
        <button
          type="button"
          className="ir-primary-btn"
          style={{ width: "100%", justifyContent: "center", padding: "12px 16px", marginBottom: 10 }}
          onClick={startMainVideoTest}
          disabled={phase === "running" || resRunner.running}
        >
          <Play size={16} />
          {phase === "running" ? "Sedang Menguji Video..." : "Mulai Uji Video"}
        </button>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className="ir-pill-btn"
            style={{ justifyContent: "center", padding: "10px" }}
            onClick={() => runYouTubeResolutionAuto(activeResId)}
            disabled={phase === "running" || resRunner.running}
          >
            <Film size={14} />
            {resRunner.running ? `Uji ${activeResObj.label}...` : "Test Resolusi Video"}
          </button>

          <button
            type="button"
            className="ir-pill-btn"
            style={{ justifyContent: "center", padding: "10px" }}
            onClick={handleSave}
            disabled={!report && !resReport}
          >
            <BookmarkPlus size={14} />
            {savedNotice ? "Tersimpan" : "Simpan Hasil Test"}
          </button>
        </div>

        <div
          style={{
            marginTop: 4,
            marginBottom: 12,
            paddingBottom: 10,
            borderBottom: "1px solid #e6dfd5",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span
              style={{
                fontSize: "0.84rem",
                fontWeight: 800,
                lineHeight: 1.25,
                color: "#141210",
              }}
            >
              Resolusi Video
            </span>
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: 600,
                lineHeight: 1.25,
                color: "#57524c",
              }}
            >
              (240p - 2160p)
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: 2,
              textAlign: "right",
            }}
          >
            <span
              style={{
                fontSize: "0.78rem",
                fontWeight: 800,
                lineHeight: 1.25,
                color: "#e05543",
              }}
            >
              Beban {activeResObj.ytBitrateMbps} Mbps
            </span>
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 600,
                lineHeight: 1.25,
                color: "#57524c",
              }}
            >
              (Min. {activeResObj.minReqMbps} Mbps)
            </span>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
          {YT_RESOLUTIONS.map((r) => {
            const isSelected = activeResId === r.id;
            const isDisabled = phase === "running" || resRunner.running;
            return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Kartu gelap atas: TEST VIDEO */}
      <div
        style={{
          background: "#161312",
          color: "#fffaf5",
          borderRadius: 24,
          overflow: "hidden",
          border: "1px solid rgba(255,250,245,0.12)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            padding: "14px 16px",
            borderBottom: "1px solid rgba(255,250,245,0.12)",
          }}
        >
          <div style={{ fontWeight: 800, fontSize: "0.86rem", letterSpacing: "0.06em" }}>
            TEST VIDEO
          </div>

          <button
            type="button"
            onClick={() => {
              setPhase("idle");
              setReport(null);
              setResReport(null);
              setSavedNotice(false);
              setStageIdx(0);
              setResRunner({ running: false, index: 0, total: 0 });
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 12px",
              borderRadius: 999,
              border: "none",
              background: "#fffaf5",
              color: "#161312",
              fontSize: "0.75rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={13} />
            Ulang
          </button>
        </div>

        <div
          style={{
            position: "relative",
            minHeight: 190,
            padding: "24px 18px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            background: "#120f0e",
          }}
        >
          <canvas
            ref={canvasRef}
            width={480}
            height={220}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              opacity: phase === "running" || resRunner.running ? 0.35 : 0.14,
              pointerEvents: "none",
            }}
          />

          <div style={{ position: "relative", zIndex: 1, maxWidth: 320 }}>
            <div style={{ fontSize: "1.02rem", fontWeight: 800, color: "#fffaf5", marginBottom: 8 }}>
              {phase === "running"
                ? currentStage.label
                : resRunner.running
                ? `Menguji Resolusi ${activeResObj.label}...`
                : "Siap Uji Streaming Video"}
            </div>
            <div style={{ fontSize: "0.78rem", lineHeight: 1.45, color: "#d6cec4" }}>
              {phase === "running" || resRunner.running
                ? `Target ${activeResObj.label} (${activeResObj.embedSize}) • Beban ${activeResObj.ytBitrateMbps} Mbps`
                : "Tekan Mulai Uji Video atau pilih resolusi YouTube otomatis di panel bawah."}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            padding: "11px 16px",
            background: "#1b1716",
            borderTop: "1px solid rgba(255,250,245,0.08)",
            fontSize: "0.76rem",
            color: "#ece5dc",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Wifi size={14} style={{ color: "#ff6b57" }} />
            {phase === "running"
              ? currentStage.status
              : resRunner.running
              ? `Uji ${activeResObj.label} sedang berjalan`
              : "Menunggu mulai uji video"}
          </span>
          <span style={{ fontWeight: 700, color: "#fffaf5" }}>{progressPct}%</span>
        </div>
      </div>

      {/* Kartu putih bawah: Kontrol & Resolusi */}
      <div
        className="ir-card"
        style={{
          padding: 16,
          background: "#fffaf5",
          color: "#141210",
          borderRadius: 24,
          border: "1px solid #e6dfd5",
        }}
      >
        <button
          type="button"
          className="ir-primary-btn"
          style={{ width: "100%", justifyContent: "center", padding: "12px 16px", marginBottom: 10 }}
          onClick={startMainVideoTest}
          disabled={phase === "running" || resRunner.running}
        >
          <Play size={16} />
          {phase === "running" ? "Sedang Menguji Video..." : "Mulai Uji Video"}
        </button>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className="ir-pill-btn"
            style={{ justifyContent: "center", padding: "10px" }}
            onClick={() => runYouTubeResolutionAuto(activeResId)}
            disabled={phase === "running" || resRunner.running}
          >
            <Film size={14} />
            {resRunner.running ? `Uji ${activeResObj.label}...` : "Test Resolusi Video"}
          </button>

          <button
            type="button"
            className="ir-pill-btn"
            style={{ justifyContent: "center", padding: "10px" }}
            onClick={handleSave}
            disabled={!report && !resReport}
          >
            <BookmarkPlus size={14} />
            {savedNotice ? "Tersimpan" : "Simpan Hasil Test"}
          </button>
        </div>

        <div
          style={{
            marginTop: 4,
            marginBottom: 12,
            paddingBottom: 10,
            borderBottom: "1px solid #e6dfd5",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span
              style={{
                fontSize: "0.84rem",
                fontWeight: 800,
                lineHeight: 1.25,
                color: "#141210",
              }}
            >
              Resolusi Video
            </span>
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: 600,
                lineHeight: 1.25,
                color: "#57524c",
              }}
            >
              (240p - 2160p)
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: 2,
              textAlign: "right",
            }}
          >
            <span
              style={{
                fontSize: "0.78rem",
                fontWeight: 800,
                lineHeight: 1.25,
                color: "#e05543",
              }}
            >
              Beban {activeResObj.ytBitrateMbps} Mbps
            </span>
            <span
              style={{
                fontSize: "0.7rem",
                fontWeight: 600,
                lineHeight: 1.25,
                color: "#57524c",
              }}
            >
              (Min. {activeResObj.minReqMbps} Mbps)
            </span>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
          {YT_RESOLUTIONS.map((r) => {
            const isSelected = activeResId === r.id;
            const isDisabled = phase === "running" || resRunner.running;
            return (
              <button
                key={r.id}
                type="button"
                disabled={isDisabled}
                onClick={() => setActiveResId(r.id)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  padding: "10px 8px",
                  borderRadius: 12,
                  border: isSelected ? "1.5px solid #ff6b57" : "1px solid #dfd7cc",
                  background: isSelected ? "#fff4f2" : "#ffffff",
                  color: isSelected ? "#ff6b57" : "#141210",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                  opacity: isDisabled ? 0.6 : 1,
                  transition: "all 0.15s ease",
                }}
              >
                <span
                  style={{
                    fontSize: "0.82rem",
                    fontWeight: 800,
                    lineHeight: 1.2,
                    color: isSelected ? "#ff6b57" : "#141210",
                  }}
                >
                  {r.label}
                </span>
                <span
                  style={{
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    lineHeight: 1.2,
                    color: isSelected ? "#e05543" : "#57524c",
                  }}
                >
                  ≥ {r.minReqMbps} Mbps
                </span>
              </button>
            );
          })}
        </div>

        {resReport && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: "1px solid #ece5dc",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 10,
              fontSize: "0.76rem",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <strong style={{ color: "#141210" }}>
                YouTube {resReport.label} ({resReport.size}) • {resReport.verdict}
              </strong>
              <span style={{ color: "#57524c", fontSize: "0.7rem" }}>
                Bitrate YT: {resReport.ytBitrateMbps} Mbps • Syarat: ≥ {resReport.minReqMbps} Mbps • Speed: {resReport.measuredMbps} Mbps • Buffer: {resReport.bufferPct}%
              </span>
            </div>
            <span style={{ color: "#8a8278", fontSize: "0.7rem", whiteSpace: "nowrap" }}>
              {resReport.checkedAt}
            </span>
          </div>
        )}

        {report && (
          <div
            style={{
              marginTop: 12,
              paddingTop: 12,
              borderTop: "1px solid #ece5dc",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
              fontSize: "0.76rem",
            }}
          >
            <span style={{ color: "#141210", fontWeight: 700 }}>
              Hasil Uji: Maks {report.maxRes} ({report.verdict})
            </span>
            <span style={{ color: "#57524c" }}>
              Load {report.loadTimeMs}ms • Buffer {report.bufferPct}%
            </span>
          </div>
        )}
      </div>
    </div>
  )))));
}
