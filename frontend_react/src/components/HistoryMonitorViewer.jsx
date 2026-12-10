import React, { useState } from "react";
import { Activity, Eye, X, Terminal } from "lucide-react";

function normalizeMonitorItem(item = {}) {
  const total = Number(item.total ?? item.totalPackets ?? 0);
  const ok = Number(item.ok ?? item.sentPackets ?? 0);
  const loss = Number(item.loss ?? item.lostPackets ?? 0);
  const rawPct = item.lossPct ?? item.lossRate ?? (total > 0 ? (loss / total) * 100 : 0);
  const lossPctNum = Number(String(rawPct).replace("%", "")) || 0;
  const lossPctText = `${lossPctNum.toFixed(1)}%`;

  const logs = Array.isArray(item.logs)
    ? item.logs
    : Array.isArray(item.lines)
      ? item.lines
      : [];

  return {
    id: item.id || `pkt-${Date.now()}`,
    script: item.script || item.scriptLabel || "run_all_monitor.py",
    networkTag: item.networkTag || "Internet Rakyat",
    checkedDate: item.checkedDate || "",
    checkedAt: item.checkedAt || item.startedAt || "-",
    startedAt: item.startedAt || item.checkedAt || "-",
    total,
    ok,
    loss,
    lossPctNum,
    lossPctText,
    avgMs: item.avgMs ?? null,
    minMs: item.minMs ?? null,
    maxMs: item.maxMs ?? null,
    verdict: item.verdict || item.status || (loss > 0 ? "Ada Loss" : "Stabil"),
    lastDetail: item.lastDetail || logs[0] || `Total ${total} paket • Loss ${lossPctText}`,
    logs,
    raw: item,
  };
}

export function MonitorDetailModal({ item, onClose }) {
  if (!item) return null;
  const d = normalizeMonitorItem(item);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 13, 11, 0.58)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 14,
        zIndex: 9999,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 460,
          maxHeight: "86vh",
          overflowY: "auto",
          background: "#fffaf5",
          color: "#141210",
          borderRadius: 22,
          padding: 16,
          border: "1px solid #e6dfd5",
          boxShadow: "0 18px 40px rgba(0,0,0,0.25)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            marginBottom: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Activity size={18} color="#ff6b57" />
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
              Detail Monitor Paket
            </h3>
          </div>

          <button
            type="button"
            className="ir-pill-btn"
            onClick={onClose}
            style={{ padding: "5px 10px", fontSize: "0.75rem" }}
          >
            <X size={14} /> Tutup
          </button>
        </div>

        <div style={{ fontSize: "0.8rem", color: "#57524c", marginBottom: 10 }}>
          Script: <strong style={{ color: "#141210" }}>{d.script}</strong> •{" "}
          <span style={{ color: "#ff6b57", fontWeight: 700 }}>{d.verdict}</span>
        </div>

        <div style={{ fontSize: "0.78rem", color: "#57524c", marginBottom: 12 }}>
          Waktu: <strong style={{ color: "#141210" }}>{d.checkedDate ? `${d.checkedDate} • ` : ""}{d.checkedAt}</strong> • {d.networkTag}
        </div>

        <div className="nt-stats-grid">
          <div className="nt-stat-box">
            <div className="nt-stat-label">Total Paket</div>
            <div className="nt-stat-num">{d.total}</div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Paket Berjalan</div>
            <div className="nt-stat-num">{d.ok}</div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Paket Hilang</div>
            <div className="nt-stat-num" style={{ color: d.loss > 0 ? "#b91c1c" : undefined }}>
              {d.loss}
            </div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Persentase Loss</div>
            <div className="nt-stat-num" style={{ color: d.loss > 0 ? "#b91c1c" : undefined }}>
              {d.lossPctText}
            </div>
          </div>
        </div>

        {(d.avgMs !== null || d.minMs !== null || d.maxMs !== null) && (
          <div
            style={{
              marginTop: 10,
              padding: "8px 12px",
              borderRadius: 12,
              background: "#f4ede4",
              fontSize: "0.78rem",
              color: "#3d3833",
              display: "flex",
              justifyContent: "space-between",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span>Rata-rata: <strong>{d.avgMs ?? "-"} ms</strong></span>
            <span>Min: <strong>{d.minMs ?? "-"} ms</strong></span>
            <span>Max: <strong>{d.maxMs ?? "-"} ms</strong></span>
          </div>
        )}

        <div style={{ marginTop: 12 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: "0.8rem",
              fontWeight: 700,
              marginBottom: 6,
            }}
          >
            <Terminal size={14} color="#ff6b57" /> Log Paket ({d.logs.length})
          </div>

          <div
            className="nt-log-box"
            style={{
              maxHeight: 200,
              overflowY: "auto",
              fontSize: "0.74rem",
              padding: 10,
            }}
          >
            {d.logs.length === 0 ? (
              <div style={{ color: "#6e675f", textAlign: "center", padding: "24px 0" }}>
                {d.lastDetail}
              </div>
            ) : (
              d.logs.map((line, idx) => (
                <div key={`${idx}-${String(line).slice(0, 14)}`} style={{ marginBottom: 3 }}>
                  {line}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HistoryMonitorViewer({ items = [], onSelectItem }) {
  const [selected, setSelected] = useState(null);

  const openDetail = (rawItem) => {
    if (typeof onSelectItem === "function") {
      onSelectItem(rawItem);
    }
    setSelected(rawItem);
  };

  if (!Array.isArray(items) || items.length === 0) {
    return (
      <div
        style={{
          padding: 18,
          textAlign: "center",
          color: "#6e675f",
          fontSize: "0.85rem",
        }}
      >
        Belum ada hasil Monitor Paket tersimpan.
      </div>
    );
  }

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {items.map((raw, index) => {
          const d = normalizeMonitorItem(raw);
          return (
            <div
              key={`${d.id}-${index}`}
              role="button"
              tabIndex={0}
              onClick={() => openDetail(raw)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openDetail(raw);
                }
              }}
              style={{
                cursor: "pointer",
                padding: 12,
                borderRadius: 16,
                background: "#fffaf5",
                border: "1px solid #e6dfd5",
                color: "#141210",
                transition: "transform 0.12s ease, border-color 0.12s ease",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <strong style={{ fontSize: "0.88rem" }}>
                  Monitor Paket • {d.script}
                </strong>

                <button
                  type="button"
                  className="ir-pill-btn"
                  style={{ padding: "4px 10px", fontSize: "0.72rem" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    openDetail(raw);
                  }}
                >
                  <Eye size={13} /> Detail
                </button>
              </div>

              <div
                style={{
                  fontSize: "0.75rem",
                  color: "#ff6b57",
                  fontWeight: 700,
                  marginTop: 3,
                }}
              >
                {d.checkedDate ? `${d.checkedDate} • ` : ""}
                {d.checkedAt} • {d.verdict}
              </div>

              <div style={{ fontSize: "0.78rem", color: "#57524c", marginTop: 3 }}>
                Total: <strong>{d.total}</strong> • Berjalan: <strong>{d.ok}</strong> • Hilang:{" "}
                <strong>{d.loss}</strong> • Loss: <strong>{d.lossPctText}</strong>
              </div>

              <div style={{ fontSize: "0.75rem", color: "#1f1d1b", marginTop: 2 }}>
                {d.lastDetail} • <u>Klik untuk lihat detail</u>
              </div>
            </div>
          );
        })}
      </div>

      <MonitorDetailModal item={selected} onClose={() => setSelected(null)} />
    </>
  );
}
