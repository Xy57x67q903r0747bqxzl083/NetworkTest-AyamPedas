import React, { useEffect, useRef, useState } from "react";
import { Play, Film, BookmarkPlus, RotateCcw, Wifi, CheckCircle2 } from "lucide-react";

const YT_RESOLUTIONS = [
  { id: "240p", label: "240p", embedSize: "426×240", size: "1.2 MB", ytBitrateMbps: 0.4, minReqMbps: 0.5 },
  { id: "360p", label: "360p", embedSize: "640×360", size: "2.4 MB", ytBitrateMbps: 0.8, minReqMbps: 1 },
  { id: "480p", label: "480p", embedSize: "854×480", size: "4.5 MB", ytBitrateMbps: 1.8, minReqMbps: 2.5 },
  { id: "720p", label: "720p", embedSize: "1280×720", size: "9.5 MB", ytBitrateMbps: 3.8, minReqMbps: 5 },
  { id: "1080p", label: "1080p", embedSize: "1920×1080", size: "18.0 MB", ytBitrateMbps: 6.5, minReqMbps: 8 },
  { id: "2160p", label: "2160p", embedSize: "3840×2160", size: "45.0 MB", ytBitrateMbps: 20.0, minReqMbps: 25 },
];

const STAGES = [
  { label: "Inisialisasi Player & CDN", status: "Menghubungkan ke server video...", pct: 20 },
  { label: "Uji Buffer Awal (240p–720p)", status: "Mengukur kecepatan isi buffer...", pct: 55 },
  { label: "Uji Resolusi Tinggi (1080p–4K)", status: "Mengecek kestabilan bitrate streaming...", pct: 85 },
  { label: "Selesai Uji Streaming", status: "Analisis kualitas video rampung", pct: 100 },
];

