import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import "./styles/dashboard.css";
import { SERVER_PROFILES, PYTHON_SCRIPTS, evaluateRfSignal } from "./data/diagnosticsData";
import { runFullSpeedBenchmark } from "./services/speedService";
import { checkLatency } from "./services/latencyService";
import { useLatencyCheck } from "./hooks/useLatencyCheck";

const ENDPOINT_CHECKS = [
  { id: "cf", label: "Cloudflare Trace", url: "https://1.1.1.1/cdn-cgi/trace" },
  { id: "goog", label: "Google Connectivity", url: "https://connectivitycheck.gstatic.com/generate_204" },
  { id: "gh", label: "GitHub API", url: "https://api.github.com" },
];

function SpeedGauge({ valueMbps = 0, maxScale = 100 }) {
  const clamped = Math.max(0, Math.min(maxScale, Number(valueMbps) || 0));
  const ratio = clamped / maxScale;
  const angleDeg = -180 + ratio * 180;
  const rad = (angleDeg * Math.PI) / 180;
  const cx = 170;
  const cy = 148;
  const r = 108;
  const nx = cx + (r - 18) * Math.cos(rad);
  const ny = cy + (r - 18) * Math.sin(rad);

  return (
    <div className="nt-gauge-wrap">
      <svg viewBox="0 0 340 175" className="nt-gauge-svg" aria-label="Meteran Kecepatan">
        <path
          d="M 62 148 A 108 108 0 0 1 278 148"
          fill="none"
          stroke="#ece6de"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <text x="58" y="166" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          0
        </text>
        <text x="96" y="88" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          25
        </text>
        <text x="170" y="66" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          50
        </text>
        <text x="244" y="88" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          75
        </text>
        <text x="282" y="166" fontSize="11" fontWeight="700" fill="#3a3632" textAnchor="middle">
          100
        </text>

        <text
          x={cx}
          y="120"
          fontSize="24"
          fontWeight="800"
          fill="#1f1d1b"
          textAnchor="middle"
        >
          {clamped} Mbps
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
    </div>
  );
}

