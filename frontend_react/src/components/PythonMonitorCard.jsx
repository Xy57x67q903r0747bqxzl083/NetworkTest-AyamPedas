import React, { useEffect, useState } from "react";
import { PYTHON_SCRIPTS } from "../data/diagnosticsData";

export default function PythonMonitorCard() {
  const [selectedId, setSelectedId] = useState(PYTHON_SCRIPTS[0].id);
  const [running, setRunning] = useState(false);
  const [stats, setStats] = useState({ total: 0, active: 0, lost: 0 });
  const [logs, setLogs] = useState([]);
  const [showSource, setShowSource] = useState(false);

  const activeScript = PYTHON_SCRIPTS.find((s) => s.id === selectedId) || PYTHON_SCRIPTS[0];

  useEffect(() => {
    if (!running) return undefined;

    const timer = setInterval(async () => {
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

      setStats((prev) => {
        const total = prev.total + 1;
        const lost = ok ? prev.lost : prev.lost + 1;
        const active = ok ? prev.active + 1 : prev.active;
        const lossPct = ((lost / total) * 100).toFixed(2);
        const ts = new Date().toLocaleTimeString("id-ID");
        const line = `[${ts}] ${activeScript.title} | seq=${total} rtt=${ok ? `${rtt}ms` : "TIMEOUT"} loss=${lossPct}%`;
        setLogs((old) => [line, ...old].slice(0, 14));
        return { total, active, lost };
      });
    }, activeScript.intervalMs);

    return () => clearInterval(timer);
  }, [running, activeScript]);

  const lossPercent = stats.total > 0 ? ((stats.lost / stats.total) * 100).toFixed(2) : "0.00";

  const handleReset = () => {
    setRunning(false);
    setStats({ total: 0, active: 0, lost: 0 });
    setLogs([]);
  };

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>Live Python &amp; Packet Monitor</h2>
        <span className={`nt-badge ${running ? "nt-badge-live" : ""}`}>
          {running ? "LIVE STREAM" : "STANDBY"}
        </span>
      </div>
      <p className="nt-subtitle">{activeScript.desc}</p>

      <div className="nt-chip-row nt-mt-12">
        {PYTHON_SCRIPTS.map((script) => (
          <button
            key={script.id}
            type="button"
            className={`nt-chip ${selectedId === script.id ? "active" : ""}`}
            onClick={() => setSelectedId(script.id)}
          >
            {script.title}
          </button>
        ))}
      </div>

      <div className="nt-grid-3 nt-mt-12">
        <div className="nt-metric-box">
          <span className="nt-subtitle">Total Paket</span>
          <strong>{stats.total}</strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Paket Berjalan</span>
          <strong>{stats.active}</strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Paket Hilang (%)</span>
          <strong>{lossPercent}%</strong>
        </div>
      </div>

      <div className="nt-btn-row">
        <button
          type="button"
          className="nt-btn"
          onClick={() => setRunning((v) => !v)}
        >
          {running ? "Hentikan Monitor" : `Jalankan ${activeScript.title}`}
        </button>
        <button type="button" className="nt-btn nt-btn-ghost" onClick={handleReset}>
          Reset Counter
        </button>
        <button
          type="button"
          className="nt-btn nt-btn-ghost"
          onClick={() => setShowSource((s) => !s)}
        >
          {showSource ? "Tutup Kode" : "Lihat Skrip"}
        </button>
      </div>

      {showSource && (
        <pre className="nt-code-block">{activeScript.code}</pre>
      )}

      <div className="nt-terminal">
        {logs.length === 0 ? (
          <span className="nt-subtitle">Tekan tombol Jalankan untuk memulai telemetri paket...</span>
        ) : (
          logs.map((entry, idx) => (
            <div key={idx} className="nt-log-line">{entry}</div>
          ))
        )}
      </div>
    </section>
  );
}
