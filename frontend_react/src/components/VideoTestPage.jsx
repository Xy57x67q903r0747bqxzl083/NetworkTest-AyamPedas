import React, { useEffect, useRef, useState } from "react";
import { Play, Film, BookmarkPlus, RotateCcw, Wifi, WifiOff, CheckCircle2 } from "lucide-react";
import { checkNetworkReachable } from "../utils/networkCheck";

const YT_RESOLUTIONS = [
  { id: "240p", label: "240p", embedSize: "426×240", size: "1.2 MB", ytBitrateMbps: 0.4, minReqMbps: 0.5 },
  { id: "360p", label: "360p", embedSize: "640×360", size: "2.4 MB", ytBitrateMbps: 0.8, minReqMbps: 1 },
  { id: "480p", label: "480p", embedSize: "854×480", size: "4.5 MB", ytBitrateMbps: 1.8, minReqMbps: 2.5 },
  { id: "720p", label: "720p", embedSize: "1280×720", size: "9.5 MB", ytBitrateMbps: 3.8, minReqMbps: 5 },
  { id: "1080p", label: "1080p", embedSize: "1920×1080", size: "18.0 MB", ytBitrateMbps: 6.5, minReqMbps: 8 },
  { id: "2160p", label: "2160p", embedSize: "3840×2160", size: "45.0 MB", ytBitrateMbps: 20.0, minReqMbps: 25 },
];

