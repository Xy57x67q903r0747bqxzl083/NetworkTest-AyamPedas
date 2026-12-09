import React, { useState } from "react";
import { evaluateRfSignal } from "../data/diagnosticsData";

export default function RfSignalCard() {
  const [rsrp, setRsrp] = useState(-88);
  const [rsrq, setRsrq] = useState(-11);
  const [sinr, setSinr] = useState(14);

  const evaluation = evaluateRfSignal(Number(rsrp), Number(rsrq), Number(sinr));

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>Evaluator Sinyal RF (FWA / Seluler)</h2>
        <span className={`nt-badge nt-tone-${evaluation.tone}`}>{evaluation.grade}</span>
      </div>
      <p className="nt-subtitle">Analisis otomatis kualitas kanal radio berdasarkan RSRP, RSRQ, dan SINR.</p>

      <div className="nt-grid-3 nt-mt-12">
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="rf-rsrp">RSRP (dBm)</label>
          <input
            id="rf-rsrp"
            type="number"
            className="nt-input"
            value={rsrp}
            onChange={(e) => setRsrp(e.target.value)}
          />
        </div>
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="rf-rsrq">RSRQ (dB)</label>
          <input
            id="rf-rsrq"
            type="number"
            className="nt-input"
            value={rsrq}
            onChange={(e) => setRsrq(e.target.value)}
          />
        </div>
        <div className="nt-field">
          <label className="nt-subtitle" htmlFor="rf-sinr">SINR (dB)</label>
          <input
            id="rf-sinr"
            type="number"
            className="nt-input"
            value={sinr}
            onChange={(e) => setSinr(e.target.value)}
          />
        </div>
      </div>

      <div className="nt-result">
        <p><strong>Rekomendasi Teknis:</strong> {evaluation.advice}</p>
      </div>
    </section>
  );
}
