import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

function readBrowserNetworkHints() {
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  return {
    online: navigator.onLine,
    effectiveType: conn?.effectiveType || "Tidak tersedia di browser",
    type: conn?.type || "Tidak diekspos browser",
    downlink: typeof conn?.downlink === "number" ? `${conn.downlink} Mbps (est.)` : "-",
    rtt: typeof conn?.rtt === "number" ? `${conn.rtt} ms (est.)` : "-",
    host: window.location.host || "localhost:5173",
  };
}

export default function ConnectionQrCard() {
  const [netInfo, setNetInfo] = useState(readBrowserNetworkHints);
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [security, setSecurity] = useState("WPA");
  const [hidden, setHidden] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    const syncNet = () => setNetInfo(readBrowserNetworkHints());
    window.addEventListener("online", syncNet);
    window.addEventListener("offline", syncNet);
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    conn?.addEventListener?.("change", syncNet);
    return () => {
      window.removeEventListener("online", syncNet);
      window.removeEventListener("offline", syncNet);
      conn?.removeEventListener?.("change", syncNet);
    };
  }, []);

  const escapedSsid = ssid.replace(/([\\;,:"])/g, "\\$1");
  const escapedPass = password.replace(/([\\;,:"])/g, "\\$1");
  const wifiPayload = ssid.trim()
    ? `WIFI:T:${security === "nopass" ? "nopass" : security};S:${escapedSsid};${
        security !== "nopass" ? `P:${escapedPass};` : ""
      }H:${hidden ? "true" : "false"};;`
    : `http://${netInfo.host}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(wifiPayload, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#111318",
        light: "#FAF7F2",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [wifiPayload]);

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>QR WiFi &amp; Info Koneksi Browser</h2>
        <span className="nt-badge">ISO QR Ready</span>
      </div>
      <p className="nt-subtitle">
        Catatan browser: keamanan web memblokir pembacaan nama SSID WiFi aktif secara otomatis. Masukkan SSID/password WiFi kamu di bawah agar QR benar-benar bisa di-scan kamera HP.
      </p>

      <div className="nt-grid-3 nt-mt-12">
        <div className="nt-metric-box">
          <span className="nt-subtitle">Host Aktif</span>
          <strong className="nt-text-sm">{netInfo.host}</strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Tipe Koneksi</span>
          <strong className="nt-text-sm">{netInfo.type}</strong>
        </div>
        <div className="nt-metric-box">
          <span className="nt-subtitle">Est. Link / RTT</span>
          <strong className="nt-text-sm">
            {netInfo.downlink} / {netInfo.rtt}
          </strong>
        </div>
      </div>

      <div className="nt-grid-2 nt-mt-12">
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="qr-ssid">Nama WiFi (SSID)</label>
          <input
            id="qr-ssid"
            className="nt-input"
            value={ssid}
            onChange={(e) => setSsid(e.target.value)}
            placeholder="Ketik nama SSID WiFi kamu..."
          />
        </div>
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="qr-pass">Password WiFi</label>
          <input
            id="qr-pass"
            type="password"
            className="nt-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (jika dikunci)"
            disabled={security === "nopass"}
          />
        </div>
      </div>

      <div className="nt-grid-2 nt-mt-12">
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="qr-sec">Keamanan</label>
          <select
            id="qr-sec"
            className="nt-select"
            value={security}
            onChange={(e) => setSecurity(e.target.value)}
          >
            <option value="WPA">WPA / WPA2 / WPA3</option>
            <option value="WEP">WEP</option>
            <option value="nopass">Tanpa Password (Open)</option>
          </select>
        </div>
        <div className="nt-field">
          <span className="nt-subtitle">SSID Tersembunyi</span>
          <label className="nt-inline-check">
            <input
              type="checkbox"
              checked={hidden}
              onChange={(e) => setHidden(e.target.checked)}
            />
            <span>Hidden SSID</span>
          </label>
        </div>
      </div>

      <div className="nt-qr-wrap">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={ssid.trim() ? `QR WiFi ${ssid}` : `QR URL ${wifiPayload}`}
            className="nt-qr-img"
          />
        ) : (
          <div className="nt-qr-placeholder nt-subtitle">Membuat QR...</div>
        )}
        <div className="nt-qr-meta">
          <div>
            <strong>Mode QR:</strong>{" "}
            {ssid.trim() ? `Kredensial WiFi (${ssid})` : "URL Dashboard Lokal"}
          </div>
          <div className="nt-subtitle">Isi QR:</div>
          <code className="nt-code-inline">{wifiPayload}</code>
        </div>
      </div>
    </section>
  );
}
