import React, { useEffect, useRef, useState } from "react";
import { Play, Square, RotateCcw, BookmarkPlus, Activity } from "lucide-react";

const STORAGE_KEY = "ir_monitor_slot_pas_v1";

const SCRIPTS = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py", host: "8.8.8.8 & 1.1.1.1", ms: 1000 },
  { id: "gateway_monitor.py", label: "gateway_monitor.py", host: "192.168.1.1", ms: 1200 },
  { id: "dns_monitor.py", label: "dns_monitor.py", host: "1.1.1.1", ms: 1500 },
];

function loadSavedState() {
  try {
    if (typeof window !== "undefined" && window.__MONITOR_SLOT_PAS_LIVE__) {
      return window.__MONITOR_SLOT_PAS_LIVE__;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistLiveState(data) {
  try {
    if (typeof window !== "undefined") {
      window.__MONITOR_SLOT_PAS_LIVE__ = data;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

function getDateTimeInfo() {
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

export default function MonitorPaketSlotPas({ onSaveResult, onSaveHistory }) {
  const savedInit = loadSavedState();
  const timerRef = useRef(null);
  const runTokenRef = useRef(null);
  const startedAtRef = useRef(savedInit?.startedAt || null);
  const rttsRef = useRef(Array.isArray(savedInit?.rtts) ? [...savedInit.rtts] : []);

  const [script, setScript] = useState(
    SCRIPTS.some((s) => s.id === savedInit?.script) ? savedInit.script : SCRIPTS[0].id
  );
  const [running, setRunning] = useState(false);
  const [total, setTotal] = useState(Number(savedInit?.total || 0));
  const [ok, setOk] = useState(Number(savedInit?.ok || 0));
  const [loss, setLoss] = useState(Number(savedInit?.loss || 0));
  const [logs, setLogs] = useState(Array.isArray(savedInit?.logs) ? savedInit.logs : []);
  const [saved, setSaved] = useState(Boolean(savedInit?.saved));

  const lossPct = total > 0 ? ((loss / total) * 100).toFixed(1) : "0.0";
  const hasResult = total > 0 || logs.length > 0;

  useEffect(() => {
    persistLiveState({
      script,
      total,
      ok,
      loss,
      logs,
      saved,
      startedAt: startedAtRef.current,
      rtts: rttsRef.current,
    });
  }, [script, total, ok, loss, logs, saved]);

  const stopMonitor = () => {
    runTokenRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
  };

  useEffect(() => {
    return () => stopMonitor();
  }, []);

  const startMonitor = () => {
    if (running) return;
    stopMonitor();

    const token = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    runTokenRef.current = token;
    const cfg = SCRIPTS.find((s) => s.id === script) || SCRIPTS[0];
    const info = getDateTimeInfo();

    if (!startedAtRef.current) {
      startedAtRef.current = info.checkedAt;
    }

    let seq = total;
    let okCount = ok;
    let lossCount = loss;

    setSaved(false);
    setRunning(true);
    setLogs((prev) =>
      prev.length > 0
        ? prev
        : [`[${info.checkedAt}] ${cfg.id} (${cfg.host}) mulai memantau...`]
    );

    timerRef.current = setInterval(async () => {
      if (runTokenRef.current !== token) return;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2200);
      const t0 = performance.now();
      let isReachable = true;

      try {
        await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });
      } catch {
        isReachable = false;
      } finally {
        clearTimeout(timeoutId);
      }

      if (runTokenRef.current !== token) return;

      const rtt = Math.max(1, Math.round(performance.now() - t0));
      seq += 1;
      if (isReachable) {
        okCount += 1;
        rttsRef.current.push(rtt);
      } else {
        lossCount += 1;
      }

      const pct = seq > 0 ? ((lossCount / seq) * 100).toFixed(1) : "0.0";
      const tickTime = getDateTimeInfo().checkedAt;
      const line = `[${tickTime}] ${cfg.id} #${seq} ${
        isReachable ? `${rtt}ms` : "LOSS/TIMEOUT"
      } (Loss ${pct}%)`;

      setTotal(seq);
      setOk(okCount);
      setLoss(lossCount);
      setLogs((prev) => [line, ...prev].slice(0, 120));
    }, cfg.ms);
  };

  const resetMonitor = () => {
    stopMonitor();
    startedAtRef.current = null;
    rttsRef.current = [];
    setTotal(0);
    setOk(0);
    setLoss(0);
    setLogs([]);
    setSaved(false);
    persistLiveState({
      script,
      total: 0,
      ok: 0,
      loss: 0,
      logs: [],
      saved: false,
      startedAt: null,
      rtts: [],
    });
  };

  const saveResult = () => {
    if (!hasResult || running || saved) return;

    const dt = getDateTimeInfo();
    const rtts = rttsRef.current;
    const avgMs =
      rtts.length > 0
        ? Math.round(rtts.reduce((acc, v) => acc + v, 0) / rtts.length)
        : null;
    const minMs = rtts.length > 0 ? Math.min(...rtts) : null;
    const maxMs = rtts.length > 0 ? Math.max(...rtts) : null;

    const record = {
      id: `pkt-${Date.now()}`,
      type: "monitor",
      script,
      networkTag: "Internet Rakyat",
      checkedDateIso: dt.checkedDateIso,
      checkedDate: dt.checkedDate,
      startedAt: startedAtRef.current || dt.checkedAt,
      checkedAt: dt.checkedAt,
      total,
      ok,
      loss,
      lossPct: Number(lossPct),
      avgMs,
      minMs,
      maxMs,
      verdict: loss > 0 ? "Ada Loss" : "Stabil",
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
            onClick={resetMonitor}
            title="Ulangi pemantauan"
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
            <div className="nt-stat-num">{ok}</div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Paket Hilang</div>
            <div
              className="nt-stat-num"
              style={{ color: loss > 0 ? "#b91c1c" : undefined }}
            >
              {loss}
            </div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Persentase Loss</div>
            <div
              className="nt-stat-num"
              style={{ color: loss > 0 ? "#b91c1c" : undefined }}
            >
              {lossPct}%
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
          onClick={running ? stopMonitor : startMonitor}
        >
          {running ? <Square size={15} /> : <Play size={15} />}
          {running ? "Hentikan Monitor" : "Mulai Monitor"}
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
          onClick={saveResult}
          disabled={!hasResult || running || saved}
        >
          <BookmarkPlus size={14} />
          {saved ? "Tersimpan ke History" : "Simpan Hasil"}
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
