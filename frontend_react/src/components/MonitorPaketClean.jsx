import React, { useEffect, useRef, useState } from "react";
import { Play, Square, BookmarkPlus, RotateCcw, ExternalLink, X, Trash2 } from "lucide-react";
import { checkNetworkReachable } from "../utils/networkCheck";

const MONITOR_SCRIPTS = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py", target: "8.8.8.8" },
  { id: "gateway_monitor.py", label: "gateway_monitor.py", target: "192.168.1.1" },
  { id: "dns_monitor.py", label: "dns_monitor.py", target: "1.1.1.1" },
];

export default function MonitorPaketClean({ onSaveResult }) {
  const timerRef = useRef(null);
  const busyTickRef = useRef(false);
  const rttListRef = useRef([]);

  const [scriptId, setScriptId] = useState(MONITOR_SCRIPTS[0].id);
  const [running, setRunning] = useState(false);
  const [totalPackets, setTotalPackets] = useState(0);
  const [activePackets, setActivePackets] = useState(0);
  const [lostPackets, setLostPackets] = useState(0);
  const [logs, setLogs] = useState([]);
  const [saved, setSaved] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);

  const lossRate =
    totalPackets > 0 ? ((lostPackets / totalPackets) * 100).toFixed(1) : "0.0";

  const canSave = totalPackets > 0 || logs.length > 0;

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    busyTickRef.current = false;
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  const nowClock = () =>
    new Date()
      .toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
      .replace(/\./g, ".");

  const startMonitor = async () => {
    if (running) return;
    clearTimer();
    rttListRef.current = [];

    const activeScript =
      MONITOR_SCRIPTS.find((s) => s.id === scriptId) || MONITOR_SCRIPTS[0];

    const online = await checkNetworkReachable(2000);
    if (!online) {
      setRunning(false);
      setLogs((prev) => [
        `[${nowClock()}] ${activeScript.label} OFFLINE — Koneksi terputus / Wi-Fi mati`,
        ...prev,
      ]);
      return;
    }

    setSaved(false);
    setRunning(true);
    setTotalPackets(0);
    setActivePackets(0);
    setLostPackets(0);
    setLogs([]);

    let seq = 0;
    let total = 0;
    let ok = 0;
    let lost = 0;

    timerRef.current = setInterval(async () => {
      if (busyTickRef.current) return;
      busyTickRef.current = true;

      const t0 = performance.now();
      const reachable = await checkNetworkReachable(2000);
      const elapsedMs = Math.max(15, Math.round(performance.now() - t0));

      busyTickRef.current = false;
      if (!timerRef.current) return;

      seq += 1;
      total += 1;

      if (!reachable) {
        lost += 1;
        const currentLoss = ((lost / total) * 100).toFixed(1);
        setTotalPackets(total);
        setLostPackets(lost);
        setLogs((prev) => [
          `[${nowClock()}] ${activeScript.label} #${seq} OFFLINE / LOSS (Loss ${currentLoss}%)`,
          ...prev,
        ]);
        clearTimer();
        setRunning(false);
        return;
      }

      ok += 1;
      rttListRef.current.push(elapsedMs);
      const currentLoss = ((lost / total) * 100).toFixed(1);
      const line = `[${nowClock()}] ${activeScript.label} #${seq} ${elapsedMs}ms (Loss ${currentLoss}%)`;

      setTotalPackets(total);
      setActivePackets(ok);
      setLogs((prev) => [line, ...prev]);
    }, 800);
  };

  const stopMonitor = () => {
    clearTimer();
    setRunning(false);
  };

  const resetMonitor = () => {
    clearTimer();
    rttListRef.current = [];
    setRunning(false);
    setTotalPackets(0);
    setActivePackets(0);
    setLostPackets(0);
    setLogs([]);
    setSaved(false);
  };

  const handleSaveClick = () => {
    if (!canSave || typeof onSaveResult !== "function") return;
    const now = new Date();
    const pctNum = Number(lossRate);
    const verdict = pctNum === 0 ? "Stabil" : pctNum <= 10 ? "Cukup" : "Loss Tinggi";
    const rtts = rttListRef.current;
    const avgMs =
      rtts.length > 0 ? Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length) : 0;
    const minMs = rtts.length > 0 ? Math.min(...rtts) : 0;
    const maxMs = rtts.length > 0 ? Math.max(...rtts) : 0;

    setSaved(true);
    onSaveResult({
      id: `pkt-${Date.now()}`,
      type: "monitor",
      script: scriptId,
      total: totalPackets,
      totalPackets,
      ok: activePackets,
      activePackets,
      loss: lostPackets,
      lostPackets,
      lossPct: pctNum,
      lossText: `${lossRate}%`,
      avgMs,
      minMs,
      maxMs,
      verdict,
      status: verdict,
      logs: [...logs],
      checkedAt: nowClock(),
      checkedDate: now.toLocaleDateString("id-ID"),
      checkedDateIso: now.toISOString().slice(0, 10),
      createdAt: now.toISOString(),
    });
  };

  return (
    <>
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

            <button
              type="button"
              onClick={() => setLogModalOpen(true)}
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
                cursor: "pointer",
              }}
            >
              <ExternalLink size={12} />
              Buka ({logs.length})
            </button>
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <select
            value={scriptId}
            disabled={running}
            onChange={(e) => setScriptId(e.target.value)}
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
            <div
              style={{
                fontSize: "1.1rem",
                fontWeight: 800,
                color: lostPackets > 0 ? "#b91c1c" : "#141210",
              }}
            >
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
            <div
              style={{
                fontSize: "1.1rem",
                fontWeight: 800,
                color: lostPackets > 0 ? "#b91c1c" : "#141210",
              }}
            >
              {lossRate}%
            </div>
          </div>
        </div>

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
            data-testid="simpan-hasil-monitor"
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
            logs.map((entry, idx) => {
              const isLoss = entry.includes("LOSS") || entry.includes("OFFLINE");
              return (
                <div
                  key={idx}
                  style={{
                    color: isLoss ? "#b91c1c" : undefined,
                    fontWeight: isLoss ? 700 : 400,
                  }}
                >
                  {entry}
                </div>
              );
            })
          )}
        </div>
      </div>

      {logModalOpen && (
        <div
          onClick={() => setLogModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 999,
            background: "rgba(0, 0, 0, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 460,
              maxHeight: "80vh",
              background: "#fffaf5",
              color: "#141210",
              borderRadius: 20,
              padding: 16,
              border: "1px solid #e6dfd5",
              display: "flex",
              flexDirection: "column",
              gap: 12,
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
              <strong style={{ fontSize: "0.95rem" }}>
                Semua Log Monitor ({logs.length})
              </strong>
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "6px 10px",
                  borderRadius: 999,
                  border: "1px solid #dfd7cc",
                  background: "#ffffff",
                  color: "#141210",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <X size={14} />
                Tutup
              </button>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: 12,
                borderRadius: 12,
                border: "1px solid #ece5dc",
                background: "#fcfaf7",
                fontSize: "0.74rem",
                lineHeight: 1.55,
                fontFamily: "monospace",
              }}
            >
              {logs.length === 0 ? (
                <div style={{ textAlign: "center", color: "#57524c" }}>Belum ada log.</div>
              ) : (
                logs.map((entry, idx) => {
                  const isLoss = entry.includes("LOSS") || entry.includes("OFFLINE");
                  return (
                    <div
                      key={idx}
                      style={{
                        color: isLoss ? "#b91c1c" : undefined,
                        fontWeight: isLoss ? 700 : 400,
                      }}
                    >
                      {entry}
                    </div>
                  );
                })
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                onClick={() => setLogs([])}
                disabled={logs.length === 0}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 12px",
                  borderRadius: 10,
                  border: "1px solid #dfd7cc",
                  background: "#ffffff",
                  color: logs.length === 0 ? "#9c948a" : "#b91c1c",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: logs.length === 0 ? "not-allowed" : "pointer",
                }}
              >
                <Trash2 size={14} />
                Bersihkan Log
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
