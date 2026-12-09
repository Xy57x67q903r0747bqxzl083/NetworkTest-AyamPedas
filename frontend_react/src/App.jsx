import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import "./styles/dashboard.css";
import { SERVER_PROFILES } from "./data/diagnosticsData";
import {
  measurePingJitterLive,
  streamDownloadRealtime,
  runUploadRealtime,
} from "./services/realtimeSpeedService";
import OoklaStyleGauge from "./components/OoklaStyleGauge";

export default function App() {
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString("id-ID", { hour12: false })
  );
  const [tab, setTab] = useState("speed"); // "speed" | "tools" | "qr" | "history"

  const [profileId, setProfileId] = useState(SERVER_PROFILES[0].id);
  const [burstMode, setBurstMode] = useState(false);

  // State pengujian real-time
  const [phase, setPhase] = useState("idle"); // "idle" | "ping" | "download" | "upload" | "done"
  const [liveMbps, setLiveMbps] = useState(0);
  const [downloadFinal, setDownloadFinal] = useState(null);
  const [uploadFinal, setUploadFinal] = useState(null);
  const [pingMs, setPingMs] = useState(null);
  const [jitterMs, setJitterMs] = useState(null);
  const [sparkSeries, setSparkSeries] = useState([]);

  // Riwayat tersimpan
  const [historyList, setHistoryList] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("nt_ookla_history_v1") || "[]");
    } catch {
      return [];
    }
  });

  // QR WiFi (input SSID/password atau tempel payload WIFI:...)
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [qrSrc, setQrSrc] = useState("");

  useEffect(() => {
    const id = setInterval(() => {
      setClockText(new Date().toLocaleTimeString("id-ID", { hour12: false }));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const currentProfile =
    SERVER_PROFILES.find((p) => p.id === profileId) || SERVER_PROFILES[0];

  const wifiPayload = useMemo(() => {
    if (!ssid.trim()) return `http://${window.location.host || "localhost:5173"}`;
    const s = ssid.replace(/([\\;,:"])/g, "\\$1");
    const p = password.replace(/([\\;,:"])/g, "\\$1");
    return `WIFI:T:WPA;S:${s};P:${p};H:false;;`;
  }, [ssid, password]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(wifiPayload, { width: 176, margin: 2 })
      .then((u) => active && setQrSrc(u))
      .catch(() => active && setQrSrc(""));
    return () => {
      active = false;
    };
  }, [wifiPayload]);

  const handleStartRealtimeTest = async () => {
    // Reset total ke awal setiap kali tombol ditekan
    setPhase("ping");
    setLiveMbps(0);
    setDownloadFinal(null);
    setUploadFinal(null);
    setPingMs(null);
    setJitterMs(null);
    setSparkSeries([]);

    try {
      const pj = await measurePingJitterLive(
        currentProfile.pingUrl,
        burstMode ? 6 : 4,
        (sample) => {
          setPingMs(sample.pingMs);
          setJitterMs(sample.jitterMs);
        }
      );

      setPhase("download");
      const downBytes = burstMode ? 12_000_000 : 4_000_000;
      const dl = await streamDownloadRealtime({
        downUrl: currentProfile.downUrl,
        bytesSize: downBytes,
        onTick: ({ instantMbps }) => {
          setLiveMbps(instantMbps);
          setSparkSeries((prev) => [...prev.slice(-39), instantMbps]);
        },
      });
      setDownloadFinal(dl);

      setPhase("upload");
      const upBytes = burstMode ? 4_000_000 : 1_500_000;
      const ul = await runUploadRealtime({
        upUrl: currentProfile.upUrl,
        bytesSize: upBytes,
        onTick: ({ instantMbps }) => {
          setLiveMbps(instantMbps);
          setSparkSeries((prev) => [...prev.slice(-39), instantMbps]);
        },
      });
      setUploadFinal(ul);
      setLiveMbps(dl);
      setPhase("done");

      const entry = {
        id: Date.now(),
        time: new Date().toLocaleTimeString("id-ID", { hour12: false }),
        server: currentProfile.name,
        dl,
        ul,
        ping: pj.pingMs,
        jitter: pj.jitterMs,
      };
      setHistoryList((prev) => {
        const next = [entry, ...prev].slice(0, 15);
        try {
          localStorage.setItem("nt_ookla_history_v1", JSON.stringify(next));
        } catch {
          // abaikan error storage
        }
        return next;
      });
    } catch {
      setPhase("done");
    }
  };

  const handleResetAll = () => {
    setPhase("idle");
    setLiveMbps(0);
    setDownloadFinal(null);
    setUploadFinal(null);
    setPingMs(null);
    setJitterMs(null);
    setSparkSeries([]);
  };

  const connHint =
    (navigator.connection || navigator.mozConnection || navigator.webkitConnection)?.type ||
    "WiFi / Link";

  return (
    <div className="nt-ookla-shell">
      <header className="nt-top-bar">
        <button type="button" className="nt-icon-btn" onClick={handleResetAll} title="Reset">
          ✕
        </button>
        <h1 className="nt-top-title">SPEEDTEST • AYAMPEDAS</h1>
        <span className="nt-pj-label">{clockText}</span>
      </header>

      {tab === "speed" && (
        <>
          {/* Kotak Unduh & Unggah di bagian atas seperti gambar */}
          <div className="nt-du-grid">
            <div className={`nt-du-card ${phase === "download" ? "active-dl" : ""}`}>
              <div className="nt-du-head">
                <span>↓</span>
                <span>Unduh</span>
              </div>
              <div className="nt-du-val-row">
                <span className="nt-du-num">
                  {downloadFinal !== null
                    ? downloadFinal.toFixed(2).replace(".", ",")
                    : phase === "download"
                    ? liveMbps.toFixed(2).replace(".", ",")
                    : "—"}
                </span>
                <span className="nt-du-unit">Mbps</span>
              </div>
            </div>

            <div className={`nt-du-card ${phase === "upload" ? "active-ul" : ""}`}>
              <div className="nt-du-head">
                <span>↑</span>
                <span>Unggah</span>
              </div>
              <div className="nt-du-val-row">
                <span className="nt-du-num">
                  {uploadFinal !== null
                    ? uploadFinal.toFixed(2).replace(".", ",")
                    : phase === "upload"
                    ? liveMbps.toFixed(2).replace(".", ",")
                    : "—"}
                </span>
                <span className="nt-du-unit">Mbps</span>
              </div>
            </div>
          </div>

          {/* Baris Ping & Jitter */}
          <div className="nt-pj-bar">
            <div className="nt-pj-group">
              <span className="nt-pj-label">Ping ms</span>
              <span className="nt-pj-val">{pingMs !== null ? pingMs : "—"}</span>
            </div>
            <div className="nt-pj-group">
              <span className="nt-pj-label">Jitter ms</span>
              <span className="nt-pj-val">{jitterMs !== null ? jitterMs : "—"}</span>
            </div>
          </div>

          {/* 4 indikator kualitas penggunaan */}
          <div className="nt-q-strip">
            <div className="nt-q-item">
              <span>🌐 Web</span>
              <span className="nt-q-dots">●●●●●</span>
            </div>
            <div className="nt-q-item">
              <span>🎮 Game</span>
              <span className="nt-q-dots">●●●●○</span>
            </div>
            <div className="nt-q-item">
              <span>▶ Video</span>
              <span className="nt-q-dots">●●●●●</span>
            </div>
            <div className="nt-q-item">
              <span>📞 Panggilan</span>
              <span className="nt-q-dots">●●●●○</span>
            </div>
          </div>

          {/* Gauge busur + grafik real-time */}
          <OoklaStyleGauge
            liveMbps={liveMbps}
            mode={phase}
            historyPoints={sparkSeries}
          />

          {/* Kontrol profil server, mode beban besar & tombol mulai */}
          <div className="nt-controls-card">
            <div className="nt-row-2">
              <select
                className="nt-select-dark"
                value={profileId}
                onChange={(e) => setProfileId(e.target.value)}
                disabled={phase !== "idle" && phase !== "done"}
              >
                {SERVER_PROFILES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <label className="nt-check-line">
                <input
                  type="checkbox"
                  checked={burstMode}
                  onChange={(e) => setBurstMode(e.target.checked)}
                  disabled={phase !== "idle" && phase !== "done"}
                />
                <span>Mode Beban (12 MB)</span>
              </label>
            </div>

            <button
              type="button"
              className="nt-btn-start"
              onClick={handleStartRealtimeTest}
              disabled={phase === "ping" || phase === "download" || phase === "upload"}
            >
              {phase === "idle" || phase === "done"
                ? "Mulai Uji Kecepatan Real-Time"
                : `Sedang Menguji (${phase.toUpperCase()})...`}
            </button>
          </div>

          {/* Footer info koneksi & server */}
          <div className="nt-provider-strip">
            <div className="nt-provider-cell">
              <span>📶</span>
              <div>
                <div>{connHint}</div>
                <div className="nt-provider-sub">{window.location.host || "localhost:5173"}</div>
              </div>
            </div>
            <div className="nt-provider-cell">
              <span>🗄️</span>
              <div>
                <div>{currentProfile.name}</div>
                <div className="nt-provider-sub">{currentProfile.region}</div>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === "qr" && (
        <div className="nt-controls-card">
          <div className="nt-pj-val">QR WiFi (Manual / Payload)</div>
          <div className="nt-provider-sub">
            Browser tidak membaca SSID otomatis demi privasi; isi SSID &amp; sandi untuk membuat QR.
          </div>
          <input
            className="nt-input-dark"
            placeholder="SSID WiFi"
            value={ssid}
            onChange={(e) => setSsid(e.target.value)}
          />
          <input
            type="password"
            className="nt-input-dark"
            placeholder="Password WiFi"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {qrSrc && (
            <div style={{ textAlign: "center", paddingTop: 8 }}>
              <img src={qrSrc} alt="QR Code" style={{ width: 164, height: 164, borderRadius: 12 }} />
              <div className="nt-provider-sub" style={{ marginTop: 6 }}>{wifiPayload}</div>
            </div>
          )}
        </div>
      )}

      {tab === "history" && (
        <div className="nt-controls-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="nt-pj-val">Riwayat Uji Real-Time</span>
            <button
              type="button"
              className="nt-icon-btn"
              onClick={() => {
                setHistoryList([]);
                localStorage.removeItem("nt_ookla_history_v1");
              }}
            >
              Hapus
            </button>
          </div>
          <div className="nt-log-panel">
            {historyList.length === 0 ? (
              <div className="nt-provider-sub">Belum ada riwayat tersimpan.</div>
            ) : (
              historyList.map((item) => (
                <div key={item.id} style={{ padding: "4px 0", borderBottom: "1px solid #283148" }}>
                  [{item.time}] {item.server} — ↓{item.dl} Mbps / ↑{item.ul} Mbps | Ping {item.ping}ms / Jitter {item.jitter}ms
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "tools" && (
        <div className="nt-controls-card">
          <div className="nt-pj-val">Ringkasan Telemetri Terakhir</div>
          <div className="nt-log-panel">
            <div>Status Fase: {phase}</div>
            <div>Unduh Terakhir: {downloadFinal !== null ? `${downloadFinal} Mbps` : "-"}</div>
            <div>Unggah Terakhir: {uploadFinal !== null ? `${uploadFinal} Mbps` : "-"}</div>
            <div>Ping / Jitter: {pingMs ?? "-"} ms / {jitterMs ?? "-"} ms</div>
            <div>Titik Grafik Terekam: {sparkSeries.length} sampel</div>
          </div>
        </div>
      )}

      <nav className="nt-ookla-nav" aria-label="Navigasi">
        <div className="nt-ookla-nav-inner">
          <button
            type="button"
            className={`nt-ookla-tab ${tab === "speed" ? "active" : ""}`}
            onClick={() => setTab("speed")}
          >
            <span>◔</span>
            <span>Kecepatan</span>
          </button>
          <button
            type="button"
            className={`nt-ookla-tab ${tab === "tools" ? "active" : ""}`}
            onClick={() => setTab("tools")}
          >
            <span>▤</span>
            <span>Telemetri</span>
          </button>
          <button
            type="button"
            className={`nt-ookla-tab ${tab === "history" ? "active" : ""}`}
            onClick={() => setTab("history")}
          >
            <span>◷</span>
            <span>Riwayat</span>
          </button>
          <button
            type="button"
            className={`nt-ookla-tab ${tab === "qr" ? "active" : ""}`}
            onClick={() => setTab("qr")}
          >
            <span>◫</span>
            <span>QR WiFi</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
