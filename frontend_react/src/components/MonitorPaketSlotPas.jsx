import React, { useEffect, useRef, useState } from "react";
import { Play, Square, RotateCcw, BookmarkPlus, Activity } from "lucide-react";

const STORAGE_KEY = "ir_monitor_paket_live_v2";

const MONITOR_SCRIPTS = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py", host: "8.8.8.8 & 1.1.1.1", intervalMs: 1000 },
  { id: "ping_gateway.py", label: "ping_gateway.py", host: "192.168.1.1", intervalMs: 1200 },
  { id: "dns_loss_check.py", label: "dns_loss_check.py", host: "1.1.1.1", intervalMs: 1400 },
];

function formatClock() {
  return new Date().toLocaleTimeString("id-ID", { hour12: false });
}

function formatDateParts() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return {
    checkedDateIso: `${yyyy}-${mm}-${dd}`,
    checkedDate: `${dd}/${mm}/${yyyy}`,
    checkedAt: formatClock(),
  };
}

function readPersisted() {
  try {
    if (typeof window !== "undefined" && window.__IR_MONITOR_LIVE_V2__) {
      return window.__IR_MONITOR_LIVE_V2__;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writePersisted(payload) {
  try {
    if (typeof window !== "undefined") {
      window.__IR_MONITOR_LIVE_V2__ = payload;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

export default function MonitorPaketSlotPas({ onSaveResult, onSaveHistory }) {
  const initial = readPersisted();
  const intervalRef = useRef(null);
  const sessionTokenRef = useRef(null);
  const startedAtRef = useRef(initial?.startedAt || null);
  const rttListRef = useRef(Array.isArray(initial?.rttList) ? [...initial.rttList] : []);

  const [selectedScript, setSelectedScript] = useState(
    MONITOR_SCRIPTS.some((item) => item.id === initial?.selectedScript)
      ? initial.selectedScript
      : MONITOR_SCRIPTS[0].id
  );
  const [isRunning, setIsRunning] = useState(false);
  const [totalPackets, setTotalPackets] = useState(Number(initial?.totalPackets || 0));
  const [sentPackets, setSentPackets] = useState(Number(initial?.sentPackets || 0));
  const [lostPackets, setLostPackets] = useState(Number(initial?.lostPackets || 0));
  const [logs, setLogs] = useState(Array.isArray(initial?.logs) ? initial.logs : []);
  const [savedDone, setSavedDone] = useState(Boolean(initial?.savedDone));

  const hasProgress = totalPackets > 0 || logs.length > 0;
  const lossPctNum = totalPackets > 0 ? (lostPackets / totalPackets) * 100 : 0;
  const lossPctText = lossPctNum.toFixed(1);

  useEffect(() => {
    writePersisted({
      selectedScript,
      totalPackets,
      sentPackets,
      lostPackets,
      logs,
      savedDone,
      startedAt: startedAtRef.current,
      rttList: rttListRef.current,
    });
  }, [selectedScript, totalPackets, sentPackets, lostPackets, logs, savedDone]);

  const clearActiveTimer = () => {
    sessionTokenRef.current = null;
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const handleStop = () => {
    clearActiveTimer();
    setIsRunning(false);
    const ts = formatClock();
    setLogs((prev) => {
      if (prev.length === 0) return prev;
      const stopLine = `[${ts}] Monitor dihentikan sementara (Total: ${totalPackets}, Loss: ${lossPctText}%).`;
      if (prev[0] === stopLine) return prev;
      return [stopLine, ...prev].slice(0, 150);
    });
  };

  useEffect(() => {
    return () => {
      clearActiveTimer();
    };
  }, []);

  const handleStartOrResume = () => {
    if (isRunning) return;
    clearActiveTimer();

    const token = `mon-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    sessionTokenRef.current = token;

    const scriptCfg =
      MONITOR_SCRIPTS.find((item) => item.id === selectedScript) || MONITOR_SCRIPTS[0];
    const nowTime = formatClock();

    if (!startedAtRef.current) {
      startedAtRef.current = nowTime;
    }

    let seq = totalPackets;
    let okCount = sentPackets;
    let lossCount = lostPackets;

    setSavedDone(false);
    setIsRunning(true);
    setLogs((prev) => {
      const startMsg =
        seq > 0
          ? `[${nowTime}] Melanjutkan ${scriptCfg.id} dari paket #${seq}...`
          : `[${nowTime}] Memulai ${scriptCfg.id} (${scriptCfg.host})...`;
      return [startMsg, ...prev].slice(0, 150);
    });

    intervalRef.current = setInterval(async () => {
      if (sessionTokenRef.current !== token) return;

      const controller = new AbortController();
      const abortTimer = setTimeout(() => controller.abort(), 2200);
      const tStart = performance.now();
      let reachable = true;

      try {
        await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });
      } catch {
        reachable = false;
      } finally {
        clearTimeout(abortTimer);
      }

      if (sessionTokenRef.current !== token) return;

      const rttMs = Math.max(1, Math.round(performance.now() - tStart));
      seq += 1;
      if (reachable) {
        okCount += 1;
        rttListRef.current.push(rttMs);
      } else {
        lossCount += 1;
      }

      const currentLossPct = seq > 0 ? ((lossCount / seq) * 100).toFixed(1) : "0.0";
      const tickClock = formatClock();
      const entry = `[${tickClock}] ${scriptCfg.id} #${seq} ${
        reachable ? `${rttMs}ms` : "LOSS/TIMEOUT"
      } (Loss ${currentLossPct}%)`;

      setTotalPackets(seq);
      setSentPackets(okCount);
      setLostPackets(lossCount);
      setLogs((prev) => [entry, ...prev].slice(0, 150));
    }, scriptCfg.intervalMs);
  };

  const handleReset = () => {
    clearActiveTimer();
    setIsRunning(false);
    startedAtRef.current = null;
    rttListRef.current = [];
    setTotalPackets(0);
    setSentPackets(0);
    setLostPackets(0);
    setLogs([]);
    setSavedDone(false);
    writePersisted({
      selectedScript,
      totalPackets: 0,
      sentPackets: 0,
      lostPackets: 0,
      logs: [],
      savedDone: false,
      startedAt: null,
      rttList: [],
    });
  };

  const handleSave = () => {
    if (!hasProgress || isRunning || savedDone) return;

    const dt = formatDateParts();
    const rtts = rttListRef.current;
    const avgRtt =
      rtts.length > 0
        ? Math.round(rtts.reduce((sum, n) => sum + n, 0) / rtts.length)
        : null;
    const minRtt = rtts.length > 0 ? Math.min(...rtts) : null;
    const maxRtt = rtts.length > 0 ? Math.max(...rtts) : null;

    const statusLabel =
      lostPackets === 0 ? "Stabil" : Number(lossPctText) <= 10 ? "Cukup" : "Loss Tinggi";

    const resultItem = {
      id: `pkt-${Date.now()}`,
      type: "monitor",
      script: selectedScript,
      scriptLabel: selectedScript,
      networkTag: "Internet Rakyat",
      checkedDateIso: dt.checkedDateIso,
      checkedDate: dt.checkedDate,
      startedAt: startedAtRef.current || dt.checkedAt,
      checkedAt: dt.checkedAt,
      total: totalPackets,
      totalPackets,
      ok: sentPackets,
      sentPackets,
      loss: lostPackets,
      lostPackets,
      lossPct: Number(lossPctText),
      lossText: `${lossPctText}%`,
      avgMs: avgRtt,
      minMs: minRtt,
      maxMs: maxRtt,
      verdict: statusLabel,
      status: statusLabel,
      lastDetail: logs[0] || `Total ${totalPackets} paket • Loss ${lossPctText}%`,
      logs: [...logs],
    };

    if (typeof onSaveResult === "function") onSaveResult(resultItem);
    if (typeof onSaveHistory === "function") onSaveHistory(resultItem);
    setSavedDone(true);
  };

  const primaryBtnLabel = isRunning
    ? "Stop"
    : hasProgress
      ? "Lanjutkan"
      : "Mulai Monitor";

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
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Activity size={18} color="#ff6b57" />
            <h2 className="nt-panel-title" style={{ margin: 0 }}>
              Monitor Paket
            </h2>
          </div>

          <button
            type="button"
            className="ir-pill-btn"
            onClick={handleReset}
            title="Reset hitungan dan log"
          >
            <RotateCcw size={14} /> Ulang
          </button>
        </div>

        <select
          className="nt-select-light"
          value={selectedScript}
          disabled={isRunning}
          onChange={(e) => setSelectedScript(e.target.value)}
        >
          {MONITOR_SCRIPTS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>

        <div className="nt-stats-grid" style={{ marginTop: 12 }}>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Total Paket</div>
            <div className="nt-stat-num">{totalPackets}</div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Paket Berjalan</div>
            <div className="nt-stat-num">{sentPackets}</div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Paket Hilang</div>
            <div
              className="nt-stat-num"
              style={{ color: lostPackets > 0 ? "#b91c1c" : undefined }}
            >
              {lostPackets}
            </div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Persentase Loss</div>
            <div
              className="nt-stat-num"
              style={{ color: lostPackets > 0 ? "#b91c1c" : undefined }}
            >
              {lossPctText}%
            </div>
          </div>
        </div>

        <button
          type="button"
          className="ir-primary-btn"
          style={{
            width: "100%",
            justifyContent: "center",
            padding: "12px 16px",
            marginTop: 12,
          }}
          onClick={isRunning ? handleStop : handleStartOrResume}
        >
          {isRunning ? <Square size={15} /> : <Play size={15} />}
          {primaryBtnLabel}
        </button>

        <button
          type="button"
          className="ir-pill-btn"
          style={{
            width: "100%",
            justifyContent: "center",
            padding: "10px 14px",
            marginTop: 8,
          }}
          onClick={handleSave}
          disabled={!hasProgress || isRunning || savedDone}
        >
          <BookmarkPlus size={14} />
          {savedDone ? "Tersimpan ke History" : "Simpan Hasil"}
        </button>

        <div
          className="nt-log-box"
          style={{
            marginTop: 12,
            minHeight: 150,
            maxHeight: 230,
            overflowY: "auto",
          }}
        >
          {logs.length === 0 ? (
            <div style={{ textAlign: "center", color: "#6e675f", padding: "44px 0" }}>
              Belum ada log.
            </div>
          ) : (
            logs.map((line, idx) => {
              const isAlert = line.includes("LOSS") || line.includes("TIMEOUT");
              return (
                <div
                  key={`${idx}-${line.slice(0, 16)}`}
                  style={{
                    color: isAlert ? "#b91c1c" : undefined,
                    fontWeight: isAlert ? 700 : 400,
                  }}
                >
                  {line}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
