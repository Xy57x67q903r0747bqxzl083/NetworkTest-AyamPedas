import React, { useEffect, useMemo, useState } from "react";
import { checkLatency } from "../services/latencyService";

export const SPEEDTEST_SERVER_NODES = [
  {
    id: "ir-byl",
    sponsor: "Internet Rakyat • Node Boyolali",
    city: "Boyolali",
    distanceKm: 2,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "ir-slo",
    sponsor: "Internet Rakyat • Node Surakarta",
    city: "Surakarta",
    distanceKm: 18,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "ir-solo",
    sponsor: "Internet Rakyat • Node Solo Raya",
    city: "Solo",
    distanceKm: 20,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "ir-smg",
    sponsor: "Internet Rakyat • Node Semarang",
    city: "Semarang",
    distanceKm: 75,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "ir-sby",
    sponsor: "Internet Rakyat • Node Surabaya",
    city: "Surabaya",
    distanceKm: 215,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "xl-smg",
    sponsor: "PT XLSMART Telecom Sejahtera",
    city: "Semarang",
    distanceKm: 70,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "isat-slo",
    sponsor: "PT. Indosat Tbk",
    city: "Surakarta",
    distanceKm: 18,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "tsel-slo",
    sponsor: "Telkomsel",
    city: "Surakarta",
    distanceKm: 18,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
];

function readBrowserNetworkApi() {
  if (typeof navigator === "undefined") return null;
  const conn =
    navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return null;
  return {
    effectiveType: conn.effectiveType || "unknown",
    downlink: typeof conn.downlink === "number" ? conn.downlink : null,
    rtt: typeof conn.rtt === "number" ? conn.rtt : null,
    saveData: Boolean(conn.saveData),
  };
}

export default function ServerPickerModal({
  open,
  selectedId,
  onClose,
  onSelectServer,
}) {
  const [query, setQuery] = useState("");
  const [pingMap, setPingMap] = useState({});
  const [autoPicking, setAutoPicking] = useState(false);
  const [netApi, setNetApi] = useState(() => readBrowserNetworkApi());

  useEffect(() => {
    if (!open) return undefined;
    setNetApi(readBrowserNetworkApi());
    const conn =
      typeof navigator !== "undefined"
        ? navigator.connection || navigator.mozConnection || navigator.webkitConnection
        : null;
    if (!conn || typeof conn.addEventListener !== "function") return undefined;
    const onChange = () => setNetApi(readBrowserNetworkApi());
    conn.addEventListener("change", onChange);
    return () => conn.removeEventListener("change", onChange);
  }, [open]);

  const filteredServers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SPEEDTEST_SERVER_NODES;
    return SPEEDTEST_SERVER_NODES.filter(
      (srv) =>
        srv.sponsor.toLowerCase().includes(q) ||
        srv.city.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  const handleAutoSelect = async () => {
    setAutoPicking(true);
    let bestServer = filteredServers[0] || SPEEDTEST_SERVER_NODES[0];
    let bestMs = Infinity;
    const nextPing = { ...pingMap };

    for (const srv of filteredServers.slice(0, 6)) {
      const res = await checkLatency(srv.pingUrl);
      if (res.success && typeof res.latencyMs === "number") {
        nextPing[srv.id] = res.latencyMs;
        if (res.latencyMs < bestMs) {
          bestMs = res.latencyMs;
          bestServer = srv;
        }
      }
    }

    setPingMap(nextPing);
    setAutoPicking(false);
    if (bestServer) {
      onSelectServer(bestServer);
      onClose();
    }
  };

  const handleQuickPingOne = async (e, srv) => {
    e.stopPropagation();
    const res = await checkLatency(srv.pingUrl);
    if (res.success) {
      setPingMap((prev) => ({ ...prev, [srv.id]: res.latencyMs }));
    }
  };

  return (
    <div className="nt-sheet-backdrop" onClick={onClose}>
      <div
        className="nt-sheet"
        style={{ maxHeight: "86vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nt-panel-head">
          <h2 className="nt-panel-title">Ganti Server</h2>
          <button type="button" className="nt-chip-soft" onClick={onClose}>
            Tutup
          </button>
        </div>

        {netApi && (
          <div
            style={{
              marginTop: 8,
              padding: "8px 12px",
              borderRadius: 12,
              backgroundColor: "#fcfaf7",
              border: "1px solid #e6dfd5",
              fontSize: "0.78rem",
              color: "#3a3632",
            }}
          >
            <strong>Browser Network API:</strong>{" "}
            {netApi.effectiveType.toUpperCase()}
            {netApi.downlink !== null ? ` • ~${netApi.downlink} Mbps` : ""}
            {netApi.rtt !== null ? ` • RTT ${netApi.rtt} ms` : ""}
            {netApi.saveData ? " • Data Saver ON" : ""}
          </div>
        )}

        <input
          className="nt-input-light"
          style={{ marginTop: 10 }}
          placeholder="Cari Internet Rakyat, kota, atau provider..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <button
          type="button"
          className="nt-btn-fast"
          style={{ width: "100%", marginTop: 10 }}
          onClick={handleAutoSelect}
          disabled={autoPicking}
        >
          {autoPicking ? "Mencari Server Tercepat..." : "➤ Pilih Secara Otomatis"}
        </button>

        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          {filteredServers.map((srv) => {
            const isSelected = srv.id === selectedId;
            const measuredMs = pingMap[srv.id];
            return (
              <div
                key={srv.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  onSelectServer(srv);
                  onClose();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    onSelectServer(srv);
                    onClose();
                  }
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "12px 14px",
                  borderRadius: 14,
                  backgroundColor: isSelected ? "#fff1ee" : "#ffffff",
                  border: `1px solid ${isSelected ? "#ff6b57" : "#e6dfd5"}`,
                  cursor: "pointer",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: "0.92rem", color: "#1f1d1b" }}>
                    {srv.sponsor}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#5c5752" }}>
                    {srv.city}
                    {typeof measuredMs === "number" ? ` • ${measuredMs} ms` : ""}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                  <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#5c5752" }}>
                    {srv.distanceKm} km
                  </span>
                  <button
                    type="button"
                    className="nt-chip-soft"
                    onClick={(ev) => handleQuickPingOne(ev, srv)}
                    title="Cek Ping Server"
                  >
                    Ping
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
