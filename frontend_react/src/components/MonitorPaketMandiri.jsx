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

const KEY_MANDIRI = "paket_mandiri_v1";

const SKRIP_OPSI = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py" },
  { id: "gateway_monitor.py", label: "gateway_monitor.py" },
  { id: "dns_monitor.py", label: "dns_monitor.py" },
];

function bacaStorageMandiri() {
  try {
    const raw = window.localStorage.getItem(KEY_MANDIRI);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function tulisStorageMandiri(list) {
  try {
    window.localStorage.setItem(KEY_MANDIRI, JSON.stringify(list));
  } catch {
    // Abaikan error storage
  }
}

function susunTeksLaporan(item) {
  const tgl = item.checkedDate || "-";
  const jam = item.checkedAt || "-";
  const skrip = item.script || "run_all_monitor.py";
  const total = Number(item.total || 0);
  const ok = Number(item.ok || 0);
  const loss = Number(item.loss || 0);
  const pct = Number(item.lossPct || 0).toFixed(1);
  const avg = Number(item.avgMs || 0);
  const status = item.verdict || "Stabil";
  const logs = Array.isArray(item.logs) && item.logs.length > 0 ? item.logs : ["(Tidak ada log)"];

  return [
    "LAPORAN RIWAYAT MONITOR PAKET",
    `[MONITOR PAKET] ${tgl} ${jam} • ${skrip}`,
    `Status: ${status} • Total: ${total} • Berjalan: ${ok} • Hilang: ${loss} • Loss: ${pct}% • Rata-rata: ${avg}ms`,
    "",
    "LOG PAKET:",
    ...logs,
  ].join("\n");
}

function unduhFileLaporan(item) {
  const isi = susunTeksLaporan(item);
  const blob = new Blob([isi], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `laporan_monitor_${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function MonitorPaketMandiri() {
  const timerRef = useRef(null);
  const sibukRef = useRef(false);
  const rttRef = useRef([]);

  const [skrip, setSkrip] = useState(SKRIP_OPSI[0].id);
  const [jalan, setJalan] = useState(false);
  const [totalPaket, setTotalPaket] = useState(0);
  const [paketAktif, setPaketAktif] = useState(0);
  const [paketHilang, setPaketHilang] = useState(0);
  const [logs, setLogs] = useState([]);
  const [tersimpan, setTersimpan] = useState(false);
  const [modalLog, setModalLog] = useState(false);
  const [daftarSimpan, setDaftarSimpan] = useState(() => bacaStorageMandiri());
  const [itemDetail, setItemDetail] = useState(null);
  const [disalin, setDisalin] = useState(false);

  const lossPctText =
    totalPaket > 0 ? ((paketHilang / totalPaket) * 100).toFixed(1) : "0.0";
  const bolehSimpan = totalPaket > 0 || logs.length > 0;

  const bersihkanTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    sibukRef.current = false;
  };

  useEffect(() => {
    return () => bersihkanTimer();
  }, []);

  const jam = () =>
    new Date()
      .toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
      .replace(/\./g, ".");

  const mulai = async () => {
    if (jalan) return;
    bersihkanTimer();
    rttRef.current = [];

    setTersimpan(false);
    setJalan(true);
    setTotalPaket(0);
    setPaketAktif(0);
    setPaketHilang(0);
    setLogs([`[${jam()}] ${skrip} Memulai monitor paket...`]);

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
        const lossNow = ((hilang / tot) * 100).toFixed(1);
        setTotalPaket(tot);
        setPaketHilang(hilang);
        setLogs((prev) => [
          `[${jam()}] ${skrip} #${seq} OFFLINE / LOSS (Loss ${lossNow}%)`,
          ...prev,
        ]);
        bersihkanTimer();
        setJalan(false);
        return;
      }

      ok += 1;
      rttRef.current.push(ms);
      const lossNow = ((hilang / tot) * 100).toFixed(1);
      setTotalPaket(tot);
      setPaketAktif(ok);
      setLogs((prev) => [
        `[${jam()}] ${skrip} #${seq} ${ms}ms (Loss ${lossNow}%)`,
        ...prev,
      ]);
    }, 800);
  };

  const hentikan = () => {
    bersihkanTimer();
    setJalan(false);
  };

  const ulang = () => {
    bersihkanTimer();
    rttRef.current = [];
    setJalan(false);
    setTotalPaket(0);
    setPaketAktif(0);
    setPaketHilang(0);
    setLogs([]);
    setTersimpan(false);
  };

  const simpan = () => {
    if (!bolehSimpan) return;
    const now = new Date();
    const angkaLoss = Number(lossPctText);
    const status =
      angkaLoss === 0 ? "Stabil" : angkaLoss <= 10 ? "Cukup" : "Loss Tinggi";
    const rtts = rttRef.current;
    const avgMs =
      rtts.length > 0
        ? Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length)
        : 0;

    const baru = {
      id: `mandiri-${Date.now()}`,
      script: skrip,
      total: totalPaket,
      ok: paketAktif,
      loss: paketHilang,
      lossPct: angkaLoss,
      avgMs,
      verdict: status,
      logs: [...logs],
      checkedDate: now.toLocaleDateString("id-ID"),
      checkedAt: jam(),
    };

    const next = [baru, ...daftarSimpan].slice(0, 50);
    setDaftarSimpan(next);
    tulisStorageMandiri(next);
    setTersimpan(true);
  };

  const salin = async (item) => {
    try {
      await navigator.clipboard.writeText(susunTeksLaporan(item));
      setDisalin(true);
      setTimeout(() => setDisalin(false), 1800);
    } catch {
      setDisalin(false);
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
              onClick={() => setModalLog(true)}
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
            value={skrip}
            disabled={jalan}
            onChange={(e) => setSkrip(e.target.value)}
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
            {SKRIP_OPSI.map((s) => (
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
              {lossPctText}%
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            onClick={jalan ? hentikan : mulai}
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
            {jalan ? <Square size={15} /> : <Play size={15} />}
            {jalan ? "Hentikan Monitor" : "Mulai Monitor"}
          </button>

          <button
            type="button"
            onClick={simpan}
            disabled={!bolehSimpan}
            style={{
              width: "100%",
              padding: "11px 16px",
              borderRadius: 12,
              border: "1px solid #dfd7cc",
              background: bolehSimpan ? "#ffffff" : "#f5f0e8",
              color: bolehSimpan ? "#141210" : "#8a8278",
              fontWeight: 700,
              fontSize: "0.85rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: bolehSimpan ? "pointer" : "not-allowed",
            }}
          >
            <BookmarkPlus size={15} />
            {tersimpan ? "Tersimpan ke History" : "Simpan Hasil"}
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
            maxHeight: 170,
            overflowY: "auto",
            fontFamily: logs.length > 0 ? "monospace" : "inherit",
          }}
        >
          {logs.length === 0
            ? "Belum ada log."
            : logs.map((baris, idx) => {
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
          <strong style={{ fontSize: "0.94rem" }}>
            Riwayat & Laporan Monitor ({daftarSimpan.length})
          </strong>
          {daftarSimpan.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDaftarSimpan([]);
                tulisStorageMandiri([]);
              }}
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

        {daftarSimpan.length === 0 ? (
          <div style={{ fontSize: "0.78rem", color: "#57524c", textAlign: "center", padding: 10 }}>
            Klik &ldquo;Simpan Hasil&rdquo; untuk membuat laporan riwayat monitor.
          </div>
        ) : (
          daftarSimpan.map((item) => (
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
                  onClick={() => setItemDetail(item)}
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
                  onClick={() => unduhFileLaporan(item)}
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

      {modalLog && (
        <div
          onClick={() => setModalLog(false)}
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
              <strong style={{ fontSize: "0.95rem" }}>Semua Log Monitor ({logs.length})</strong>
              <button
                type="button"
                onClick={() => setModalLog(false)}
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
              {logs.length === 0 ? "Belum ada log." : logs.map((b, i) => <div key={i}>{b}</div>)}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setLogs([])}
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

      {itemDetail && (
        <div
          onClick={() => setItemDetail(null)}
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
                onClick={() => setItemDetail(null)}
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
                onClick={() => unduhFileLaporan(itemDetail)}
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
                onClick={() => salin(itemDetail)}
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
                {disalin ? <Check size={14} /> : <Copy size={14} />}
                {disalin ? "Tersalin" : "Salin Laporan"}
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
              {susunTeksLaporan(itemDetail)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
