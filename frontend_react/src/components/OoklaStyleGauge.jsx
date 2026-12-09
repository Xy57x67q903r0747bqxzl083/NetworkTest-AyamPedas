import React from "react";

const SCALE_STOPS = [
  { val: 0, label: "0", deg: -135 },
  { val: 5, label: "5", deg: -102 },
  { val: 10, label: "10", deg: -68 },
  { val: 50, label: "50", deg: -34 },
  { val: 100, label: "100", deg: 0 },
  { val: 250, label: "250", deg: 34 },
  { val: 500, label: "500", deg: 68 },
  { val: 750, label: "750", deg: 102 },
  { val: 1000, label: "1k", deg: 135 },
];

function mbpsToAngle(mbps) {
  const v = Math.max(0, Math.min(1000, Number(mbps) || 0));
  for (let i = 0; i < SCALE_STOPS.length - 1; i++) {
    const a = SCALE_STOPS[i];
    const b = SCALE_STOPS[i + 1];
    if (v >= a.val && v <= b.val) {
      const t = (v - a.val) / Math.max(b.val - a.val, 1);
      return a.deg + t * (b.deg - a.deg);
    }
  }
  return 135;
}

function polarToCart(cx, cy, r, degFromTop) {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export default function OoklaStyleGauge({
  liveMbps = 0,
  mode = "idle",
  historyPoints = [],
}) {
  const cx = 170;
  const cy = 148;
  const r = 104;

  const startPt = polarToCart(cx, cy, r, -135);
  const endPt = polarToCart(cx, cy, r, 135);

  const angleDeg = mbpsToAngle(liveMbps);
  const needleTip = polarToCart(cx, cy, r - 14, angleDeg);
  const activeEnd = polarToCart(cx, cy, r, angleDeg);
  const largeArc = angleDeg - -135 > 180 ? 1 : 0;

  const formattedNum = Number(liveMbps || 0)
    .toFixed(2)
    .replace(".", ",");

  const sparkW = 290;
  const sparkH = 44;
  const maxSpark = Math.max(20, ...historyPoints.map((p) => Number(p) || 0));
  const coords = historyPoints.map((val, idx) => {
    const x =
      historyPoints.length <= 1
        ? sparkW / 2
        : (idx / (historyPoints.length - 1)) * sparkW;
    const y =
      sparkH - 6 - ((Math.max(0, Number(val) || 0) / maxSpark) * (sparkH - 12));
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const modeLabel =
    mode === "download"
      ? "↓ Mengunduh..."
      : mode === "upload"
      ? "↑ Mengunggah..."
      : mode === "ping"
      ? "Mengukur Ping & Jitter..."
      : mode === "done"
      ? "Selesai Diukur"
      : "Siap — Tekan Mulai";

  return (
    <div className="nt-ookla-gauge-block">
      <svg viewBox="0 0 340 220" className="nt-ookla-svg" role="img" aria-label="Gauge Kecepatan Real-Time">
        <defs>
          <linearGradient id="ooklaArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#14b8a6" />
            <stop offset="55%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
          <linearGradient id="needleGrad" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        <path
          d={`M ${startPt.x.toFixed(1)} ${startPt.y.toFixed(1)} A ${r} ${r} 0 1 1 ${endPt.x.toFixed(1)} ${endPt.y.toFixed(1)}`}
          fill="none"
          stroke="#252b3b"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {Number(liveMbps) > 0 && (
          <path
            d={`M ${startPt.x.toFixed(1)} ${startPt.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${activeEnd.x.toFixed(1)} ${activeEnd.y.toFixed(1)}`}
            fill="none"
            stroke="url(#ooklaArcGrad)"
            strokeWidth="12"
            strokeLinecap="round"
          />
        )}

        {SCALE_STOPS.map((st) => {
          const pt = polarToCart(cx, cy, r + 20, st.deg);
          return (
            <text
              key={st.label}
              x={pt.x}
              y={pt.y + 4}
              fontSize="10.5"
              fontWeight="700"
              fill="#cbd5e1"
              textAnchor="middle"
            >
              {st.label}
            </text>
          );
        })}

        <line
          x1={cx}
          y1={cy}
          x2={needleTip.x}
          y2={needleTip.y}
          stroke="url(#needleGrad)"
          strokeWidth="5"
          strokeLinecap="round"
        />

        <text
          x={cx}
          y="188"
          fontSize="30"
          fontWeight="800"
          fill="#f8fafc"
          textAnchor="middle"
        >
          {formattedNum}
        </text>
        <text
          x={cx}
          y="207"
          fontSize="11.5"
          fontWeight="600"
          fill="#94a3b8"
          textAnchor="middle"
        >
          Mbps • {modeLabel}
        </text>
      </svg>

      <div className="nt-spark-box">
        <div className="nt-spark-head">
          <span>Grafik Kecepatan Real-Time</span>
          <span>{historyPoints.length > 0 ? `${historyPoints[historyPoints.length - 1]} Mbps` : "0 Mbps"}</span>
        </div>
        <svg viewBox={`0 0 ${sparkW} ${sparkH}`} className="nt-spark-svg">
          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={coords.join(" ")}
            />
          )}
        </svg>
      </div>
    </div>
  );
}
