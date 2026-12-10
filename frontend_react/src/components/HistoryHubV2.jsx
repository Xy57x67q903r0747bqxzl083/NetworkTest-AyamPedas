import React, { useMemo, useState } from "react";
import {
  Activity,
  Clock,
  Download,
  Eye,
  Film,
  Gauge,
  Search,
  Trash2,
  X,
  CheckSquare,
  Square,
  Terminal,
} from "lucide-react";

function parseDateParts(item = {}) {
  if (item.checkedDate && /^\d{2}\/\d{2}\/\d{4}$/.test(String(item.checkedDate))) {
    const [dd, mm, yyyy] = String(item.checkedDate).split("/");
    return { display: String(item.checkedDate), iso: `${yyyy}-${mm}-${dd}` };
  }
  if (item.checkedDateIso && /^\d{4}-\d{2}-\d{2}$/.test(String(item.checkedDateIso))) {
    const [yyyy, mm, dd] = String(item.checkedDateIso).split("-");
    return { display: `${dd}/${mm}/${yyyy}`, iso: String(item.checkedDateIso) };
  }
  const tsRaw = item.timestamp ?? item.createdAt ?? item.id;
  const tsNum = typeof tsRaw === "number" ? tsRaw : Number(String(tsRaw || "").replace(/^[a-z]+-/i, ""));
  const d = Number.isFinite(tsNum) && tsNum > 1_000_000_000_000 ? new Date(tsNum) : new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return { display: `${dd}/${mm}/${yyyy}`, iso: `${yyyy}-${mm}-${dd}` };
}

