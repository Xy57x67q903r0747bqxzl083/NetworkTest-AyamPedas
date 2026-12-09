import React from "react";
import { useLatencyCheck } from "../hooks/useLatencyCheck";

export default function LatencyTestCard() {
  const { loading, latencyData, runCheck } = useLatencyCheck();

  return (
    <div style={{ border: "1px solid #444", borderRadius: "8px", padding: "16px", marginTop: "16px" }}>
      <h2>Uji Latensi</h2>
      <p>Cek waktu respons ke titik uji jaringan.</p>
      <button onClick={() => runCheck()} disabled={loading}>
        {loading ? "Mengukur..." : "Mulai Tes Latensi"}
      </button>

      {latencyData && (
        <div style={{ marginTop: "12px" }}>
          {latencyData.success ? (
            <p>
              Hasil: <strong>{latencyData.latencyMs} ms</strong> (Pukul {latencyData.checkedAt})
            </p>
          ) : (
            <p>
              Gagal: <strong>{latencyData.error}</strong> (Pukul {latencyData.checkedAt})
            </p>
          )}
        </div>
      )}
    </div>
  );
}
