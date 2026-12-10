const LOGO_AYAMPEDAS_SRC = `${import.meta.env.BASE_URL || "./"}20261210_182223.jpg`;
const LOGO_AYAMPEDAS_URL = `${import.meta.env.BASE_URL || "./"}20261210_182223.jpg`;
import AyamPedasLogo from "./components/AyamPedasLogo";
import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  BookmarkPlus,
  Check,
  Clock,
  Download,
  Gauge,
  History,
  LayoutGrid,
  Maximize2,
  Play,
  ShieldCheck,
  Upload,
  Video,
  Zap,
} from "lucide-react";
import "./styles/dashboard.css";
import "./styles/responsive-theme.css";
import { PYTHON_SCRIPTS } from "./data/diagnosticsData";
import ServerPickerModal, { SPEEDTEST_SERVER_NODES } from "./components/ServerPickerModal";
import SpeedDialHero from "./components/SpeedDialHero";
import QuickMenuModal from "./components/QuickMenuModal";
import PacketLogModal from "./components/PacketLogModal";
import HistoryPanel from "./components/HistoryPanel";
import HistoryHubV2 from "./components/HistoryHubV2";
import MonitorPaketSlotPas from "./components/MonitorPaketSlotPas";
import VideoTestPage from "./components/VideoTestPage";
import {
  measurePingJitterLive,
  streamDownloadRealtime,
  runUploadRealtime,
} from "./services/realtimeSpeedService";

function getNowStamp() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return {
    checkedDateIso: `${yyyy}-${mm}-${dd}`,
    checkedDate: `${dd}/${mm}/${yyyy}`,
    checkedAt: now.toLocaleTimeString("id-ID", { hour12: false }),
  };
}

function getConnectionGrade(res, lossPctNum) {
  if (!res) return "Siap";
  const topSpeed = Number(res.downloadMbps ?? res.uploadMbps ?? 0);
  const ping = Number(res.pingMs ?? 999);
  if (lossPctNum > 2 || ping > 150) return "Perlu Cek";
  if (topSpeed >= 25 && ping <= 80) return "Stabil";
  if (topSpeed >= 10) return "Cukup";
  return "Lambat";
}