function numOrNull(v) {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(String(v).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function normalizeEntry(kind, raw = {}, index = 0) {
  const dt = parseDateParts(raw);
  const timeText = raw.checkedAt || raw.startedAt || raw.time || "-";
  const netText = raw.networkTag || raw.isp || "Internet Rakyat";

  if (kind === "speed") {
    const dl =
      numOrNull(raw.downloadMbps) ??
      numOrNull(raw.dlMbps) ??
      numOrNull(raw.download) ??
      numOrNull(raw.speedMbps);
    const ul =
      numOrNull(raw.uploadMbps) ??
      numOrNull(raw.ulMbps) ??
      numOrNull(raw.upload);
    const ping = numOrNull(raw.pingMs) ?? numOrNull(raw.ping);
    const jitter = numOrNull(raw.jitterMs) ?? numOrNull(raw.jitter);
    const serverName = raw.server || raw.serverName || raw.node || "Server Otomatis";

    const speedSummary =
      dl !== null || ul !== null
        ? `${dl !== null ? `${dl} Mbps` : "- Mbps"} ↓ • ${ul !== null ? `${ul} Mbps` : "- Mbps"} ↑`
        : "Kecepatan tersimpan";

    const metaSummary = [
      ping !== null ? `Ping ${ping} ms` : "Ping - ms",
      jitter !== null ? `Jitter ${jitter} ms` : "Jitter - ms",
      netText,
    ].join(" • ");

    return {
      kind,
      rawId: raw.id,
      key: `sp-${raw.id ?? index}`,
      title: `Speedtest • ${serverName}`,
      dateDisplay: dt.display,
      dateIso: dt.iso,
      timeText,
      summaryLine: speedSummary,
      subLine: metaSummary,
      details: [
        `Download: ${dl ?? "-"} Mbps`,
        `Upload: ${ul ?? "-"} Mbps`,
        `Ping: ${ping ?? "-"} ms`,
        `Jitter: ${jitter ?? "-"} ms`,
        `Jaringan: ${netText}`,
      ],
      searchText: `${dt.display} ${dt.iso} ${timeText} ${netText} ${serverName} ${dl ?? ""} ${ul ?? ""} ${ping ?? ""} ${jitter ?? ""}`.toLowerCase(),
      raw,
    };
  }

  if (kind === "monitor") {
    const total = numOrNull(raw.total ?? raw.totalPackets) ?? 0;
    const ok = numOrNull(raw.ok ?? raw.sentPackets) ?? 0;
    const loss = numOrNull(raw.loss ?? raw.lostPackets) ?? 0;
    const rawPct = raw.lossPct ?? raw.lossRate ?? (total > 0 ? (loss / total) * 100 : 0);
    const lossPct = (numOrNull(rawPct) ?? 0).toFixed(1);
    const scriptName = raw.script || raw.scriptLabel || "run_all_monitor.py";
    const verdict = raw.verdict || raw.status || (loss > 0 ? "Ada Loss" : "Stabil");
    const logs = Array.isArray(raw.logs) ? raw.logs : Array.isArray(raw.lines) ? raw.lines : [];
    const lastLine = raw.lastDetail || logs[0] || `Total ${total} • Loss ${lossPct}%`;

    return {
      kind,
      rawId: raw.id,
      key: `mn-${raw.id ?? index}`,
      title: `Monitor Paket • ${scriptName}`,
      dateDisplay: dt.display,
      dateIso: dt.iso,
      timeText,
      summaryLine: `Total ${total} • Berjalan ${ok} • Hilang ${loss} • Loss ${lossPct}%`,
      subLine: `${verdict} • ${lastLine}`,
      details: [
        `Total Paket: ${total}`,
        `Paket Berjalan: ${ok}`,
        `Paket Hilang: ${loss}`,
        `Persentase Loss: ${lossPct}%`,
        `Status: ${verdict}`,
        ...logs.slice(0, 8),
      ],
      searchText: `${dt.display} ${dt.iso} ${timeText} ${netText} ${scriptName} ${verdict} ${total} ${ok} ${loss} ${lossPct} ${lastLine}`.toLowerCase(),
      raw,
    };
  }

  const maxRes = raw.maxRes || raw.maxResolution || raw.resolution || "240p–2160p";
  const tier = raw.tierLabel || raw.verdict || raw.status || "Lancar";
  const profile =
    raw.profileLabel ||
    raw.profile ||
    (Array.isArray(raw.items) && raw.items.length > 0 ? "240p–2160p (Semua Resolusi)" : maxRes);
  const loadMs = numOrNull(raw.loadMs ?? raw.loadTimeMs) ?? 0;
  const rawBuf = raw.bufPct ?? raw.bufferingPct ?? raw.bufferPct ?? raw.buffer;
  const bufText =
    rawBuf === undefined || rawBuf === null || String(rawBuf).trim() === ""
      ? "0%"
      : String(rawBuf).includes("%")
        ? String(rawBuf)
        : `${rawBuf}%`;
  const estMbps =
    numOrNull(raw.measuredMbps ?? raw.estMbps ?? raw.estimatedMbps ?? raw.speedMbps) ?? 0;

  return {
    kind,
    rawId: raw.id,
    key: `vd-${raw.id ?? index}`,
    title: `Test Video • ${maxRes} (${tier})`,
    dateDisplay: dt.display,
    dateIso: dt.iso,
    timeText,
    summaryLine: `Profil: ${profile} • Muat: ${loadMs}ms • Buffer: ${bufText}`,
    subLine: `Estimasi ~${estMbps} Mbps • ${netText}`,
    details: [
      `Resolusi Maks: ${maxRes} (${tier})`,
      `Profil: ${profile}`,
      `Estimasi Speed: ~${estMbps} Mbps`,
      `Waktu Muat: ${loadMs} ms`,
      `Buffering: ${bufText}`,
    ],
    searchText: `${dt.display} ${dt.iso} ${timeText} ${netText} ${maxRes} ${tier} ${profile} ${loadMs} ${bufText} ${estMbps}`.toLowerCase(),
    raw,
  };
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text || "").split(" ");
  const lines = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function downloadAsImage(entry, format = "png") {
  try {
    const fmt = format === "jpg" || format === "jpeg" ? "jpeg" : "png";
    const ext = fmt === "jpeg" ? "jpg" : "png";
    const mime = fmt === "jpeg" ? "image/jpeg" : "image/png";

    const width = 900;
    const bodyLines = [
      `Waktu: ${entry.dateDisplay} • ${entry.timeText}`,
      entry.summaryLine,
      entry.subLine,
      ...(entry.details || []),
    ];

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    ctx.font = "600 24px sans-serif";

    const wrapped = [];
    for (const line of bodyLines) {
      for (const wl of wrapTextLines(ctx, line, width - 104)) {
        wrapped.push(wl);
      }
    }

    const height = Math.max(360, 170 + wrapped.length * 36);
    canvas.width = width;
    canvas.height = height;

    ctx.fillStyle = "#fffaf5";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "#e6dfd5";
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, width - 36, height - 36);

    ctx.fillStyle = "#ff6b57";
    ctx.fillRect(48, 46, 12, 42);

    ctx.fillStyle = "#141210";
    ctx.font = "800 30px sans-serif";
    ctx.fillText(entry.title.slice(0, 48), 74, 78);

    ctx.fillStyle = "#2b2623";
    ctx.font = "500 23px sans-serif";
    let y = 132;
    for (const wl of wrapped) {
      ctx.fillText(wl, 52, y);
      y += 35;
    }

    ctx.fillStyle = "#6e675f";
    ctx.font = "600 18px sans-serif";
    ctx.fillText("NetworkTest-AyamPedas • Internet Rakyat", 52, height - 34);

    const dataUrl = canvas.toDataURL(mime, 0.92);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${entry.kind}-${Date.now()}.${ext}`;
    a.click();
  } catch {}
}

function downloadJson(payload, filename) {
  try {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  } catch {}
}

function DetailModal({ entry, format, onClose }) {
  if (!entry) return null;
  const { kind, raw, title, dateDisplay, timeText } = entry;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 13, 11, 0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 14,
        zIndex: 9999,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 460,
          maxHeight: "85vh",
          overflowY: "auto",
          background: "#fffaf5",
          color: "#141210",
          borderRadius: 22,
          padding: 16,
          border: "1px solid #e6dfd5",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <strong style={{ fontSize: "0.98rem" }}>{title}</strong>
          <button type="button" className="ir-pill-btn" onClick={onClose} style={{ padding: "5px 10px" }}>
            <X size={14} /> Tutup
          </button>
        </div>

        <div style={{ fontSize: "0.78rem", color: "#57524c", marginTop: 6 }}>
          Waktu: <strong>{dateDisplay} • {timeText}</strong>
        </div>

        <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="ir-pill-btn"
            style={{ padding: "5px 10px", fontSize: "0.74rem" }}
            onClick={() =>
              format === "json"
                ? downloadJson(raw, `${kind}-${Date.now()}.json`)
                : downloadAsImage(entry, format)
            }
          >
            <Download size={13} /> Unduh ({String(format || "png").toUpperCase()})
          </button>
        </div>

        {kind === "speed" && (
          <div className="nt-stats-grid" style={{ marginTop: 12 }}>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Download</div>
              <div className="nt-stat-num">
                {(numOrNull(raw.downloadMbps ?? raw.dlMbps ?? raw.speedMbps) ?? 0)} Mbps
              </div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Upload</div>
              <div className="nt-stat-num">
                {(numOrNull(raw.uploadMbps ?? raw.ulMbps) ?? 0)} Mbps
              </div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Ping</div>
              <div className="nt-stat-num">
                {(numOrNull(raw.pingMs ?? raw.ping) ?? 0)} ms
              </div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Jitter</div>
              <div className="nt-stat-num">
                {(numOrNull(raw.jitterMs ?? raw.jitter) ?? 0)} ms
              </div>
            </div>
          </div>
        )}

        {kind === "monitor" && (
          <>
            <div className="nt-stats-grid" style={{ marginTop: 12 }}>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Total Paket</div>
                <div className="nt-stat-num">{numOrNull(raw.total ?? raw.totalPackets) ?? 0}</div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Paket Berjalan</div>
                <div className="nt-stat-num">{numOrNull(raw.ok ?? raw.sentPackets) ?? 0}</div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Paket Hilang</div>
                <div className="nt-stat-num">{numOrNull(raw.loss ?? raw.lostPackets) ?? 0}</div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Persentase Loss</div>
                <div className="nt-stat-num">
                  {(numOrNull(raw.lossPct ?? raw.lossRate) ?? 0).toFixed(1)}%
                </div>
              </div>
            </div>

            {Array.isArray(raw.logs) && raw.logs.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem", fontWeight: 700, marginBottom: 6 }}>
                  <Terminal size={14} color="#ff6b57" /> Log ({raw.logs.length})
                </div>
                <div className="nt-log-box" style={{ maxHeight: 190, overflowY: "auto", fontSize: "0.74rem", padding: 10 }}>
                  {raw.logs.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {kind === "video" && (
          <div className="nt-stats-grid" style={{ marginTop: 12 }}>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Resolusi Maks</div>
              <div className="nt-stat-num">
                {raw.maxRes || raw.maxResolution || raw.resolution || "240p–2160p"} ({raw.tierLabel || raw.verdict || "Lancar"})
              </div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Estimasi Speed</div>
              <div className="nt-stat-num">
                ~{numOrNull(raw.measuredMbps ?? raw.estMbps ?? raw.speedMbps) ?? 0} Mbps
              </div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Waktu Muat</div>
              <div className="nt-stat-num">{numOrNull(raw.loadMs ?? raw.loadTimeMs) ?? 0} ms</div>
            </div>
            <div className="nt-stat-box">
              <div className="nt-stat-label">Buffering</div>
              <div className="nt-stat-num">
                {raw.bufPct || (raw.bufferPct !== undefined ? `${raw.bufferPct}%` : "0%")}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function HistoryHubV2({
  speedHistory = [],
  monitorHistory = [],
  videoHistory = [],
  onDeleteSelected,
  onClearAll,
}) {
  const [tab, setTab] = useState("all");
  const [downloadFormat, setDownloadFormat] = useState("png");
  const [query, setQuery] = useState("");
  const [dateIso, setDateIso] = useState("");
  const [timeStr, setTimeStr] = useState("");
  const [selectMode, setSelectMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [activeDetail, setActiveDetail] = useState(null);

  const normalizedAll = useMemo(() => {
    const sp = (Array.isArray(speedHistory) ? speedHistory : []).map((x, i) => normalizeEntry("speed", x, i));
    const mn = (Array.isArray(monitorHistory) ? monitorHistory : []).map((x, i) => normalizeEntry("monitor", x, i));
    const vd = (Array.isArray(videoHistory) ? videoHistory : []).map((x, i) => normalizeEntry("video", x, i));
    return [...sp, ...mn, ...vd];
  }, [speedHistory, monitorHistory, videoHistory]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tf = timeStr.trim().toLowerCase().replace(":", ".");
    return normalizedAll.filter((item) => {
      if (tab !== "all" && item.kind !== tab) return false;
      if (dateIso && item.dateIso !== dateIso) return false;
      if (tf && !String(item.timeText || "").toLowerCase().replace(":", ".").includes(tf)) return false;
      if (q && !item.searchText.includes(q)) return false;
      return true;
    });
  }, [normalizedAll, tab, dateIso, timeStr, query]);

  const toggleKey = (key) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const triggerDownloadItem = (item) => {
    if (downloadFormat === "json") {
      downloadJson(item.raw, `${item.kind}-${Date.now()}.json`);
    } else {
      downloadAsImage(item, downloadFormat);
    }
  };

  const triggerDownloadBatch = () => {
    if (!filtered.length) return;
    if (downloadFormat === "json") {
      downloadJson(
        filtered.map((f) => f.raw),
        `riwayat-${tab}-${Date.now()}.json`
      );
      return;
    }
    filtered.slice(0, 5).forEach((item, idx) => {
      setTimeout(() => downloadAsImage(item, downloadFormat), idx * 180);
    });
  };

  const handleDeleteBatch = () => {
    if (!selectedKeys.length) return;
    const chosen = normalizedAll.filter((item) => selectedKeys.includes(item.key));
    if (typeof onDeleteSelected === "function") {
      onDeleteSelected(chosen, selectedKeys);
    }
    setSelectedKeys([]);
    setSelectMode(false);
  };

  const handleResetAll = () => {
    if (typeof onClearAll === "function") {
      onClearAll(tab);
    }
    setSelectedKeys([]);
    setSelectMode(false);
  };

  const tabs = [
    { id: "all", label: `Semua (${normalizedAll.length})` },
    { id: "speed", label: `Speed (${speedHistory.length})` },
    { id: "monitor", label: `Monitor (${monitorHistory.length})` },
    { id: "video", label: `Video (${videoHistory.length})` },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingBottom: 88 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className="ir-pill-btn"
            style={{
              justifyContent: "center",
              padding: "8px 6px",
              fontSize: "0.76rem",
              borderColor: tab === t.id ? "#ff6b57" : undefined,
              color: tab === t.id ? "#ff6b57" : undefined,
            }}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        <button
          type="button"
          className="ir-pill-btn"
          style={{ justifyContent: "center", padding: "8px 6px", fontSize: "0.76rem" }}
          onClick={triggerDownloadBatch}
        >
          <Download size={14} /> Unduh ({filtered.length})
        </button>

        <button
          type="button"
          className="ir-pill-btn"
          style={{ justifyContent: "center", padding: "8px 6px", fontSize: "0.76rem" }}
          onClick={() => {
            if (selectMode && selectedKeys.length > 0) {
              handleDeleteBatch();
            } else {
              setSelectMode((v) => !v);
              setSelectedKeys([]);
            }
          }}
        >
          {selectMode && selectedKeys.length > 0 ? `Hapus (${selectedKeys.length})` : "Pilih Hapus"}
        </button>

        <button
          type="button"
          className="ir-pill-btn"
          style={{ justifyContent: "center", padding: "8px 6px", fontSize: "0.76rem" }}
          onClick={handleResetAll}
        >
          <Trash2 size={14} /> Hapus Semua
        </button>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: "0.76rem", color: "#57524c", fontWeight: 600 }}>
          Format Unduh:
        </span>
        <select
          value={downloadFormat}
          onChange={(e) => setDownloadFormat(e.target.value)}
          className="nt-select-light"
          style={{ width: "auto", minWidth: 120, padding: "6px 10px", fontSize: "0.78rem" }}
        >
          <option value="png">PNG (.png)</option>
          <option value="jpg">JPG (.jpg)</option>
          <option value="json">JSON (.json)</option>
        </select>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          background: "#fffaf5",
          border: "1px solid #e6dfd5",
          borderRadius: 14,
          padding: "8px 12px",
        }}
      >
        <Search size={15} color="#6e675f" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari tanggal, jam, script, resolusi..."
          style={{ border: "none", background: "transparent", width: "100%", outline: "none", fontSize: "0.82rem", color: "#141210" }}
        />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <input
          type="date"
          value={dateIso}
          onChange={(e) => setDateIso(e.target.value)}
          style={{ background: "#fffaf5", border: "1px solid #e6dfd5", borderRadius: 12, padding: "8px 10px", fontSize: "0.8rem", color: "#141210" }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "#fffaf5",
            border: "1px solid #e6dfd5",
            borderRadius: 12,
            padding: "8px 10px",
          }}
        >
          <Clock size={14} color="#6e675f" />
          <input
            type="text"
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
            placeholder="Jam (13.50)"
            style={{ border: "none", background: "transparent", width: "100%", outline: "none", fontSize: "0.8rem", color: "#141210" }}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div
          style={{
            padding: 24,
            textAlign: "center",
            background: "#fffaf5",
            borderRadius: 18,
            border: "1px solid #e6dfd5",
            color: "#6e675f",
            fontSize: "0.84rem",
          }}
        >
          Tidak ada riwayat yang cocok dengan filter tersebut.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((item) => {
            const isChecked = selectedKeys.includes(item.key);
            const IconComp = item.kind === "speed" ? Gauge : item.kind === "monitor" ? Activity : Film;

            return (
              <div
                key={item.key}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (selectMode) {
                    toggleKey(item.key);
                  } else {
                    setActiveDetail(item);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (selectMode) toggleKey(item.key);
                    else setActiveDetail(item);
                  }
                }}
                style={{
                  cursor: "pointer",
                  padding: 13,
                  borderRadius: 18,
                  background: isChecked ? "#fff3f0" : "#fffaf5",
                  border: `1px solid ${isChecked ? "#ff6b57" : "#e6dfd5"}`,
                  color: "#141210",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    {selectMode ? (
                      isChecked ? <CheckSquare size={16} color="#ff6b57" /> : <Square size={16} color="#6e675f" />
                    ) : (
                      <IconComp size={15} color="#ff6b57" />
                    )}
                    <strong style={{ fontSize: "0.86rem" }}>{item.title}</strong>
                  </div>

                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="ir-pill-btn"
                      style={{ padding: "4px 9px", fontSize: "0.72rem" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerDownloadItem(item);
                      }}
                    >
                      <Download size={12} /> Unduh ({String(downloadFormat).toUpperCase()})
                    </button>
                    {!selectMode && (
                      <button
                        type="button"
                        className="ir-pill-btn"
                        style={{ padding: "4px 9px", fontSize: "0.72rem" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveDetail(item);
                        }}
                      >
                        <Eye size={12} /> Detail
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: "0.74rem", color: "#ff6b57", fontWeight: 700, marginTop: 4 }}>
                  {item.dateDisplay} • {item.timeText}
                </div>

                <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#141210", marginTop: 3 }}>
                  {item.summaryLine}
                </div>

                <div style={{ fontSize: "0.75rem", color: "#57524c", marginTop: 2 }}>
                  {item.subLine}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DetailModal entry={activeDetail} format={downloadFormat} onClose={() => setActiveDetail(null)} />
    </div>
  );
}
