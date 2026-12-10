import React, { useMemo, useState } from "react";
import { MonitorDetailModal } from "./HistoryMonitorViewer";
import {
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  RotateCcw,
  Search,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { exportHistoryItem } from "../services/historyExportService";

function extractDateInfo(item) {
  if (item?.checkedDateIso && item?.checkedDate) {
    return { iso: item.checkedDateIso, display: item.checkedDate };
  }
  const ts = Number(item?.id);
  const d = Number.isFinite(ts) && ts > 1_000_000_000_000 ? new Date(ts) : new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return {
    iso: `${yyyy}-${mm}-${dd}`,
    display: `${dd}/${mm}/${yyyy}`,
  };
}

export default function HistoryPanel({
  speedHistory = [],
  monitorHistory = [],
  videoHistory = [],
  onDeleteSelected,
  onClearAll,
}) {
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState(""); // YYYY-MM-DD
  const [timeFilter, setTimeFilter] = useState(""); // mis. 16 atau 16.55
  const [selectMode, setSelectMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [activeMonitorDetail, setActiveMonitorDetail] = useState(null);
  const [activeVideoDetail, setActiveVideoDetail] = useState(null);
  const [downloadTarget, setDownloadTarget] = useState(null);
  const [labelStyle, setLabelStyle] = useState("plain"); // plain | with_labels
  const [copied, setCopied] = useState(false);

  const totalCount = speedHistory.length + monitorHistory.length + videoHistory.length;

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tq = timeFilter.trim().toLowerCase().replace(":", ".");

    const all = [
      ...(filter === "all" || filter === "speed"
        ? speedHistory.map((h) => ({ kind: "speed", key: `sp-${h.id}`, data: h, dateInfo: extractDateInfo(h) }))
        : []),
      ...(filter === "all" || filter === "monitor"
        ? monitorHistory.map((m) => ({ kind: "monitor", key: `mn-${m.id}`, data: m, dateInfo: extractDateInfo(m) }))
        : []),
      ...(filter === "all" || filter === "video"
        ? videoHistory.map((v) => ({ kind: "video", key: `vd-${v.id}`, data: v, dateInfo: extractDateInfo(v) }))
        : []),
    ];

    return all.filter(({ kind, data, dateInfo }) => {
      if (dateFilter && dateInfo.iso !== dateFilter) return false;

      const timeStr = String(data.checkedAt || "").toLowerCase().replace(":", ".");
      if (tq && !timeStr.includes(tq)) return false;

      if (!q) return true;
      const hay = [
        dateInfo.display,
        dateInfo.iso,
        data.checkedAt,
        data.networkTag,
        kind === "speed" ? `${data.downloadMbps} ${data.uploadMbps} ${data.server}` : "",
        kind === "monitor" ? `${data.script} ${data.lastDetail}` : "",
        kind === "video" ? `${data.maxRes} ${data.tierLabel} ${data.profileLabel}` : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return hay.includes(q);
    });
  }, [filter, speedHistory, monitorHistory, videoHistory, searchQuery, dateFilter, timeFilter]);

  const hasActiveSearch = Boolean(searchQuery.trim() || dateFilter || timeFilter.trim());

  const resetSearch = () => {
    setSearchQuery("");
    setDateFilter("");
    setTimeFilter("");
  };

  const toggleSelectMode = () => {
    setSelectMode((prev) => {
      if (prev) setSelectedKeys([]);
      return !prev;
    });
  };

  const toggleItem = (key) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleDeleteSelected = () => {
    if (!selectedKeys.length || !onDeleteSelected) return;
    onDeleteSelected(selectedKeys);
    setSelectedKeys([]);
    setSelectMode(false);
  };

  const handleOpenDownloadAll = () => {
    if (!visibleEntries.length) return;
    const scopeLabel =
      filter === "all"
        ? "Semua Riwayat"
        : filter === "speed"
        ? "Riwayat Kecepatan"
        : filter === "monitor"
        ? "Riwayat Monitor Paket"
        : "Riwayat Test Video";
    setDownloadTarget({
      isBatch: true,
      scopeLabel,
      baseName: `history-${filter}-${Date.now()}`,
      title: `${scopeLabel} (${visibleEntries.length} item)`,
      items: visibleEntries,
    });
  };

  const handleCopyDetailLogs = async () => {
    const lines = activeMonitorDetail?.logs?.length
      ? activeMonitorDetail.logs
      : activeMonitorDetail
      ? [
          `${activeMonitorDetail.script} (${activeMonitorDetail.networkTag || "Internet Rakyat"})`,
          `Total: ${activeMonitorDetail.total} | OK: ${activeMonitorDetail.ok} | Loss: ${activeMonitorDetail.loss} (${activeMonitorDetail.lossPct}%)`,
          activeMonitorDetail.lastDetail || "",
        ].filter(Boolean)
      : [];
    if (!lines.length) return;
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const detailLogs = Array.isArray(activeMonitorDetail?.logs) ? activeMonitorDetail.logs : [];
  const hasAvgMinMax =
    activeMonitorDetail &&
    activeMonitorDetail.avgMs !== null &&
    activeMonitorDetail.avgMs !== undefined &&
    activeMonitorDetail.minMs !== null &&
    activeMonitorDetail.minMs !== undefined &&
    activeMonitorDetail.maxMs !== null &&
    activeMonitorDetail.maxMs !== undefined;

  const formatOptions = [
    { id: "png", label: "PNG (Gambar)", icon: ImageIcon },
    { id: "jpg", label: "JPG (Gambar)", icon: ImageIcon },
    { id: "pdf", label: "PDF (Dokumen)", icon: FileText },
    { id: "txt", label: "TXT (Teks Log)", icon: FileText },
    { id: "json", label: "JSON (Data)", icon: FileJson },
    { id: "csv", label: "CSV (Tabel)", icon: FileSpreadsheet },
  ];

  const compactBtnStyle = {
    justifyContent: "center",
    padding: "8px 6px",
    fontSize: "0.74rem",
    width: "100%",
    minWidth: 0,
    whiteSpace: "nowrap",
  };

  return (
    <div>
      {/* Grid tombol filter kategori yang simetris (4 kolom sejajar) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 6,
        }}
      >
        <button
          type="button"
          className="ir-pill-btn"
          onClick={() => setFilter("all")}
          style={{
            ...compactBtnStyle,
            background: filter === "all" ? "#fff0ed" : undefined,
            borderColor: filter === "all" ? "#ff6b57" : undefined,
          }}
        >
          Semua ({totalCount})
        </button>
        <button
          type="button"
          className="ir-pill-btn"
          onClick={() => setFilter("speed")}
          style={{
            ...compactBtnStyle,
            background: filter === "speed" ? "#fff0ed" : undefined,
            borderColor: filter === "speed" ? "#ff6b57" : undefined,
          }}
        >
          Speed ({speedHistory.length})
        </button>
        <button
          type="button"
          className="ir-pill-btn"
          onClick={() => setFilter("monitor")}
          style={{
            ...compactBtnStyle,
            background: filter === "monitor" ? "#fff0ed" : undefined,
            borderColor: filter === "monitor" ? "#ff6b57" : undefined,
          }}
        >
          Monitor ({monitorHistory.length})
        </button>
        <button
          type="button"
          className="ir-pill-btn"
          onClick={() => setFilter("video")}
          style={{
            ...compactBtnStyle,
            background: filter === "video" ? "#fff0ed" : undefined,
            borderColor: filter === "video" ? "#ff6b57" : undefined,
          }}
        >
          Video ({videoHistory.length})
        </button>
      </div>

      {/* Baris tombol aksi (3 kolom sejajar) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 6,
          marginTop: 8,
          paddingBottom: 12,
          borderBottom: "1px solid #e6dfd6",
        }}
      >
        <button
          type="button"
          className="ir-pill-btn"
          onClick={handleOpenDownloadAll}
          disabled={visibleEntries.length === 0}
          style={compactBtnStyle}
        >
          <Download size={13} /> Unduh ({visibleEntries.length})
        </button>

        <button
          type="button"
          className="ir-pill-btn"
          onClick={toggleSelectMode}
          disabled={totalCount === 0}
          style={{
            ...compactBtnStyle,
            background: selectMode ? "#fff0ed" : undefined,
            borderColor: selectMode ? "#ff6b57" : undefined,
          }}
        >
          {selectMode ? "Batal Pilih" : "Pilih Hapus"}
        </button>

        {selectMode ? (
          <button
            type="button"
            className="ir-pill-btn"
            onClick={handleDeleteSelected}
            disabled={selectedKeys.length === 0}
            style={compactBtnStyle}
          >
            <Trash2 size={13} /> Hapus ({selectedKeys.length})
          </button>
        ) : (
          <button
            type="button"
            className="ir-pill-btn"
            onClick={onClearAll}
            disabled={totalCount === 0}
            style={compactBtnStyle}
          >
            <Trash2 size={13} /> Hapus Semua
          </button>
        )}
      </div>

      {/* Kotak pencarian berdasarkan Tanggal, Waktu & Kata Kunci */}
      <div
        style={{
          marginTop: 12,
          paddingBottom: 12,
          borderBottom: "1px solid #e6dfd6",
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "#f8f4ee",
            border: "1px solid #e6dfd6",
            borderRadius: 12,
            padding: "8px 10px",
          }}
        >
          <Search size={15} color="#635d56" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari tanggal (09/12/2026), waktu (16.55), node..."
            style={{
              border: "none",
              background: "transparent",
              outline: "none",
              width: "100%",
              fontSize: "0.8rem",
              color: "#1f1d1b",
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0, display: "flex" }}
              aria-label="Hapus pencarian"
            >
              <X size={14} color="#635d56" />
            </button>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: hasActiveSearch ? "1.15fr 0.85fr auto" : "1.15fr 0.85fr",
            gap: 6,
            alignItems: "center",
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "#f8f4ee",
              border: "1px solid #e6dfd6",
              borderRadius: 10,
              padding: "6px 8px",
              fontSize: "0.75rem",
              color: "#635d56",
            }}
          >
            <Calendar size={14} color="#ff6b57" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              style={{
                border: "none",
                background: "transparent",
                outline: "none",
                width: "100%",
                fontSize: "0.75rem",
                color: "#1f1d1b",
              }}
            />
          </label>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "#f8f4ee",
              border: "1px solid #e6dfd6",
              borderRadius: 10,
              padding: "6px 8px",
              fontSize: "0.75rem",
              color: "#635d56",
            }}
          >
            <Clock size={14} color="#ff6b57" />
            <input
              type="text"
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value)}
              placeholder="Jam (16.55)"
              style={{
                border: "none",
                background: "transparent",
                outline: "none",
                width: "100%",
                fontSize: "0.75rem",
                color: "#1f1d1b",
              }}
            />
          </label>

          {hasActiveSearch && (
            <button
              type="button"
              className="ir-pill-btn"
              onClick={resetSearch}
              style={{ padding: "7px 10px", fontSize: "0.74rem" }}
              title="Reset Filter Tanggal & Waktu"
            >
              <RotateCcw size={13} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Daftar Riwayat dengan garis pemisah bersih antar baris */}
      <div style={{ display: "flex", flexDirection: "column", marginTop: 6 }}>
        {visibleEntries.map(({ kind, key, data, dateInfo }, idx) => {
          const checked = selectedKeys.includes(key);
          const isLast = idx === visibleEntries.length - 1;
          const rowBorderStyle = {
            padding: "12px 4px",
            borderBottom: isLast ? "none" : "1px solid #e6dfd6",
          };

          if (kind === "speed") {
            const h = data;
            return (
              <div
                key={key}
                onClick={selectMode ? () => toggleItem(key) : undefined}
                style={{
                  ...rowBorderStyle,
                  cursor: selectMode ? "pointer" : "default",
                  background: checked ? "#fff6f4" : "transparent",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {selectMode &&
                      (checked ? <CheckSquare size={16} color="#ff6b57" /> : <Square size={16} />)}
                    <strong style={{ fontSize: "0.9rem", color: "#1f1d1b" }}>
                      {[h.downloadMbps !== null && h.downloadMbps !== undefined && String(h.downloadMbps) !== "" && String(h.downloadMbps) !== "--" ? `${h.downloadMbps} Mbps` : null, h.uploadMbps !== null && h.uploadMbps !== undefined && String(h.uploadMbps) !== "" && String(h.uploadMbps) !== "--" ? `${h.uploadMbps} Mbps` : null].filter(Boolean).join(" • ")}
                    </strong>
                  </div>

                  {!selectMode && (
                    <button
                      type="button"
                      className="ir-pill-btn"
                      style={{ padding: "4px 9px", fontSize: "0.72rem" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDownloadTarget({
                          isBatch: false,
                          kind: "speed",
                          baseName: `kecepatan-${h.id}`,
                          title: `${[h.downloadMbps !== null && h.downloadMbps !== undefined && String(h.downloadMbps) !== "" && String(h.downloadMbps) !== "--" ? `${h.downloadMbps} Mbps` : null, h.uploadMbps !== null && h.uploadMbps !== undefined && String(h.uploadMbps) !== "" && String(h.uploadMbps) !== "--" ? `${h.uploadMbps} Mbps` : null].filter(Boolean).join(" • ")} • ${dateInfo.display} ${h.checkedAt}`,
                          data: h,
                        });
                      }}
                    >
                      <Download size={12} /> Unduh
                    </button>
                  )}
                </div>

                <div style={{ fontSize: "0.75rem", color: "#ff6b57", fontWeight: 700, marginTop: 3 }}>
                  {dateInfo.display} • {h.checkedAt}
                </div>

                <div style={{ fontSize: "0.78rem", color: "#635d56", marginTop: 2 }}>
                  Ping {h.pingMs} ms • Jitter {h.jitterMs} ms • {h.networkTag || "Internet Rakyat"}
                </div>
                <div style={{ fontSize: "0.77rem", color: "#1f1d1b", marginTop: 1 }}>
                  {h.server}
                </div>
              </div>
            );
          }

          if (kind === "monitor") {
            const m = data;
            const hasLoss = Number(m.loss) > 0;
            return (
              <div
                key={key}
                onClick={() => {
                  if (selectMode) toggleItem(key);
                  else setActiveMonitorDetail(m);
                }}
                style={{
                  ...rowBorderStyle,
                  cursor: "pointer",
                  background: checked ? "#fff6f4" : hasLoss ? "#fff9f8" : "transparent",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {selectMode &&
                      (checked ? <CheckSquare size={16} color="#ff6b57" /> : <Square size={16} />)}
                    <strong style={{ fontSize: "0.88rem", color: "#1f1d1b" }}>
                      Monitor Paket • {m.script}
                    </strong>
                  </div>

                  {!selectMode && (
                    <button
                      type="button"
                      className="ir-pill-btn"
                      style={{ padding: "4px 9px", fontSize: "0.72rem" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDownloadTarget({
                          isBatch: false,
                          kind: "monitor",
                          baseName: `monitor-${m.id}`,
                          title: `Monitor Paket • ${m.script} (${dateInfo.display} ${m.checkedAt})`,
                          data: m,
                        });
                      }}
                    >
                      <Download size={12} /> Unduh
                    </button>
                  )}
                </div>

                <div style={{ fontSize: "0.75rem", color: hasLoss ? "#b91c1c" : "#ff6b57", fontWeight: 700, marginTop: 3 }}>
                  {dateInfo.display} • {m.checkedAt}
                </div>

                <div
                  style={{
                    fontSize: "0.78rem",
                    color: hasLoss ? "#b91c1c" : "#635d56",
                    marginTop: 2,
                    fontWeight: hasLoss ? 700 : 400,
                  }}
                >
                  Total: {m.total} • OK: {m.ok} • Loss: {m.loss} ({m.lossPct}%)
                </div>
                <div style={{ fontSize: "0.77rem", color: "#1f1d1b", marginTop: 1 }}>
                  {m.lastDetail || "Sesi pemantauan paket"} • <u>Klik detail</u>
                </div>
              </div>
            );
          }

          const v = data;
          return (
            <div
              key={key}
              onClick={() => {
                if (selectMode) toggleItem(key);
                else setActiveVideoDetail(v);
              }}
              style={{
                ...rowBorderStyle,
                cursor: "pointer",
                background: checked ? "#fff6f4" : "transparent",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {selectMode &&
                    (checked ? <CheckSquare size={16} color="#ff6b57" /> : <Square size={16} />)}
                  <strong style={{ fontSize: "0.88rem", color: "#1f1d1b" }}>
                    Test Video • {v.maxRes} ({v.tierLabel})
                  </strong>
                </div>

                {!selectMode && (
                  <button
                    type="button"
                    className="ir-pill-btn"
                    style={{ padding: "4px 9px", fontSize: "0.72rem" }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDownloadTarget({
                        isBatch: false,
                        kind: "video",
                        baseName: `video-${v.id}`,
                        title: `Test Video • ${v.maxRes} (${dateInfo.display} ${v.checkedAt})`,
                        data: v,
                      });
                    }}
                  >
                    <Download size={12} /> Unduh
                  </button>
                )}
              </div>

              <div style={{ fontSize: "0.75rem", color: "#ff6b57", fontWeight: 700, marginTop: 3 }}>
                {dateInfo.display} • {v.checkedAt}
              </div>

              <div style={{ fontSize: "0.78rem", color: "#635d56", marginTop: 2 }}>
                Profil: {v.profileLabel} • Muat: {v.loadMs}ms • Buffer: {v.bufPct}
              </div>
              <div style={{ fontSize: "0.77rem", color: "#1f1d1b", marginTop: 1 }}>
                Estimasi ~{v.measuredMbps} Mbps • <u>Klik detail</u>
              </div>
            </div>
          );
        })}

        {visibleEntries.length === 0 && (
          <div style={{ padding: "18px 6px", textAlign: "center" }}>
            <div className="nt-panel-desc" style={{ margin: 0 }}>
              {totalCount === 0
                ? "Belum ada history kecepatan, monitor paket, maupun test video tersimpan."
                : "Tidak ada riwayat yang cocok dengan filter tanggal/waktu tersebut."}
            </div>
          </div>
        )}
      </div>

      {activeVideoDetail && (
        <div
          className="nt-sheet-backdrop"
          style={{ zIndex: 95 }}
          onClick={() => setActiveVideoDetail(null)}
        >
          <div
            className="nt-sheet"
            style={{ paddingBottom: 92, marginBottom: 8 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="nt-panel-head">
              <h2 className="nt-panel-title">Detail Test Video</h2>
              <button type="button" className="ir-pill-btn" onClick={() => setActiveVideoDetail(null)}>
                <X size={14} /> Tutup
              </button>
            </div>
            <div style={{ fontSize: "0.82rem", color: "#635d56", marginTop: 8 }}>
              Waktu Cek: <strong style={{ color: "#1f1d1b" }}>{extractDateInfo(activeVideoDetail).display} • {activeVideoDetail.checkedAt}</strong>
            </div>
            <div className="nt-stats-grid" style={{ marginTop: 10 }}>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Resolusi Maks</div>
                <div className="nt-stat-num">{activeVideoDetail.maxRes} ({activeVideoDetail.tierLabel})</div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Estimasi Speed</div>
                <div className="nt-stat-num">~{activeVideoDetail.measuredMbps} Mbps</div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Waktu Muat</div>
                <div className="nt-stat-num">{activeVideoDetail.loadMs}ms</div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Buffering</div>
                <div className="nt-stat-num">{activeVideoDetail.bufPct}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {downloadTarget && (
        <div
          className="nt-sheet-backdrop"
          style={{ zIndex: 100 }}
          onClick={() => setDownloadTarget(null)}
        >
          <div
            className="nt-sheet"
            style={{ paddingBottom: 92, marginBottom: 8 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="nt-panel-head">
              <h2 className="nt-panel-title">
                {downloadTarget.isBatch ? "Unduh Semua • Pilih Format" : "Pilih Format Unduh"}
              </h2>
              <button type="button" className="ir-pill-btn" onClick={() => setDownloadTarget(null)}>
                <X size={14} /> Tutup
              </button>
            </div>
            <div style={{ fontSize: "0.82rem", color: "#635d56", marginTop: 6 }}>
              Target: <strong style={{ color: "#1f1d1b" }}>{downloadTarget.title}</strong>
            </div>

            <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #e6dfd6" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#635d56", marginBottom: 6 }}>
                Format Tulisan Kecepatan:
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <button
                  type="button"
                  className="ir-pill-btn"
                  style={{
                    justifyContent: "center",
                    padding: "8px 8px",
                    fontSize: "0.75rem",
                    background: labelStyle === "plain" ? "#fff0ed" : undefined,
                    borderColor: labelStyle === "plain" ? "#ff6b57" : undefined,
                  }}
                  onClick={() => setLabelStyle("plain")}
                >
                  Tanpa Download &amp; Upload
                </button>
                <button
                  type="button"
                  className="ir-pill-btn"
                  style={{
                    justifyContent: "center",
                    padding: "8px 8px",
                    fontSize: "0.75rem",
                    background: labelStyle === "with_labels" ? "#fff0ed" : undefined,
                    borderColor: labelStyle === "with_labels" ? "#ff6b57" : undefined,
                  }}
                  onClick={() => setLabelStyle("with_labels")}
                >
                  Pakai Download &amp; Upload
                </button>
              </div>
            </div>

            <div className="nt-stats-grid" style={{ marginTop: 12 }}>
              {formatOptions.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className="ir-pill-btn"
                    style={{ justifyContent: "center", padding: "11px 10px" }}
                    onClick={() => {
                      exportHistoryItem(downloadTarget, opt.id, labelStyle);
                      setDownloadTarget(null);
                    }}
                  >
                    <Icon size={14} /> {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeMonitorDetail && (
        <div
          className="nt-sheet-backdrop"
          style={{ zIndex: 95 }}
          onClick={() => setActiveMonitorDetail(null)}
        >
          <div
            className="nt-sheet"
            style={{
              maxHeight: "76vh",
              overflowY: "auto",
              paddingBottom: 96,
              marginBottom: 8,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="nt-panel-head">
              <h2 className="nt-panel-title">Detail Monitor Paket</h2>
              <button type="button" className="ir-pill-btn" onClick={() => setActiveMonitorDetail(null)}>
                <X size={14} /> Tutup
              </button>
            </div>

            <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "#1f1d1b", marginTop: 8 }}>
              {activeMonitorDetail.script} • {activeMonitorDetail.networkTag || "Internet Rakyat"}
            </div>
            <div style={{ fontSize: "0.76rem", color: "#635d56", marginTop: 2 }}>
              Tanggal: {extractDateInfo(activeMonitorDetail).display} • Mulai: {activeMonitorDetail.startedAt || activeMonitorDetail.checkedAt} • Terakhir: {activeMonitorDetail.checkedAt}
            </div>

            <div className="nt-stats-grid" style={{ marginTop: 10 }}>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Total Paket</div>
                <div className="nt-stat-num">{activeMonitorDetail.total}</div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">OK / Loss</div>
                <div
                  className="nt-stat-num"
                  style={{ color: Number(activeMonitorDetail.loss) > 0 ? "#b91c1c" : undefined }}
                >
                  {activeMonitorDetail.ok} / {activeMonitorDetail.loss}
                </div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Loss Persen</div>
                <div
                  className="nt-stat-num"
                  style={{ color: Number(activeMonitorDetail.loss) > 0 ? "#b91c1c" : undefined }}
                >
                  {activeMonitorDetail.lossPct}%
                </div>
              </div>
              <div className="nt-stat-box">
                <div className="nt-stat-label">Avg / Min / Max</div>
                <div className="nt-stat-num" style={{ fontSize: "0.82rem" }}>
                  {hasAvgMinMax
                    ? `${activeMonitorDetail.avgMs} / ${activeMonitorDetail.minMs} / ${activeMonitorDetail.maxMs} ms`
                    : "Sesi lama"}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
              <strong style={{ fontSize: "0.84rem" }}>
                Log Sesi ({detailLogs.length})
              </strong>
              <button type="button" className="ir-pill-btn" onClick={handleCopyDetailLogs}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? "Tersalin" : "Salin Ringkasan"}
              </button>
            </div>

            <div className="nt-log-box" style={{ maxHeight: "26vh", overflowY: "auto", marginTop: 8 }}>
              {detailLogs.length > 0 ? (
                detailLogs.map((line, idx) => {
                  const isLossLine = line.includes("LOSS") || line.includes("DROP");
                  return (
                    <div
                      key={idx}
                      style={{
                        color: isLossLine ? "#b91c1c" : undefined,
                        fontWeight: isLossLine ? 700 : 400,
                      }}
                    >
                      {line}
                    </div>
                  );
                })
              ) : (
                <div>
                  {activeMonitorDetail.lastDetail || "Sesi tercatat sebelum pembaruan log detail."}
                  {" — Jalankan ulang Monitor Paket untuk merekam log penuh per paket."}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
          <MonitorDetailModal
        item={activeMonitorDetail}
        onClose={() => setActiveMonitorDetail(null)}
      />
    </div>
  
);
}
