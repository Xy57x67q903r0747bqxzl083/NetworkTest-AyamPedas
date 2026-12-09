import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Square,
  BookmarkPlus,
  RotateCcw,
  ExternalLink,
  Download,
  Copy,
  Check,
  X,
  Trash2,
} from "lucide-react";
import { checkNetworkReachable } from "../utils/networkCheck";
import {
  ambilRiwayatMonitorBaru,
  simpanRiwayatMonitorBaru,
  hapusRiwayatMonitorBaru,
  formatLaporanMonitorBaru,
  unduhLaporanMonitorBaru,
} from "../utils/monitorPaketStorageBaru";

const SKRIP_PILIHAN = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py" },
  { id: "gateway_monitor.py", label: "gateway_monitor.py" },
  { id: "dns_monitor.py", label: "dns_monitor.py" },
];

export default function PaketTabBersih({ onSavedToApp }) {
  const intervalRef = useRef(null);
  const sibukRef = useRef(false);
  const rttRef = useRef([]);

  const [skripId, setSkripId] = useState(SKRIP_PILIHAN[0].id);
  const [berjalan, setBerjalan] = useState(false);
  const [totalPaket, setTotalPaket] = useState(0);
  const [paketAktif, setPaketAktif] = useState(0);
  const [paketHilang, setPaketHilang] = useState(0);
  const [logList, setLogList] = useState([]);
  const [sudahSimpan, setSudahSimpan] = useState(false);
  const [bukaModalLog, setBukaModalLog] = useState(false);
  const [riwayat, setRiwayat] = useState(() => ambilRiwayatMonitorBaru());
  const [detailItem, setDetailItem] = useState(null);
  const [tersalin, setTersalin] = useState(false);

  const persenLoss =
    totalPaket > 0 ? ((paketHilang / totalPaket) * 100).toFixed(1) : "0.0";
  const bisaSimpan = totalPaket > 0 || logList.length > 0;

  const stopTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    sibukRef.current = false;
  };

  useEffect(() => {
    return () => stopTimer();
  }, []);

  const jamSekarang = () =>
    new Date()
      .toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
      .replace(/\./g, ".");

  const mulai = async () => {
    if (berjalan) return;
    stopTimer();
    rttRef.current = [];

    const aktif = SKRIP_PILIHAN.find((s) => s.id === skripId) || SKRIP_PILIHAN[0];
    setSudahSimpan(false);
    setBerjalan(true);
    setTotalPaket(0);
    setPaketAktif(0);
    setPaketHilang(0);
    setLogList([`[${jamSekarang()}] ${aktif.label} Memulai monitor paket...`]);

    let urut = 0;
    let total = 0;
    let ok = 0;
    let hilang = 0;

    intervalRef.current = setInterval(async () => {
      if (sibukRef.current) return;
      sibukRef.current = true;

      const t0 = performance.now();
      const online = await checkNetworkReachable(2000);
      const ms = Math.max(15, Math.round(performance.now() - t0));

      sibukRef.current = false;
      if (!intervalRef.current) return;

      urut += 1;
      total += 1;

      if (!online) {
        hilang += 1;
        const lossNow = ((hilang / total) * 100).toFixed(1);
        setTotalPaket(total);
        setPaketHilang(hilang);
        setLogList((prev) => [
          `[${jamSekarang()}] ${aktif.label} #${urut} OFFLINE / LOSS (Loss ${lossNow}%)`,
          ...prev,
        ]);
        stopTimer();
        setBerjalan(false);
        return;
      }

      ok += 1;
      rttRef.current.push(ms);
      const lossNow = ((hilang / total) * 100).toFixed(1);
      setTotalPaket(total);
      setPaketAktif(ok);
      setLogList((prev) => [
        `[${jamSekarang()}] ${aktif.label} #${urut} ${ms}ms (Loss ${lossNow}%)`,
        ...prev,
      ]);
    }, 800);
  };

  const hentikan = () => {
    stopTimer();
    setBerjalan(false);
  };

  const ulang = () => {
    stopTimer();
    rttRef.current = [];
    setBerjalan(false);
    setTotalPaket(0);
    setPaketAktif(0);
    setPaketHilang(0);
    setLogList([]);
    setSudahSimpan(false);
  };

  const simpan = () => {
    if (!bisaSimpan) return;
    const now = new Date();
    const angkaLoss = Number(persenLoss);
    const status =
      angkaLoss === 0 ? "Stabil" : angkaLoss <= 10 ? "Cukup" : "Loss Tinggi";
    const listRtt = rttRef.current;
    const rataMs =
      listRtt.length > 0
        ? Math.round(listRtt.reduce((a, b) => a + b, 0) / listRtt.length)
        : 0;
    const minMs = listRtt.length > 0 ? Math.min(...listRtt) : 0;
    const maksMs = listRtt.length > 0 ? Math.max(...listRtt) : 0;

    const data = {
      id: `pkt-bersih-${Date.now()}`,
      type: "monitor",
      script: skripId,
      total: totalPaket,
      ok: paketAktif,
      loss: paketHilang,
      lossPct: angkaLoss,
      avgMs: rataMs,
      minMs,
      maxMs,
      verdict: status,
      logs: [...logList],
      checkedAt: jamSekarang(),
      checkedDate: now.toLocaleDateString("id-ID"),
      checkedDateIso: now.toISOString().slice(0, 10),
      createdAt: now.toISOString(),
    };

    const nextList = simpanRiwayatMonitorBaru(data);
    setRiwayat(nextList);
    setSudahSimpan(true);
    if (typeof onSavedToApp === "function") {
      onSavedToApp(data);
    }
  };

  const salin = async (item) => {
    try {
      await navigator.clipboard.writeText(formatLaporanMonitorBaru(item));
      setTersalin(true);
      setTimeout(() => setTersalin(false), 1800);
    } catch {
      setTersalin(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div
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
              onClick={ulang}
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
              onClick={() => setBukaModalLog(true)}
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
              Buka ({logList.length})
            </button>
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <select
            value={skripId}
            disabled={berjalan}
            onChange={(e) => setSkripId(e.target.value)}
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
            {SKRIP_PILIHAN.map((s) => (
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
          <div style={{ padding: "14px 10px", borderRadius: 14, border: "1px solid #ece5dc", background: "#ffffff", textAlign: "center" }}>
            <div style={{ fontSize: "0.74rem", color: "#57524c", marginBottom: 6 }}>Total Paket</div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#141210" }}>{totalPaket}</div>
          </div>

          <div style={{ padding: "14px 10px", borderRadius: 14, border: "1px solid #ece5dc", background: "#ffffff", textAlign: "center" }}>
            <div style={{ fontSize: "0.74rem", color: "#57524c", marginBottom: 6 }}>Paket Berjalan</div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#141210" }}>{paketAktif}</div>
          </div>

          <div style={{ padding: "14px 10px", borderRadius: 14, border: "1px solid #ece5dc", background: "#ffffff", textAlign: "center" }}>
            <div style={{ fontSize: "0.74rem", color: "#57524c", marginBottom: 6 }}>Paket Hilang</div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color: paketHilang > 0 ? "#b91c1c" : "#141210" }}>
              {paketHilang}
            </div>
          </div>

          <div style={{ padding: "14px 10px", borderRadius: 14, border: "1px solid #ece5dc", background: "#ffffff", textAlign: "center" }}>
            <div style={{ fontSize: "0.74rem", color: "#57524c", marginBottom: 6 }}>Persentase Loss</div>
            <div style={{ fontSize: "1.1rem", fontWeight: 800, color: paketHilang > 0 ? "#b91c1c" : "#141210" }}>
              {persenLoss}%
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            onClick={berjalan ? hentikan : mulai}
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
            {berjalan ? <Square size={15} /> : <Play size={15} />}
            {berjalan ? "Hentikan Monitor" : "Mulai Monitor"}
          </button>

          <button
            type="button"
            onClick={simpan}
            disabled={!bisaSimpan}
            style={{
              width: "100%",
              padding: "11px 16px",
              borderRadius: 12,
              border: "1px solid #dfd7cc",
              background: bisaSimpan ? "#ffffff" : "#f5f0e8",
              color: bisaSimpan ? "#141210" : "#8a8278",
              fontWeight: 700,
              fontSize: "0.85rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: bisaSimpan ? "pointer" : "not-allowed",
            }}
          >
            <BookmarkPlus size={15} />
            {sudahSimpan ? "Tersimpan ke History" : "Simpan Hasil"}
          </button>
        </div>

        <div
          style={{
            padding: logList.length > 0 ? 12 : "14px 12px",
            borderRadius: 14,
            border: "1px solid #ece5dc",
            background: "#fcfaf7",
            color: logList.length > 0 ? "#141210" : "#57524c",
            fontSize: "0.75rem",
            lineHeight: 1.5,
            textAlign: logList.length > 0 ? "left" : "center",
            maxHeight: 170,
            overflowY: "auto",
            fontFamily: logList.length > 0 ? "monospace" : "inherit",
          }}
        >
          {logList.length === 0
            ? "Belum ada log."
            : logList.map((baris, idx) => {
                const bad = baris.includes("LOSS") || baris.includes("OFFLINE");
                return (
                  <div key={idx} style={{ color: bad ? "#b91c1c" : undefined, fontWeight: bad ? 700 : 400 }}>
                    {baris}
                  </div>
                );
              })}
        </div>
      </div>

      <div
        style={{
          padding: 16,
          background: "#fffaf5",
          color: "#141210",
          borderRadius: 24,
          border: "1px solid #e6dfd5",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: "0.94rem" }}>Riwayat & Laporan Monitor ({riwayat.length})</strong>
          {riwayat.length > 0 && (
            <button
              type="button"
              onClick={() => setRiwayat(hapusRiwayatMonitorBaru())}
              style={{
                padding: "5px 10px",
                borderRadius: 999,
                border: "1px solid #dfd7cc",
                background: "#ffffff",
                color: "#b91c1c",
                fontSize: "0.72rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Hapus
            </button>
          )}
        </div>

        {riwayat.length === 0 ? (
          <div style={{ fontSize: "0.78rem", color: "#57524c", textAlign: "center", padding: 10 }}>
            Klik &ldquo;Simpan Hasil&rdquo; untuk membuat laporan riwayat monitor.
          </div>
        ) : (
          riwayat.map((item) => (
            <div
              key={item.id}
              style={{
                padding: 12,
                borderRadius: 14,
                background: "#ffffff",
                border: "1px solid #ece5dc",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "#b91c1c" }}>
                LAPORAN RIWAYAT MONITOR PAKET
              </div>
              <div style={{ fontSize: "0.74rem", color: "#141210", fontWeight: 700 }}>
                [MONITOR PAKET] {item.checkedDate} {item.checkedAt} • {item.script}
              </div>
              <div style={{ fontSize: "0.73rem", color: "#57524c" }}>
                Total {item.total} • Berjalan {item.ok} • Hilang {item.loss} • Loss {Number(item.lossPct || 0).toFixed(1)}% • Rata-rata {item.avgMs || 0}ms ({item.verdict})
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setDetailItem(item)}
                  style={{
                    padding: "6px 11px",
                    borderRadius: 999,
                    border: "1px solid #dfd7cc",
                    background: "#fffaf5",
                    color: "#141210",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Klik detail
                </button>
                <button
                  type="button"
                  onClick={() => unduhLaporanMonitorBaru(item)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "6px 11px",
                    borderRadius: 999,
                    border: "none",
                    background: "#ff6b57",
                    color: "#ffffff",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Download size={12} />
                  Unduh
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {bukaModalLog && (
        <div
          onClick={() => setBukaModalLog(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 999,
            background: "rgba(0,0,0,0.55)",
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
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "0.95rem" }}>Semua Log Monitor ({logList.length})</strong>
              <button
                type="button"
                onClick={() => setBukaModalLog(false)}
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
              {logList.length === 0 ? "Belum ada log." : logList.map((b, i) => <div key={i}>{b}</div>)}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setLogList([])}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 12px",
                  borderRadius: 10,
                  border: "1px solid #dfd7cc",
                  background: "#ffffff",
                  color: "#b91c1c",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Trash2 size={14} />
                Bersihkan Log
              </button>
            </div>
          </div>
        </div>
      )}

      {detailItem && (
        <div
          onClick={() => setDetailItem(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,0.55)",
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
              maxHeight: "84vh",
              background: "#fffaf5",
              color: "#141210",
              borderRadius: 22,
              padding: 16,
              border: "1px solid #e6dfd5",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "1rem" }}>Detail Monitor Paket</strong>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "6px 11px",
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

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button
                type="button"
                onClick={() => unduhLaporanMonitorBaru(detailItem)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "none",
                  background: "#ff6b57",
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: "0.78rem",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <Download size={14} />
                Unduh Laporan
              </button>

              <button
                type="button"
                onClick={() => salin(detailItem)}
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid #dfd7cc",
                  background: "#ffffff",
                  color: "#141210",
                  fontWeight: 700,
                  fontSize: "0.78rem",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                {tersalin ? <Check size={14} /> : <Copy size={14} />}
                {tersalin ? "Tersalin" : "Salin Laporan"}
              </button>
            </div>

            <pre
              style={{
                flex: 1,
                overflowY: "auto",
                margin: 0,
                padding: 10,
                borderRadius: 12,
                border: "1px solid #ece5dc",
                background: "#fcfaf7",
                fontSize: "0.72rem",
                lineHeight: 1.5,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {formatLaporanMonitorBaru(detailItem)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
