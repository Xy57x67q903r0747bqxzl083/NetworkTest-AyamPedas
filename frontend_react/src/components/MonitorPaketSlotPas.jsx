import React, { useEffect, useRef, useState } from "react";
import { Play, Square, BookmarkPlus, RotateCcw, Download, X } from "lucide-react";
import { checkNetworkReachable } from "../utils/networkCheck";

const KEY_CADANGAN = "ir_monitor_slot_pas_v1";
const KEY_LIVE = "ir_monitor_slot_pas_live_v1";
const DAFTAR_SKRIP = ["run_all_monitor.py", "gateway_monitor.py", "dns_monitor.py"];

function muatCadangan() {
  try {
    if (Array.isArray(window.__MONITOR_SLOT_PAS_MEM__)) {
      return window.__MONITOR_SLOT_PAS_MEM__;
    }
    const raw = window.localStorage.getItem(KEY_CADANGAN);
    const parsed = raw ? JSON.parse(raw) : [];
    const arr = Array.isArray(parsed) ? parsed : [];
    window.__MONITOR_SLOT_PAS_MEM__ = arr;
    return arr;
  } catch {
    return [];
  }
}

function simpanCadangan(arr) {
  try {
    window.__MONITOR_SLOT_PAS_MEM__ = arr;
    window.localStorage.setItem(KEY_CADANGAN, JSON.stringify(arr));
  } catch {}
}

function muatLive() {
  try {
    if (window.__MONITOR_SLOT_PAS_LIVE__ && typeof window.__MONITOR_SLOT_PAS_LIVE__ === "object") {
      return window.__MONITOR_SLOT_PAS_LIVE__;
    }
    const raw = window.localStorage.getItem(KEY_LIVE);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      window.__MONITOR_SLOT_PAS_LIVE__ = parsed;
      return parsed;
    }
  } catch {}
  return null;
}

function simpanLive(liveObj) {
  try {
    window.__MONITOR_SLOT_PAS_LIVE__ = liveObj;
    window.localStorage.setItem(KEY_LIVE, JSON.stringify(liveObj));
  } catch {}
}

function formatTeks(item) {
  const logs = Array.isArray(item.logs) && item.logs.length > 0 ? item.logs : ["(Tidak ada log)"];
  return [
    "LAPORAN RIWAYAT MONITOR PAKET",
    `[MONITOR PAKET] ${item.checkedDate} ${item.checkedAt} • ${item.script}`,
    `Status: ${item.verdict} • Total: ${item.total} • Berjalan: ${item.ok} • Hilang: ${item.loss} • Loss: ${Number(item.lossPct || 0).toFixed(1)}% • Rata-rata: ${item.avgMs || 0}ms`,
    "",
    "LOG PAKET:",
    ...logs,
  ].join("\n");
}

