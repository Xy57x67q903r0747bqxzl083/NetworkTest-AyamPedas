import React, { useEffect, useState } from "react";
import "./styles/dashboard.css";
import { SERVER_PROFILES } from "./data/diagnosticsData";
import { runFullSpeedBenchmark } from "./services/speedService";
import { useLatencyCheck } from "./hooks/useLatencyCheck";
import DeviceInfoCard from "./components/DeviceInfoCard";
import ContinuousPingCard from "./components/ContinuousPingCard";
import EndpointAndReportCard from "./components/EndpointAndReportCard";
import LatencyHistoryCard from "./components/LatencyHistoryCard";
import PythonMonitorCard from "./components/PythonMonitorCard";
import ConnectionQrCard from "./components/ConnectionQrCard";
import RfSignalCard from "./components/RfSignalCard";
import ArchitectureInspectorCard from "./components/ArchitectureInspectorCard";

export default function App() {
  const [activeTab, setActiveTab] = useState("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  const [profileId, setProfileId] = useState(SERVER_PROFILES[0].id);
  const [burstMode, setBurstMode] = useState(false);
  const [speedLoading, setSpeedLoading] = useState(false);
  const [speedStage, setSpeedStage] = useState("");
  const [speedData, setSpeedData] = useState(null);
  const [speedError, setSpeedError] = useState(null);
  const [pingStats, setPingStats] = useState(null);

  const { loading: pingLoading, latencyData, history, runCheck, clearHistory } = useLatencyCheck();

  useEffect(() => {
    const handleOn = () => setIsOnline(true);
    const handleOff = () => setIsOnline(false);
    window.addEventListener("online", handleOn);
    window.addEventListener("offline", handleOff);
    return () => {
      window.removeEventListener("online", handleOn);
      window.removeEventListener("offline", handleOff);
    };
  }, []);

  const currentProfile = SERVER_PROFILES.find((p) => p.id === profileId) || SERVER_PROFILES[0];

  const handleSpeedRun = async () => {
    setSpeedLoading(true);
    setSpeedError(null);
    try {
      const res = await runFullSpeedBenchmark({
        pingUrl: currentProfile.pingUrl,
        downUrl: currentProfile.downUrl,
        upUrl: currentProfile.upUrl,
        burstMode,
        onStage: setSpeedStage,
      });
      setSpeedData(res);
    } catch (err) {
      setSpeedError(err.message || "Gagal menyelesaikan benchmark jaringan");
    } finally {
      setSpeedLoading(false);
      setSpeedStage("");
    }
  };

  const selectSection = (tab) => {
    setActiveTab(tab);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <header className="nt-topbar">
        <div className="nt-topbar-inner">
          <h1 className="nt-brand">NetworkTest-AyamPedas</h1>
          <span className="nt-status-pill">
            <span className={`nt-dot ${isOnline ? "" : "offline"}`} />
            {isOnline ? "Online" : "Offline"}
          </span>
        </div>
      </header>

      <main className="nt-container">
        <div className={activeTab === "all" ? "nt-dashboard-grid" : "nt-single-col"}>
          {(activeTab === "all" || activeTab === "speed") && (
            <section className="nt-card">
              <div className="nt-row-between">
                <h2>Speed Test &amp; Profil Server</h2>
                <span className="nt-badge">{burstMode ? "Burst 10 MB" : "Standar 2 MB"}</span>
              </div>
              <p className="nt-subtitle">
                Pilih edge server dan mode beban uji untuk mengukur Ping, Jitter, Download, &amp; Upload.
              </p>

              <div className="nt-field nt-mt-12">
                <label className="nt-subtitle" htmlFor="server-profile">Profil Server Uji</label>
                <select
                  id="server-profile"
                  className="nt-select"
                  value={profileId}
                  onChange={(e) => setProfileId(e.target.value)}
                >
                  {SERVER_PROFILES.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name} — {srv.region}
                    </option>
                  ))}
                </select>
              </div>

              <label className="nt-toggle-row">
                <div>
                  <strong>Mode Beban Besar (Burst 10 MB)</strong>
                  <div className="nt-subtitle">Uji stabilitas throughput berkelanjutan untuk FWA / Fiber.</div>
                </div>
                <input
                  type="checkbox"
                  checked={burstMode}
                  onChange={(e) => setBurstMode(e.target.checked)}
                />
              </label>

              <div className="nt-btn-row">
                <button
                  type="button"
                  className="nt-btn"
                  onClick={handleSpeedRun}
                  disabled={speedLoading}
                >
                  {speedLoading ? speedStage || "Menguji..." : "Mulai Speed Test"}
                </button>
                <button
                  type="button"
                  className="nt-btn nt-btn-ghost"
                  onClick={() => runCheck(currentProfile.pingUrl, currentProfile.name)}
                  disabled={pingLoading}
                >
                  {pingLoading ? "Ping..." : "Quick Ping"}
                </button>
              </div>

              {latencyData && (
                <div className="nt-result">
                  <span className="nt-subtitle">
                    Quick Ping ({latencyData.targetLabel}):{" "}
                    <strong>{latencyData.success ? `${latencyData.latencyMs} ms` : latencyData.error}</strong>{" "}
                    ({latencyData.checkedAt})
                  </span>
                </div>
              )}

              {speedError && (
                <div className="nt-result">
                  <p>Error: <strong>{speedError}</strong></p>
                </div>
              )}

              {speedData && !speedError && (
                <div className="nt-result nt-grid-2">
                  <div className="nt-metric-box">
                    <span className="nt-subtitle">Download</span>
                    <strong>{speedData.downloadMbps} Mbps</strong>
                  </div>
                  <div className="nt-metric-box">
                    <span className="nt-subtitle">Upload</span>
                    <strong>{speedData.uploadMbps} Mbps</strong>
                  </div>
                  <div className="nt-metric-box">
                    <span className="nt-subtitle">Ping Rata-rata</span>
                    <strong>{speedData.pingMs} ms</strong>
                  </div>
                  <div className="nt-metric-box">
                    <span className="nt-subtitle">Jitter</span>
                    <strong>{speedData.jitterMs} ms</strong>
                  </div>
                </div>
              )}
            </section>
          )}

          {(activeTab === "all" || activeTab === "monitor") && (
            <ContinuousPingCard onSummaryChange={setPingStats} />
          )}

          {(activeTab === "all" || activeTab === "info") && <DeviceInfoCard />}

          {(activeTab === "all" || activeTab === "report") && (
            <EndpointAndReportCard
              speedData={speedData}
              pingStats={pingStats}
              historyCount={history.length}
            />
          )}

          {(activeTab === "all" || activeTab === "monitor") && <PythonMonitorCard />}

          {(activeTab === "all" || activeTab === "rf") && <RfSignalCard />}

          {(activeTab === "all" || activeTab === "qr") && <ConnectionQrCard />}

          {(activeTab === "all" || activeTab === "arch") && <ArchitectureInspectorCard />}

          {(activeTab === "all" || activeTab === "history") && (
            <LatencyHistoryCard history={history} onClear={clearHistory} />
          )}
        </div>
      </main>

      <nav className="nt-bottom-nav" aria-label="Navigasi Utama">
        <div className="nt-bottom-nav-inner">
          <button
            type="button"
            className={`nt-nav-btn ${activeTab === "all" ? "active" : ""}`}
            onClick={() => selectSection("all")}
          >
            <span>Semua</span>
          </button>
          <button
            type="button"
            className={`nt-nav-btn ${activeTab === "speed" ? "active" : ""}`}
            onClick={() => selectSection("speed")}
          >
            <span>Speed</span>
          </button>
          <button
            type="button"
            className="nt-nav-btn nt-nav-center"
            onClick={() => setDrawerOpen((o) => !o)}
            aria-label="Buka Laci Menu"
          >
            <span>≡</span>
          </button>
          <button
            type="button"
            className={`nt-nav-btn ${activeTab === "monitor" ? "active" : ""}`}
            onClick={() => selectSection("monitor")}
          >
            <span>Monitor</span>
          </button>
          <button
            type="button"
            className={`nt-nav-btn ${activeTab === "arch" ? "active" : ""}`}
            onClick={() => selectSection("arch")}
          >
            <span>Kode</span>
          </button>
        </div>
      </nav>

      {drawerOpen && (
        <div className="nt-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="nt-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="nt-row-between">
              <h2>Menu Diagnostik Tambahan</h2>
              <button type="button" className="nt-btn nt-btn-ghost" onClick={() => setDrawerOpen(false)}>
                Tutup
              </button>
            </div>
            <p className="nt-subtitle">Pilih modul spesifik atau tampilkan seluruh panel sekaligus.</p>

            <div className="nt-grid-2 nt-mt-12">
              <button type="button" className="nt-btn nt-btn-ghost" onClick={() => selectSection("info")}>
                Info Perangkat &amp; Link
              </button>
              <button type="button" className="nt-btn nt-btn-ghost" onClick={() => selectSection("report")}>
                Multi-Endpoint &amp; Laporan
              </button>
              <button type="button" className="nt-btn nt-btn-ghost" onClick={() => selectSection("rf")}>
                Evaluator Sinyal RF
              </button>
              <button type="button" className="nt-btn nt-btn-ghost" onClick={() => selectSection("qr")}>
                QR WiFi &amp; Izin Browser
              </button>
              <button type="button" className="nt-btn nt-btn-ghost" onClick={() => selectSection("history")}>
                Riwayat Latensi
              </button>
              <button type="button" className="nt-btn" onClick={() => selectSection("all")}>
                Tampilkan Semua
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
