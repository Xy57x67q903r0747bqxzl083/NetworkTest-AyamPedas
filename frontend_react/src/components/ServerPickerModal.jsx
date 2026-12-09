import React, { useMemo, useState } from "react";
import { checkLatency } from "../services/latencyService";

export const SPEEDTEST_SERVER_NODES = [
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
    id: "xl-sby",
    sponsor: "PT XLSMART Telecom Sejahtera",
    city: "Surabaya",
    distanceKm: 216,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "isat-slo",
    sponsor: "PT. Indosat Tbk",
    city: "Surakarta",
    distanceKm: 4,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "atharva-slo",
    sponsor: "Atharva",
    city: "Surakarta",
    distanceKm: 5,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "wortel-slo",
    sponsor: "Wortel",
    city: "Surakarta",
    distanceKm: 5,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "citranet-slo",
    sponsor: "CitraNet",
    city: "Surakarta",
    distanceKm: 5,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "gmedia-slo",
    sponsor: "GMEDIA",
    city: "Surakarta",
    distanceKm: 5,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "tsel-slo",
    sponsor: "Telkomsel",
    city: "Surakarta",
    distanceKm: 5,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "sukma-slo",
    sponsor: "PT Sukma Sejati Media",
    city: "Surakarta",
    distanceKm: 5,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "telkom-slo",
    sponsor: "PT. Telekomunikasi Indonesia",
    city: "Surakarta",
    distanceKm: 5,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "jla-slo",
    sponsor: "PT JARINGAN LINTAS ARTHA",
    city: "Surakarta",
    distanceKm: 5,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "kitanet-solo",
    sponsor: "KitaNet",
    city: "Solo",
    distanceKm: 6,
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "mamura-id",
    sponsor: "Mamura",
    city: "Indonesia",
    distanceKm: 12,
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
];

export default function ServerPickerModal({
  open,
  selectedId,
  onClose,
  onSelectServer,
}) {
  const [query, setQuery] = useState("");
  const [pingMap, setPingMap] = useState({});
  const [autoPicking, setAutoPicking] = useState(false);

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

        <input
          className="nt-input-light"
          style={{ marginTop: 10 }}
          placeholder="Cari provider atau kota (misal: XL, Indosat, Surakarta)..."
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
