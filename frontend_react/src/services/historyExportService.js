function hasValue(val) {
  return val !== null && val !== undefined && String(val).trim() !== "" && String(val) !== "--";
}

function formatSpeedSummary(h, labelStyle = "plain") {
  const hasDl = hasValue(h.downloadMbps);
  const hasUl = hasValue(h.uploadMbps);

  if (labelStyle === "with_labels") {
    const parts = [];
    if (hasDl) parts.push(`Download ${h.downloadMbps} Mbps`);
    if (hasUl) parts.push(`Upload ${h.uploadMbps} Mbps`);
    return parts.length > 0 ? parts.join(" • ") : "Speed Test";
  }

  const vals = [];
  if (hasDl) vals.push(`${h.downloadMbps} Mbps`);
  if (hasUl) vals.push(`${h.uploadMbps} Mbps`);
  return vals.length > 0 ? vals.join(" • ") : "Speed Test";
}

function buildItemLines(item, labelStyle = "plain") {
  const datePart = item.data.checkedDate ? `${item.data.checkedDate} ` : "";
  if (item.kind === "speed") {
    const h = item.data;
    const speedLine = formatSpeedSummary(h, labelStyle);
    return [
      `[KECEPATAN] ${datePart}${h.checkedAt} • ${h.networkTag || "Internet Rakyat"}`,
      `Server : ${h.server}`,
      `Speed  : ${speedLine}`,
      `Latensi: Ping ${h.pingMs} ms • Jitter ${h.jitterMs} ms • ${h.streams || 2}x`,
    ];
  }
  if (item.kind === "video") {
    const v = item.data;
    return [
      `[TEST VIDEO] ${datePart}${v.checkedAt} • ${v.networkTag || "Internet Rakyat"}`,
      `Resolusi: ${v.maxRes} (${v.tierLabel}) • Profil: ${v.profileLabel || "Auto"}`,
      `Performa: ~${v.measuredMbps} Mbps • Muat ${v.loadMs}ms • Buffer ${v.bufPct}`,
    ];
  }
  const m = item.data;
  const base = [
    `[MONITOR PAKET] ${datePart}${m.checkedAt} • ${m.networkTag || "Internet Rakyat"}`,
    `Skrip  : ${m.script}`,
    `Ringkas: Total ${m.total} • OK ${m.ok} • Loss ${m.loss} (${m.lossPct}%)`,
    `Detail : ${m.lastDetail || "-"}`,
  ];
  if (Array.isArray(m.logs) && m.logs.length > 0) {
    base.push("Log    :");
    m.logs.slice(0, 12).forEach((ln) => base.push(`  ${ln}`));
  }
  return base;
}

