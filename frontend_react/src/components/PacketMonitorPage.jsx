import React, { useEffect, useMemo, useRef, useState } from "react";
import { Play, Square, RotateCcw, Save, Activity } from "lucide-react";

const LIVE_STORAGE_KEY = "ir_monitor_slot_pas_live_v1";

const SCRIPTS = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py", intervalMs: 1000 },
  { id: "gateway_monitor.py", label: "gateway_monitor.py", intervalMs: 1200 },
  { id: "dns_monitor.py", label: "dns_monitor.py", intervalMs: 1500 },
];

function readLiveState() {
  try {
    if (
      typeof window !== "undefined" &&
      window.__MONITOR_SLOT_PAS_LIVE__ &&
      typeof window.__MONITOR_SLOT_PAS_LIVE__ === "object"
    ) {
      return window.__MONITOR_SLOT_PAS_LIVE__;
    }
    const raw = window.localStorage.getItem(LIVE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      window.__MONITOR_SLOT_PAS_LIVE__ = parsed;
      return parsed;
    }
  } catch {}
  return null;
}

function writeLiveState(payload) {
  try {
    window.__MONITOR_SLOT_PAS_LIVE__ = payload;
    window.localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

function getNowInfo() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return {
    checkedDateIso: `${yyyy}-${mm}-${dd}`,
    checkedDate: `${dd}/${mm}/${yyyy}`,
    checkedAt: now.toLocaleTimeString("id-ID", { hour12: false }),
  };
}

export default function PacketMonitorPage({ onSaveResult, onSaveHistory }) {
  const initial = useMemo(() => readLiveState(), []);
  const timerRef = useRef(null);
  const sessionTokenRef = useRef(null);
  const startedAtRef = useRef(initial?.startedAt || null);
  const rttsRef = useRef(Array.isArray(initial?.rtts) ? [...initial.rtts] : []);

  const [script, setScript] = useState(
    initial?.script && SCRIPTS.some((s) => s.id === initial.script)
      ? initial.script
      : SCRIPTS[0].id
  );
  const [running, setRunning] = useState(false);
  const [total, setTotal] = useState(Number(initial?.total || 0));
  const [okCount, setOkCount] = useState(Number(initial?.okCount || 0));
  const [lossCount, setLossCount] = useState(Number(initial?.lossCount || 0));
  const [logs, setLogs] = useState(Array.isArray(initial?.logs) ? initial.logs : []);
  const [saved, setSaved] = useState(Boolean(initial?.saved));

  const lossPct = total > 0 ? ((lossCount / total) * 100).toFixed(1) : "0.0";

  useEffect(() => {
    writeLiveState({
      script,
      total,
      okCount,
      lossCount,
      logs,
      saved,
      startedAt: startedAtRef.current,
      rtts: rttsRef.current,
    });
  }, [script, total, okCount, lossCount, logs, saved]);

  const clearLoop = () => {
    sessionTokenRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearLoop();
  }, []);

  const handleStop = () => {
    clearLoop();
    setRunning(false);
  };

  const handleStart = () => {
    if (running) return;
    clearLoop();

    const token = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    sessionTokenRef.current = token;
    const selected = SCRIPTS.find((s) => s.id === script) || SCRIPTS[0];
    const startInfo = getNowInfo();

    if (!startedAtRef.current) {
      startedAtRef.current = startInfo.checkedAt;
    }

    setSaved(false);
    setRunning(true);
    setLogs((prev) => {
      if (prev.length > 0) return prev;
      return [`[${startInfo.checkedAt}] ${selected.id} Memulai monitor...`];
    });

    let seq = total;
    let ok = okCount;
    let loss = lossCount;

    timerRef.current = setInterval(async () => {
      if (sessionTokenRef.current !== token) return;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2200);
      const t0 = performance.now();
      let success = true;

      try {
        await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });
      } catch {
        success = false;
      } finally {
        clearTimeout(timeoutId);
      }

      if (sessionTokenRef.current !== token) return;

      const rtt = Math.max(1, Math.round(performance.now() - t0));
      seq += 1;
      if (success) {
        ok += 1;
        rttsRef.current.push(rtt);
      } else {
        loss += 1;
      }

      const currentLossPct = seq > 0 ? ((loss / seq) * 100).toFixed(1) : "0.0";
      const nowInfo = getNowInfo();
      const statusText = success ? `${rtt}ms` : "LOSS/TIMEOUT";
      const line = `[${nowInfo.checkedAt}] ${selected.id} #${seq} ${statusText} (Loss ${currentLossPct}%)`;

      setTotal(seq);
      setOkCount(ok);
      setLossCount(loss);
      setLogs((prev) => [line, ...prev].slice(0, 120));
    }, selected.intervalMs);
  };

  const handleReset = () => {
    clearLoop();
    startedAtRef.current = null;
    rttsRef.current = [];
    setRunning(false);
    setTotal(0);
    setOkCount(0);
    setLossCount(0);
    setLogs([]);
    setSaved(false);
    writeLiveState({
      script,
      total: 0,
      okCount: 0,
      lossCount: 0,
      logs: [],
      saved: false,
      startedAt: null,
      rtts: [],
    });
  };

  const handleSave = () => {
    if ((total === 0 && logs.length === 0) || saved) return;

    const nowInfo = getNowInfo();
    const rtts = rttsRef.current;
    const avgMs =
      rtts.length > 0
        ? Math.round(rtts.reduce((sum, val) => sum + val, 0) / rtts.length)
        : null;
    const minMs = rtts.length > 0 ? Math.min(...rtts) : null;
    const maxMs = rtts.length > 0 ? Math.max(...rtts) : null;

    const record = {
      id: Date.now(),
      type: "monitor",
      script,
      networkTag: "Internet Rakyat",
      checkedDateIso: nowInfo.checkedDateIso,
      checkedDate: nowInfo.checkedDate,
      startedAt: startedAtRef.current || nowInfo.checkedAt,
      checkedAt: nowInfo.checkedAt,
      total,
      ok: okCount,
      loss: lossCount,
      lossPct,
      avgMs,
      minMs,
      maxMs,
      verdict: lossCount > 0 ? "Ada Loss" : "Stabil",
      lastDetail: logs[0] || `Total ${total} paket • Loss ${lossPct}%`,
      logs: [...logs],
    };

    if (typeof onSaveResult === "function") onSaveResult(record);
    if (typeof onSaveHistory === "function") onSaveHistory(record);
    setSaved(true);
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
            title="Ulangi sesi monitor"
          >
            <RotateCcw size={14} /> Ulang
          </button>
        </div>

        <select
          className="nt-select-light"
          value={script}
          disabled={running}
          onChange={(e) => setScript(e.target.value)}
        >
          {SCRIPTS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>

        <div className="nt-stats-grid" style={{ marginTop: 12 }}>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Total Paket</div>
            <div className="nt-stat-num">{total}</div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Paket Berjalan</div>
            <div className="nt-stat-num">{okCount}</div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Paket Hilang</div>
            <div
              className="nt-stat-num"
              style={{ color: lossCount > 0 ? "#b91c1c" : undefined }}
            >
              {lossCount}
            </div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Persentase Loss</div>
            <div
              className="nt-stat-num"
              style={{ color: lossCount > 0 ? "#b91c1c" : undefined }}
            >
              {lossPct}%
            </div>
          </div>
        </div>

        <button
          type="button"
          className="ir-primary-btn"
          style={{ width: "100%", justifyContent: "center", padding: "12px 16px", marginTop: 12 }}
          onClick={running ? handleStop : handleStart}
        >
          {running ? <Square size={15} /> : <Play size={15} />}
          {running ? "Hentikan Monitor" : "Mulai Monitor"}
        </button>

        <button
          type="button"
          className="ir-pill-btn"
          style={{ width: "100%", justifyContent: "center", padding: "10px 14px", marginTop: 8 }}
          onClick={handleSave}
          disabled={(total === 0 && logs.length === 0) || saved}
        >
          <Save size={14} />
          {saved ? "Tersimpan ke History" : "Simpan Hasil"}
        </button>

        <div
          className="nt-log-box"
          style={{
            marginTop: 12,
            minHeight: 160,
            maxHeight: 240,
            overflowY: "auto",
          }}
        >
          {logs.length === 0 ? (
            <div style={{ textAlign: "center", color: "#6e675f", padding: "48px 0" }}>
              Belum ada log.
            </div>
          ) : (
            logs.map((line, idx) => {
              const isLoss = line.includes("LOSS") || line.includes("TIMEOUT");
              return (
                <div
                  key={`${idx}-${line.slice(0, 14)}`}
                  style={{
                    color: isLoss ? "#b91c1c" : undefined,
                    fontWeight: isLoss ? 700 : 400,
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