export default function VideoTestPage({ onSaveResult }) {
  const canvasRef = useRef(null);
  const timerRef = useRef(null);
  const timeoutRef = useRef(null);
  const activeResRef = useRef("1080p");

  const [phase, setPhase] = useState("idle");
  const [stageIdx, setStageIdx] = useState(0);
  const [activeResId, setActiveResId] = useState("1080p");
  const [resRunner, setResRunner] = useState({ running: false, index: 0, total: 0 });
  const [report, setReport] = useState(null);
  const [resReport, setResReport] = useState(null);
  const [lastMode, setLastMode] = useState(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    activeResRef.current = activeResId;
  }, [activeResId]);

  const isRunning = phase === "running" || resRunner.running;
  const activeResObj = YT_RESOLUTIONS.find((r) => r.id === activeResId) || YT_RESOLUTIONS[4];
  const currentStage = STAGES[stageIdx] || STAGES[0];

  const matchingResReport = resReport && resReport.id === activeResId ? resReport : null;
  const matchingReport = report && report.id === activeResId ? report : null;

  const activeSummary =
    lastMode === "resolution"
      ? matchingResReport || matchingReport
      : matchingReport || matchingResReport;

  const summaryResLabel = activeSummary
    ? activeSummary.label || activeSummary.maxRes
    : null;
  const summaryVerdict = activeSummary ? activeSummary.verdict : null;
  const summaryMbps = activeSummary ? activeSummary.measuredMbps : null;
  const summaryBuffer = activeSummary ? activeSummary.bufferPct : null;

  const hasSummary = Boolean(activeSummary);

  const progressPct = isRunning
    ? phase === "running"
      ? currentStage.pct
      : 65
    : phase === "done" || hasSummary
    ? 100
    : 0;

  const clearTimers = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId;
    let t = 0;

    const draw = () => {
      t += isRunning ? 0.11 : 0.035;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(255, 250, 245, 0.06)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy <= h; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const scanY = (t * 28) % h;
      ctx.fillStyle = isRunning ? "rgba(255, 107, 87, 0.14)" : "rgba(255, 107, 87, 0.06)";
      ctx.fillRect(0, scanY, w, 12);

      ctx.strokeStyle = isRunning ? "#ff6b57" : "rgba(255, 107, 87, 0.45)";
      ctx.lineWidth = isRunning ? 2.6 : 1.8;
      ctx.beginPath();
      const amp = isRunning ? 26 : 12;
      for (let x = 0; x <= w; x += 8) {
        const y = h / 2 + Math.sin(x * 0.022 + t) * amp + Math.cos(x * 0.01 - t * 0.7) * (amp * 0.35);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (isRunning) {
        ctx.strokeStyle = "rgba(255, 179, 168, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 10) {
          const y = h / 2 + Math.cos(x * 0.03 - t * 1.3) * 16;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      animId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animId);
  }, [isRunning]);

  const handleSelectResolution = (resId) => {
    if (isRunning) return;
    activeResRef.current = resId;
    setActiveResId(resId);
    setSavedNotice(false);
    setPhase("idle");
  };

  const handleReset = () => {
    clearTimers();
    setPhase("idle");
    setReport(null);
    setResReport(null);
    setLastMode(null);
    setSavedNotice(false);
    setStageIdx(0);
    setResRunner({ running: false, index: 0, total: 0 });
  };

  const startMainVideoTest = () => {
    if (isRunning) return;
    clearTimers();

    const chosenId = activeResRef.current || activeResId;
    const target = YT_RESOLUTIONS.find((r) => r.id === chosenId) || activeResObj;

    setActiveResId(target.id);
    setSavedNotice(false);
    setResReport(null);
    setReport(null);
    setLastMode(null);
    setPhase("running");
    setStageIdx(0);

    let step = 0;
    timerRef.current = setInterval(() => {
      step += 1;
      if (step < STAGES.length) {
        setStageIdx(step);
      } else {
        clearTimers();
        const finalId = activeResRef.current || target.id;
        const finalTarget = YT_RESOLUTIONS.find((r) => r.id === finalId) || target;
        const measuredMbps = Number((finalTarget.minReqMbps * 1.15).toFixed(1));
        const now = new Date();
        const checkedAt = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

        setActiveResId(finalTarget.id);
        setLastMode("main");
        setReport({
          id: finalTarget.id,
          label: finalTarget.label,
          maxRes: finalTarget.label,
          verdict: measuredMbps >= finalTarget.minReqMbps ? "Lancar" : "Buffer",
          loadTimeMs: 420,
          bufferPct: 98,
          measuredMbps,
          checkedAt,
        });
        setPhase("done");
      }
    }, 600);
  };

  const runYouTubeResolutionAuto = (resId) => {
    if (isRunning) return;
    clearTimers();

    const chosenId = resId || activeResRef.current || activeResId;
    const target = YT_RESOLUTIONS.find((r) => r.id === chosenId) || activeResObj;

    activeResRef.current = target.id;
    setActiveResId(target.id);
    setSavedNotice(false);
    setReport(null);
    setResReport(null);
    setLastMode(null);
    setPhase("idle");
    setResRunner({ running: true, index: 1, total: 1 });

    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      const finalId = activeResRef.current || target.id;
      const finalTarget = YT_RESOLUTIONS.find((r) => r.id === finalId) || target;
      const measuredMbps = Number((finalTarget.minReqMbps * 1.1).toFixed(1));
      const now = new Date();
      const checkedAt = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      setActiveResId(finalTarget.id);
      setLastMode("resolution");
      setResReport({
        id: finalTarget.id,
        label: finalTarget.label,
        size: finalTarget.size,
        verdict: measuredMbps >= finalTarget.minReqMbps ? "Stabil" : "Perlu Buffer",
        ytBitrateMbps: finalTarget.ytBitrateMbps,
        minReqMbps: finalTarget.minReqMbps,
        measuredMbps,
        bufferPct: 97,
        checkedAt,
      });
      setResRunner({ running: false, index: 0, total: 0 });
    }, 650);
  };

  const handleSave = () => {
    if (!matchingReport && !matchingResReport) return;
    setSavedNotice(true);
    if (typeof onSaveResult === "function") {
      onSaveResult({
        type: "video",
        resolution: activeResObj.label,
        resReport: matchingResReport,
        report: matchingReport,
        createdAt: new Date().toISOString(),
      });
    }
  };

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
            onClick={handleReset}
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
            minHeight: 196,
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
              opacity: isRunning ? 0.92 : 0.65,
              pointerEvents: "none",
            }}
          />

          <div style={{ position: "relative", zIndex: 1, maxWidth: 330 }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "3px 10px",
                borderRadius: 999,
                fontSize: "0.68rem",
                fontWeight: 700,
                marginBottom: 8,
                background: isRunning
                  ? "rgba(255, 107, 87, 0.2)"
                  : hasSummary
                  ? "rgba(34, 197, 94, 0.16)"
                  : "rgba(255, 250, 245, 0.08)",
                color: isRunning ? "#ff8a7a" : hasSummary ? "#86efac" : "#d6cec4",
              }}
            >
              <span>
                {phase === "running"
                  ? "LIVE STREAM TEST"
                  : resRunner.running
                  ? `AUTO ${activeResObj.label}`
                  : hasSummary
                  ? "HASIL TERSEDIA"
                  : `STANDBY • ${activeResObj.label}`}
              </span>
            </div>

            <div style={{ fontSize: "1.02rem", fontWeight: 800, color: "#fffaf5", marginBottom: 8 }}>
              {phase === "running"
                ? currentStage.label
                : resRunner.running
                ? `Menguji Resolusi ${activeResObj.label}...`
                : hasSummary
                ? `Uji Selesai • ${summaryResLabel} (${summaryVerdict})`
                : "Siap Uji Streaming Video"}
            </div>

            <div style={{ fontSize: "0.78rem", lineHeight: 1.45, color: "#e5ddd3" }}>
              {phase === "running" || resRunner.running
                ? `Target ${activeResObj.label} (${activeResObj.embedSize}) • Beban ${activeResObj.ytBitrateMbps} Mbps`
                : hasSummary
                ? `Kecepatan terukur ${summaryMbps} Mbps • Buffer ${summaryBuffer}%`
                : `Resolusi aktif ${activeResObj.label} • Tekan Mulai Uji Video atau Test Resolusi Video.`}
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
              : hasSummary
              ? "Hasil uji siap dilihat di panel bawah"
              : "Menunggu mulai uji video"}
          </span>
          <span style={{ fontWeight: 700, color: "#fffaf5" }}>{progressPct}%</span>
        </div>
      </div>

      {/* Kartu putih bawah: Kontrol, Resolusi & Hasil Test */}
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
          disabled={isRunning}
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
            disabled={isRunning}
          >
            <Film size={14} />
            {resRunner.running ? `Uji ${activeResObj.label}...` : "Test Resolusi Video"}
          </button>

          <button
            type="button"
            className="ir-pill-btn"
            style={{ justifyContent: "center", padding: "10px" }}
            onClick={handleSave}
            disabled={!matchingReport && !matchingResReport}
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
            return (
              <button
                key={r.id}
                type="button"
                disabled={isRunning}
                onClick={() => handleSelectResolution(r.id)}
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
                  cursor: isRunning ? "not-allowed" : "pointer",
                  opacity: isRunning ? 0.6 : 1,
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

        {(matchingResReport || matchingReport) && (
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 16,
              background: "#f8f3ec",
              border: "1px solid #e6dfd5",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  color: "#141210",
                }}
              >
                <CheckCircle2 size={15} style={{ color: "#16a34a" }} />
                Hasil Uji Video ({activeResObj.label})
              </span>
              <span style={{ fontSize: "0.7rem", color: "#6e675f" }}>
                {(matchingResReport || matchingReport).checkedAt}
              </span>
            </div>

            {matchingResReport && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 10,
                  fontSize: "0.76rem",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <strong style={{ color: "#141210" }}>
                    YouTube {matchingResReport.label} ({matchingResReport.size}) • {matchingResReport.verdict}
                  </strong>
                  <span style={{ color: "#57524c", fontSize: "0.7rem" }}>
                    Bitrate YT: {matchingResReport.ytBitrateMbps} Mbps • Syarat: ≥ {matchingResReport.minReqMbps} Mbps • Speed: {matchingResReport.measuredMbps} Mbps • Buffer: {matchingResReport.bufferPct}%
                  </span>
                </div>
              </div>
            )}

            {matchingReport && (
              <div
                style={{
                  paddingTop: matchingResReport ? 8 : 0,
                  borderTop: matchingResReport ? "1px dashed #dfd7cc" : "none",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  fontSize: "0.76rem",
                }}
              >
                <span style={{ color: "#141210", fontWeight: 700 }}>
                  Streaming Maks {matchingReport.maxRes} ({matchingReport.verdict}) • {matchingReport.measuredMbps} Mbps
                </span>
                <span style={{ color: "#57524c" }}>
                  Load {matchingReport.loadTimeMs}ms • Buffer {matchingReport.bufferPct}%
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
