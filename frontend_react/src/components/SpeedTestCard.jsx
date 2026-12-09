import React from "react";

export default function SpeedTestCard({ testing, speedResult, speedError, onRun }) {
  return (
    <section className="nt-card">
      <h2>Uji Download &amp; Upload</h2>
      <p className="nt-subtitle">Estimasi kecepatan transfer data langsung dari browser.</p>

      <button type="button" className="nt-btn" onClick={onRun} disabled={testing}>
        {testing ? "Menguji Kecepatan..." : "Mulai Speed Test"}
      </button>

      {speedError && (
        <div className="nt-result">
          <p>Error: <strong>{speedError}</strong></p>
        </div>
      )}

      {speedResult && !speedError && (
        <div className="nt-result nt-speed-grid">
          <div className="nt-metric-box">
            <span className="nt-subtitle">Download</span>
            <strong>{speedResult.downloadMbps} Mbps</strong>
          </div>
          <div className="nt-metric-box">
            <span className="nt-subtitle">Upload</span>
            <strong>{speedResult.uploadMbps} Mbps</strong>
          </div>
          <p className="nt-subtitle nt-full-span">Diukur pukul {speedResult.checkedAt}</p>
        </div>
      )}
    </section>
  );
}