function buildReportLines(target, labelStyle = "plain") {
  if (target.isBatch) {
    const lines = [
      `LAPORAN ${(target.scopeLabel || "RIWAYAT").toUpperCase()}`,
      `Total Item: ${target.items.length} • Diekspor: ${new Date().toLocaleString("id-ID")}`,
      "----------------------------------------",
    ];
    target.items.forEach((it, idx) => {
      lines.push(`#${idx + 1}`);
      lines.push(...buildItemLines(it, labelStyle));
      if (idx < target.items.length - 1) lines.push("----------------------------------------");
    });
    return lines;
  }

  return [
    target.kind === "speed"
      ? "LAPORAN RIWAYAT UJI KECEPATAN"
      : target.kind === "video"
      ? "LAPORAN RIWAYAT TEST VIDEO"
      : "LAPORAN RIWAYAT MONITOR PAKET",
    ...buildItemLines(target, labelStyle),
  ];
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

function renderReportCanvas(lines, mimeType) {
  const lineHeight = 22;
  const padX = 24;
  const padY = 24;
  const width = 820;
  const height = Math.max(220, padY * 2 + lines.length * lineHeight + 16);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#fffdfa";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#e6dfd6";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  lines.forEach((line, idx) => {
    const y = padY + idx * lineHeight + 14;
    if (idx === 0) {
      ctx.fillStyle = "#b91c1c";
      ctx.font = "bold 16px monospace";
    } else if (line.startsWith("-----")) {
      ctx.fillStyle = "#c8bfb4";
      ctx.font = "14px monospace";
    } else {
      ctx.fillStyle = "#1f1d1b";
      ctx.font = "14px monospace";
    }
    ctx.fillText(line.slice(0, 92), padX, y);
  });

  return canvas.toDataURL(mimeType, 0.92);
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(",")[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildSinglePagePdf(lines) {
  const escapePdf = (str) =>
    String(str)
      .replace(/[^\x20-\x7E]/g, "-")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");

  const pageW = 595;
  const pageH = 842;
  const startY = pageH - 48;
  const stepY = 16;
  const maxLines = Math.floor((startY - 48) / stepY);
  const clipped = lines.slice(0, maxLines);

  const streamOps = ["BT", "/F1 10 Tf", `36 ${startY} Td`];
  clipped.forEach((ln, idx) => {
    if (idx > 0) streamOps.push(`0 -${stepY} Td`);
    streamOps.push(`(${escapePdf(ln.slice(0, 95))}) Tj`);
  });
  streamOps.push("ET");
  const contentStream = streamOps.join("\n");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n",
    `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

export function exportHistoryItem(target, format, labelStyle = "plain") {
  const lines = buildReportLines(target, labelStyle);
  const baseName = target.baseName || `riwayat-${Date.now()}`;

  if (format === "txt") {
    triggerDownload(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }), `${baseName}.txt`);
    return;
  }

  if (format === "json") {
    const payload = target.isBatch
      ? target.items.map((it) => ({ type: it.kind, ...it.data }))
      : { type: target.kind, ...target.data };
    triggerDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }),
      `${baseName}.json`
    );
    return;
  }

  if (format === "csv") {
    const csvEscape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Tipe", "Tanggal", "Waktu", "Jaringan", "Server/Skrip/Profil", "Nilai 1", "Nilai 2", "Metrik"],
    ];
    const sourceItems = target.isBatch
      ? target.items
      : [{ kind: target.kind, data: target.data }];

    sourceItems.forEach((it) => {
      const d = it.data;
      if (it.kind === "speed") {
        const vals = [hasValue(d.downloadMbps) ? d.downloadMbps : null, hasValue(d.uploadMbps) ? d.uploadMbps : null].filter(Boolean);
        rows.push([
          "Kecepatan",
          d.checkedDate || "",
          d.checkedAt,
          d.networkTag || "",
          d.server,
          vals[0] ?? "",
          vals[1] ?? "",
          `${d.pingMs} ms`,
        ]);
      } else if (it.kind === "video") {
        rows.push([
          "Test Video",
          d.checkedDate || "",
          d.checkedAt,
          d.networkTag || "",
          d.profileLabel || "Auto",
          d.maxRes,
          `${d.loadMs}ms`,
          d.bufPct,
        ]);
      } else {
        rows.push([
          "Monitor Paket",
          d.checkedDate || "",
          d.checkedAt,
          d.networkTag || "",
          d.script,
          d.total,
          d.ok,
          `${d.loss} (${d.lossPct}%)`,
        ]);
      }
    });

    const csvText = rows.map((r) => r.map(csvEscape).join(",")).join("\n");
    triggerDownload(new Blob([csvText], { type: "text/csv;charset=utf-8" }), `${baseName}.csv`);
    return;
  }

  if (format === "png" || format === "jpg") {
    const mime = format === "jpg" ? "image/jpeg" : "image/png";
    const dataUrl = renderReportCanvas(lines, mime);
    const bytes = dataUrlToUint8Array(dataUrl);
    triggerDownload(new Blob([bytes], { type: mime }), `${baseName}.${format}`);
    return;
  }

  if (format === "pdf") {
    triggerDownload(buildSinglePagePdf(lines), `${baseName}.pdf`);
  }
}
