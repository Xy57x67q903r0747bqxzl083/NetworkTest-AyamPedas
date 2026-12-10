import React from "react";

export default function AyamPedasLogo({ size = 40, className = "", style = {} }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={style}
      aria-label="Logo NetworkTest AyamPedas"
    >
      <defs>
        <linearGradient id="apFlameRed" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#d9261c" />
          <stop offset="100%" stopColor="#ff5a1f" />
        </linearGradient>
        <linearGradient id="apFlameOrange" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ff5a1f" />
          <stop offset="100%" stopColor="#ff9900" />
        </linearGradient>
      </defs>

      {/* Api Kiri */}
      <path
        d="M54 122C38 110 34 89 44 71C45 81 51 86 55 88C51 74 56 58 68 48C66 61 72 68 78 73L66 118L54 122Z"
        fill="url(#apFlameRed)"
      />
      <path
        d="M58 119C48 111 46 98 52 87C53 93 57 96 60 97C58 88 61 79 68 73C67 81 70 86 74 90L66 117L58 119Z"
        fill="url(#apFlameOrange)"
      />

      {/* Api Kanan */}
      <path
        d="M134 152C151 142 158 121 150 101C148 110 142 115 137 117C142 102 138 84 126 72C128 86 122 94 115 99L122 148L134 152Z"
        fill="url(#apFlameOrange)"
      />
      <path
        d="M130 149C141 142 145 129 140 116C139 122 135 125 132 126C135 117 132 106 125 99C126 107 122 112 118 116L122 146L130 149Z"
        fill="url(#apFlameRed)"
      />

      {/* Jengger Ayam */}
      <path
        d="M78 58C72 46 76 31 88 26C86 34 90 39 95 41C94 31 101 21 112 19C110 28 114 33 119 35C121 27 129 22 138 24C135 35 133 49 125 60C112 52 93 52 78 58Z"
        fill="url(#apFlameRed)"
      />

      {/* Pial / Gelambir Leher */}
      <path
        d="M123 79C134 83 139 96 132 107C127 114 117 114 113 106L117 81L123 79Z"
        fill="url(#apFlameRed)"
      />

      {/* Paruh Ayam */}
      <path
        d="M123 64L146 72L123 79Z"
        fill="#ff7b00"
        stroke="#1d242b"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />

      {/* Outline Kepala & Leher Ayam */}
      <path
        d="M66 116C66 83 84 56 106 56C116 56 123 61 125 68M124 78C115 80 110 88 111 98C112 106 116 113 121 119"
        stroke="#1d242b"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Mata Ayam */}
      <circle cx="107" cy="69" r="4.5" fill="#1d242b" />

      {/* Busur Speedometer & Sinyal */}
      <path
        d="M67 152C67 130 85 112 107 112C122 112 135 120 142 132"
        stroke="#1d242b"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M81 148C81 134 93 122 107 122C118 122 127 128 131 137"
        stroke="#ff7b00"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M93 148C93 140 99 134 107 134C113 134 118 137 120 142"
        stroke="#d9261c"
        strokeWidth="5.5"
        strokeLinecap="round"
      />

      {/* Jarum Speedometer */}
      <path
        d="M101 153L126 127L109 158Z"
        fill="#1d242b"
        stroke="#1d242b"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="103" cy="156" r="7.5" fill="#fffaf5" stroke="#1d242b" strokeWidth="5.5" />

      {/* Garis & Node Jaringan */}
      <line x1="94" y1="88" x2="73" y2="103" stroke="#1d242b" strokeWidth="6" strokeLinecap="round" />
      <line x1="65" y1="112" x2="54" y2="128" stroke="#1d242b" strokeWidth="6" strokeLinecap="round" />
      <line x1="57" y1="138" x2="95" y2="174" stroke="#1d242b" strokeWidth="6" strokeLinecap="round" />

      <circle cx="99" cy="85" r="6.5" fill="#fffaf5" stroke="#1d242b" strokeWidth="5.5" />
      <circle cx="68" cy="107" r="6.5" fill="#fffaf5" stroke="#1d242b" strokeWidth="5.5" />
      <circle cx="51" cy="133" r="7" fill="#fffaf5" stroke="#1d242b" strokeWidth="5.5" />
      <circle cx="100" cy="179" r="7" fill="#fffaf5" stroke="#1d242b" strokeWidth="5.5" />
    </svg>
  );
}
