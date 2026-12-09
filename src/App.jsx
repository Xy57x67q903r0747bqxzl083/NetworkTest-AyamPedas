import React, { useState } from "react";

export default function App() {
  const [status, setStatus] = useState("Siap");

  return (
    <main style={{ fontFamily: "sans-serif", padding: "24px" }}>
      <h1>NetworkTest-AyamPedas</h1>
      <p>Status: {status}</p>
      <button onClick={() => setStatus("Menjalankan diagnostik...")}>
        Mulai Tes
      </button>
    </main>
  );
}
