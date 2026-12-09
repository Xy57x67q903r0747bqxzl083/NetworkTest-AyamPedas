import React from "react";
import "./styles/dashboard.css";
import NetworkStatusCard from "./components/NetworkStatusCard";
import LatencyTestCard from "./components/LatencyTestCard";
import LatencyHistoryCard from "./components/LatencyHistoryCard";
import { useLatencyCheck } from "./hooks/useLatencyCheck";

export default function App() {
  const { loading, latencyData, history, runCheck, clearHistory } = useLatencyCheck();

  return (
    <main className="nt-container">
      <header className="nt-header">
        <h1 className="nt-title">NetworkTest-AyamPedas</h1>
        <p className="nt-subtitle">Dashboard diagnostik jaringan berbasis React.</p>
      </header>

      <NetworkStatusCard />

      <section className="nt-card">
        <h2>Uji Latensi</h2>
        <p className="nt-subtitle">Cek waktu respons ke titik uji jaringan.</p>
        <button type="button" className="nt-btn" onClick={() => runCheck()} disabled={loading}>
          {loading ? "Mengukur..." : "Mulai Tes Latensi"}
        </button>

        {latencyData && (
          <div className="nt-result">
            {latencyData.success ? (
              <p>
                Hasil: <strong>{latencyData.latencyMs} ms</strong> (Pukul {latencyData.checkedAt})
              </p>
            ) : (
              <p>
                Gagal: <strong>{latencyData.error}</strong> (Pukul {latencyData.checkedAt})
              </p>
            )}
          </div>
        )}
      </section>

      <LatencyHistoryCard history={history} onClear={clearHistory} />
    </main>
  );
}
