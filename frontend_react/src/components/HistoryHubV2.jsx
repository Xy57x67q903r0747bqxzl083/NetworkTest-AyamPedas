const EXPORT_LOGO_SRC = `${import.meta.env.BASE_URL || "./"}20261210_182223.jpg`;
function formatSpeedLine(dl, ul, includeLabels = true) {
  const dVal = dl !== null && dl !== undefined ? `${dl} Mbps` : "- Mbps";
  const uVal = ul !== null && ul !== undefined ? `${ul} Mbps` : "- Mbps";
  if (includeLabels) {
    return `Download: ${dVal} • Upload: ${uVal}`;
  }
  return `${dVal} ↓ • ${uVal} ↑`;
}

import React, { useMemo, useState } from "react";
import { Download, Trash2, CheckSquare, Square, Eye, X, Search, Clock } from "lucide-react";

const FORMAT_LIST = ["png", "jpg", "pdf", "xml", "csv", "json", "txt"];


function getTransferTextByMode(item, mode) {
  const dl = item.download ?? item.dl ?? item.downloadMbps ?? item.mbps1 ?? item.down ?? null;
  const ul = item.upload ?? item.ul ?? item.uploadMbps ?? item.mbps2 ?? item.up ?? null;
  const hasDl = dl !== null && dl !== undefined && dl !== "";
  const hasUl = ul !== null && ul !== undefined && ul !== "";
  if (mode === "without_dl_ul" || (!hasDl && !hasUl)) return "";
  if (mode === "with_sentence") {
    const parts = [];
    if (hasDl) parts.push(`Kecepatan download ${dl} Mbps`);
    if (hasUl) parts.push(`kecepatan upload ${ul} Mbps`);
    return parts.join(" dan ");
  }
  if (mode === "without_sentence") {
    return [hasDl ? `${dl} Mbps ↓` : "", hasUl ? `${ul} Mbps ↑` : ""].filter(Boolean).join(" • ");
  }
  return [hasDl ? `Download: ${dl} Mbps` : "", hasUl ? `Upload: ${ul} Mbps` : ""].filter(Boolean).join(" • ");
}

function getItemKind(item) {
  if (!item || typeof item !== "object") return "speed";
  if (item.type === "monitor" || item.script) return "monitor";
  if (item.type === "video" || item.resolution || item.quality) return "video";
  return "speed";
}

function getItemTitle(item) {
  const kind = getItemKind(item);
  if (kind === "monitor") return `Monitor Paket • ${item.script || "monitor.py"}`;
  if (kind === "video") return `Test Video • ${item.resolution || item.quality || "Video"}`;
  const serverName = item.server || item.node || item.serverName || "Node";
  const loc = item.location || item.region || "";
  return `Speedtest • ${item.networkTag || "Internet Rakyat"} • ${serverName}${loc ? ` (${loc})` : ""}`;
}

function getMetrics(item, includeTransfer) {
  const kind = getItemKind(item);
  const dl = item.download ?? item.dl ?? item.downloadMbps ?? item.mbps1 ?? item.down ?? null;
  const ul = item.upload ?? item.ul ?? item.uploadMbps ?? item.mbps2 ?? item.up ?? null;
  const ping = item.ping ?? item.latency ?? null;
  const jitter = item.jitter ?? null;
  const loss = item.loss ?? item.lossPct ?? null;

  const parts = [];
  if (includeTransfer) {
    if (dl !== null && dl !== undefined && dl !== "") parts.push(`Download: ${dl} Mbps`);
    if (ul !== null && ul !== undefined && ul !== "") parts.push(`Upload: ${ul} Mbps`);
  }
  if (kind === "monitor") {
    if (item.total !== undefined) parts.push(`Total: ${item.total}`);
    if (item.ok !== undefined) parts.push(`Berjalan: ${item.ok}`);
    if (item.loss !== undefined) parts.push(`Hilang: ${item.loss}`);
    if (item.lossPct !== undefined) parts.push(`Loss: ${Number(item.lossPct).toFixed(1)}%`);
    if (item.avgMs !== undefined) parts.push(`Avg: ${item.avgMs}ms`);
    if (item.verdict) parts.push(`Status: ${item.verdict}`);
  } else if (kind === "video") {
    if (item.resolution || item.quality) parts.push(`Resolusi: ${item.resolution || item.quality}`);
    if (item.bitrate) parts.push(`Bitrate: ${item.bitrate}`);
    if (item.rebufferCount !== undefined) parts.push(`Rebuffer: ${item.rebufferCount}`);
  } else {
    if (ping !== null && ping !== undefined && ping !== "") parts.push(`Ping: ${ping} ms`);
    if (jitter !== null && jitter !== undefined && jitter !== "") parts.push(`Jitter: ${jitter} ms`);
    if (loss !== null && loss !== undefined && loss !== "") parts.push(`Loss: ${loss}%`);
    if (item.networkTag) parts.push(`Jaringan: ${item.networkTag}`);
  }

  return { dl, ul, ping, jitter, loss, parts };
}

