import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

function readBrowserNetworkHints() {
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  return {
    online: navigator.onLine,
    type: conn?.type || "Tidak diekspos browser",
    downlink: typeof conn?.downlink === "number" ? `${conn.downlink} Mbps (est.)` : "-",
    rtt: typeof conn?.rtt === "number" ? `${conn.rtt} ms (est.)` : "-",
    host: window.location.host || "localhost:5173",
  };
}

export default function ConnectionQrCard() {
  const [netInfo, setNetInfo] = useState(readBrowserNetworkHints);
  const [geoStatus, setGeoStatus] = useState("Belum diminta");
  const [coords, setCoords] = useState(null);

  const [rawPayloadMode, setRawPayloadMode] = useState(false);
  const [rawPayload, setRawPayload] = useState("");
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [security, setSecurity] = useState("WPA");
  const [hidden, setHidden] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);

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

  const requestLocationPermission = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Geolocation tidak didukung browser ini");
      return;
    }
    setGeoStatus("Meminta izin lokasi...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus("Diizinkan");
        setCoords({
          lat: pos.coords.latitude.toFixed(5),
          lon: pos.coords.longitude.toFixed(5),
          acc: Math.round(pos.coords.accuracy),
        });
      },
      (err) => {
        setGeoStatus(`Ditolak / Gagal (${err.message || err.code})`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const escapedSsid = ssid.replace(/([\\;,:"])/g, "\\$1");
  const escapedPass = password.replace(/([\\;,:"])/g, "\\$1");
  const generatedWifiPayload = ssid.trim()
    ? `WIFI:T:${security === "nopass" ? "nopass" : security};S:${escapedSsid};${
        security !== "nopass" ? `P:${escapedPass};` : ""
      }H:${hidden ? "true" : "false"};;`
    : `http://${netInfo.host}`;

  const activeQrText = rawPayloadMode
    ? rawPayload.trim() || `http://${netInfo.host}`
    : generatedWifiPayload;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(activeQrText, {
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
  }, [activeQrText]);

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(activeQrText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>QR WiFi &amp; Izin Browser</h2>
        <span className="nt-badge">ISO QR Ready</span>
      </div>
      <p className="nt-subtitle">
        Browser tidak mengizinkan pembacaan SSID/password WiFi otomatis demi privasi. Kamu bisa meminta izin lokasi browser serta mengisi atau menempel payload WiFi langsung di sini.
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
          <span className="nt-subtitle">Izin Lokasi Browser</span>
          <strong className="nt-text-sm">{geoStatus}</strong>
        </div>
      </div>

      <div className="nt-btn-row">
        <button type="button" className="nt-btn nt-btn-ghost" onClick={requestLocationPermission}>
          Minta Izin Lokasi Browser
        </button>
        <button
          type="button"
          className="nt-btn nt-btn-ghost"
          onClick={() => setRawPayloadMode((m) => !m)}
        >
          {rawPayloadMode ? "Mode Form SSID/Pass" : "Mode Tempel Payload WIFI:..."}
        </button>
      </div>

      {coords && (
        <div className="nt-result">
          <span className="nt-subtitle">
            Koordinat: <strong>{coords.lat}, {coords.lon}</strong> (akurasi ±{coords.acc} m)
          </span>
        </div>
      )}

      {rawPayloadMode ? (
        <div className="nt-field nt-mt-12">
          <label className="nt-subtitle" htmlFor="qr-raw">Tempel Payload WiFi / Teks</label>
          <input
            id="qr-raw"
            className="nt-input"
            value={rawPayload}
            onChange={(e) => setRawPayload(e.target.value)}
            placeholder="Contoh: WIFI:T:WPA;S:NamaWiFi;P:Password123;H:false;;"
          />
        </div>
      ) : (
        <>
          <div className="nt-grid-2 nt-mt-12">
            <div className="nt-field">
              <label className="nt-subtitle" htmlFor="qr-ssid">Nama WiFi (SSID)</label>
              <input
                id="qr-ssid"
                className="nt-input"
                value={ssid}
                onChange={(e) => setSsid(e.target.value)}
                placeholder="Ketik nama SSID WiFi..."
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
        </>
      )}

      <div className="nt-qr-wrap">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="QR Code WiFi / Koneksi"
            className="nt-qr-img"
          />
        ) : (
          <div className="nt-qr-placeholder nt-subtitle">Membuat QR...</div>
        )}
        <div className="nt-qr-meta">
          <div className="nt-row-between">
            <strong>Isi QR Aktif</strong>
            <button type="button" className="nt-btn nt-btn-ghost" onClick={handleCopyPayload}>
              {copied ? "Tersalin" : "Salin Isi QR"}
            </button>
          </div>
          <code className="nt-code-inline">{activeQrText}</code>
        </div>
      </div>
    </section>
  );
}
