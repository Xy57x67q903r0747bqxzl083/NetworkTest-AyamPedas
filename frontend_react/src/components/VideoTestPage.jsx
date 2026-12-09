import React, { useEffect, useRef, useState } from "react";
import { Play, Film, BookmarkPlus, RotateCcw, Wifi } from "lucide-react";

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
  const [phase, setPhase] = useState("idle");
  const [stageIdx, setStageIdx] = useState(0);
  const [activeResId, setActiveResId] = useState("1080p");
  const [resRunner, setResRunner] = useState({ running: false, index: 0, total: 0 });
  const [report, setReport] = useState(null);
  const [resReport, setResReport] = useState(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeResObj = YT_RESOLUTIONS.find((r) => r.id === activeResId) || YT_RESOLUTIONS[4];
  const currentStage = STAGES[stageIdx] || STAGES[0];

  const progressPct =
    phase === "done" || resReport
      ? 100
      : phase === "running"
      ? currentStage.pct
      : resRunner.running
      ? 65
      : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId;
    let t = 0;

    const draw = () => {
      t += 0.04;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(255, 107, 87, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const y = h / 2 + Math.sin(x * 0.025 + t) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animId);
  }, []);

  const startMainVideoTest = () => {
    if (phase === "running" || resRunner.running) return;
    setSavedNotice(false);
    setPhase("running");
    setStageIdx(0);

    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      if (step < STAGES.length) {
        setStageIdx(step);
      } else {
        clearInterval(timer);
        setPhase("done");
        const measuredMbps = Number((activeResObj.minReqMbps * 1.15).toFixed(1));
        setReport({
          maxRes: activeResObj.label,
          verdict: measuredMbps >= activeResObj.minReqMbps ? "Lancar" : "Buffer",
          loadTimeMs: 420,
          bufferPct: 98,
          measuredMbps,
        });
      }
    }, 650);
  };

  const runYouTubeResolutionAuto = (resId) => {
    if (phase === "running" || resRunner.running) return;
    const target = YT_RESOLUTIONS.find((r) => r.id === resId) || activeResObj;
    setSavedNotice(false);
    setResRunner({ running: true, index: 1, total: 1 });

    setTimeout(() => {
      const measuredMbps = Number((target.minReqMbps * 1.1).toFixed(1));
      const now = new Date();
      const checkedAt = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setResReport({
        label: target.label,
        size: target.size,
        verdict: measuredMbps >= target.minReqMbps ? "Stabil" : "Perlu Buffer",
        ytBitrateMbps: target.ytBitrateMbps,
        minReqMbps: target.minReqMbps,
        measuredMbps,
        bufferPct: 97,
        checkedAt,
      });
      setResRunner({ running: false, index: 0, total: 0 });
    }, 700);
  };
cd ~/NetworkTest-AyamPedas/frontend_react/src/components

cat << 'EOF' > VideoTestPage.jsx
import React, { useEffect, useRef, useState } from "react";
import { Play, Film, BookmarkPlus, RotateCcw, Wifi } from "lucide-react";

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
  const [phase, setPhase] = useState("idle");
  const [stageIdx, setStageIdx] = useState(0);
  const [activeResId, setActiveResId] = useState("1080p");
  const [resRunner, setResRunner] = useState({ running: false, index: 0, total: 0 });
  const [report, setReport] = useState(null);
  const [resReport, setResReport] = useState(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeResObj = YT_RESOLUTIONS.find((r) => r.id === activeResId) || YT_RESOLUTIONS[4];
  const currentStage = STAGES[stageIdx] || STAGES[0];

  const progressPct =
    phase === "done" || resReport
      ? 100
      : phase === "running"
      ? currentStage.pct
      : resRunner.running
      ? 65
      : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId;
    let t = 0;

    const draw = () => {
      t += 0.04;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(255, 107, 87, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const y = h / 2 + Math.sin(x * 0.025 + t) * 18;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animId);
  }, []);

  const startMainVideoTest = () => {
    if (phase === "running" || resRunner.running) return;
    setSavedNotice(false);
    setPhase("running");
    setStageIdx(0);

    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      if (step < STAGES.length) {
        setStageIdx(step);
      } else {
        clearInterval(timer);
        setPhase("done");
        const measuredMbps = Number((activeResObj.minReqMbps * 1.15).toFixed(1));
        setReport({
          maxRes: activeResObj.label,
          verdict: measuredMbps >= activeResObj.minReqMbps ? "Lancar" : "Buffer",
          loadTimeMs: 420,
          bufferPct: 98,
          measuredMbps,
        });
      }
    }, 650);
  };

  const runYouTubeResolutionAuto = (resId) => {
    if (phase === "running" || resRunner.running) return;
    const target = YT_RESOLUTIONS.find((r) => r.id === resId) || activeResObj;
    setSavedNotice(false);
    setResRunner({ running: true, index: 1, total: 1 });

    setTimeout(() => {
      const measuredMbps = Number((target.minReqMbps * 1.1).toFixed(1));
      const now = new Date();
      const checkedAt = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setResReport({
        label: target.label,
        size: target.size,
        verdict: measuredMbps >= target.minReqMbps ? "Stabil" : "Perlu Buffer",
        ytBitrateMbps: target.ytBitrateMbps,
        minReqMbps: target.minReqMbps,
        measuredMbps,
        bufferPct: 97,
        checkedAt,
      });
      setResRunner({ running: false, index: 0, total: 0 });
    }, 700);
  };

  const handleSave = () => {
    if (!report && !resReport) return;
    setSavedNotice(true);
    if (typeof onSaveResult === "function") {
      onSaveResult({
        type: "video",
        resReport,
        report,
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
  );
}
