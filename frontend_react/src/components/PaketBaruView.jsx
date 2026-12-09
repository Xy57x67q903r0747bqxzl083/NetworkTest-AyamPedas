import React from "react";
import MonitorPaketPanelBaru from "./MonitorPaketPanelBaru";

export default function PaketBaruView({ active, onSelect }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={onSelect}
          style={{
            padding: "7px 13px",
            borderRadius: 999,
            border: active ? "1.5px solid #ff6b57" : "1px solid #dfd7cc",
            background: active ? "#fff4f2" : "#ffffff",
            color: active ? "#ff6b57" : "#141210",
            fontWeight: 700,
            fontSize: "0.76rem",
            cursor: "pointer",
          }}
        >
          Paket Baru
        </button>
      </div>

      {active && <MonitorPaketPanelBaru />}
    </div>
  );
}