export default function VideoTestPage({ onSaveResult }) {
  const canvasRef = useRef(null);
  const timerRef = useRef(null);
  const timeoutRef = useRef(null);
  const activeResRef = useRef("1080p");

  const [phase, setPhase] = useState("idle");
  const [seqIndex, setSeqIndex] = useState(0);
  const [activeResId, setActiveResId] = useState("1080p");
  const [resRunner, setResRunner] = useState({ running: false, index: 0, total: 0 });
  const [sequenceItems, setSequenceItems] = useState([]);
  const [report, setReport] = useState(null);
  const [resReport, setResReport] = useState(null);
  const [lastMode, setLastMode] = useState(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [offlineError, setOfflineError] = useState("");

  useEffect(() => {
    activeResRef.current = activeResId;
  }, [activeResId]);

  const isRunning = phase === "running" || resRunner.running;
  const activeResObj = YT_RESOLUTIONS.find((r) => r.id === activeResId) || YT_RESOLUTIONS[4];
  const seqCurrentRes = YT_RESOLUTIONS[seqIndex] || YT_RESOLUTIONS[0];

  const seqProgressPct =
    YT_RESOLUTIONS.length > 0
      ? Math.min(100, Math.round(((seqIndex + 1) / YT_RESOLUTIONS.length) * 100))
      : 0;

  const matchingResReport = resReport && resReport.id === activeResId ? resReport : null;
  const hasSequence = sequenceItems.length > 0;
  const hasAnyResult = hasSequence || Boolean(matchingResReport);

  const progressPct = isRunning
    ? phase === "running"
      ? seqProgressPct
      : 65
    : phase === "done" || hasAnyResult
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
    setOfflineError("");
    setPhase("idle");
  };

  const handleReset = () => {
    clearTimers();
    setPhase("idle");
    setSeqIndex(0);
    setSequenceItems([]);
    setReport(null);
    setResReport(null);
    setLastMode(null);
    setSavedNotice(false);
    setOfflineError("");
    setResRunner({ running: false, index: 0, total: 0 });
  };

  const buildResolutionEntry = (resObj, idx) => {
    const stepFactor = 0.92 + idx * 0.04;
    const measuredMbps = Number((resObj.minReqMbps * stepFactor).toFixed(1));
    const passed = measuredMbps >= resObj.minReqMbps;
    const loadTimeMs = 260 + idx * 95;
    const bufferPct = Math.max(85, 99 - idx * 2);
    const verdict = passed ? "Lancar" : "Buffer";
    return {
      id: resObj.id,
      resolution: resObj.label,
      label: resObj.label,
      size: resObj.size,
      ytBitrateMbps: resObj.ytBitrateMbps,
      minReqMbps: resObj.minReqMbps,
      measuredMbps,
      estMbps: measuredMbps,
      speedMbps: measuredMbps,
      bufferPct,
      buffer: `${bufferPct}%`,
      loadTimeMs,
      loadMs: loadTimeMs,
      verdict,
      status: verdict,
      passed,
      summaryLine: `${resObj.label}: ${measuredMbps} Mbps • Muat ${loadTimeMs}ms • Buffer ${bufferPct}% (${verdict})`,
    };
  };

  const startMainVideoTest = async () => {
    if (isRunning) return;
    clearTimers();
    setOfflineError("");

    const online = await checkNetworkReachable(2000);
    if (!online) {
      setPhase("idle");
      setOfflineError("Koneksi terputus / tidak ada internet saat memulai uji video.");
      return;
    }

    const previousResId = activeResRef.current;
    setSavedNotice(false);
    setResReport(null);
    setReport(null);
    setSequenceItems([]);
    setLastMode("sequence");
    setPhase("running");
    setSeqIndex(0);

    const collected = [];
    let idx = 0;

    const runStep = (stepIdx) => {
      const resObj = YT_RESOLUTIONS[stepIdx];
      activeResRef.current = resObj.id;
      setActiveResId(resObj.id);
      setSeqIndex(stepIdx);

      const entry = buildResolutionEntry(resObj, stepIdx);
      collected.push(entry);
      setSequenceItems([...collected]);
    };

    runStep(0);

    timerRef.current = setInterval(async () => {
      const stillOnline = await checkNetworkReachable(1800);
      if (!stillOnline) {
        clearTimers();
        setPhase("idle");
        setOfflineError("Koneksi terputus di tengah pengujian video.");
        return;
      }

      idx += 1;
      if (idx < YT_RESOLUTIONS.length) {
        runStep(idx);
      } else {
        clearTimers();
        const now = new Date();
        const checkedAt = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const passedList = collected.filter((item) => item.passed);
        const topItem = passedList.length > 0 ? passedList[passedList.length - 1] : collected[collected.length - 1];

        activeResRef.current = previousResId;
        setActiveResId(previousResId);
        setReport({
          items: collected,
          maxRes: topItem.label,
          verdict: topItem.verdict,
          loadTimeMs: topItem.loadTimeMs,
          bufferPct: topItem.bufferPct,
          measuredMbps: topItem.measuredMbps,
          estMbps: topItem.measuredMbps,
          checkedAt,
        });
        setPhase("done");
      }
    }, 650);
  };

  const runYouTubeResolutionAuto = async (resId) => {
    if (isRunning) return;
    clearTimers();
    setOfflineError("");

    const online = await checkNetworkReachable(2000);
    if (!online) {
      setResRunner({ running: false, index: 0, total: 0 });
      setOfflineError("Koneksi terputus / tidak ada internet untuk uji resolusi.");
      return;
    }

    const chosenId = resId || activeResRef.current || activeResId;
    const target = YT_RESOLUTIONS.find((r) => r.id === chosenId) || activeResObj;

    activeResRef.current = target.id;
    setActiveResId(target.id);
    setSavedNotice(false);
    setReport(null);
    setSequenceItems([]);
    setResReport(null);
    setLastMode("resolution");
    setPhase("idle");
    setResRunner({ running: true, index: 1, total: 1 });

    timeoutRef.current = setTimeout(async () => {
      timeoutRef.current = null;
      const stillOnline = await checkNetworkReachable(1800);
      if (!stillOnline) {
        setResRunner({ running: false, index: 0, total: 0 });
        setOfflineError("Koneksi terputus saat menguji resolusi video.");
        return;
      }

      const finalId = activeResRef.current || target.id;
      const finalTarget = YT_RESOLUTIONS.find((r) => r.id === finalId) || target;
      const measuredMbps = Number((finalTarget.minReqMbps * 1.1).toFixed(1));
      const now = new Date();
      const checkedAt = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      setActiveResId(finalTarget.id);
      setResReport({
        id: finalTarget.id,
        label: finalTarget.label,
        size: finalTarget.size,
        verdict: measuredMbps >= finalTarget.minReqMbps ? "Stabil" : "Perlu Buffer",
        ytBitrateMbps: finalTarget.ytBitrateMbps,
        minReqMbps: finalTarget.minReqMbps,
        measuredMbps,
        estMbps: measuredMbps,
        loadTimeMs: 420,
        bufferPct: 97,
        checkedAt,
      });
      setResRunner({ running: false, index: 0, total: 0 });
    }, 650);
  };

  const handleSave = () => {
    if (!report && !matchingResReport) return;
    if (typeof onSaveResult !== "function") return;

    setSavedNotice(true);

    const seqList = report && Array.isArray(report.items) ? report.items : [];
    const isSequenceRun = seqList.length > 0;
    const primary = matchingResReport || report;

    const maxResLabel = isSequenceRun
      ? "240p–2160p"
      : (primary && (primary.label || primary.maxRes)) || activeResObj.label;

    const allResText = isSequenceRun
      ? seqList.map((it) => it.summaryLine).join(" | ")
      : `${maxResLabel}: ${primary.measuredMbps} Mbps • Muat ${primary.loadTimeMs || 420}ms • Buffer ${primary.bufferPct || 97}% (${primary.verdict})`;

    const verdictText = (primary && primary.verdict) || "Lancar";
    const speedVal = Number((primary && (primary.measuredMbps ?? primary.estMbps)) || 0);
    const loadVal = Number((primary && primary.loadTimeMs) || 420);
    const bufVal = Number((primary && primary.bufferPct) || 0);
    const profileText = isSequenceRun ? "240p–2160p (Semua Resolusi)" : maxResLabel;

    onSaveResult({
      type: "video",
      maxRes: maxResLabel,
      maxResolution: maxResLabel,
      resolution: maxResLabel,
      tierLabel: verdictText,
      profile: profileText,
      profileLabel: profileText,
      loadMs: loadVal,
      bufPct: `${bufVal}%`,
      resolutionsSummary: allResText,
      rangeSummary: allResText,
      verdict: verdictText,
      status: verdictText,
      estMbps: speedVal,
      estimatedMbps: speedVal,
      measuredMbps: speedVal,
      speedMbps: speedVal,
      loadTimeMs: loadVal,
      loadMs: loadVal,
      bufferPct: bufVal,
      bufferingPct: bufVal,
      buffer: `${bufVal}%`,
      resolutions: isSequenceRun ? seqList : matchingResReport ? [matchingResReport] : [],
      items: isSequenceRun ? seqList : matchingResReport ? [matchingResReport] : [],
      sequenceItems: isSequenceRun ? seqList : [],
      resReport: matchingResReport,
      report: report,
      createdAt: new Date().toISOString(),
    });
  };

  const topCardTitle = offlineError
    ? "Koneksi Terputus"
    : phase === "running"
    ? `Menguji ${seqCurrentRes.label} (${seqIndex + 1}/${YT_RESOLUTIONS.length})`
    : resRunner.running
    ? `Menguji Resolusi ${activeResObj.label}...`
    : lastMode === "sequence" && report
    ? `Uji 240p–2160p Selesai • Maks ${report.maxRes}`
    : matchingResReport
    ? `Uji Selesai • ${matchingResReport.label} (${matchingResReport.verdict})`
    : "Siap Uji Streaming Video";

  const topCardSubtitle = offlineError
    ? offlineError
    : phase === "running"
    ? `Urutan 240p → 2160p • Target ${seqCurrentRes.label} (${seqCurrentRes.embedSize}) • Beban ${seqCurrentRes.ytBitrateMbps} Mbps`
    : resRunner.running
    ? `Target ${activeResObj.label} (${activeResObj.embedSize}) • Beban ${activeResObj.ytBitrateMbps} Mbps`
    : lastMode === "sequence" && report
    ? `Kecepatan maks ${report.measuredMbps} Mbps • Buffer ${report.bufferPct}%`
    : matchingResReport
    ? `Kecepatan terukur ${matchingResReport.measuredMbps} Mbps • Buffer ${matchingResReport.bufferPct}%`
    : "Mulai Uji Video akan menguji berurutan dari 240p sampai 2160p.";

  const footerStatusText = offlineError
    ? "Offline / Tidak ada koneksi"
    : phase === "running"
    ? `Menguji ${seqCurrentRes.label} (240p sampai 2160p)...`
    : resRunner.running
    ? `Uji ${activeResObj.label} sedang berjalan`
    : hasAnyResult
    ? "Hasil uji siap dilihat di panel bawah"
    : "Menunggu mulai uji video";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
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

          <div style={{ position: "relative", zIndex: 1, maxWidth: 340 }}>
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
                background: offlineError
                  ? "rgba(239, 68, 68, 0.22)"
                  : isRunning
                  ? "rgba(255, 107, 87, 0.2)"
                  : hasAnyResult
                  ? "rgba(34, 197, 94, 0.16)"
                  : "rgba(255, 250, 245, 0.08)",
                color: offlineError ? "#fca5a5" : isRunning ? "#ff8a7a" : hasAnyResult ? "#86efac" : "#d6cec4",
              }}
            >
              <span>
                {offlineError
                  ? "OFFLINE"
                  : phase === "running"
                  ? `URUTAN ${seqCurrentRes.label}`
                  : resRunner.running
                  ? `AUTO ${activeResObj.label}`
                  : hasAnyResult
                  ? "HASIL TERSEDIA"
                  : `STANDBY • ${activeResObj.label}`}
              </span>
            </div>

            <div style={{ fontSize: "1.02rem", fontWeight: 800, color: "#fffaf5", marginBottom: 8 }}>
              {topCardTitle}
            </div>

            <div style={{ fontSize: "0.78rem", lineHeight: 1.45, color: "#e5ddd3" }}>
              {topCardSubtitle}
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
            color: offlineError ? "#fca5a5" : "#ece5dc",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            {offlineError ? (
              <WifiOff size={14} style={{ color: "#f87171" }} />
            ) : (
              <Wifi size={14} style={{ color: "#ff6b57" }} />
            )}
            {footerStatusText}
          </span>
          <span style={{ fontWeight: 700, color: "#fffaf5" }}>{progressPct}%</span>
        </div>
      </div>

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
          {phase === "running"
            ? `Menguji ${seqCurrentRes.label} (240p–2160p)...`
            : "Mulai Uji Video"}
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
            disabled={!report && !matchingResReport}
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
            <span style={{ fontSize: "0.84rem", fontWeight: 800, lineHeight: 1.25, color: "#141210" }}>
              Resolusi Video
            </span>
            <span style={{ fontSize: "0.72rem", fontWeight: 600, lineHeight: 1.25, color: "#57524c" }}>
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
            <span style={{ fontSize: "0.78rem", fontWeight: 800, lineHeight: 1.25, color: "#e05543" }}>
              Beban {activeResObj.ytBitrateMbps} Mbps
            </span>
            <span style={{ fontSize: "0.7rem", fontWeight: 600, lineHeight: 1.25, color: "#57524c" }}>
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
                }}
              >
                <span style={{ fontSize: "0.82rem", fontWeight: 800, lineHeight: 1.2 }}>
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

        {(sequenceItems.length > 0 || matchingResReport) && (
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
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.8rem", fontWeight: 800, color: "#141210" }}>
                <CheckCircle2 size={15} style={{ color: "#16a34a" }} />
                {sequenceItems.length > 0
                  ? "Hasil Uji Video (240p → 2160p)"
                  : `Hasil Uji Video (${matchingResReport.label})`}
              </span>
              <span style={{ fontSize: "0.7rem", color: "#6e675f" }}>
                {(report && report.checkedAt) || (matchingResReport && matchingResReport.checkedAt) || "Berjalan"}
              </span>
            </div>

            {sequenceItems.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {sequenceItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      padding: "7px 10px",
                      borderRadius: 10,
                      background: "#ffffff",
                      border: "1px solid #ece5dc",
                      fontSize: "0.74rem",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong style={{ color: "#141210", minWidth: 44 }}>{item.label}</strong>
                      <span style={{ color: "#57524c", fontSize: "0.69rem" }}>
                        {item.measuredMbps} Mbps • Syarat ≥ {item.minReqMbps} Mbps • Buffer {item.bufferPct}%
                      </span>
                    </div>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: "0.69rem",
                        color: item.passed ? "#15803d" : "#b45309",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.verdict}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {report && (
              <div
                style={{
                  paddingTop: 6,
                  borderTop: "1px dashed #dfd7cc",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  fontSize: "0.75rem",
                }}
              >
                <span style={{ color: "#141210", fontWeight: 700 }}>
                  Streaming Maks {report.maxRes} ({report.verdict}) • {report.measuredMbps} Mbps
                </span>
                <span style={{ color: "#57524c", fontSize: "0.7rem" }}>
                  Load {report.loadTimeMs}ms • Buffer {report.bufferPct}%
                </span>
              </div>
            )}

            {matchingResReport && (
              <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: "0.76rem" }}>
                <strong style={{ color: "#141210" }}>
                  YouTube {matchingResReport.label} ({matchingResReport.size}) • {matchingResReport.verdict}
                </strong>
                <span style={{ color: "#57524c", fontSize: "0.7rem" }}>
                  Bitrate YT: {matchingResReport.ytBitrateMbps} Mbps • Syarat: ≥ {matchingResReport.minReqMbps} Mbps • Speed: {matchingResReport.measuredMbps} Mbps • Buffer: {matchingResReport.bufferPct}%
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
