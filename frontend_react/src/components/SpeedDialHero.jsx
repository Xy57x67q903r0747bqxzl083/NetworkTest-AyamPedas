import React from "react";
import { Gauge, Server, Wifi } from "lucide-react";

export default function SpeedDialHero({
  valueMbps = 0,
  stageLabel = "",
  running = false,
  serverName = "",
  networkTag = "Internet Rakyat",
  onOpenServerModal,
  onChangeNetworkTag,
}) {
  const num = Math.max(0, Number(valueMbps) || 0);
  const clamped = Math.min(200, num);
  const deg = -135 + (clamped / 200) * 270;
  const ticks = Array.from({ length: 37 }, (_, i) => -135 + i * 7.5);

  return (
    <div className="ir-hero-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <button
          type="button"
          className="ir-pill-btn"
          onClick={onOpenServerModal}
          disabled={running}
        >
          <Server size={14} />
          <span style={{ maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {serverName}
          </span>
        </button>

        <div className="ir-pill-btn">
          <Wifi size={14} />
          <select
            value={networkTag}
            onChange={(e) => onChangeNetworkTag(e.target.value)}
            disabled={running}
            aria-label="Jalur Layanan"
            style={{
              border: "none",
              background: "transparent",
              fontWeight: 700,
              fontSize: "0.78rem",
              color: "#1f1d1b",
              outline: "none",
            }}
          >
            <option value="Internet Rakyat">Internet Rakyat</option>
            <option value="WiFi / FWA">WiFi / FWA</option>
            <option value="LAN / Router">LAN / Router</option>
          </select>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "center", marginTop: 14 }}>
        <svg viewBox="0 0 240 190" style={{ width: 230, maxWidth: "100%", height: "auto" }}>
          {ticks.map((angle, idx) => {
            const rad = ((angle - 90) * Math.PI) / 180;
            const active = angle <= deg;
            const x1 = 120 + 78 * Math.cos(rad);
            const y1 = 112 + 78 * Math.sin(rad);
            const x2 = 120 + 90 * Math.cos(rad);
            const y2 = 112 + 90 * Math.sin(rad);
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={active ? "#ff6b57" : "rgba(255,250,245,0.28)"}
                strokeWidth={idx % 6 === 0 ? "3" : "2"}
                strokeLinecap="round"
              />
            );
          })}
          <text
            x="120"
            y="108"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="26"
            fontWeight="800"
          >
            {num.toFixed(1)}
          </text>
          <text
            x="120"
            y="128"
            textAnchor="middle"
            fill="rgba(255,250,245,0.8)"
            fontSize="12"
            fontWeight="600"
          >
            Mbps
          </text>
        </svg>
      </div>

      <div style={{ textAlign: "center", marginTop: 2 }}>
        <div style={{ fontWeight: 700, fontSize: "0.92rem", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Gauge size={16} />
          {running ? stageLabel || "Mengukur kecepatan..." : "Siap uji jaringan Internet Rakyat"}
        </div>
      </div>
    </div>
  );
}
