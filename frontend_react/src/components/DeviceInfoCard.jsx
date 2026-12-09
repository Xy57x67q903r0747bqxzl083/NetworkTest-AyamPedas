import React, { useEffect, useState } from "react";

function collectDeviceSnapshot() {
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  return {
    online: navigator.onLine,
    host: window.location.host || "localhost:5173",
    isSecureContext: window.isSecureContext,
    connType: conn?.type || "Tidak diekspos browser",
    effectiveType: conn?.effectiveType || "-",
    downlink: typeof conn?.downlink === "number" ? `${conn.downlink} Mbps` : "-",
    rtt: typeof conn?.rtt === "number" ? `${conn.rtt} ms` : "-",
    cores: navigator.hardwareConcurrency || "-",
    memory: typeof navigator.deviceMemory === "number" ? `${navigator.deviceMemory} GB` : "-",
    viewport: `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio || 1}x`,
    platform: navigator.userAgentData?.platform || navigator.platform || "Unknown",
  };
}

export default function DeviceInfoCard() {
  const [info, setInfo] = useState(collectDeviceSnapshot);

  useEffect(() => {
    const update = () => setInfo(collectDeviceSnapshot());
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("resize", update);
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    conn?.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("resize", update);
      conn?.removeEventListener?.("change", update);
    };
  }, []);

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>Info Perangkat &amp; Koneksi</h2>
        <span className="nt-badge">
          {info.isSecureContext ? "Secure Context" : "HTTP Non-Secure"}
        </span>
      </div>
      <p className="nt-subtitle">
        Ringkasan parameter jaringan &amp; perangkat yang terbaca oleh browser.
      </p>

      <div className="nt-grid-2 nt-mt-12">
        <div className="nt-metric-box">
          <span className="nt-subtitle">Status &amp; Host</span>
          <strong className="nt-text-sm">
            {info.online ? "Online" : "Offline"} • {info.host}
          </strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Tipe Link &amp; Kelas</span>
          <strong className="nt-text-sm">
            {info.connType} ({info.effectiveType})
          </strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Est. Downlink / RTT</span>
          <strong className="nt-text-sm">
            {info.downlink} / {info.rtt}
          </strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Viewport &amp; Hardware</span>
          <strong className="nt-text-sm">
            {info.viewport} • {info.cores} Core / {info.memory}
          </strong>
        </div>
      </div>

      {!info.isSecureContext && (
        <div className="nt-result">
          <p className="nt-subtitle">
            Akses lewat IP HTTP biasa membatasi fitur sensitif browser seperti Geolocation. Gunakan{" "}
            <strong>http://localhost:5173</strong> atau HTTPS bila memerlukan izin lokasi.
          </p>
        </div>
      )}
    </section>
  );
}
