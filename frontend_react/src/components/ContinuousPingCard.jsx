import React, { useEffect, useMemo, useState } from "react";
import { checkLatency } from "../services/latencyService";

const PING_TARGETS = [
  { label: "Cloudflare (1.1.1.1)", url: "https://1.1.1.1/cdn-cgi/trace" },
  { label: "Google (gstatic 204)", url: "https://connectivitycheck.gstatic.com/generate_204" },
  { label: "Origin / Gateway Lokal", url: window.location.origin },
];

export default function ContinuousPingCard({ onSummaryChange }) {
  const [targetUrl, setTargetUrl] = useState(PING_TARGETS[0].url);
  const [intervalMs, setIntervalMs] = useState(1000);
  const [running, setRunning] = useState(false);
  const [samples, setSamples] = useState([]);

  useEffect(() => {
    if (!running) return undefined;

    let cancelled = false;
    const tick = async () => {
      const res = await checkLatency(targetUrl);
      if (cancelled) return;
      setSamples((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ok: Boolean(res.success),
          ms: res.success ? Number(res.latencyMs) : null,
          error: res.error || null,
          time: res.checkedAt,
        },
        ...prev,
      ].slice(0, 30));
    };

    tick();
    const id = setInterval(tick, Number(intervalMs));
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [running, targetUrl, intervalMs]);

  const stats = useMemo(() => {
    const total = samples.length;
    const okSamples = samples.filter((s) => s.ok && typeof s.ms === "number");
    const failed = total - okSamples.length;
    const lossPct = total > 0 ? ((failed / total) * 100).toFixed(1) : "0.0";

    if (okSamples.length === 0) {
      return { total, okCount: okSamples.length, lossPct, min: "-", avg: "-", max: "-", jitter: "-" };
    }

    const values = okSamples.map((s) => s.ms);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length);

    let diffSum = 0;
    for (let i = 1; i < values.length; i++) {
      diffSum += Math.abs(values[i] - values[i - 1]);
    }
    const jitter = values.length > 1 ? Math.round(diffSum / (values.length - 1)) : 0;

    return { total, okCount: okSamples.length, lossPct, min, avg, max, jitter };
  }, [samples]);

  useEffect(() => {
    onSummaryChange?.(stats);
  }, [stats, onSummaryChange]);

  const handleReset = () => {
    setRunning(false);
    setSamples([]);
  };

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>Continuous Ping &amp; Packet Loss</h2>
        <span className={`nt-badge ${running ? "nt-badge-live" : ""}`}>
          {running ? `AKTIF (${intervalMs}ms)` : "STOPPED"}
        </span>
      </div>
      <p className="nt-subtitle">
        Pantau kestabilan respons, jitter, dan persentase paket gagal secara berkala.
      </p>

      <div className="nt-grid-2 nt-mt-12">
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="cping-target">Target Probe</label>
          <select
            id="cping-target"
            className="nt-select"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
          >
            {PING_TARGETS.map((t) => (
              <option key={t.url} value={t.url}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="cping-interval">Interval</label>
          <select
            id="cping-interval"
            className="nt-select"
            value={intervalMs}
            onChange={(e) => setIntervalMs(Number(e.target.value))}
          >
            <option value={500}>500 ms (Cepat)</option>
            <option value={1000}>1000 ms (Standar)</option>
            <option value={2000}>2000 ms (Hemat Data)</option>
          </select>
        </div>
      </div>

      <div className="nt-grid-3 nt-mt-12">
        <div className="nt-metric-box">
          <span className="nt-subtitle">Min / Avg / Max</span>
          <strong className="nt-text-sm">
            {stats.min} / {stats.avg} / {stats.max} ms
          </strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Jitter</span>
          <strong className="nt-text-sm">{stats.jitter} ms</strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Packet Loss</span>
          <strong className="nt-text-sm">
            {stats.lossPct}% ({stats.okCount}/{stats.total})
          </strong>
        </div>
      </div>

      <div className="nt-btn-row">
        <button type="button" className="nt-btn" onClick={() => setRunning((r) => !r)}>
          {running ? "Hentikan Ping" : "Mulai Continuous Ping"}
        </button>
        <button type="button" className="nt-btn nt-btn-ghost" onClick={handleReset}>
          Reset Sampel
        </button>
      </div>

      <div className="nt-terminal">
        {samples.length === 0 ? (
          <span className="nt-subtitle">Belum ada sampel ping. Tekan Mulai Continuous Ping.</span>
        ) : (
          samples.slice(0, 12).map((s) => (
            <div key={s.id} className="nt-log-line">
              [{s.time}] {s.ok ? `OK ${s.ms} ms` : `FAIL (${s.error || "timeout"})`}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