function unduhTxt(item) {
  const blob = new Blob([formatTeks(item)], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `laporan_monitor_${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function MonitorPaketSlotPas({ onSaveResult, onSaveHistory }) {
  const initLive = muatLive();
  const timerRef = useRef(null);
  const sibukRef = useRef(false);
  const rttRef = useRef(Array.isArray(initLive?.rtts) ? [...initLive.rtts] : []);

  const [script, setScript] = useState(
    initLive?.script && DAFTAR_SKRIP.includes(initLive.script) ? initLive.script : DAFTAR_SKRIP[0]
  );
  const [running, setRunning] = useState(false);
  const [total, setTotal] = useState(Number(initLive?.total || 0));
  const [okCount, setOkCount] = useState(Number(initLive?.okCount || 0));
  const [lossCount, setLossCount] = useState(Number(initLive?.lossCount || 0));
  const [logs, setLogs] = useState(Array.isArray(initLive?.logs) ? initLive.logs : []);
  const [saved, setSaved] = useState(Boolean(initLive?.saved));
  const [riwayat, setRiwayat] = useState(() => muatCadangan());
  const [detail, setDetail] = useState(null);

  const lossPct = total > 0 ? ((lossCount / total) * 100).toFixed(1) : "0.0";
  const bisaSimpan = total > 0 || logs.length > 0;

  useEffect(() => {
    simpanLive({
      script,
      total,
      okCount,
      lossCount,
      logs,
      saved,
      rtts: rttRef.current,
    });
  }, [script, total, okCount, lossCount, logs, saved]);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    sibukRef.current = false;
  };

  useEffect(() => {
    setRiwayat(muatCadangan());
    return () => stopTimer();
  }, []);

  const jamNow = () =>
    new Date()
      .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .replace(/\./g, ".");

  const mulai = async () => {
    if (running) return;
    stopTimer();
    rttRef.current = [];
    setSaved(false);
    setRunning(true);
    setTotal(0);
    setOkCount(0);
    setLossCount(0);
    const initialLogs = [`[${jamNow()}] ${script} Memulai monitor...`];
    setLogs(initialLogs);
    simpanLive({ script, total: 0, okCount: 0, lossCount: 0, logs: initialLogs, saved: false, rtts: [] });

    let seq = 0;
    let tot = 0;
    let ok = 0;
    let hilang = 0;

    timerRef.current = setInterval(async () => {
      if (sibukRef.current) return;
      sibukRef.current = true;

      const t0 = performance.now();
      const online = await checkNetworkReachable(2000);
      const ms = Math.max(15, Math.round(performance.now() - t0));

      sibukRef.current = false;
      if (!timerRef.current) return;

      seq += 1;
      tot += 1;

      if (!online) {
        hilang += 1;
        const pct = ((hilang / tot) * 100).toFixed(1);
        const nextLogs = [`[${jamNow()}] ${script} #${seq} OFFLINE / LOSS (Loss ${pct}%)`, ...logs];
        setTotal(tot);
        setLossCount(hilang);
        setLogs((p) => {
          const updated = [`[${jamNow()}] ${script} #${seq} OFFLINE / LOSS (Loss ${pct}%)`, ...p];
          simpanLive({ script, total: tot, okCount: ok, lossCount: hilang, logs: updated, saved: false, rtts: rttRef.current });
          return updated;
        });
        void nextLogs;
        stopTimer();
        setRunning(false);
        return;
      }

      ok += 1;
      rttRef.current.push(ms);
      const pct = ((hilang / tot) * 100).toFixed(1);
      setTotal(tot);
      setOkCount(ok);
      setLogs((p) => {
        const updated = [`[${jamNow()}] ${script} #${seq} ${ms}ms (Loss ${pct}%)`, ...p];
        simpanLive({ script, total: tot, okCount: ok, lossCount: hilang, logs: updated, saved: false, rtts: rttRef.current });
        return updated;
      });
    }, 800);
  };

  const ulang = () => {
    stopTimer();
    rttRef.current = [];
    setRunning(false);
    setTotal(0);
    setOkCount(0);
    setLossCount(0);
    setLogs([]);
    setSaved(false);
    simpanLive({ script, total: 0, okCount: 0, lossCount: 0, logs: [], saved: false, rtts: [] });
  };

  const simpan = () => {
    if (!bisaSimpan) return;
    const now = new Date();
    const pctNum = Number(lossPct);
    const verdict = pctNum === 0 ? "Stabil" : pctNum <= 10 ? "Cukup" : "Loss Tinggi";
    const rtts = rttRef.current;
    const avgMs = rtts.length > 0 ? Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length) : 0;

    const item = {
      id: `mon-${Date.now()}`,
      type: "monitor",
      script,
      total,
      ok: okCount,
      loss: lossCount,
      lossPct: pctNum,
      avgMs,
      verdict,
      logs: [...logs],
      checkedDate: now.toLocaleDateString("id-ID"),
      checkedAt: jamNow(),
      createdAt: now.toISOString(),
    };

    const next = [item, ...muatCadangan()].slice(0, 50);
    simpanCadangan(next);
    setRiwayat(next);
    setSaved(true);
    simpanLive({ script, total, okCount, lossCount, logs, saved: true, rtts });

    if (typeof onSaveResult === "function") {
      onSaveResult(item);
    }
    if (typeof onSaveHistory === "function") {
      onSaveHistory(item);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

      {detail && (
        <div
          onClick={() => setDetail(null)}
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 460, maxHeight: "82vh", background: "#fffaf5", color: "#141210", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ color: "#141210" }}>Detail Laporan</strong>
              <button
                type="button"
                onClick={() => setDetail(null)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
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
                <X size={14} />
                Tutup
              </button>
            </div>
            <pre style={{ flex: 1, overflowY: "auto", margin: 0, padding: 10, borderRadius: 12, border: "1px solid #ece5dc", background: "#fcfaf7", color: "#141210", fontSize: "0.72rem", whiteSpace: "pre-wrap" }}>
              {formatTeks(detail)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