export default function App() {
  const [view, setView] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [pktModalOpen, setPktModalOpen] = useState(false);
  const [serverModal, setServerModal] = useState(false);
  const [server, setServer] = useState(SPEEDTEST_SERVER_NODES[0]);
  const [networkTag, setNetworkTag] = useState("Internet Rakyat");
  const [streams, setStreams] = useState(2);
  const [testMode, setTestMode] = useState("both");

  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState("");
  const [liveMbps, setLiveMbps] = useState(0);
  const [result, setResult] = useState(null);
  const [savedCurrentResult, setSavedCurrentResult] = useState(false);

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("nt_api_structured_logs_v1") || "[]");
    } catch {
      return [];
    }
  });

  const [monitorHistory, setMonitorHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("ir_monitor_sessions_v1") || "[]");
    } catch {
      return [];
    }
  });

  const [videoHistory, setVideoHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("ir_video_test_history_v1") || "[]");
    } catch {
      return [];
    }
  });

  const [scriptId, setScriptId] = useState(PYTHON_SCRIPTS[0].id);
  const [pktRun, setPktRun] = useState(false);
  const [pktStats, setPktStats] = useState({ total: 0, ok: 0, loss: 0 });
  const [pktLogs, setPktLogs] = useState([]);

  const activeSessionIdRef = useRef(null);

  const selectTab = (nextView) => {
    setView(nextView);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!pktRun) {
      activeSessionIdRef.current = null;
      return undefined;
    }

    const sel = PYTHON_SCRIPTS.find((s) => s.id === scriptId) || PYTHON_SCRIPTS[0];
    const sessionId = `mon-sess-${Date.now()}`;
    const startStamp = getNowStamp();
    activeSessionIdRef.current = sessionId;

    let n = 0;
    let okN = 0;
    let errN = 0;
    let minMs = Infinity;
    let maxMs = 0;
    let sumMs = 0;
    let rttCount = 0;
    const sessionLogs = [];

    const timer = setInterval(async () => {
      if (activeSessionIdRef.current !== sessionId) return;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2200);
      const t0 = performance.now();
      let ok = true;

      try {
        await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });
      } catch {
        ok = false;
      } finally {
        clearTimeout(timeoutId);
      }

      if (activeSessionIdRef.current !== sessionId) return;

      const rtt = Math.round(performance.now() - t0);
      n += 1;
      if (ok) {
        okN += 1;
        minMs = Math.min(minMs, rtt);
        maxMs = Math.max(maxMs, rtt);
        sumMs += rtt;
        rttCount += 1;
      } else {
        errN += 1;
      }

      const lossPct = ((errN / n) * 100).toFixed(1);
      const stamp = getNowStamp();
      const statusText = ok ? `${rtt}ms` : "LOSS/TIMEOUT";
      const line = `[${stamp.checkedAt}] ${sel.title} #${n} ${statusText} (Loss ${lossPct}%)`;

      const nextLogs = [line, ...sessionLogs].slice(0, 60);
      sessionLogs.length = 0;
      sessionLogs.push(...nextLogs);

      const avgMs = rttCount > 0 ? Math.round(sumMs / rttCount) : null;
      const cleanMin = Number.isFinite(minMs) ? minMs : null;
      const cleanMax = rttCount > 0 ? maxMs : null;

      setPktStats({ total: n, ok: okN, loss: errN });
      setPktLogs(nextLogs);

      const entry = {
        id: sessionId,
        script: sel.title,
        networkTag,
        startedAt: startStamp.checkedAt,
        checkedDateIso: stamp.checkedDateIso,
        checkedDate: stamp.checkedDate,
        total: n,
        ok: okN,
        loss: errN,
        lossPct,
        avgMs,
        minMs: cleanMin,
        maxMs: cleanMax,
        lastDetail: `Hasil akhir #${n} (${statusText}) • Loss ${errN} • ${networkTag}`,
        checkedAt: stamp.checkedAt,
        logs: nextLogs,
      };

      // Disimpan ke History hanya saat tombol Simpan Hasil diklik
    }, sel.intervalMs);

    return () => clearInterval(timer);
  }, [pktRun, scriptId, networkTag]);

  const runSpeed = async (onlySingle = false) => {
    setRunning(true);
    setResult(null);
    setSavedCurrentResult(false);
    setLiveMbps(0);
    const activeMode = onlySingle ? "down_only" : testMode;

    try {
      setStage("Mengukur Ping & Jitter...");
      const pj = await measurePingJitterLive(server.pingUrl, 2);

      let dl = null;
      if (activeMode === "both" || activeMode === "down_only") {
        setStage("Mengukur Kecepatan...");
        dl = await streamDownloadRealtime({
          downUrl: server.downUrl,
          bytesSize: activeMode === "down_only" ? 2_500_000 : 4_000_000,
          streams,
          onTick: ({ instantMbps }) => setLiveMbps(instantMbps),
        });
      }

      let ul = null;
      if (activeMode === "both" || activeMode === "up_only") {
        setStage(activeMode === "up_only" ? "Mengukur Kecepatan..." : "Mengukur Sisi Kedua...");
        ul = await runUploadRealtime({
          upUrl: server.upUrl,
          bytesSize: 1_500_000,
          onTick: ({ instantMbps }) => setLiveMbps(instantMbps),
        });
      }

      const stamp = getNowStamp();
      const primaryDialValue = dl ?? ul ?? 0;

      const item = {
        id: Date.now(),
        server: `${server.sponsor} (${server.city})`,
        networkTag,
        testMode: activeMode,
        downloadMbps: dl,
        uploadMbps: ul,
        pingMs: pj.pingMs,
        jitterMs: pj.jitterMs,
        streams,
        checkedDateIso: stamp.checkedDateIso,
        checkedDate: stamp.checkedDate,
        checkedAt: stamp.checkedAt,
      };
      setResult(item);
      setLiveMbps(primaryDialValue);
    } finally {
      setRunning(false);
      setStage("");
    }
  };

  const handleSaveSpeedResult = () => {
    if (!result || savedCurrentResult) return;
    setHistory((prev) => {
      const next = [result, ...prev].slice(0, 30);
      try {
        localStorage.setItem("nt_api_structured_logs_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
    setSavedCurrentResult(true);
  };

  const handleDeleteHistorySelected = (chosenItems = [], keys = []) => {
    const keySet = new Set(keys);
    const chosenSet = new Set(chosenItems.map((c) => `${c.kind}-${c.rawId ?? ""}`));

    setHistory((prev) => {
      const next = prev.filter((item, idx) => !keySet.has(`sp-${item.id ?? idx}`) && !chosenSet.has(`speed-${item.id ?? ""}`));
      try { localStorage.setItem("nt_api_structured_logs_v1", JSON.stringify(next)); } catch {}
      return next;
    });

    setMonitorHistory((prev) => {
      const next = prev.filter((item, idx) => !keySet.has(`mn-${item.id ?? idx}`) && !chosenSet.has(`monitor-${item.id ?? ""}`));
      try { localStorage.setItem("ir_monitor_history_v1", JSON.stringify(next)); } catch {}
      return next;
    });

    setVideoHistory((prev) => {
      const next = prev.filter((item, idx) => !keySet.has(`vd-${item.id ?? idx}`) && !chosenSet.has(`video-${item.id ?? ""}`));
      try { localStorage.setItem("ir_video_test_history_v1", JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const handleClearHistoryAll = (activeTab = "all") => {
    if (activeTab === "all" || activeTab === "speed") {
      setHistory([]);
      try { localStorage.removeItem("nt_api_structured_logs_v1"); } catch {}
    }
    if (activeTab === "all" || activeTab === "monitor") {
      setMonitorHistory([]);
      try { localStorage.removeItem("ir_monitor_history_v1"); } catch {}
    }
    if (activeTab === "all" || activeTab === "video") {
      setVideoHistory([]);
      try { localStorage.removeItem("ir_video_test_history_v1"); } catch {}
    }
  };

  const handleSaveVideoResult = (videoItem = {}) => {
    const stamp = getNowStamp();
    const rawBuf = videoItem.bufPct ?? videoItem.bufferingPct ?? videoItem.bufferPct ?? videoItem.buffer;
    const bufFormatted =
      rawBuf === undefined || rawBuf === null || String(rawBuf).trim() === ""
        ? "0%"
        : String(rawBuf).includes("%")
          ? String(rawBuf)
          : `${rawBuf}%`;
    const maxResVal = videoItem.maxRes || videoItem.maxResolution || videoItem.resolution || "1080p";
    const tierVal = videoItem.tierLabel || videoItem.verdict || videoItem.status || "Lancar";
    const profileVal =
      videoItem.profileLabel ||
      videoItem.profile ||
      (Array.isArray(videoItem.items) && videoItem.items.length > 0 ? "240p–2160p" : maxResVal);
    const loadVal = Number(videoItem.loadMs ?? videoItem.loadTimeMs ?? 0);
    const speedVal = Number(
      videoItem.measuredMbps ?? videoItem.estMbps ?? videoItem.estimatedMbps ?? videoItem.speedMbps ?? 0
    );

    const entry = {
      ...videoItem,
      id: videoItem.id || `vid-${Date.now()}`,
      maxRes: maxResVal,
      tierLabel: tierVal,
      profileLabel: profileVal,
      bufPct: bufFormatted,
      loadMs: loadVal,
      measuredMbps: speedVal,
      networkTag,
      checkedDateIso: stamp.checkedDateIso,
      checkedDate: stamp.checkedDate,
      checkedAt: videoItem.checkedAt || stamp.checkedAt,
    };
    setVideoHistory((prev) => {
      const next = [entry, ...prev].slice(0, 30);
      try {
        localStorage.setItem("ir_video_test_history_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleDeleteSelected = (keys) => {
    const keySet = new Set(keys);
    setHistory((prev) => {
      const next = prev.filter((h) => !keySet.has(`sp-${h.id}`));
      try {
        localStorage.setItem("nt_api_structured_logs_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
    setMonitorHistory((prev) => {
      const next = prev.filter((m) => !keySet.has(`mn-${m.id}`));
      try {
        localStorage.setItem("ir_monitor_sessions_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
    setVideoHistory((prev) => {
      const next = prev.filter((v) => !keySet.has(`vd-${v.id}`));
      try {
        localStorage.setItem("ir_video_test_history_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const [pktSavedNotice, setPktSavedNotice] = useState(false);

  const handleSaveMonitorResult = () => {
    if (pktRun || pktStats.total === 0) return;
    const activeScript = PYTHON_SCRIPTS.find((s) => s.id === scriptId) || { title: scriptId };
    const now = new Date();
    const checkedDateIso = now.toISOString().slice(0, 10);
    const checkedDate = now.toLocaleDateString("id-ID");
    const checkedAt = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const statusText = pktStats.loss === 0 ? "Stabil" : "Ada Loss";

    const manualEntry = {
      id: `pkt-${Date.now()}`,
      type: "monitor",
      script: activeScript.title,
      networkTag: typeof networkTag !== "undefined" ? networkTag : "Monitor",
      startedAt: checkedAt,
      checkedDateIso,
      checkedDate,
      total: pktStats.total,
      ok: pktStats.ok,
      loss: pktStats.loss,
      lossPct: Number(lossRate),
      lastDetail: `Hasil #${pktStats.total} (${statusText}) • Loss ${pktStats.loss} (${lossRate}%)`,
      checkedAt,
      logs: [...pktLogs],
    };

    setMonitorHistory((prev) => {
      const next = [manualEntry, ...prev].slice(0, 30);
      try {
        localStorage.setItem("ir_monitor_sessions_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
    setPktSavedNotice(true);
  };

  const handleClearAllHistory = () => {
    setHistory([]);
    setMonitorHistory([]);
    setVideoHistory([]);
    try {
      localStorage.removeItem("nt_api_structured_logs_v1");
      localStorage.removeItem("ir_monitor_sessions_v1");
      localStorage.removeItem("ir_video_test_history_v1");
    } catch {}
  };

  const lossRateNum = pktStats.total > 0 ? (pktStats.loss / pktStats.total) * 100 : 0;
  const lossRate = lossRateNum.toFixed(1);
  const totalHistoryCount = history.length + monitorHistory.length + videoHistory.length;
  const heroValue = running ? liveMbps : result ? (result.downloadMbps ?? result.uploadMbps ?? 0) : 0;
  const gradeLabel = getConnectionGrade(result, lossRateNum);

  const handleSaveMonitorSlotPas = (item) => {
    if (!item) return;
    try {
      setMonitorHistory((prev) => {
        const arr = Array.isArray(prev) ? prev : [];
        if (arr.some((x) => x && x.id === item.id)) return arr;
        const next = [item, ...arr].slice(0, 50);
        try { localStorage.setItem("ir_monitor_sessions_v1", JSON.stringify(next)); } catch {}
        return next;
      });
    } catch {}
    try {
      setHistory((prev) => {
        const arr = Array.isArray(prev) ? prev : [];
        if (arr.some((x) => x && x.id === item.id)) return arr;
        const next = [item, ...arr].slice(0, 100);
        try { localStorage.setItem("nt_api_structured_logs_v1", JSON.stringify(next)); } catch {}
        return next;
      });
    } catch {}
  };

  return (
    <div className="ir-app-shell">
      {view === "home" && (
        <div className="ir-desktop-grid">
          <div>
            <SpeedDialHero
              valueMbps={heroValue}
              stageLabel={stage}
              running={running}
              serverName={server.sponsor}
              networkTag={networkTag}
              onOpenServerModal={() => setServerModal(true)}
              onChangeNetworkTag={setNetworkTag}
            />

            <div className="ir-metrics-strip">
              <div className="ir-metric-box">
                <div className="ir-metric-label"><Download size={12} /> Mbps 1</div>
                <div className="ir-metric-val">
                  {result?.downloadMbps ?? (result?.testMode === "up_only" ? "--" : "--")}
                </div>
              </div>
              <div className="ir-metric-box">
                <div className="ir-metric-label"><Upload size={12} /> Mbps 2</div>
                <div className="ir-metric-val">{result?.uploadMbps ?? "--"}</div>
              </div>
              <div className="ir-metric-box">
                <div className="ir-metric-label"><Clock size={12} /> Latency/ms</div>
                <div className="ir-metric-val">{result ? result.pingMs : "--"}</div>
              </div>
              <div className="ir-metric-box">
                <div className="ir-metric-label"><Activity size={12} /> Jitter/ms</div>
                <div className="ir-metric-val">{result ? result.jitterMs : "--"}</div>
              </div>
              <div className="ir-metric-box">
                <div className="ir-metric-label">Loss/%</div>
                <div className="ir-metric-val">{lossRate}</div>
              </div>
              <div
                className="ir-metric-box"
                onClick={result && !running && !savedCurrentResult ? handleSaveSpeedResult : undefined}
                style={{
                  cursor: result && !running && !savedCurrentResult ? "pointer" : "default",
                  background: savedCurrentResult ? "#fff0ed" : undefined,
                  borderColor: savedCurrentResult ? "#ff6b57" : undefined,
                }}
                title={result ? "Klik untuk simpan hasil ke History" : "Status kualitas jaringan"}
              >
                <div className="ir-metric-label"><ShieldCheck size={12} /> Kualitas</div>
                <div className="ir-metric-val" style={{ fontSize: "1.05rem" }}>
                  {running ? "Uji..." : gradeLabel}
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, marginTop: 12 }}>
              <button type="button" className="ir-primary-btn" onClick={() => runSpeed(false)} disabled={running}>
                <Play size={16} /> {running ? "Menguji..." : "Mulai Uji Kecepatan"}
              </button>
              <button type="button" className="ir-pill-btn" onClick={() => runSpeed(true)} disabled={running}>
                <Zap size={15} /> FAST
              </button>
            </div>

            {result && !running && (
              <button
                type="button"
                className="ir-pill-btn"
                style={{ width: "100%", justifyContent: "center", padding: "10px", marginTop: 8 }}
                onClick={handleSaveSpeedResult}
                disabled={savedCurrentResult}
              >
                {savedCurrentResult ? <Check size={15} /> : <BookmarkPlus size={15} />}
                {savedCurrentResult ? "Tersimpan ke History" : "Simpan Hasil ke History"}
              </button>
            )}
          </div>

          <div className="ir-sheet-card">
            <h2 className="nt-panel-title">Konfigurasi Uji Kecepatan</h2>
            <p className="nt-panel-desc">Pilih mode satu arah atau keduanya agar pengukuran seimbang.</p>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 10 }}>
              <button
                type="button"
                className="ir-pill-btn"
                onClick={() => setTestMode("both")}
                style={{
                  justifyContent: "center",
                  padding: "8px 6px",
                  fontSize: "0.75rem",
                  background: testMode === "both" ? "#fff0ed" : undefined,
                  borderColor: testMode === "both" ? "#ff6b57" : undefined,
                }}
              >
                Keduanya
              </button>
              <button
                type="button"
                className="ir-pill-btn"
                onClick={() => setTestMode("down_only")}
                style={{
                  justifyContent: "center",
                  padding: "8px 6px",
                  fontSize: "0.75rem",
                  background: testMode === "down_only" ? "#fff0ed" : undefined,
                  borderColor: testMode === "down_only" ? "#ff6b57" : undefined,
                }}
              >
                1 Saja (Arah 1)
              </button>
              <button
                type="button"
                className="ir-pill-btn"
                onClick={() => setTestMode("up_only")}
                style={{
                  justifyContent: "center",
                  padding: "8px 6px",
                  fontSize: "0.75rem",
                  background: testMode === "up_only" ? "#fff0ed" : undefined,
                  borderColor: testMode === "up_only" ? "#ff6b57" : undefined,
                }}
              >
                1 Saja (Arah 2)
              </button>
            </div>

            <select className="nt-select-light" value={streams} onChange={(e) => setStreams(Number(e.target.value))}>
              <option value={1}>1 Stream</option>
              <option value={2}>2 Stream</option>
              <option value={4}>4 Stream</option>
            </select>
          </div>
        </div>
      )}

      {view === "video" && <VideoTestPage onSaveResult={handleSaveVideoResult} />}

      {view === "monitor" && (
        <MonitorPaketSlotPas onSaveResult={handleSaveMonitorSlotPas} onSaveHistory={handleSaveMonitorSlotPas} />
      )}
      {view === "history" && (
        <HistoryHubV2 speedHistory={history} monitorHistory={monitorHistory} videoHistory={videoHistory} onDeleteSelected={handleDeleteHistorySelected} onClearAll={handleClearHistoryAll} />
      )}

      
      <nav className="ir-dock-nav" aria-label="Navigasi">
        <button type="button" className={`ir-dock-item ${view === "home" ? "active" : ""}`} onClick={() => selectTab("home")} title="Kecepatan">
          <Gauge size={20} />
        </button>
        <button type="button" className={`ir-dock-item ${view === "video" ? "active" : ""}`} onClick={() => selectTab("video")} title="Test Video">
          <Video size={20} />
        </button>
        <button type="button" className="ir-dock-item ir-dock-center" onClick={() => setMenuOpen(true)} title="Menu Cepat">
          <LayoutGrid size={20} />
        </button>
        <button type="button" className={`ir-dock-item ${view === "monitor" ? "active" : ""}`} onClick={() => selectTab("monitor")} title="Monitor Paket">
          <Activity size={20} />
        </button>
        <button type="button" className={`ir-dock-item ${view === "history" ? "active" : ""}`} onClick={() => selectTab("history")} title="History">
          <History size={20} />
        </button>
      </nav>

      <QuickMenuModal
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onNavigate={selectTab}
        onOpenVideoTest={() => selectTab("video")}
        onOpenMonitor={() => selectTab("monitor")}
      />
      <ServerPickerModal open={serverModal} selectedId={server.id} onClose={() => setServerModal(false)} onSelectServer={setServer} />
    </div>
  );
}
