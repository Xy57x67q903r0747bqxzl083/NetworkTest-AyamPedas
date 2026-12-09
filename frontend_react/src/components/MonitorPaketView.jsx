import React, { useEffect, useRef, useState } from "react";
import { Play, Square, BookmarkPlus, RotateCcw, ExternalLink } from "lucide-react";

const MONITOR_PROFILES = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py", host: "8.8.8.8" },
  { id: "gateway_check.py", label: "gateway_check.py", host: "192.168.1.1" },
  { id: "dns_probe.py", label: "dns_probe.py", host: "1.1.1.1" },
];

export default function MonitorPaketView({ onSaveResult }) {
  const timerRef = useRef(null);

  const [profileId, setProfileId] = useState(MONITOR_PROFILES[0].id);
  const [running, setRunning] = useState(false);
  const [totalPackets, setTotalPackets] = useState(0);
  const [activePackets, setActivePackets] = useState(0);
  const [lostPackets, setLostPackets] = useState(0);
  const [logs, setLogs] = useState([]);
  const [saved, setSaved] = useState(false);

  const lossPercent =
    totalPackets > 0 ? ((lostPackets / totalPackets) * 100).toFixed(1) : "0.0";

  const canSave = !running && (totalPackets > 0 || logs.length > 0);

  const clearLoop = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearLoop();
  }, []);

  const formatTime = () =>
    new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).replace(/\./g, ".");

  const startMonitor = () => {
    if (running) return;
    clearLoop();

    const activeProfile =
      MONITOR_PROFILES.find((p) => p.id === profileId) || MONITOR_PROFILES[0];

    setSaved(false);
    setRunning(true);
    setTotalPackets(0);
    setActivePackets(0);
    setLostPackets(0);
    setLogs([]);

    let seq = 0;
    const maxSeq = 15;
    let total = 0;
    let ok = 0;
    let loss = 0;

    timerRef.current = setInterval(() => {
      seq += 1;
      total += 1;

      const isLoss = seq % 7 === 0;
      if (isLoss) {
        loss += 1;
      } else {
        ok += 1;
      }

      const currentLossPct = ((loss / total) * 100).toFixed(1);
      const rtt = 45 + ((seq * 11) % 30);
      const line = isLoss
        ? `[${formatTime()}] ${activeProfile.label} #${seq} timeout (Loss ${currentLossPct}%)`
        : `[${formatTime()}] ${activeProfile.label} #${seq} ${rtt}ms (Loss ${currentLossPct}%)`;

      setTotalPackets(total);
      setActivePackets(ok);
      setLostPackets(loss);
      setLogs((prev) => [...prev, line]);

      // Berhenti otomatis setelah maxSeq tanpa langsung kirim ke History
      if (seq >= maxSeq) {
        clearLoop();
        setRunning(false);
      }
    }, 450);
  };

  const stopMonitor = () => {
    clearLoop();
    setRunning(false);
  };

  const resetMonitor = () => {
    clearLoop();
    setRunning(false);
    setTotalPackets(0);
    setActivePackets(0);
    setLostPackets(0);
    setLogs([]);
    setSaved(false);
  };

  // Hanya dipanggil saat tombol Simpan Hasil diklik user
  const handleSaveClick = () => {
    if (!canSave || typeof onSaveResult !== "function") return;

    const pctNum = Number(lossPercent);
    const verdict = pctNum === 0 ? "Stabil" : pctNum <= 10 ? "Cukup" : "Loss Tinggi";

    setSaved(true);
    onSaveResult({
      type: "monitor",
      script: profileId,
      profile: profileId,
      totalPackets,
      activePackets,
      sentPackets: activePackets,
      lostPackets,
      lossPct: pctNum,
      lossPercent: `${lossPercent}%`,
      verdict,
      status: verdict,
      logs,
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div
        className="ir-card"
        style={{
          padding: 16,
          background: "#fffaf5",
          color: "#141210",
          borderRadius: 24,
          border: "1px solid #e6dfd5",
        }}
      >
        {/* Judul & Badge */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: "1.02rem", color: "#141210" }}>
            Monitor Paket
          </div>

          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              onClick={resetMonitor}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 10px",
                borderRadius: 999,
                border: "1px solid #dfd7cc",
                background: "#ffffff",
                color: "#141210",
                fontSize: "0.74rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <RotateCcw size={13} />
              Ulang
            </button>

            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "6px 11px",
                borderRadius: 999,
                border: "1px solid #dfd7cc",
                background: "#ffffff",
                color: "#141210",
                fontSize: "0.74rem",
                fontWeight: 700,
              }}
            >
              <ExternalLink size={12} />
              Buka ({logs.length})
            </span>
          </div>
        </div>

        {/* Pilihan Skrip */}
        <div style={{ marginBottom: 12 }}>
          <select
            value={profileId}
            disabled={running}
            onChange={(e) => setProfileId(e.target.value)}
            style={{
              width: "100%",
              padding: "11px 12px",
              borderRadius: 12,
              border: "1px solid #dfd7cc",
              background: "#ffffff",
              color: "#141210",
              fontSize: "0.86rem",
              fontWeight: 600,
            }}
          >
            {MONITOR_PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {/* 4 Kotak Metrik */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              padding: "14px 10px",
              borderRadius: 14,
              border: "1px solid #ece5dc",
              background: "#ffffff",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "0.74rem", color: "#57524c", marginBottom: 6 }}>
              Total Paket
            </div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#141210" }}>
              {totalPackets}
            </div>
          </div>

          <div
            style={{
              padding: "14px 10px",
              borderRadius: 14,
              border: "1px solid #ece5dc",
              background: "#ffffff",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "0.74rem", color: "#57524c", marginBottom: 6 }}>
              Paket Berjalan
            </div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#141210" }}>
              {activePackets}
            </div>
          </div>

          <div
            style={{
              padding: "14px 10px",
              borderRadius: 14,
              border: "1px solid #ece5dc",
              background: "#ffffff",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "0.74rem", color: "#57524c", marginBottom: 6 }}>
              Paket Hilang
            </div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#141210" }}>
              {lostPackets}
            </div>
          </div>

          <div
            style={{
              padding: "14px 10px",
              borderRadius: 14,
              border: "1px solid #ece5dc",
              background: "#ffffff",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "0.74rem", color: "#57524c", marginBottom: 6 }}>
              Persentase Loss
            </div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#141210" }}>
              {lossPercent}%
            </div>
          </div>
        </div>

        {/* Tombol Mulai/Hentikan & Simpan Hasil */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            onClick={running ? stopMonitor : startMonitor}
            style={{
              width: "100%",
              padding: "12px 16px",
              borderRadius: 12,
              border: "none",
              background: "#ff6b57",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: "0.88rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: "pointer",
            }}
          >
            {running ? <Square size={15} /> : <Play size={15} />}
            {running ? "Hentikan Monitor" : "Mulai Monitor"}
          </button>

          <button
            type="button"
            onClick={handleSaveClick}
            disabled={!canSave}
            style={{
              width: "100%",
              padding: "11px 16px",
              borderRadius: 12,
              border: "1px solid #dfd7cc",
              background: canSave ? "#ffffff" : "#f5f0e8",
              color: canSave ? "#141210" : "#8a8278",
              fontWeight: 700,
              fontSize: "0.85rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: canSave ? "pointer" : "not-allowed",
            }}
          >
            <BookmarkPlus size={15} />
            {saved ? "Tersimpan ke History" : "Simpan Hasil"}
          </button>
        </div>

        {/* Area Log */}
        <div
          style={{
            padding: logs.length > 0 ? 12 : "14px 12px",
            borderRadius: 14,
            border: "1px solid #ece5dc",
            background: "#fcfaf7",
            color: logs.length > 0 ? "#141210" : "#57524c",
            fontSize: "0.75rem",
            lineHeight: 1.5,
            textAlign: logs.length > 0 ? "left" : "center",
            maxHeight: 180,
            overflowY: "auto",
            fontFamily: logs.length > 0 ? "monospace" : "inherit",
          }}
        >
          {logs.length === 0 ? (
            "Belum ada log."
          ) : (
            [...logs].reverse().map((entry, idx) => <div key={idx}>{entry}</div>)
          )}
        </div>
      </div>
    </div>
  );
}
