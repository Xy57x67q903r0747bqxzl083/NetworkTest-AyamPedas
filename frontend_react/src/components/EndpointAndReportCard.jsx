import React, { useState } from "react";
import { checkLatency } from "../services/latencyService";

const PROBE_LIST = [
  { id: "cf", name: "Cloudflare Trace", url: "https://1.1.1.1/cdn-cgi/trace" },
  { id: "goog", name: "Google Connectivity", url: "https://connectivitycheck.gstatic.com/generate_204" },
  { id: "gh", name: "GitHub Status/Asset", url: "https://api.github.com" },
];

export default function EndpointAndReportCard({ speedData, pingStats, historyCount }) {
  const [results, setResults] = useState([]);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);

  const runBatchProbe = async () => {
    setChecking(true);
    const out = [];
    for (const item of PROBE_LIST) {
      const r = await checkLatency(item.url);
      out.push({
        id: item.id,
        name: item.name,
        ok: Boolean(r.success),
        ms: r.success ? r.latencyMs : null,
        error: r.error || null,
      });
    }
    setResults(out);
    setChecking(false);
  };

  const buildReportText = () => {
    const lines = [
      "=== LAPORAN DIAGNOSTIK NETWORKTEST-AYAMPEDAS ===",
      `Waktu: ${new Date().toLocaleString("id-ID")}`,
      `Host: ${window.location.host || "localhost:5173"}`,
      `Status Koneksi: ${navigator.onLine ? "Online" : "Offline"}`,
    ];

    if (speedData) {
      lines.push(
        `Speed Test (${speedData.burstMode ? "Burst" : "Standar"}): Down ${speedData.downloadMbps} Mbps | Up ${speedData.uploadMbps} Mbps | Ping ${speedData.pingMs} ms | Jitter ${speedData.jitterMs} ms`
      );
    }

    if (pingStats && pingStats.total > 0) {
      lines.push(
        `Continuous Ping: Min/Avg/Max ${pingStats.min}/${pingStats.avg}/${pingStats.max} ms | Jitter ${pingStats.jitter} ms | Loss ${pingStats.lossPct}% (${pingStats.okCount}/${pingStats.total})`
      );
    }

    if (results.length > 0) {
      lines.push(
        "Multi-Endpoint: " +
          results.map((r) => `${r.name}=${r.ok ? `${r.ms}ms` : "FAIL"}`).join(" | ")
      );
    }

    lines.push(`Riwayat Latensi Tersimpan: ${historyCount} item`);
    return lines.join("\n");
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReportText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([buildReportText()], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `networktest-report-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>Multi-Endpoint &amp; Ekspor Laporan</h2>
        <span className="nt-badge">Field Ready</span>
      </div>
      <p className="nt-subtitle">
        Cek beberapa titik uji sekaligus lalu salin atau unduh laporan diagnostik WiFi.
      </p>

      <div className="nt-btn-row">
        <button type="button" className="nt-btn" onClick={runBatchProbe} disabled={checking}>
          {checking ? "Mengecek Titik..." : "Cek Multi-Endpoint"}
        </button>
        <button type="button" className="nt-btn nt-btn-ghost" onClick={handleCopyReport}>
          {copied ? "Laporan Tersalin" : "Salin Laporan"}
        </button>
        <button type="button" className="nt-btn nt-btn-ghost" onClick={handleDownloadTxt}>
          Unduh .TXT
        </button>
      </div>

      {results.length > 0 && (
        <ul className="nt-history-list">
          {results.map((r) => (
            <li key={r.id} className="nt-history-item">
              <span><strong>{r.name}</strong></span>
              <span className="nt-subtitle">{r.ok ? `${r.ms} ms` : `Gagal (${r.error || "err"})`}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
