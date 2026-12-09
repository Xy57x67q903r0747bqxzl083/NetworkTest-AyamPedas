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

const DAFTAR_SKRIP_BARU = [
  { id: "run_all_monitor.py", label: "run_all_monitor.py" },
  { id: "gateway_monitor.py", label: "gateway_monitor.py" },
  { id: "dns_monitor.py", label: "dns_monitor.py" },
];

export default function MonitorPaketPanelBaru({ onSaved }) {
  const intervalRef = useRef(null);
  const sibukRef = useRef(false);
  const rttRef = useRef([]);

  const [skripId, setSkripId] = useState(DAFTAR_SKRIP_BARU[0].id);
  const [berjalan, setBerjalan] = useState(false);
  const [totalPaket, setTotalPaket] = useState(0);
  const [paketAktif, setPaketAktif] = useState(0);
  const [paketHilang, setPaketHilang] = useState(0);
  const [logList, setLogList] = useState([]);
  const [sudahDisimpan, setSudahDisimpan] = useState(false);
  const [bukaModalLog, setBukaModalLog] = useState(false);
  const [riwayatBaru, setRiwayatBaru] = useState(() => ambilRiwayatMonitorBaru());
  const [itemTerpilih, setItemTerpilih] = useState(null);
  const [tersalin, setTersalin] = useState(false);

  const persenLoss =
    totalPaket > 0 ? ((paketHilang / totalPaket) * 100).toFixed(1) : "0.0";
  const bisaSimpan = totalPaket > 0 || logList.length > 0;

  const hentikanInterval = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    sibukRef.current = false;
  };

  useEffect(() => {
    return () => hentikanInterval();
  }, []);

  const jamSekarang = () =>
    new Date()
      .toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
      .replace(/\./g, ".");

  const mulaiMonitorBaru = async () => {
    if (berjalan) return;
    hentikanInterval();
    rttRef.current = [];

    const skripDipilih =
      DAFTAR_SKRIP_BARU.find((s) => s.id === skripId) || DAFTAR_SKRIP_BARU[0];

    setSudahDisimpan(false);
    setBerjalan(true);
    setTotalPaket(0);
    setPaketAktif(0);
    setPaketHilang(0);
    setLogList([`[${jamSekarang()}] ${skripDipilih.label} Memulai monitor paket...`]);

    let urut = 0;
    let total = 0;
    let ok = 0;
    let hilang = 0;

    intervalRef.current = setInterval(async () => {
      if (sibukRef.current) return;
      sibukRef.current = true;

      const mulai = performance.now();
      const terhubung = await checkNetworkReachable(2000);
      const durasiMs = Math.max(15, Math.round(performance.now() - mulai));

      sibukRef.current = false;
      if (!intervalRef.current) return;

      urut += 1;
      total += 1;

      if (!terhubung) {
        hilang += 1;
        const lossKini = ((hilang / total) * 100).toFixed(1);
        setTotalPaket(total);
        setPaketHilang(hilang);
        setLogList((prev) => [
          `[${jamSekarang()}] ${skripDipilih.label} #${urut} OFFLINE / LOSS (Loss ${lossKini}%)`,
          ...prev,
        ]);
        hentikanInterval();
        setBerjalan(false);
        return;
      }

      ok += 1;
      rttRef.current.push(durasiMs);
      const lossKini = ((hilang / total) * 100).toFixed(1);
      const baris = `[${jamSekarang()}] ${skripDipilih.label} #${urut} ${durasiMs}ms (Loss ${lossKini}%)`;

      setTotalPaket(total);
      setPaketAktif(ok);
      setLogList((prev) => [baris, ...prev]);
    }, 800);
  };

  const stopMonitorBaru = () => {
    hentikanInterval();
    setBerjalan(false);
  };

  const ulangMonitorBaru = () => {
    hentikanInterval();
    rttRef.current = [];
    setBerjalan(false);
    setTotalPaket(0);
    setPaketAktif(0);
    setPaketHilang(0);
    setLogList([]);
    setSudahDisimpan(false);
  };

  const simpanHasilBaru = () => {
    if (!bisaSimpan) return;
    const waktu = new Date();
    const angkaLoss = Number(persenLoss);
    const status =
      angkaLoss === 0 ? "Stabil" : angkaLoss <= 10 ? "Cukup" : "Loss Tinggi";
    const daftarRtt = rttRef.current;
    const rataMs =
      daftarRtt.length > 0
        ? Math.round(daftarRtt.reduce((a, b) => a + b, 0) / daftarRtt.length)
        : 0;
    const minMs = daftarRtt.length > 0 ? Math.min(...daftarRtt) : 0;
    const maksMs = daftarRtt.length > 0 ? Math.max(...daftarRtt) : 0;

    const rekaman = {
      id: `mon-baru-${Date.now()}`,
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
      checkedDate: waktu.toLocaleDateString("id-ID"),
      checkedDateIso: waktu.toISOString().slice(0, 10),
      createdAt: waktu.toISOString(),
    };

    const hasilDaftar = simpanRiwayatMonitorBaru(rekaman);
    setRiwayatBaru(hasilDaftar);
    setSudahDisimpan(true);
    if (typeof onSaved === "function") {
      onSaved(rekaman);
    }
  };

  const salinTeksLaporan = async (item) => {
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
              onClick={ulangMonitorBaru}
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
            {DAFTAR_SKRIP_BARU.map((s) => (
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
              {totalPaket}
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
              {paketAktif}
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
                color: paketHilang > 0 ? "#b91c1c" : "#141210",
              }}
            >
              {paketHilang}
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
                color: paketHilang > 0 ? "#b91c1c" : "#141210",
              }}
            >
              {persenLoss}%
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            onClick={berjalan ? stopMonitorBaru : mulaiMonitorBaru}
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
            onClick={simpanHasilBaru}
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
            {sudahDisimpan ? "Tersimpan ke History" : "Simpan Hasil"}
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
                const merah = baris.includes("LOSS") || baris.includes("OFFLINE");
                return (
                  <div
                    key={idx}
                    style={{
                      color: merah ? "#b91c1c" : undefined,
                      fontWeight: merah ? 700 : 400,
                    }}
                  >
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
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
          <strong style={{ fontSize: "0.94rem" }}>
            Riwayat & Laporan Monitor ({riwayatBaru.length})
          </strong>
          {riwayatBaru.length > 0 && (
            <button
              type="button"
              onClick={() => setRiwayatBaru(hapusRiwayatMonitorBaru())}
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

        {riwayatBaru.length === 0 ? (
          <div style={{ fontSize: "0.78rem", color: "#57524c", textAlign: "center", padding: 10 }}>
            Klik &ldquo;Simpan Hasil&rdquo; untuk membuat laporan riwayat monitor.
          </div>
        ) : (
          riwayatBaru.map((item) => (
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
                  onClick={() => setItemTerpilih(item)}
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
              {logList.length === 0
                ? "Belum ada log."
                : logList.map((baris, idx) => (
                    <div key={idx}>{baris}</div>
                  ))}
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

      {itemTerpilih && (
        <div
          onClick={() => setItemTerpilih(null)}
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
                onClick={() => setItemTerpilih(null)}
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

            <div style={{ fontSize: "0.76rem", color: "#57524c", textAlign: "center" }}>
              Waktu Cek: <strong>{itemTerpilih.checkedDate} • {itemTerpilih.checkedAt}</strong> • {itemTerpilih.script} • <strong>{itemTerpilih.verdict}</strong>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 14, border: "1px solid #ece5dc", background: "#ffffff", textAlign: "center" }}>
                <div style={{ fontSize: "0.72rem", color: "#57524c" }}>Total / Berjalan</div>
                <div style={{ fontSize: "1rem", fontWeight: 800 }}>{itemTerpilih.ok} / {itemTerpilih.total}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 14, border: "1px solid #ece5dc", background: "#ffffff", textAlign: "center" }}>
                <div style={{ fontSize: "0.72rem", color: "#57524c" }}>Persentase Loss</div>
                <div style={{ fontSize: "1rem", fontWeight: 800 }}>{Number(itemTerpilih.lossPct || 0).toFixed(1)}% ({itemTerpilih.loss})</div>
              </div>
              <div style={{ padding: 12, borderRadius: 14, border: "1px solid #ece5dc", background: "#ffffff", textAlign: "center" }}>
                <div style={{ fontSize: "0.72rem", color: "#57524c" }}>Rata-rata Latensi</div>
                <div style={{ fontSize: "1rem", fontWeight: 800 }}>{itemTerpilih.avgMs || 0}ms</div>
              </div>
              <div style={{ padding: 12, borderRadius: 14, border: "1px solid #ece5dc", background: "#ffffff", textAlign: "center" }}>
                <div style={{ fontSize: "0.72rem", color: "#57524c" }}>Status</div>
                <div style={{ fontSize: "1rem", fontWeight: 800 }}>{itemTerpilih.verdict}</div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button
                type="button"
                onClick={() => unduhLaporanMonitorBaru(itemTerpilih)}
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
                onClick={() => salinTeksLaporan(itemTerpilih)}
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
              {formatLaporanMonitorBaru(itemTerpilih)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
