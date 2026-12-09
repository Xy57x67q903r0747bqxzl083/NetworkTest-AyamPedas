export function formatMonitorReportText(item = {}, networkLabel = "Internet Rakyat") {
  const scriptName = item.script || item.profile || "run_all_monitor.py";
  const netTag = item.networkTag || networkLabel || "Jaringan Aktif";

  const dateText =
    item.checkedDate ||
    (item.createdAt ? new Date(item.createdAt).toLocaleDateString("id-ID") : "-");
  const timeText =
    item.checkedAt ||
    (item.createdAt
      ? new Date(item.createdAt)
          .toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
          .replace(/\./g, ".")
      : "-");

  const total = Number(item.total ?? item.totalPackets ?? 0);
  const ok = Number(item.ok ?? item.activePackets ?? item.sentPackets ?? 0);
  const loss = Number(item.loss ?? item.lostPackets ?? 0);
  const lossPctNum =
    typeof item.lossPct === "number" && !Number.isNaN(item.lossPct)
      ? item.lossPct.toFixed(1)
      : total > 0
      ? ((loss / total) * 100).toFixed(1)
      : "0.0";

  const avgMs = Number(item.avgMs ?? 0);
  const minMs = Number(item.minMs ?? 0);
  const maxMs = Number(item.maxMs ?? 0);
  const verdict =
    item.verdict ||
    item.status ||
    (Number(lossPctNum) === 0 ? "Stabil" : Number(lossPctNum) <= 10 ? "Cukup" : "Loss Tinggi");

  const logs = Array.isArray(item.logs) ? item.logs : [];

  return [
    "LAPORAN RIWAYAT MONITOR PAKET",
    `[MONITOR PAKET] ${dateText} ${timeText} • ${netTag}`,
    `Skrip: ${scriptName} • Status: ${verdict}`,
    `Ringkasan: Total ${total} • Berjalan ${ok} • Hilang ${loss} • Loss ${lossPctNum}%`,
    `Latensi: Rata-rata ${avgMs}ms • Min ${minMs}ms • Maks ${maxMs}ms`,
    "",
    "LOG PAKET:",
    ...(logs.length > 0 ? logs : ["(Tidak ada log paket tercatat)"]),
  ].join("\n");
}

export function downloadMonitorReportFile(item = {}, networkLabel = "Internet Rakyat") {
  const content = formatMonitorReportText(item, networkLabel);
  const safeScript = String(item.script || "monitor_paket")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .toLowerCase();
  const stamp = (item.checkedDateIso || new Date().toISOString().slice(0, 10)).replace(
    /[^0-9-]/g,
    ""
  );
  const filename = `laporan_${safeScript}_${stamp}.txt`;

  try {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { ok: true, filename, content };
  } catch {
    return { ok: false, filename, content };
  }
}
