import React, { useState } from "react";
import { ARCHITECTURE_STACKS } from "../data/diagnosticsData";

export default function ArchitectureInspectorCard() {
  const [activeLang, setActiveLang] = useState(ARCHITECTURE_STACKS[0].id);
  const [copied, setCopied] = useState(false);

  const current = ARCHITECTURE_STACKS.find((s) => s.id === activeLang) || ARCHITECTURE_STACKS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="nt-card">
      <div className="nt-row-between">
        <h2>Multi-Language Architecture Inspector</h2>
        <span className="nt-badge">5 Stack</span>
      </div>
      <p className="nt-subtitle">Cetak biru modul diagnostik lintas bahasa untuk klien mobile, worker, dan backend.</p>

      <div className="nt-chip-row nt-mt-12">
        {ARCHITECTURE_STACKS.map((stack) => (
          <button
            key={stack.id}
            type="button"
            className={`nt-chip ${activeLang === stack.id ? "active" : ""}`}
            onClick={() => setActiveLang(stack.id)}
          >
            {stack.label}
          </button>
        ))}
      </div>

      <div className="nt-result">
        <div className="nt-row-between">
          <div>
            <strong>{current.label}</strong>
            <div className="nt-subtitle">{current.role}</div>
          </div>
          <button type="button" className="nt-btn nt-btn-ghost" onClick={handleCopy}>
            {copied ? "Tersalin" : "Salin Kode"}
          </button>
        </div>
        <pre className="nt-code-block">{current.code}</pre>
      </div>
    </section>
  );
}
