import React from "react";

export default function LatencyHistoryCard({ history, onClear }) {
  return (
    <section className="nt-card">
      <h2>Riwayat Tes Latensi</h2>
      <p className="nt-subtitle">Maksimal 10 hasil pengecekan terakhir di sesi ini.</p>

      {history.length === 0 ? (
        <p className="nt-result nt-subtitle">Belum ada riwayat tes.</p>
      ) : (
        <>
          <ul className="nt-history-list">
            {history.map((item) => (
              <li key={item.id} className="nt-history-item">
                <span>
                  {item.success ? (
                    <strong>{item.latencyMs} ms</strong>
                  ) : (
                    <strong>Gagal ({item.error})</strong>
                  )}
                </span>
                <span className="nt-subtitle">{item.checkedAt}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="nt-btn" onClick={onClear}>
            Hapus Riwayat
          </button>
        </>
      )}
    </section>
  );
}