function sanitizeItem(item, includeTransfer) {
  const clone = { ...item };
  if (!includeTransfer) {
    ["download", "dl", "downloadMbps", "mbps1", "down", "upload", "ul", "uploadMbps", "mbps2", "up"].forEach(
      (k) => delete clone[k]
    );
  }
  return clone;
}

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapePdfText(str) {
  return String(str ?? "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function buildPdfBlob(lines) {
  const safeLines = lines.slice(0, 48).map((l) => escapePdfText(l));
  const stream = ["BT", "/F1 11 Tf", "40 760 Td", "16 TL"];
  safeLines.forEach((line, i) => stream.push(i === 0 ? `(${line}) Tj` : `T* (${line}) Tj`));
  stream.push("ET");
  const content = stream.join("\n");

  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const o of objs) {
    offsets.push(pdf.length);
    pdf += o;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i += 1) pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function renderImageBlob(items, includeTransfer, mimeType) {
  return new Promise((resolve) => {
    const width = 820;
    const cardH = 120;
    const gap = 14;
    const pad = 24;
    const height = 74 + pad * 2 + Math.max(1, items.length) * (cardH + gap);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#faf6f0";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#141210";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("Laporan Riwayat Jaringan", pad, pad + 24);
    ctx.fillStyle = "#6b645b";
    ctx.font = "13px sans-serif";
    ctx.fillText(
      `Mode: ${includeTransfer ? "Dengan Download & Upload" : "Tanpa Download & Upload"} • ${items.length} data`,
      pad,
      pad + 48
    );

    items.forEach((it, idx) => {
      const y = 74 + pad + idx * (cardH + gap);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#e5ddd2";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pad, y, width - pad * 2, cardH, 16);
      ctx.fill();
      ctx.stroke();

      const m = getMetrics(it, includeTransfer);
      ctx.fillStyle = "#141210";
      ctx.font = "bold 17px sans-serif";
      ctx.fillText(getItemTitle(it).slice(0, 68), pad + 18, y + 30);
      ctx.fillStyle = "#ff6b57";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(`${it.checkedDate || ""} • ${it.checkedAt || ""}`, pad + 18, y + 54);
      ctx.fillStyle = "#57524c";
      ctx.font = "13px sans-serif";
      const tText = getTransferTextByMode(it, transferMode);
      const rest = m.parts.filter((x) => !x.startsWith("Download:") && !x.startsWith("Upload:")).join(" • ");
      const infoText = [tText, rest].filter(Boolean).join(" • ") || "Tanpa Download & Upload";
      ctx.fillText(infoText.slice(0, 96), pad + 18, y + 84);
    });

    canvas.toBlob((blob) => resolve(blob), mimeType, mimeType === "image/jpeg" ? 0.92 : undefined);
  });
}


const BRAND_LOGO_SRC = "./logo-ayampedas.jpg";


const LOGO_URL = `${import.meta.env.BASE_URL || "./"}logo-ayampedas.jpg`;

export default function HistoryHubV2({
  speedHistory = [],
  monitorHistory = [],
  videoHistory = [],
  onDeleteSelected,
  onClearAll,
}) {
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [transferMode, setTransferMode] = useState("with_dl_ul");
  const [exportTarget, setExportTarget] = useState(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [detailItem, setDetailItem] = useState(null);

  const showDlUlValue = transferMode !== "without_dl_ul";
  const includeTransfer = showDlUlValue;

  const allItems = useMemo(() => {
    const s = (Array.isArray(speedHistory) ? speedHistory : []).map((x, i) => ({
      ...x,
      _id: x.id || `spd-${i}-${x.createdAt || x.checkedAt || ""}`,
      _kind: "speed",
    }));
    const m = (Array.isArray(monitorHistory) ? monitorHistory : []).map((x, i) => ({
      ...x,
      _id: x.id || `mon-${i}-${x.createdAt || x.checkedAt || ""}`,
      _kind: "monitor",
    }));
    const v = (Array.isArray(videoHistory) ? videoHistory : []).map((x, i) => ({
      ...x,
      _id: x.id || `vid-${i}-${x.createdAt || x.checkedAt || ""}`,
      _kind: "video",
    }));
    return [...s, ...m, ...v];
  }, [speedHistory, monitorHistory, videoHistory]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((it) => {
      if (tab === "speed" && it._kind !== "speed") return false;
      if (tab === "monitor" && it._kind !== "monitor") return false;
      if (tab === "video" && it._kind !== "video") return false;
      if (!q) return true;
      return JSON.stringify(it).toLowerCase().includes(q);
    });
  }, [allItems, tab, query]);

  const batchItems = useMemo(() => {
    if (selectedIds.length > 0) return filteredItems.filter((it) => selectedIds.includes(it._id));
    return filteredItems;
  }, [filteredItems, selectedIds]);

  const runExport = async (items, fmt) => {
    if (!items || items.length === 0) return;
    const stamp = Date.now();
    const isBatch = items.length > 1;
    const prefix = isBatch ? `riwayat_batch_${stamp}` : `riwayat_${stamp}`;

    if (fmt === "png" || fmt === "jpg") {
      const mime = fmt === "jpg" ? "image/jpeg" : "image/png";
      const blob = await renderImageBlob(items, includeTransfer, mime);
      if (blob) triggerDownload(blob, `${prefix}.${fmt}`);
      setExportTarget(null);
      return;
    }

    const cleanList = items.map((it) => sanitizeItem(it, includeTransfer));
    if (fmt === "xml") {
      const nodes = cleanList
        .map((it) => {
          const fields = Object.entries(it)
            .filter(([k]) => !k.startsWith("_"))
            .map(([k, v]) => `    <${k}>${escapeXml(Array.isArray(v) ? v.join(" | ") : v)}</${k}>`)
            .join("\n");
          return `  <item>\n${fields}\n  </item>`;
        })
        .join("\n");
      triggerDownload(
        new Blob(
          [`<?xml version="1.0" encoding="UTF-8"?>\n<historyReport mode="${escapeXml(transferMode)}">\n${nodes}\n</historyReport>`],
          { type: "application/xml;charset=utf-8" }
        ),
        `${prefix}.xml`
      );
      setExportTarget(null);
      return;
    }

    if (fmt === "csv") {
      const headers = includeTransfer
        ? ["Judul", "Tanggal", "Jam", "Download (Mbps)", "Upload (Mbps)", "Detail"]
        : ["Judul", "Tanggal", "Jam", "Detail"];
      const rows = items.map((it) => {
        const m = getMetrics(it, includeTransfer);
        return includeTransfer
          ? [getItemTitle(it), it.checkedDate || "", it.checkedAt || "", m.dl ?? "", m.ul ?? "", m.parts.join(" | ")]
          : [getItemTitle(it), it.checkedDate || "", it.checkedAt || "", m.parts.join(" | ")];
      });
      const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
      triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${prefix}.csv`);
      setExportTarget(null);
      return;
    }

    if (fmt === "json") {
      triggerDownload(
        new Blob([JSON.stringify(isBatch ? cleanList : cleanList[0], null, 2)], {
          type: "application/json;charset=utf-8",
        }),
        `${prefix}.json`
      );
      setExportTarget(null);
      return;
    }

    const lines = [];
    items.forEach((it, idx) => {
      const m = getMetrics(it, includeTransfer);
      lines.push(`${isBatch ? `#${idx + 1} ` : ""}${getItemTitle(it)} (${it.checkedDate || ""} ${it.checkedAt || ""})`);
      const tText = getTransferTextByMode(it, transferMode);
      const rest = m.parts.filter((x) => !x.startsWith("Download:") && !x.startsWith("Upload:")).join(" • ");
      lines.push([tText, rest].filter(Boolean).join(" • ") || "Tanpa Download & Upload");
    });

    if (fmt === "pdf") {
      triggerDownload(buildPdfBlob(lines), `${prefix}.pdf`);
    } else {
      triggerDownload(new Blob([lines.join("\n\n")], { type: "text/plain;charset=utf-8" }), `${prefix}.txt`);
    }
    setExportTarget(null);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDeleteSelectedClick = () => {
    if (!selectMode) return setSelectMode(true);
    if (selectedIds.length > 0 && typeof onDeleteSelected === "function") onDeleteSelected(selectedIds);
    setSelectedIds([]);
    setSelectMode(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingBottom: 96 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {[
          { key: "all", label: `Semua (${allItems.length})` },
          { key: "speed", label: `Speed (${speedHistory.length})` },
          { key: "monitor", label: `Monitor (${monitorHistory.length})` },
          { key: "video", label: `Video (${videoHistory.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            style={{
              padding: "9px 6px",
              borderRadius: 999,
              border: tab === t.key ? "1px solid #ff6b57" : "1px solid #e5ddd2",
              background: tab === t.key ? "#fff2ef" : "#fffaf5",
              color: tab === t.key ? "#e04b38" : "#141210",
              fontWeight: 700,
              fontSize: "0.74rem",
              cursor: "pointer",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        <button
          type="button"
          onClick={() => batchItems.length > 0 && setExportTarget(batchItems)}
          disabled={batchItems.length === 0}
          style={{ padding: "10px 8px", borderRadius: 12, border: "1px solid #e5ddd2", background: "#fffaf5", color: "#141210", fontWeight: 700, fontSize: "0.75rem", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5 }}
        >
          <Download size={14} /> Unduh ({batchItems.length})
        </button>

        <button
          type="button"
          onClick={handleDeleteSelectedClick}
          style={{ padding: "10px 8px", borderRadius: 12, border: "1px solid #e5ddd2", background: selectMode ? "#fff2ef" : "#fffaf5", color: "#141210", fontWeight: 700, fontSize: "0.75rem", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5 }}
        >
          {selectMode ? <CheckSquare size={14} /> : <Square size={14} />}
          {selectMode ? `Hapus (${selectedIds.length})` : "Pilih Hapus"}
        </button>

        <button
          type="button"
          onClick={() => typeof onClearAll === "function" && onClearAll()}
          style={{ padding: "10px 8px", borderRadius: 12, border: "1px solid #e5ddd2", background: "#fffaf5", color: "#141210", fontWeight: 700, fontSize: "0.75rem", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5 }}
        >
          <Trash2 size={14} /> Hapus Semua
        </button>
      </div>

      <div style={{ position: "relative" }}>
        <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#7a7268" }} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari tanggal, jam, script, resolusi..."
          style={{ width: "100%", padding: "10px 12px 10px 36px", borderRadius: 12, border: "1px solid #e5ddd2", background: "#fffaf5", color: "#141210", fontSize: "0.82rem" }}
        />
      </div>

      {filteredItems.length === 0 ? (
        <div style={{ padding: 24, borderRadius: 18, background: "#fffaf5", border: "1px solid #e5ddd2", textAlign: "center", fontSize: "0.82rem", color: "#57524c" }}>
          Belum ada riwayat tersimpan.
        </div>
      ) : (
        filteredItems.map((it) => {
          const m = getMetrics(it, includeTransfer);
          const isChecked = selectedIds.includes(it._id);
          return (
            <div
              key={it._id}
              style={{ padding: 16, borderRadius: 20, background: "#fffaf5", border: isChecked ? "1.5px solid #ff6b57" : "1px solid #e5ddd2", display: "flex", flexDirection: "column", gap: 8 }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                  {selectMode && <input type="checkbox" checked={isChecked} onChange={() => toggleSelect(it._id)} style={{ marginTop: 4 }} />}
                  <strong style={{ fontSize: "0.92rem", color: "#141210", lineHeight: 1.35 }}>{getItemTitle(it)}</strong>
                </div>
                <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => setExportTarget([it])}
                    style={{ padding: "7px 10px", borderRadius: 12, border: "1px solid #e5ddd2", background: "#ffffff", color: "#141210", fontWeight: 700, fontSize: "0.72rem", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <Download size={13} /> Unduh
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailItem(it)}
                    style={{ padding: "7px 10px", borderRadius: 12, border: "1px solid #e5ddd2", background: "#ffffff", color: "#141210", fontWeight: 700, fontSize: "0.72rem", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <Eye size={13} /> Detail
                  </button>
                </div>
              </div>

              <div style={{ textAlign: "center", fontSize: "0.76rem", fontWeight: 700, color: "#e04b38", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                <Clock size={12} /> {it.checkedDate || "-"} • {it.checkedAt || "-"}
              </div>

              {includeTransfer && (m.dl !== null || m.ul !== null) && (
                <div style={{ textAlign: "center", fontSize: "0.88rem", fontWeight: 800, color: "#141210" }}>
                  {m.dl ?? "--"} Mbps ↓ • {m.ul ?? "--"} Mbps ↑
                </div>
              )}

              <div style={{ textAlign: "center", fontSize: "0.76rem", color: "#57524c" }}>
                {m.parts.length > 0 ? m.parts.join(" • ") : "Mode tanpa Download & Upload"}
              </div>
            </div>
          );
        })
      )}

      {exportTarget && (
        <div
          onClick={() => setExportTarget(null)}
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 400, background: "#fffaf5", color: "#141210", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "0.92rem" }}>Pilih Unduhan ({exportTarget.length} data)</strong>
              <button
                type="button"
                onClick={() => setExportTarget(null)}
                style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 10px", borderRadius: 999, border: "1px solid #dfd7cc", background: "#ffffff", color: "#141210", fontSize: "0.72rem", fontWeight: 700 }}
              >
                <X size={13} /> Tutup
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {[
                { id: "with_dl_ul", label: "Dengan download & upload" },
                { id: "without_dl_ul", label: "Tanpa download & upload" },
                { id: "with_sentence", label: "Dengan Kalimat download & upload" },
                { id: "without_sentence", label: "Tanpa Kalimat download & upload" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTransferMode(opt.id)}
                  style={{
                    padding: "8px 8px",
                    borderRadius: 12,
                    border: transferMode === opt.id ? "1.5px solid #ff6b57" : "1px solid #e5ddd2",
                    background: transferMode === opt.id ? "#fff2ef" : "#ffffff",
                    color: transferMode === opt.id ? "#e04b38" : "#141210",
                    fontWeight: 700,
                    fontSize: "0.7rem",
                    lineHeight: 1.25,
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              {FORMAT_LIST.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => runExport(exportTarget, fmt)}
                  style={{
                    padding: "10px 6px",
                    borderRadius: 12,
                    border: "1px solid #e5ddd2",
                    background: "#ffffff",
                    color: "#141210",
                    fontWeight: 800,
                    fontSize: "0.75rem",
                  }}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {detailItem && (
        <div
          onClick={() => setDetailItem(null)}
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 460, maxHeight: "82vh", background: "#fffaf5", color: "#141210", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ color: "#141210" }}>Detail Riwayat</strong>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 10px", borderRadius: 999, border: "1px solid #dfd7cc", background: "#ffffff", color: "#141210", fontSize: "0.74rem", fontWeight: 700 }}
              >
                <X size={14} /> Tutup
              </button>
            </div>
            <pre style={{ flex: 1, overflowY: "auto", margin: 0, padding: 10, borderRadius: 12, border: "1px solid #ece5dc", background: "#fcfaf7", color: "#141210", fontSize: "0.72rem", whiteSpace: "pre-wrap" }}>
              {JSON.stringify(sanitizeItem(detailItem, includeTransfer), null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
