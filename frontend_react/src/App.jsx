import React, { useEffect, useState } from "react";
import "./styles/dashboard.css";
import {
  PYTHON_SCRIPTS,
  evaluateServiceExperience,
} from "./data/diagnosticsData";
import ServerPickerModal, {
  SPEEDTEST_SERVER_NODES,
} from "./components/ServerPickerModal";
import {
  measurePingJitterLive,
  streamDownloadRealtime,
  runUploadRealtime,
} from "./services/realtimeSpeedService";
import { checkLatency } from "./services/latencyService";
import { useLatencyCheck } from "./hooks/useLatencyCheck";

const ENDPOINT_CHECKS = [
  { id: "cf", label: "Cloudflare Trace", url: "https://1.1.1.1/cdn-cgi/trace" },
  { id: "goog", label: "Google Connectivity", url: "https://connectivitycheck.gstatic.com/generate_204" },
  { id: "gh", label: "GitHub API", url: "https://api.github.com" },
];

function parseTraceText(rawText) {
  const map = {};
  rawText.split("\n").forEach((line) => {
    const idx = line.indexOf("=");
    if (idx > 0) {
      map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  });
  return map;
}

function CreamSpeedGauge({ valueMbps = 0, maxScale = 100, points = [] }) {
  const clamped = Math.max(0, Math.min(maxScale, Number(valueMbps) || 0));
  const ratio = clamped / maxScale;
  const angleDeg = -180 + ratio * 180;
  const rad = (angleDeg * Math.PI) / 180;
  const cx = 170;
  const cy = 148;
  const r = 106;
  const nx = cx + (r - 16) * Math.cos(rad);
  const ny = cy + (r - 16) * Math.sin(rad);

  const q1 = Math.round(maxScale * 0.25);
  const q2 = Math.round(maxScale * 0.5);
  const q3 = Math.round(maxScale * 0.75);

  const sw = 290;
  const sh = 34;
  const maxP = Math.max(10, ...points.map((x) => Number(x) || 0));
  const poly = points
    .map((v, i) => {
      const x = points.length <= 1 ? sw / 2 : (i / (points.length - 1)) * sw;
      const y = sh - 5 - ((Math.max(0, Number(v) || 0) / maxP) * (sh - 10));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="nt-gauge-wrap">
      <svg viewBox="0 0 340 175" className="nt-gauge-svg" aria-label="Meteran Kecepatan Real-Time">
        <path
          d="M 64 148 A 106 106 0 0 1 276 148"
          fill="none"
          stroke="#ece6de"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <text x="60" y="166" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          0
        </text>
        <text x="98" y="88" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          {q1}
        </text>
        <text x="170" y="66" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          {q2}
        </text>
        <text x="242" y="88" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          {q3}
        </text>
        <text x="280" y="166" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          {maxScale}
        </text>

        <text
          x={cx}
          y="120"
          fontSize="24"
          fontWeight="800"
          fill="#1f1d1b"
          textAnchor="middle"
        >
          {Number(clamped).toFixed(2).replace(/\.00$/, "")} Mbps
        </text>

        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          stroke="#1f1d1b"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="9" fill="#ff6b57" stroke="#1f1d1b" strokeWidth="2.5" />
      </svg>

      <div className="nt-gauge-caption">Kecepatan terukur langsung</div>

      {points.length > 1 && (
        <div className="nt-spark-strip">
          <div className="nt-spark-meta">
            <span>Grafik Real-Time</span>
            <span>{points[points.length - 1]} Mbps</span>
          </div>
          <svg viewBox={`0 0 ${sw} ${sh}`} style={{ width: "100%", height: 34, display: "block" }}>
            <polyline
              fill="none"
              stroke="#ff6b57"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={poly}
            />
          </svg>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString("id-ID", { hour12: false }) + " WIB"
  );
  const [activeView, setActiveView] = useState("home");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [serverModalOpen, setServerModalOpen] = useState(false);

  const [selectedServer, setSelectedServer] = useState(SPEEDTEST_SERVER_NODES[0]);
  const [networkTag, setNetworkTag] = useState("Internet Rakyat");
  const [customDownUrl, setCustomDownUrl] = useState("");
  const [streamCount, setStreamCount] = useState(2);

  const [running, setRunning] = useState(false);
  const [stageLabel, setStageLabel] = useState("");
  const [liveMbps, setLiveMbps] = useState(0);
  const [sparkPoints, setSparkPoints] = useState([]);
  const [speedResult, setSpeedResult] = useState(null);
  const [savedNotice, setSavedNotice] = useState("");

  const [apiLogs, setApiLogs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("nt_api_structured_logs_v1") || "[]");
    } catch {
      return [];
    }
  });
  const [logCopied, setLogCopied] = useState(false);
  const [historyCleared, setHistoryCleared] = useState(false);

  const [probeRunning, setProbeRunning] = useState(false);
  const [probeRows, setProbeRows] = useState([]);

  const [scriptId, setScriptId] = useState(PYTHON_SCRIPTS[0].id);
  const [pktRunning, setPktRunning] = useState(false);
  const [pktStats, setPktStats] = useState({ total: 0, ok: 0, loss: 0 });
  const [pktLogs, setPktLogs] = useState([]);
  const [pktLogModalOpen, setPktLogModalOpen] = useState(false);
  const [pktCopied, setPktCopied] = useState(false);

  const [traceInfo, setTraceInfo] = useState(null);
  const [traceLoading, setTraceLoading] = useState(false);

  const { history, runCheck } = useLatencyCheck();

  useEffect(() => {
    const t = setInterval(() => {
      setClockText(new Date().toLocaleTimeString("id-ID", { hour12: false }) + " WIB");
    }, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!pktRunning) return undefined;
    const selected = PYTHON_SCRIPTS.find((s) => s.id === scriptId) || PYTHON_SCRIPTS[0];
    let seq = 0;
    let okAcc = 0;
    let lossAcc = 0;

    const id = setInterval(async () => {
      const t0 = performance.now();
      let ok = true;
      try {
        await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
          mode: "no-cors",
          cache: "no-store",
        });
      } catch {
        ok = false;
      }
      const rtt = Math.round(performance.now() - t0);
      seq += 1;
      if (ok) okAcc += 1;
      else lossAcc += 1;
      const lossPctNow = ((lossAcc / seq) * 100).toFixed(1);
      const line = `[${new Date().toLocaleTimeString("id-ID", { hour12: false })}] ${selected.title} #${seq} ${ok ? `${rtt}ms` : "DROP"} (${lossPctNow}%)`;

      setPktStats({ total: seq, ok: okAcc, loss: lossAcc });
      setPktLogs((old) => [line, ...old].slice(0, 100));
    }, selected.intervalMs);

    return () => clearInterval(id);
  }, [pktRunning, scriptId]);

  const effectiveDownUrl = customDownUrl.trim() || selectedServer.downUrl;

  const resetSpeedState = () => {
    setLiveMbps(0);
    setSparkPoints([]);
    setSpeedResult(null);
    setSavedNotice("");
  };

  const handleChooseServer = (srv) => {
    setSelectedServer(srv);
    resetSpeedState();
    setSavedNotice(`Server diganti ke ${srv.sponsor} (${srv.city}). Tekan Mulai Uji Kecepatan.`);
  };

  const handleInspectTrace = async () => {
    setTraceLoading(true);
    const t0 = performance.now();
    try {
      const res = await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
        cache: "no-store",
      });
      const txt = await res.text();
      const parsed = parseTraceText(txt);
      setTraceInfo({
        ip: parsed.ip || "-",
        colo: parsed.colo || "-",
        loc: parsed.loc || "-",
        http: parsed.http || "-",
        tls: parsed.tls || "-",
        rttMs: Math.round(performance.now() - t0),
      });
    } catch {
      setTraceInfo({ error: "Gagal mengambil trace jaringan" });
    } finally {
      setTraceLoading(false);
    }
  };

  const executeSpeedRun = async ({ forceOnlyDownload = false } = {}) => {
    setRunning(true);
    resetSpeedState();
    setStageLabel(forceOnlyDownload ? "FAST Mode: Cek Ping & Unduh..." : "Mengukur Ping & Jitter...");

    try {
      const pj = await measurePingJitterLive(selectedServer.pingUrl, forceOnlyDownload ? 2 : 3);

      setStageLabel(`Unduh Real-Time (${streamCount}x stream)...`);
      const downBytes = forceOnlyDownload ? 2_500_000 : 4_000_000;
      const dl = await streamDownloadRealtime({
        downUrl: effectiveDownUrl,
        bytesSize: downBytes,
        streams: streamCount,
        onTick: ({ instantMbps }) => {
          setLiveMbps(instantMbps);
          setSparkPoints((prev) => [...prev.slice(-29), instantMbps]);
        },
      });

      let ul = null;
      if (!forceOnlyDownload) {
        setStageLabel("Unggah Real-Time...");
        const upBytes = 1_500_000;
        ul = await runUploadRealtime({
          upUrl: selectedServer.upUrl,
          bytesSize: upBytes,
          onTick: ({ instantMbps }) => {
            setLiveMbps(instantMbps);
            setSparkPoints((prev) => [...prev.slice(-29), instantMbps]);
          },
        });
      }

      const serverLabel = customDownUrl.trim()
        ? "Custom Endpoint"
        : `${selectedServer.sponsor} (${selectedServer.city})`;

      const finalData = {
        server: serverLabel,
        networkTag,
        downloadMbps: dl,
        uploadMbps: ul,
        pingMs: pj.pingMs,
        jitterMs: pj.jitterMs,
        streams: streamCount,
        skipUpload: forceOnlyDownload,
        checkedAt: new Date().toLocaleTimeString("id-ID", { hour12: false }),
      };

      setSpeedResult(finalData);
      setLiveMbps(dl);
      setApiLogs((prev) => {
        const next = [{ id: Date.now(), ...finalData }, ...prev].slice(0, 30);
        try {
          localStorage.setItem("nt_api_structured_logs_v1", JSON.stringify(next));
        } catch {
          // abaikan error storage
        }
        return next;
      });
      await runCheck(selectedServer.pingUrl, serverLabel);
    } finally {
      setRunning(false);
      setStageLabel("");
    }
  };

  const handleSaveResult = () => {
    if (!speedResult) {
      setSavedNotice("Jalankan uji kecepatan dulu sebelum menyimpan.");
      return;
    }
    setSavedNotice("Hasil sudah tercatat di History (tersimpan otomatis).");
  };

  const handleCopyStructuredLogs = async () => {
    const csvHeader = "Time,Network,Server,Download_Mbps,Upload_Mbps,Ping_ms,Jitter_ms,Streams";
    const rows = apiLogs.map(
      (r) =>
        `${r.checkedAt},"${r.networkTag || "-"}","${r.server}",${r.downloadMbps},${r.uploadMbps ?? "SKIP"},${r.pingMs},${r.jitterMs},${r.streams}`
    );
    try {
      await navigator.clipboard.writeText([csvHeader, ...rows].join("\n"));
      setLogCopied(true);
      setTimeout(() => setLogCopied(false), 1600);
    } catch {
      setLogCopied(false);
    }
  };

  const handleClearHistory = () => {
    setApiLogs([]);
    try {
      localStorage.removeItem("nt_api_structured_logs_v1");
    } catch {
      // abaikan error storage
    }
    setHistoryCleared(true);
    setTimeout(() => setHistoryCleared(false), 1500);
  };

  const handleCopyPacketLogs = async () => {
    if (!pktLogs.length) return;
    try {
      await navigator.clipboard.writeText(pktLogs.join("\n"));
      setPktCopied(true);
      setTimeout(() => setPktCopied(false), 1600);
    } catch {
      setPktCopied(false);
    }
  };

  const handleRunMultiProbe = async () => {
    setProbeRunning(true);
    const list = [];
    for (const ep of ENDPOINT_CHECKS) {
      const res = await checkLatency(ep.url);
      list.push({
        id: ep.id,
        label: ep.label,
        ok: Boolean(res.success),
        ms: res.success ? res.latencyMs : null,
        error: res.error || null,
        time: res.checkedAt,
      });
    }
    setProbeRows(list);
    setProbeRunning(false);
  };

  const serviceEval = speedResult
    ? evaluateServiceExperience({
        downloadMbps: speedResult.downloadMbps,
        uploadMbps: speedResult.uploadMbps ?? speedResult.downloadMbps * 0.4,
        pingMs: speedResult.pingMs,
        jitterMs: speedResult.jitterMs,
      })
    : null;

  const latestMbps = speedResult?.downloadMbps ?? apiLogs[0]?.downloadMbps ?? 0;
  const videoLadder = [
    { label: "720p HD", minMbps: 3 },
    { label: "1080p FHD", minMbps: 8 },
    { label: "4K UHD", minMbps: 25 },
  ];

  const lossPct = pktStats.total > 0 ? ((pktStats.loss / pktStats.total) * 100).toFixed(1) : "0.0";

  const goTab = (tab) => {
    setActiveView(tab);
    setDrawerOpen(false);
  };

  return (
    <div className="nt-shell">
      <header className="nt-header-top">
        <div className="nt-brand-wrap">
          <span className="nt-coral-dot" />
          <h1 className="nt-brand-title">networktest-ayampedas</h1>
        </div>
        <div className="nt-header-meta">
          <span className="nt-clock">{clockText}</span>
          <span className="nt-ready-pill">{running ? "Menguji" : "Siap"}</span>
        </div>
      </header>
      <div className="nt-header-sub">UJI Kecepatan • Download, Upload, PIng &amp; Jitter</div>

      {activeView === "home" && (
        <section className="nt-panel">
          <div className="nt-panel-head">
            <h2 className="nt-panel-title">Uji Kecepatan</h2>
            <span className="nt-chip-soft">{running ? stageLabel || "Berjalan" : "Siap Diuji"}</span>
          </div>

          <p className="nt-panel-desc">
            Tekan Mulai Uji Kecepatan untuk mengukir Download, Upload, Ping, Jitter, dan stabilitas koneksi.
          </p>

          <div className="nt-selector-box">
            <button
              type="button"
              className="nt-selector-item"
              style={{
                background: "transparent",
                border: "none",
                padding: 0,
                textAlign: "left",
                cursor: "pointer",
              }}
              onClick={() => setServerModalOpen(true)}
              disabled={running}
            >
              <div className="nt-icon-circle">⚡</div>
              <div style={{ minWidth: 0 }}>
                <div className="nt-selector-label">Ganti Server ({selectedServer.distanceKm} km)</div>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.88rem",
                    color: "#1f1d1b",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {selectedServer.sponsor} ▾
                </div>
              </div>
            </button>

            <div className="nt-selector-item">
              <div className="nt-icon-circle nt-icon-dark">🌐</div>
              <div style={{ minWidth: 0 }}>
                <div className="nt-selector-label">{selectedServer.city} • Jalur</div>
                <select
                  className="nt-select-clean"
                  value={networkTag}
                  onChange={(e) => setNetworkTag(e.target.value)}
                  disabled={running}
                >
                  <option value="Internet Rakyat">Internet Rakyat</option>
                  <option value="WiFi / FWA">WiFi / FWA</option>
                  <option value="XL Satu">XL Satu</option>
                  <option value="Seluler 4G/5G">Seluler 4G/5G</option>
                  <option value="LAN / Router">LAN / Router</option>
                </select>
              </div>
            </div>
          </div>

          <div className="nt-mini-row">
            <select
              className="nt-select-light"
              value={streamCount}
              onChange={(e) => {
                setStreamCount(Number(e.target.value));
                resetSpeedState();
              }}
              disabled={running}
              aria-label="Jumlah Stream"
            >
              <option value={1}>1 Stream (Single)</option>
              <option value={2}>2 Stream (Dual)</option>
              <option value={4}>4 Stream (Quad)</option>
            </select>

            <input
              className="nt-input-light"
              placeholder="URL Download Kustom (opsional)"
              value={customDownUrl}
              onChange={(e) => {
                setCustomDownUrl(e.target.value);
                resetSpeedState();
              }}
              disabled={running}
            />
          </div>

          <div className="nt-divider-bar" />

          <CreamSpeedGauge
            valueMbps={running ? liveMbps : speedResult ? speedResult.downloadMbps : 0}
            maxScale={100}
            points={sparkPoints}
          />

          <button
            type="button"
            className="nt-btn-coral"
            onClick={() => executeSpeedRun({ forceOnlyDownload: false })}
            disabled={running}
          >
            {running ? stageLabel || "Sedang Menguji..." : "Mulai Uji Kecepatan"}
          </button>

          <div className="nt-fast-row">
            <button
              type="button"
              className="nt-btn-fast"
              onClick={() => executeSpeedRun({ forceOnlyDownload: true })}
              disabled={running}
            >
              ⚡ Uji Unduh Instan (FAST)
            </button>
            <button
              type="button"
              className="nt-btn-fast"
              style={{ flex: "0 0 auto" }}
              onClick={handleSaveResult}
            >
              Simpan
            </button>
          </div>

          {savedNotice && <p className="nt-panel-desc">{savedNotice}</p>}

          {!running && speedResult && (
            <>
              <div className="nt-stats-grid">
                <div className="nt-stat-box">
                  <div className="nt-stat-label">Download</div>
                  <div className="nt-stat-num">{speedResult.downloadMbps} Mbps</div>
                </div>
                <div className="nt-stat-box">
                  <div className="nt-stat-label">Upload</div>
                  <div className="nt-stat-num">
                    {speedResult.uploadMbps !== null ? `${speedResult.uploadMbps} Mbps` : "Dilewati"}
                  </div>
                </div>
                <div className="nt-stat-box">
                  <div className="nt-stat-label">Ping</div>
                  <div className="nt-stat-num">{speedResult.pingMs} ms</div>
                </div>
                <div className="nt-stat-box">
                  <div className="nt-stat-label">Jitter</div>
                  <div className="nt-stat-num">{speedResult.jitterMs} ms</div>
                </div>
              </div>

              {serviceEval && (
                <div className="nt-service-grid">
                  <div className="nt-service-pill">
                    <div className="nt-service-k">Browsing Web</div>
                    <div className="nt-service-v">{serviceEval.browsing}</div>
                  </div>
                  <div className="nt-service-pill">
                    <div className="nt-service-k">Video Streaming</div>
                    <div className="nt-service-v">{serviceEval.streaming}</div>
                  </div>
                  <div className="nt-service-pill">
                    <div className="nt-service-k">Game / Real-Time</div>
                    <div className="nt-service-v">{serviceEval.gaming}</div>
                  </div>
                  <div className="nt-service-pill">
                    <div className="nt-service-k">Kapasitas Unggah</div>
                    <div className="nt-service-v">{serviceEval.uploadScore}</div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {activeView === "console" && (
        <section className="nt-panel">
          <div className="nt-panel-head">
            <h2 className="nt-panel-title">Log Terstruktur &amp; Endpoint</h2>
            <span className="nt-chip-soft">{apiLogs.length} Log</span>
          </div>
          <p className="nt-panel-desc">
            Rekaman hasil uji format tabular/CSV dan pengecekan beberapa endpoint.
          </p>

          <div className="nt-mini-row" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="nt-btn-coral"
              onClick={handleRunMultiProbe}
              disabled={probeRunning}
            >
              {probeRunning ? "Menguji..." : "Cek Endpoint"}
            </button>
            <button
              type="button"
              className="nt-btn-save"
              style={{ marginTop: 0 }}
              onClick={handleCopyStructuredLogs}
            >
              {logCopied ? "CSV Tersalin" : "Salin CSV Log"}
            </button>
          </div>

          <div className="nt-log-box">
            {probeRows.map((r) => (
              <div key={r.id} className="nt-log-entry">
                [{r.time}] {r.label} -&gt; {r.ok ? `${r.ms} ms` : `Gagal (${r.error})`}
              </div>
            ))}
            {apiLogs.length === 0 ? (
              <div>Belum ada log hasil speed test.</div>
            ) : (
              apiLogs.map((item) => (
                <div key={item.id} className="nt-log-entry">
                  [{item.checkedAt}] {item.networkTag || "Link"} • {item.server} ({item.streams}x) | ↓
                  {item.downloadMbps} Mbps | ↑
                  {item.uploadMbps !== null ? `${item.uploadMbps} Mbps` : "SKIP"} | Ping {item.pingMs}ms | Jitter{" "}
                  {item.jitterMs}ms
                </div>
              ))
            )}
            {history.slice(0, 4).map((h) => (
              <div key={h.id} className="nt-log-entry">
                [Ping {h.checkedAt}] {h.targetLabel}: {h.success ? `${h.latencyMs} ms` : h.error}
              </div>
            ))}
          </div>
        </section>
      )}

      {activeView === "monitor" && (
        <section className="nt-panel">
          <div className="nt-panel-head">
            <h2 className="nt-panel-title">Monitor Paket</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span className="nt-chip-soft">Loss {lossPct}%</span>
              <button
                type="button"
                className="nt-chip-soft"
                onClick={() => setPktLogModalOpen(true)}
                title="Buka Semua Log Berjalan"
                aria-label="Buka Semua Log Berjalan"
              >
                ⛶ Buka ({pktLogs.length})
              </button>
            </div>
          </div>
          <p className="nt-panel-desc">Pantau total paket, paket berjalan, dan paket hilang.</p>

          <select className="nt-select-light" value={scriptId} onChange={(e) => setScriptId(e.target.value)}>
            {PYTHON_SCRIPTS.map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>

          <div className="nt-stats-grid">
            <div className="nt-stat-box">
              <div className="nt-stat-label">Total Paket</div>
              <div className="nt-stat-num">{pktStats.total}</div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Paket Berjalan</div>
              <div className="nt-stat-num">{pktStats.ok}</div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Paket Hilang</div>
              <div className="nt-stat-num">{pktStats.loss}</div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Persentase Loss</div>
              <div className="nt-stat-num">{lossPct}%</div>
            </div>
          </div>

          <button
            type="button"
            className="nt-btn-coral"
            style={{ marginTop: 12 }}
            onClick={() => setPktRunning((r) => !r)}
          >
            {pktRunning ? "Hentikan Monitor" : "Mulai Monitor Paket"}
          </button>

          <div className="nt-log-box">
            {pktLogs.length === 0 ? (
              "Belum ada log paket."
            ) : (
              pktLogs.slice(0, 12).map((l, i) => (
                <div key={i} className="nt-log-entry">
                  {l}
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {activeView === "history" && (
        <section className="nt-panel">
          <div className="nt-panel-head">
            <h2 className="nt-panel-title">History Uji Jaringan</h2>
            <span className="nt-chip-soft">{apiLogs.length} Riwayat</span>
          </div>
          <p className="nt-panel-desc">
            Daftar riwayat hasil uji kecepatan (Download, Upload, Ping, Jitter, dan server) yang tersimpan di browser.
          </p>

          <div className="nt-mini-row" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="nt-btn-fast"
              onClick={handleCopyStructuredLogs}
            >
              {logCopied ? "CSV Tersalin" : "Salin CSV"}
            </button>
            <button
              type="button"
              className="nt-btn-fast"
              onClick={handleClearHistory}
            >
              {historyCleared ? "Riwayat Dihapus" : "Hapus History"}
            </button>
          </div>

          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            {apiLogs.length === 0 ? (
              <div className="nt-stat-box" style={{ textAlign: "left" }}>
                <div className="nt-stat-label">Belum ada history pengujian</div>
                <div className="nt-panel-desc" style={{ marginTop: 4 }}>
                  Jalankan uji kecepatan di tab beranda agar hasilnya otomatis tercatat di sini.
                </div>
              </div>
            ) : (
              apiLogs.map((item) => (
                <div key={item.id} className="nt-stat-box" style={{ textAlign: "left" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: "0.9rem", color: "#1f1d1b" }}>
                      ↓ {item.downloadMbps} Mbps • ↑ {item.uploadMbps !== null ? `${item.uploadMbps} Mbps` : "SKIP"}
                    </strong>
                    <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#5c5752" }}>
                      {item.checkedAt}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#5c5752", marginTop: 4 }}>
                    {item.networkTag || "Internet Rakyat"} • {item.server} • Ping {item.pingMs} ms • Jitter {item.jitterMs} ms
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {pktLogModalOpen && (
        <div className="nt-sheet-backdrop" onClick={() => setPktLogModalOpen(false)}>
          <div
            className="nt-sheet"
            style={{ maxHeight: "86vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="nt-panel-head">
              <h2 className="nt-panel-title">Log Paket Berjalan ({pktLogs.length})</h2>
              <button
                type="button"
                className="nt-chip-soft"
                onClick={() => setPktLogModalOpen(false)}
              >
                Tutup
              </button>
            </div>

            <div className="nt-mini-row">
              <button type="button" className="nt-btn-fast" onClick={handleCopyPacketLogs}>
                {pktCopied ? "Log Tersalin" : "Salin Semua Log"}
              </button>
              <button
                type="button"
                className="nt-btn-fast"
                onClick={() => {
                  setPktLogs([]);
                  setPktStats({ total: 0, ok: 0, loss: 0 });
                }}
              >
                Bersihkan Log
              </button>
            </div>

            <div
              className="nt-log-box"
              style={{ flex: 1, maxHeight: "62vh", overflowY: "auto", marginTop: 10 }}
            >
              {pktLogs.length === 0 ? (
                <div>Belum ada log paket yang berjalan.</div>
              ) : (
                pktLogs.map((line, idx) => (
                  <div key={idx} className="nt-log-entry">
                    {line}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ServerPickerModal
        open={serverModalOpen}
        selectedId={selectedServer.id}
        onClose={() => setServerModalOpen(false)}
        onSelectServer={handleChooseServer}
      />

      <div className="nt-dock-wrap">
        <nav className="nt-dock" aria-label="Navigasi">
          <button
            type="button"
            className={`nt-dock-btn ${activeView === "home" ? "active" : ""}`}
            onClick={() => goTab("home")}
            title="Uji Kecepatan"
          >
            ⌂
          </button>
          <button
            type="button"
            className={`nt-dock-btn ${activeView === "console" ? "active" : ""}`}
            onClick={() => goTab("console")}
            title="Log & Endpoint"
          >
            &gt;_
          </button>
          <button
            type="button"
            className="nt-dock-btn nt-dock-center"
            onClick={() => setDrawerOpen(true)}
            title="Menu"
          >
            ≡
          </button>
          <button
            type="button"
            className={`nt-dock-btn ${activeView === "monitor" ? "active" : ""}`}
            onClick={() => goTab("monitor")}
            title="Monitor Paket"
          >
            ▮▮▮
          </button>
          <button
            type="button"
            className={`nt-dock-btn ${activeView === "history" ? "active" : ""}`}
            onClick={() => goTab("history")}
            title="History"
          >
            🕒
          </button>
        </nav>
      </div>

      {drawerOpen && (
        <div className="nt-sheet-backdrop" onClick={() => setDrawerOpen(false)}>
          <div
            className="nt-sheet"
            style={{ maxHeight: "86vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="nt-panel-head">
              <h2 className="nt-panel-title">Menu Cepat • {networkTag}</h2>
              <button type="button" className="nt-chip-soft" onClick={() => setDrawerOpen(false)}>Tutup</button>
            </div>

            <div className="nt-stats-grid">
              <button type="button" className="nt-btn-coral" onClick={() => goTab("home")}>Uji Kecepatan</button>
              <button type="button" className="nt-btn-save" style={{ marginTop: 0 }} onClick={() => goTab("console")}>Log &amp; Endpoint</button>
              <button type="button" className="nt-btn-save" style={{ marginTop: 0 }} onClick={() => goTab("monitor")}>Monitor Paket</button>
              <button type="button" className="nt-btn-save" style={{ marginTop: 0 }} onClick={() => goTab("history")}>History</button>
            </div>

            <div className="nt-stat-box" style={{ marginTop: 12, textAlign: "left" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <strong style={{ fontSize: "0.88rem", color: "#1f1d1b" }}>
                  Cek IP, Colo &amp; Trace Jaringan
                </strong>
                <button
                  type="button"
                  className="nt-chip-soft"
                  onClick={handleInspectTrace}
                  disabled={traceLoading}
                >
                  {traceLoading ? "Memuat..." : "Ambil Trace"}
                </button>
              </div>
              {traceInfo ? (
                traceInfo.error ? (
                  <div className="nt-panel-desc" style={{ marginTop: 6 }}>{traceInfo.error}</div>
                ) : (
                  <div style={{ fontSize: "0.78rem", color: "#3a3632", marginTop: 6, lineHeight: 1.5 }}>
                    IP: <strong>{traceInfo.ip}</strong> • Colo: <strong>{traceInfo.colo}</strong> ({traceInfo.loc}) • RTT:{" "}
                    <strong>{traceInfo.rttMs} ms</strong>
                    <br />
                    Proto: {traceInfo.http} • TLS: {traceInfo.tls}
                  </div>
                )
              ) : (
                <div className="nt-panel-desc" style={{ marginTop: 6 }}>
                  Tekan <strong>Ambil Trace</strong> untuk melihat IP publik, kode PoP/Colo, dan protokol koneksi.
                </div>
              )}
            </div>

            <div className="nt-stat-box" style={{ marginTop: 10, textAlign: "left" }}>
              <strong style={{ fontSize: "0.88rem", color: "#1f1d1b" }}>
                Kesiapan Resolusi Video ({latestMbps} Mbps)
              </strong>
              <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                {videoLadder.map((v) => {
                  const ready = latestMbps >= v.minMbps;
                  return (
                    <span
                      key={v.label}
                      className="nt-chip-soft"
                      style={{
                        backgroundColor: ready ? "#e8f5e9" : "#f5f0ea",
                        color: ready ? "#1b5e20" : "#5c5752",
                      }}
                    >
                      {v.label} (≥{v.minMbps}M): {ready ? "Siap" : "Perlu ↑"}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
