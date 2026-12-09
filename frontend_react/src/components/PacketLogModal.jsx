import React, { useState } from "react";
import { Check, Copy, Trash2, X } from "lucide-react";

export default function PacketLogModal({ open, onClose, logs = [], onClear }) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    if (!logs.length) return;
    try {
      await navigator.clipboard.writeText(logs.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="nt-sheet-backdrop" onClick={onClose}>
      <div
        className="nt-sheet"
        style={{ maxHeight: "85vh", display: "flex", flexDirection: "column" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nt-panel-head">
          <h2 className="nt-panel-title">Log Berjalan ({logs.length})</h2>
          <button type="button" className="ir-pill-btn" onClick={onClose}>
            <X size={14} /> Tutup
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button type="button" className="ir-pill-btn" onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Tersalin" : "Salin Semua"}
          </button>
          <button type="button" className="ir-pill-btn" onClick={onClear}>
            <Trash2 size={14} /> Bersihkan
          </button>
        </div>

        <div
          className="nt-log-box"
          style={{ flex: 1, maxHeight: "60vh", overflowY: "auto", marginTop: 10 }}
        >
          {logs.length === 0 ? (
            <div>Belum ada log paket yang berjalan.</div>
          ) : (
            logs.map((line, idx) => <div key={idx}>{line}</div>)
          )}
        </div>
      </div>
    </div>
  );
}
