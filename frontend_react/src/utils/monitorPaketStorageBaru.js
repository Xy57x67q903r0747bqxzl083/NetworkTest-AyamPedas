const STORAGE_KEY_BARU = "ir_monitor_paket_riwayat_v1";

function bersihkanTeks(nilai, cadangan = "-") {
  if (nilai === undefined || nilai === null) return cadangan;
  const teks = String(nilai).trim();
  if (!teks || teks === "undefined" || teks === "null" || teks === "NaN") {
    return cadangan;
  }
  return teks;
}

export function ambilRiwayatMonitorBaru() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BARU);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function simpanRiwayatMonitorBaru(item) {
  const sekarang = ambilRiwayatMonitorBaru();
  const daftarBaru = [item, ...sekarang].slice(0, 100);
  try {
    localStorage.setItem(STORAGE_KEY_BARU, JSON.stringify(daftarBaru));
  } catch {
    // Abaikan jika penyimpanan penuh
  }
  return daftarBaru;
}

export function hapusRiwayatMonitorBaru() {
  try {
    localStorage.removeItem(STORAGE_KEY_BARU);
  } catch {
    // Abaikan error
  }
  return [];
}

export function formatLaporanMonitorBaru(item = {}, namaJaringan = "Internet Rakyat") {
  const skrip = bersihkanTeks(item.script || item.profile, "run_all_monitor.py");
  const jaringan = bersihkanTeks(item.networkTag, bersihkanTeks(namaJaringan, "Internet Rakyat"));
  const tanggal = bersihkanTeks(
    item.checkedDate,
    item.createdAt ? new Date(item.createdAt).toLocaleDateString("id-ID") : "-"
  );
  const jam = bersihkanTeks(
    item.checkedAt,
    item.createdAt
      ? new Date(item.createdAt)
          .toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
          .replace(/\./g, ".")
      : "-"
  );

  const total = Number(item.total ?? item.totalPackets ?? 0) || 0;
  const berjalan = Number(item.ok ?? item.activePackets ?? 0) || 0;
  const hilang = Number(item.loss ?? item.lostPackets ?? 0) || 0;
  const lossPersen =
    typeof item.lossPct === "number" && !Number.isNaN(item.lossPct)
      ? item.lossPct.toFixed(1)
      : total > 0
      ? ((hilang / total) * 100).toFixed(1)
      : "0.0";

  const rataMs = Number(item.avgMs ?? 0) || 0;
  const minMs = Number(item.minMs ?? 0) || 0;
  const maksMs = Number(item.maxMs ?? 0) || 0;
  const status = bersihkanTeks(
    item.verdict || item.status,
    Number(lossPersen) === 0 ? "Stabil" : Number(lossPersen) <= 10 ? "Cukup" : "Loss Tinggi"
  );

  const logList = Array.isArray(item.logs) ? item.logs.filter(Boolean) : [];

  return [
    "LAPORAN RIWAYAT MONITOR PAKET",
    `[MONITOR PAKET] ${tanggal} ${jam} • ${jaringan}`,
    `Skrip: ${skrip} (${status}) • Total: ${total} • Berjalan: ${berjalan} • Hilang: ${hilang}`,
    `Performa: Loss ${lossPersen}% • Latensi Rata-rata ${rataMs}ms (Min ${minMs}ms / Maks ${maksMs}ms)`,
    "",
    "LOG PAKET:",
    ...(logList.length > 0 ? logList : ["(Tidak ada log paket tercatat)"]),
  ].join("\n");
}

export function unduhLaporanMonitorBaru(item = {}, namaJaringan = "Internet Rakyat") {
  const isi = formatLaporanMonitorBaru(item, namaJaringan);
  const namaAman = bersihkanTeks(item.script || "monitor_paket", "monitor_paket")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .toLowerCase();
  const tglFile = bersihkanTeks(
    item.checkedDateIso || new Date().toISOString().slice(0, 10),
    "riwayat"
  ).replace(/[^0-9-]/g, "");
  const namaFile = `laporan_${namaAman}_${tglFile}.txt`;

  const blob = new Blob([isi], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = namaFile;
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return namaFile;
}
