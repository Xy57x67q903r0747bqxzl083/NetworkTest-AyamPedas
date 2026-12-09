import React, { useEffect, useRef, useState } from "react";
import { Play, BookmarkPlus, RotateCcw, ExternalLink } from "lucide-react";

const MONITOR_SCRIPTS = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py", targetHost: "8.8.8.8 & 1.1.1.1" },
  { id: "ping_gateway.py", label: "ping_gateway.py", targetHost: "192.168.1.1" },
  { id: "dns_loss_check.py", label: "dns_loss_check.py", targetHost: "1.1.1.1" },
];

export default function PacketMonitorPage({ onSaveResult }) {
  const intervalRef = useRef(null);

  const [selectedScript, setSelectedScript] = useState(MONITOR_SCRIPTS[0].id);
  const [isRunning, setIsRunning] = useState(false);
  const [totalPackets, setTotalPackets] = useState(0);
  const [sentPackets, setSentPackets] = useState(0);
  const [lostPackets, setLostPackets] = useState(0);
  const [logs, setLogs] = useState([]);
  const [savedNotice, setSavedNotice] = useState(false);

  const lossPct =
    totalPackets > 0 ? ((lostPackets / totalPackets) * 100).toFixed(1) : "0.0";

  const hasResult = totalPackets > 0 || logs.length > 0;

  const stopTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopTimer();
  }, []);

  const handleStartMonitor = () => {
    if (isRunning) return;
    stopTimer();

    const scriptObj =
      MONITOR_SCRIPTS.find((s) => s.id === selectedScript) || MONITOR_SCRIPTS[0];

    setSavedNotice(false);
    setIsRunning(true);
    setTotalPackets(0);
    setSentPackets(0);
    setLostPackets(0);
    setLogs([
      `[${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}] Menjalankan ${scriptObj.label} (${scriptObj.targetHost})...`,
    ]);

    let step = 0;
    const maxSteps = 10;
    let total = 0;
    let sent = 0;
    let lost = 0;

    intervalRef.current = setInterval(() => {
      step += 1;
      total += 1;

      const isLoss = step % 5 === 0;
      if (isLoss) {
        lost += 1;
      } else {
        sent += 1;
      }

      const rtt = isLoss ? "timeout" : `${(18 + ((step * 7) % 24))}ms`;
      const timeStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      const line = isLoss
        ? `[${timeStr}] Paket #${step} ke ${scriptObj.targetHost}: Request timed out (loss)`
        : `[${timeStr}] Paket #${step} dari ${scriptObj.targetHost}: icmp_seq=${step} time=${rtt}`;

      setTotalPackets(total);
      setSentPackets(sent);
      setLostPackets(lost);
      setLogs((prev) => [...prev, line]);

      if (step >= maxSteps) {
        stopTimer();
        setIsRunning(false);
        setLogs((prev) => [
          ...prev,
          `[${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}] Selesai: ${sent}/${total} paket diterima, ${lost} hilang (${((lost / total) * 100).toFixed(1)}% loss).`,
        ]);
      }
    }, 550);
  };

  const handleResetMonitor = () => {
    stopTimer();
    setIsRunning(false);
    setTotalPackets(0);
    setSentPackets(0);
    setLostPackets(0);
    setLogs([]);
    setSavedNotice(false);
  };

  const handleSaveResult = () => {
    if (!hasResult || isRunning) return;
    setSavedNotice(true);

    const now = new Date();
    const verdict = Number(lossPct) === 0 ? "Stabil" : Number(lossPct) <= 10 ? "Cukup" : "Loss Tinggi";

    if (typeof onSaveResult === "function") {
      onSaveResult({
        type: "monitor",
        script: selectedScript,
        totalPackets,
        sentPackets,
        lostPackets,
        lossPct: Number(lossPct),
        lossText: `${lossPct}%`,
        verdict,
        status: verdict,
        logs,
        createdAt: now.toISOString(),
      });
    }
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
        {/* Header */}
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
              onClick={handleResetMonitor}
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

        {/* Dropdown Skrip */}
        <div style={{ marginBottom: 12 }}>
          <select
            value={selectedScript}
            disabled={isRunning}
            onChange={(e) => setSelectedScript(e.target.value)}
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
            {MONITOR_SCRIPTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* Grid 4 Metrik */}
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
              {sentPackets}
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
              {lossPct}%
            </div>
          </div>
        </div>

        {/* Tombol Mulai Monitor & Simpan */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            className="ir-primary-btn"
            style={{
              width: "100%",
              justifyContent: "center",
              padding: "12px 16px",
              background: "#ff6b57",
              color: "#ffffff",
              border: "none",
              borderRadius: 12,
              fontWeight: 700,
              fontSize: "0.88rem",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              cursor: isRunning ? "not-allowed" : "pointer",
              opacity: isRunning ? 0.7 : 1,
            }}
            onClick={handleStartMonitor}
            disabled={isRunning}
          >
            <Play size={15} />
            {isRunning ? "Sedang Memonitor..." : "Mulai Monitor"}
          </button>

          <button
            type="button"
            onClick={handleSaveResult}
            disabled={!hasResult || isRunning}
            style={{
              width: "100%",
              padding: "11px 16px",
              borderRadius: 12,
              border: "1px solid #dfd7cc",
              background: hasResult && !isRunning ? "#ffffff" : "#f5f0e8",
              color: hasResult && !isRunning ? "#141210" : "#8a8278",
              fontWeight: 700,
              fontSize: "0.84rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: hasResult && !isRunning ? "pointer" : "not-allowed",
            }}
          >
            <BookmarkPlus size={15} />
            {savedNotice ? "Tersimpan ke History" : "Simpan Hasil Monitor"}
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
            logs.map((entry, idx) => <div key={idx}>{entry}</div>)
          )}
        </div>
      </div>
    </div>
  );
}
