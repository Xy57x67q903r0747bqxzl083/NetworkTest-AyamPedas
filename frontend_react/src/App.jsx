import React from "react";
import NetworkStatusCard from "./components/NetworkStatusCard";
import LatencyTestCard from "./components/LatencyTestCard";

export default function App() {
  return (
    <main style={{ maxWidth: "680px", margin: "0 auto", padding: "24px", fontFamily: "system-ui, sans-serif" }}>
      <h1>NetworkTest-AyamPedas</h1>
      <p>Dashboard diagnostik jaringan berbasis React.</p>
      <NetworkStatusCard />
      <LatencyTestCard />
    </main>
  );
}
