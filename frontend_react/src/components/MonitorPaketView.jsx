import React, { useEffect, useRef, useState } from "react";
import { Play, Square, RotateCcw, BookmarkPlus, Activity } from "lucide-react";

const STORAGE_KEY = "ir_monitor_paket_view_v1";
const SCRIPTS = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py", host: "8.8.8.8 & 1.1.1.1", ms: 1000 },
  { id: "gateway_monitor.py", label: "gateway_monitor.py", host: "192.168.1.1", ms: 1200 },
  { id: "dns_monitor.py", label: "dns_monitor.py", host: "1.1.1.1", ms: 1500 },
];

function loadSaved() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLive(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

function nowTime() {
  return new Date().toLocaleTimeString("id-ID", { hour12: false });
}

export default function MonitorPaketView({ onSaveResult, onSaveHistory }) {
  const savedInit = loadSaved();
  const timerRef = useRef(null);
  const runIdRef = useRef(0);
  const rttsRef = useRef(Array.isArray(savedInit?.rtts) ? savedInit.rtts : []);

  const [script, setScript] = useState(
    SCRIPTS.some((s) => s.id === savedInit?.script) ? savedInit.script : SCRIPTS[0].id
  );
  const [running, setRunning] = useState(false);
  const [total, setTotal] = useState(Number(savedInit?.total || 0));
  const [okCount, setOkCount] = useState(Number(savedInit?.okCount || 0));
  const [lossCount, setLossCount] = useState(Number(savedInit?.lossCount || 0));
  const [logs, setLogs] = useState(Array.isArray(savedInit?.logs) ? savedInit.logs : []);
  const [savedFlag, setSavedFlag] = useState(Boolean(savedInit?.savedFlag));

  const lossPct = total > 0 ? ((lossCount / total) * 100).toFixed(1) : "0.0";
  const hasData = total > 0 || logs.length > 0;

  useEffect(() => {
    saveLive({
      script,
      total,
      okCount,
      lossCount,
      logs,
      savedFlag,
      rtts: rttsRef.current,
    });
  }, [script, total, okCount, lossCount, logs, savedFlag]);

  const stopLoop = () => {
    runIdRef.current += 1;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
  };

  useEffect(() => () => stopLoop(), []);

  const startLoop = () => {
    if (running) return;
    stopLoop();

    const currentRun = runIdRef.current;
    const cfg = SCRIPTS.find((s) => s.id === script) || SCRIPTS[0];
    let seq = total;
    let ok = okCount;
    let loss = lossCount;

    setSavedFlag(false);
    setRunning(true);
    setLogs((prev) =>
      prev.length ? prev : [`[${nowTime()}] ${cfg.id} (${cfg.host}) dimulai...`]
    );

    timerRef.current = setInterval(async () => {
      if (runIdRef.current !== currentRun) return;

      const ctrl = new AbortController();
      const tOut = setTimeout(() => ctrl.abort(), 2200);
      const t0 = performance.now();
      let reachable = true;

      try {
        await fetch(`https://1.1.1.1/cdn-cgi/trace?_=${Date.now()}`, {
          mode: "no-cors",
          cache: "no-store",
          signal: ctrl.signal,
        });
      } catch {
        reachable = false;
      } finally {
        clearTimeout(tOut);
      }

      if (runIdRef.current !== currentRun) return;

      const rtt = Math.max(1, Math.round(performance.now() - t0));
      seq += 1;
      if (reachable) {
        ok += 1;
        rttsRef.current.push(rtt);
      } else {
        loss += 1;
      }

      const pct = seq > 0 ? ((loss / seq) * 100).toFixed(1) : "0.0";
      const line = `[${nowTime()}] ${cfg.id} #${seq} ${
        reachable ? `${rtt}ms` : "LOSS/TIMEOUT"
      } (Loss ${pct}%)`;

      setTotal(seq);
      setOkCount(ok);
      setLossCount(loss);
      setLogs((prev) => [line, ...prev].slice(0, 120));
    }, cfg.ms);
  };

  const resetAll = () => {
    stopLoop();
    rttsRef.current = [];
    setTotal(0);
    setOkCount(0);
    setLossCount(0);
    setLogs([]);
    setSavedFlag(false);
    saveLive({
      script,
      total: 0,
      okCount: 0,
      lossCount: 0,
      logs: [],
      savedFlag: false,
      rtts: [],
    });
  };

  const saveResult = () => {
    if (!hasData || running || savedFlag) return;
    const rtts = rttsRef.current;
    const avgMs = rtts.length
      ? Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length)
      : null;

    const payload = {
      id: Date.now(),
      type: "monitor",
      script,
      networkTag: "Internet Rakyat",
      checkedAt: nowTime(),
      total,
      ok: okCount,
      loss: lossCount,
      lossPct,
      avgMs,
      lastDetail: logs[0] || `Total ${total} • Loss ${lossPct}%`,
      logs: [...logs],
    };

    if (typeof onSaveResult === "function") onSaveResult(payload);
    if (typeof onSaveHistory === "function") onSaveHistory(payload);
    setSavedFlag(true);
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

          <button type="button" className="ir-pill-btn" onClick={resetAll}>
            <RotateCcw size={14} /> Ulang
          </button>
        </div>

        <select
          className="nt-select-light"
          value={script}
          disabled={running}
          onChange={(e) => setScript(e.target.value)}
        >
          {SCRIPTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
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
            <div className="nt-stat-num">{lossCount}</div>
          </div>
          <div className="nt-stat-box">
            <div className="nt-stat-label">Persentase Loss</div>
            <div className="nt-stat-num">{lossPct}%</div>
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
          onClick={running ? stopLoop : startLoop}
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
          disabled={!hasData || running || savedFlag}
        >
          <BookmarkPlus size={14} />
          {savedFlag ? "Tersimpan ke History" : "Simpan Hasil"}
        </button>

        <div
          className="nt-log-box"
          style={{ marginTop: 12, minHeight: 150, maxHeight: 230, overflowY: "auto" }}
        >
          {logs.length === 0 ? (
            <div style={{ textAlign: "center", color: "#6e675f", padding: "44px 0" }}>
              Belum ada log.
            </div>
          ) : (
            logs.map((row, i) => <div key={i}>{row}</div>)
          )}
        </div>
      </div>
    </div>
  );
}