export default function App() {
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString("id-ID", { hour12: false }) + " WIB"
  );
  const [activeView, setActiveView] = useState("home");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [profileId, setProfileId] = useState(SERVER_PROFILES[0].id);
  const [burstMode, setBurstMode] = useState(false);
  const [running, setRunning] = useState(false);
  const [stageLabel, setStageLabel] = useState("");
  const [speedResult, setSpeedResult] = useState(null);
  const [savedNotice, setSavedNotice] = useState("");

  // Konsol multi-endpoint (tab 2: >_)
  const [probeRunning, setProbeRunning] = useState(false);
  const [probeRows, setProbeRows] = useState([]);
  const [consoleCopied, setConsoleCopied] = useState(false);

  // Monitor paket (tab 5: III)
  const [scriptId, setScriptId] = useState(PYTHON_SCRIPTS[0].id);
  const [pktRunning, setPktRunning] = useState(false);
  const [pktStats, setPktStats] = useState({ total: 0, ok: 0, loss: 0 });
  const [pktLogs, setPktLogs] = useState([]);

  // QR WiFi & RF (tab 4: [◫])
  const [ssidInput, setSsidInput] = useState("");
  const [passInput, setPassInput] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const [rsrp, setRsrp] = useState(-88);
  const [rsrq, setRsrq] = useState(-11);
  const [sinr, setSinr] = useState(14);

  const { history, runCheck, clearHistory } = useLatencyCheck();

  useEffect(() => {
    const t = setInterval(() => {
      setClockText(new Date().toLocaleTimeString("id-ID", { hour12: false }) + " WIB");
    }, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!pktRunning) return undefined;
    const selected = PYTHON_SCRIPTS.find((s) => s.id === scriptId) || PYTHON_SCRIPTS[0];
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
      setPktStats((prev) => {
        const total = prev.total + 1;
        const okCount = ok ? prev.ok + 1 : prev.ok;
        const lossCount = ok ? prev.loss : prev.loss + 1;
        const lossPct = ((lossCount / total) * 100).toFixed(1);
        setPktLogs((old) => [
          `[${new Date().toLocaleTimeString("id-ID")}] ${selected.title} #${total} ${ok ? `${rtt}ms` : "DROP"} (${lossPct}%)`,
          ...old,
        ].slice(0, 10));
        return { total, ok: okCount, loss: lossCount };
      });
    }, selected.intervalMs);
    return () => clearInterval(id);
  }, [pktRunning, scriptId]);

  const wifiPayload = useMemo(() => {
    if (!ssidInput.trim()) return `http://${window.location.host || "localhost:5173"}`;
    const cleanSsid = ssidInput.replace(/([\\;,:"])/g, "\\$1");
    const cleanPass = passInput.replace(/([\\;,:"])/g, "\\$1");
    return `WIFI:T:WPA;S:${cleanSsid};P:${cleanPass};H:false;;`;
  }, [ssidInput, passInput]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(wifiPayload, { width: 180, margin: 2 })
      .then((url) => active && setQrUrl(url))
      .catch(() => active && setQrUrl(""));
    return () => {
      active = false;
    };
  }, [wifiPayload]);

  const currentProfile = SERVER_PROFILES.find((p) => p.id === profileId) || SERVER_PROFILES[0];

  // Reset total ke awal setiap kali tombol Mulai Uji Kecepatan ditekan
  const handleStartTest = async () => {
    setSpeedResult(null);
    setSavedNotice("");
    setStageLabel("Mereset & memulai uji...");
    setRunning(true);
    try {
      const res = await runFullSpeedBenchmark({
        pingUrl: currentProfile.pingUrl,
        downUrl: currentProfile.downUrl,
        upUrl: currentProfile.upUrl,
        burstMode,
        onStage: setStageLabel,
      });
      setSpeedResult(res);
      await runCheck(currentProfile.pingUrl, currentProfile.name);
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
    try {
      const prev = JSON.parse(localStorage.getItem("nt_saved_speed_v1") || "[]");
      localStorage.setItem(
        "nt_saved_speed_v1",
        JSON.stringify([{ id: Date.now(), ...speedResult }, ...prev].slice(0, 20))
      );
      setSavedNotice("Hasil tersimpan di penyimpanan lokal browser.");
    } catch {
      setSavedNotice("Gagal menyimpan ke storage.");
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

  const handleCopyConsole = async () => {
    const lines = [
      `NetworkTest-AyamPedas (${clockText})`,
      `Host: ${window.location.host || "localhost:5173"}`,
      speedResult
        ? `Speed: Down ${speedResult.downloadMbps} Mbps | Up ${speedResult.uploadMbps} Mbps | Ping ${speedResult.pingMs} ms | Jitter ${speedResult.jitterMs} ms`
        : "Speed: belum diuji",
      ...probeRows.map((r) => `${r.label}: ${r.ok ? `${r.ms} ms` : `FAIL (${r.error})`}`),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setConsoleCopied(true);
      setTimeout(() => setConsoleCopied(false), 1600);
    } catch {
      setConsoleCopied(false);
    }
  };

  const rfEval = evaluateRfSignal(Number(rsrp), Number(rsrq), Number(sinr));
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

      {/* Tombol 1 (⌂): Beranda Uji Kecepatan */}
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
            <div className="nt-selector-item">
              <div className="nt-icon-circle">⚡</div>
              <div>
                <div className="nt-selector-label">Server Uji</div>
                <select
                  className="nt-select-clean"
                  value={profileId}
                  onChange={(e) => setProfileId(e.target.value)}
                >
                  {SERVER_PROFILES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name.split(" ")[0]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="nt-selector-item">
              <div className="nt-icon-circle nt-icon-dark">🌐</div>
              <div>
                <div className="nt-selector-label">Lokasi</div>
                <div className="nt-loc-val">Indonesia</div>
              </div>
            </div>
          </div>

          <label className="nt-burst-row">
            <input
              type="checkbox"
              checked={burstMode}
              onChange={(e) => setBurstMode(e.target.checked)}
            />
            <span>Mode Uji Beban Besar (10 MB)</span>
          </label>

          <div className="nt-divider-bar" />

          <SpeedGauge
            valueMbps={running || !speedResult ? 0 : speedResult.downloadMbps}
            maxScale={burstMode ? 200 : 100}
          />

          <button
            type="button"
            className="nt-btn-coral"
            onClick={handleStartTest}
            disabled={running}
          >
            {running ? stageLabel || "Sedang Menguji..." : "Mulai Uji Kecepatan"}
          </button>

          <button type="button" className="nt-btn-save" onClick={handleSaveResult}>
            Simpan
          </button>

          {savedNotice && <p className="nt-panel-desc">{savedNotice}</p>}

          {!running && speedResult && (
            <div className="nt-stats-grid">
              <div className="nt-stat-box">
                <div className="nt-stat-label">Download</div>
                <div className="nt-stat-num">{speedResult.downloadMbps} Mbps</div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Upload</div>
                <div className="nt-stat-num">{speedResult.uploadMbps} Mbps</div>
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
          )}
        </section>
      )}

      {/* Tombol 2 (>_): Konsol Diagnostik & Multi-Endpoint */}
      {activeView === "console" && (
        <section className="nt-panel">
          <div className="nt-panel-head">
            <h2 className="nt-panel-title">Konsol Endpoint &amp; Log</h2>
            <span className="nt-chip-soft">{probeRunning ? "Mengecek..." : "Konsol"}</span>
          </div>
          <p className="nt-panel-desc">
            Uji respons ke beberapa titik jaringan sekaligus dan salin ringkasan diagnostik.
          </p>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="nt-btn-coral"
              style={{ width: "auto", flex: "1 1 180px" }}
              onClick={handleRunMultiProbe}
              disabled={probeRunning}
            >
              {probeRunning ? "Menguji Endpoint..." : "Cek Semua Endpoint"}
            </button>
            <button
              type="button"
              className="nt-btn-save"
              style={{ marginTop: 0 }}
              onClick={handleCopyConsole}
            >
              {consoleCopied ? "Tersalin" : "Salin Log"}
            </button>
            {history.length > 0 && (
              <button
                type="button"
                className="nt-btn-save"
                style={{ marginTop: 0 }}
                onClick={clearHistory}
              >
                Hapus Riwayat
              </button>
            )}
          </div>

          <div className="nt-log-box">
            <div>Host: {window.location.host || "localhost:5173"}</div>
            <div>
              Speed terakhir:{" "}
              {speedResult
                ? `Down ${speedResult.downloadMbps} Mbps | Up ${speedResult.uploadMbps} Mbps | Ping ${speedResult.pingMs} ms | Jitter ${speedResult.jitterMs} ms`
                : "Belum ada hasil speed test"}
            </div>
            {probeRows.map((r) => (
              <div key={r.id}>
                [{r.time}] {r.label} -&gt; {r.ok ? `${r.ms} ms` : `Gagal (${r.error})`}
              </div>
            ))}
            {history.slice(0, 5).map((h) => (
              <div key={h.id}>
                [Riwayat {h.checkedAt}] {h.targetLabel}: {h.success ? `${h.latencyMs} ms` : h.error}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tombol 4 ([◫]): QR WiFi & Sinyal RF */}
      {activeView === "qr" && (
        <section className="nt-panel">
          <div className="nt-panel-head">
            <h2 className="nt-panel-title">QR WiFi &amp; Sinyal RF</h2>
            <span className="nt-chip-soft">{rfEval.grade}</span>
          </div>
          <p className="nt-panel-desc">
            Browser tidak membaca SSID otomatis; isi SSID &amp; sandi WiFi untuk membuat QR yang bisa di-scan.
          </p>

          <input
            className="nt-input-light"
            placeholder="SSID WiFi"
            value={ssidInput}
            onChange={(e) => setSsidInput(e.target.value)}
          />
          <input
            type="password"
            className="nt-input-light"
            style={{ marginTop: "8px" }}
            placeholder="Password WiFi"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
          />

          {qrUrl && (
            <div style={{ marginTop: "12px", textAlign: "center" }}>
              <img src={qrUrl} alt="QR Code" style={{ width: 156, height: 156, borderRadius: 12 }} />
              <div className="nt-panel-desc" style={{ marginTop: 6 }}>{wifiPayload}</div>
            </div>
          )}

          <div className="nt-stats-grid">
            <div className="nt-stat-box">
              <div className="nt-stat-label">RSRP (dBm)</div>
              <input
                type="number"
                className="nt-input-light"
                value={rsrp}
                onChange={(e) => setRsrp(e.target.value)}
              />
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">RSRQ (dB)</div>
              <input
                type="number"
                className="nt-input-light"
                value={rsrq}
                onChange={(e) => setRsrq(e.target.value)}
              />
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">SINR (dB)</div>
              <input
                type="number"
                className="nt-input-light"
                value={sinr}
                onChange={(e) => setSinr(e.target.value)}
              />
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Kualitas</div>
              <div className="nt-stat-num">{rfEval.grade}</div>
            </div>
          </div>
        </section>
      )}

      {/* Tombol 5 (III): Monitor Paket */}
      {activeView === "monitor" && (
        <section className="nt-panel">
          <div className="nt-panel-head">
            <h2 className="nt-panel-title">Monitor Paket</h2>
            <span className="nt-chip-soft">Loss {lossPct}%</span>
          </div>
          <p className="nt-panel-desc">
            Pantau total paket, paket berjalan, dan paket hilang secara berkala.
          </p>

          <select
            className="nt-select-light"
            value={scriptId}
            onChange={(e) => setScriptId(e.target.value)}
          >
            {PYTHON_SCRIPTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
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
            style={{ marginTop: "12px" }}
            onClick={() => setPktRunning((r) => !r)}
          >
            {pktRunning ? "Hentikan Monitor" : "Mulai Monitor Paket"}
          </button>

          <div className="nt-log-box">
            {pktLogs.length === 0 ? "Belum ada log paket." : pktLogs.map((l, i) => <div key={i}>{l}</div>)}
          </div>
        </section>
      )}

      {/* Bilah navigasi bawah 5 tombol */}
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
            title="Konsol Endpoint"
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
            className={`nt-dock-btn ${activeView === "qr" ? "active" : ""}`}
            onClick={() => goTab("qr")}
            title="QR & RF"
          >
            [◫]
          </button>
          <button
            type="button"
            className={`nt-dock-btn ${activeView === "monitor" ? "active" : ""}`}
            onClick={() => goTab("monitor")}
            title="Monitor"
          >
            ▮▮▮
          </button>
        </nav>
      </div>

      {drawerOpen && (
        <div className="nt-sheet-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="nt-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="nt-panel-head">
              <h2 className="nt-panel-title">Menu Cepat</h2>
              <button type="button" className="nt-chip-soft" onClick={() => setDrawerOpen(false)}>
                Tutup
              </button>
            </div>
            <div className="nt-stats-grid">
              <button type="button" className="nt-btn-coral" onClick={() => goTab("home")}>
                Uji Kecepatan
              </button>
              <button type="button" className="nt-btn-save" style={{ marginTop: 0 }} onClick={() => goTab("console")}>
                Konsol Endpoint
              </button>
              <button type="button" className="nt-btn-save" style={{ marginTop: 0 }} onClick={() => goTab("qr")}>
                QR WiFi &amp; RF
              </button>
              <button type="button" className="nt-btn-save" style={{ marginTop: 0 }} onClick={() => goTab("monitor")}>
                Monitor Paket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
