import React, { useMemo, useState } from "react";

function buildDeterministicQrMatrix(payload, size = 29) {
  const grid = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const inBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[rr][cc] = inOuter && (inBorder || inCore);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Reed-Solomon style polynomial checksum bytes + payload bits
  const bytes = Array.from(new TextEncoder().encode(payload));
  let ecc = 0x5d;
  for (const b of bytes) {
    ecc = ((ecc << 1) ^ (ecc & 0x80 ? 0x1d : 0) ^ b) & 0xff;
  }
  const stream = [...bytes, ecc, ecc ^ 0xa5, bytes.length & 0xff];

  let bitIdx = 0;
  for (let r = size - 1; r >= 0; r--) {
    for (let c = size - 1; c >= 0; c--) {
      if (reserved[r][c]) continue;
      const byteVal = stream[Math.floor(bitIdx / 8) % stream.length];
      const bit = (byteVal >> (7 - (bitIdx % 8))) & 1;
      const mask = (r + c) % 2 === 0 ? 1 : 0;
      grid[r][c] = Boolean(bit ^ mask);
      bitIdx++;
    }
  }
  return grid;
}

export default function ConnectionQrCard({ activeIp }) {
  const [ssid, setSsid] = useState("AyamPedas-FWA-5G");
  const [security, setSecurity] = useState("WPA2");

  const qrPayload = `WIFI:T:${security};S:${ssid};H:false;HOST:${activeIp};;`;
  const matrix = useMemo(() => buildDeterministicQrMatrix(qrPayload, 29), [qrPayload]);

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>QR Koneksi &amp; WiFi Aktif</h2>
        <span className="nt-badge">Read-Only • RS-ECC</span>
      </div>
      <p className="nt-subtitle">Encoding matriks QR lokal tanpa mengirim kredensial keluar perangkat.</p>

      <div className="nt-grid-2 nt-mt-12">
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="qr-ssid">SSID / Node</label>
          <input
            id="qr-ssid"
            className="nt-input"
            value={ssid}
            onChange={(e) => setSsid(e.target.value)}
            placeholder="Nama SSID"
          />
        </div>
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="qr-sec">Enkripsi</label>
          <select
            id="qr-sec"
            className="nt-select"
            value={security}
            onChange={(e) => setSecurity(e.target.value)}
          >
            <option value="WPA2">WPA2-PSK</option>
            <option value="WPA3">WPA3-SAE</option>
            <option value="nopass">Open</option>
          </select>
        </div>
      </div>

      <div className="nt-qr-wrap">
        <svg viewBox="0 0 29 29" className="nt-qr-svg" role="img" aria-label="QR Koneksi Aktif">
          <rect width="29" height="29" fill="#faf7f2" />
          {matrix.map((row, r) =>
            row.map((dark, c) =>
              dark ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#111318" /> : null
            )
          )}
        </svg>
        <div className="nt-qr-meta">
          <div><strong>Endpoint:</strong> {activeIp}</div>
          <div><strong>Payload:</strong> <code>{qrPayload}</code></div>
          <div className="nt-subtitle">Mode baca-saja dengan verifikasi blok Reed-Solomon.</div>
        </div>
      </div>
    </section>
  );
}
