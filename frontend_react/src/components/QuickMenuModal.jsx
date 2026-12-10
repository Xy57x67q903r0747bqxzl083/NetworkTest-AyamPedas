import React, { useState } from "react";
import { Globe, Info, Activity, Terminal, X } from "lucide-react";

const APP_NAME = "Network Test Ayam Pedas";
const APP_VERSION = "0.0.1.0. r0029.26394719";

export function QuickMenuModal({ open, onClose }) {
  const [endpointStatus, setEndpointStatus] = useState("Tekan Cek Endpoint untuk menguji konektivitas.");
  const [checkingEndpoint, setCheckingEndpoint] = useState(false);
  const [traceInfo, setTraceInfo] = useState(null);
  const [checkingTrace, setCheckingTrace] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  if (!open) return null;

  const handleCheckEndpoint = async () => {
    setCheckingEndpoint(true);
    setEndpointStatus("Menguji konektivitas ke 1.1.1.1...");
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const t0 = performance.now();
    try {
      await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
        mode: "no-cors",
        cache: "no-store",
        signal: controller.signal,
      });
      const ms = Math.round(performance.now() - t0);
      setEndpointStatus(`Terhubung • Respon ~${ms} ms`);
    } catch {
      setEndpointStatus("Gagal terhubung / timeout saat mengecek endpoint.");
    } finally {
      clearTimeout(timeoutId);
      setCheckingEndpoint(false);
    }
  };

  const handleCheckTrace = async () => {
    setCheckingTrace(true);
    try {
      const res = await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
        cache: "no-store",
      });
      const text = await res.text();
      const map = {};
      text.split("\n").forEach((line) => {
        const idx = line.indexOf("=");
        if (idx > 0) {
          map[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
        }
      });
      setTraceInfo({
        ip: map.ip || "-",
        colo: map.colo || "-",
        loc: map.loc || "-",
        warp: map.warp || "-",
      });
    } catch {
      setTraceInfo({ ip: "Gagal memuat", colo: "-", loc: "-", warp: "-" });
    } finally {
      setCheckingTrace(false);
    }
  };

  return (
    <div className="nt-sheet-backdrop" style={{ zIndex: 90 }} onClick={onClose}>
      <div
        className="nt-sheet"
        style={{
          maxHeight: "78vh",
          overflowY: "auto",
          paddingBottom: 92,
          marginBottom: 8,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nt-panel-head">
          <h2 className="nt-panel-title">Menu Cepat</h2>
          <button type="button" className="ir-pill-btn" onClick={onClose}>
            <X size={14} /> Tutup
          </button>
        </div>

        
        <div className="ir-sheet-card" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <strong style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.88rem" }}>
              <Activity size={15} color="#ff6b57" /> Monitor Paket
            </strong>
            <button
              type="button"
              className="ir-pill-btn"
              onClick={() => {
                if (typeof onOpenMonitor === "function") onOpenMonitor();
                else if (typeof onNavigate === "function") onNavigate("monitor");
                if (typeof onClose === "function") onClose();
              }}
            >
              Buka
            </button>
          </div>
          <div className="nt-log-box" style={{ marginTop: 8, textAlign: "center" }}>
            Buka halaman Monitor Paket
          </div>
        </div>

        <div className="ir-sheet-card" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <strong style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.88rem" }}>
              <Terminal size={15} /> Log &amp; Endpoint
            </strong>
            <button
              type="button"
              className="ir-pill-btn"
              onClick={handleCheckEndpoint}
              disabled={checkingEndpoint}
            >
              {checkingEndpoint ? "Mengecek..." : "Cek Endpoint"}
            </button>
          </div>
          <div className="nt-log-box" style={{ marginTop: 8, textAlign: "center" }}>
            {endpointStatus}
          </div>
        </div>

        <div className="ir-sheet-card" style={{ marginTop: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <strong style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.88rem" }}>
              <Globe size={15} /> Trace IP &amp; Colo
            </strong>
            <button
              type="button"
              className="ir-pill-btn"
              onClick={handleCheckTrace}
              disabled={checkingTrace}
            >
              {checkingTrace ? "Mengecek..." : "Cek"}
            </button>
          </div>
          {traceInfo && (
            <div className="nt-log-box" style={{ marginTop: 8 }}>
              <div>IP   : {traceInfo.ip}</div>
              <div>Colo : {traceInfo.colo} ({traceInfo.loc})</div>
              <div>WARP : {traceInfo.warp}</div>
            </div>
          )}
        </div>

        <div className="ir-sheet-card" style={{ marginTop: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <strong style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.88rem" }}>
              <Info size={15} color="#ff6b57" /> About
            </strong>
            <button
              type="button"
              className="ir-pill-btn"
              onClick={() => setAboutOpen((prev) => !prev)}
            >
              {aboutOpen ? "Tutup" : "Info"}
            </button>
          </div>

          {aboutOpen && (
            <div className="nt-log-box" style={{ marginTop: 8, lineHeight: 1.55 }}>
              <div style={{ fontWeight: 800, color: "#1f1d1b" }}>{APP_NAME}</div>
              <div>Versi : {APP_VERSION}</div>
              <div>Fitur : Uji Kecepatan, Test Video (240p–2160p), Monitor Paket, &amp; History</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default QuickMenuModal;
