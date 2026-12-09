import React, { useState } from "react";
import "./styles/dashboard.css";
import NetworkStatusCard from "./components/NetworkStatusCard";
import SpeedTestCard from "./components/SpeedTestCard";
import LatencyHistoryCard from "./components/LatencyHistoryCard";
import { useLatencyCheck } from "./hooks/useLatencyCheck";
import { useSpeedTest } from "./hooks/useSpeedTest";

const TARGET_PRESETS = [
  { id: "cloudflare", label: "Cloudflare (1.1.1.1)", url: "https://1.1.1.1/cdn-cgi/trace" },
  { id: "google", label: "Google (8.8.8.8 / generate_204)", url: "https://connectivitycheck.gstatic.com/generate_204" },
  { id: "custom", label: "Custom URL", url: "" },
];

export default function App() {
  const [selectedPreset, setSelectedPreset] = useState("cloudflare");
  const [customUrl, setCustomUrl] = useState("https://1.1.1.1/cdn-cgi/trace");

  const { loading, latencyData, history, runCheck, clearHistory } = useLatencyCheck();
  const { testing, speedResult, speedError, runSpeedTest } = useSpeedTest();

  const activePreset = TARGET_PRESETS.find((item) => item.id === selectedPreset) || TARGET_PRESETS[0];
  const resolvedUrl = selectedPreset === "custom" ? customUrl.trim() : activePreset.url;

  const handleLatencyClick = () => {
    runCheck(resolvedUrl || "https://1.1.1.1/cdn-cgi/trace", activePreset.label);
  };

  return (
    <main className="nt-container">
      <header className="nt-header">
        <h1 className="nt-title">NetworkTest-AyamPedas</h1>
        <p className="nt-subtitle">Dashboard diagnostik jaringan berbasis React.</p>
      </header>

      <NetworkStatusCard />

      <section className="nt-card">
        <h2>Uji Latensi</h2>
        <p className="nt-subtitle">Pilih titik uji lalu ukur waktu respons jaringan.</p>

        <div className="nt-field">
          <label htmlFor="target-select" className="nt-subtitle">Target Uji</label>
          <select
            id="target-select"
            className="nt-select"
            value={selectedPreset}
            onChange={(e) => setSelectedPreset(e.target.value)}
          >
            {TARGET_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        {selectedPreset === "custom" && (
          <div className="nt-field">
            <label htmlFor="custom-url" className="nt-subtitle">Custom URL (HTTPS)</label>
            <input
              id="custom-url"
              type="url"
              className="nt-input"
              placeholder="https://contoh.com"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
            />
          </div>
        )}

        <button type="button" className="nt-btn" onClick={handleLatencyClick} disabled={loading}>
          {loading ? "Mengukur..." : "Mulai Tes Latensi"}
        </button>

        {latencyData && (
          <div className="nt-result">
            {latencyData.success ? (
              <p>
                Hasil ({latencyData.targetLabel}): <strong>{latencyData.latencyMs} ms</strong> (Pukul {latencyData.checkedAt})
              </p>
            ) : (
              <p>
                Gagal ({latencyData.targetLabel}): <strong>{latencyData.error}</strong> (Pukul {latencyData.checkedAt})
              </p>
            )}
          </div>
        )}
      </section>

      <SpeedTestCard
        testing={testing}
        speedResult={speedResult}
        speedError={speedError}
        onRun={runSpeedTest}
      />

      <LatencyHistoryCard history={history} onClear={clearHistory} />
    </main>
  );
}
