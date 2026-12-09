import React, { useEffect, useState } from "react";

export default function NetworkStatusCard() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div style={{ border: "1px solid #444", borderRadius: "8px", padding: "16px", marginTop: "16px" }}>
      <h2>Status Jaringan</h2>
      <p>Koneksi saat ini: <strong>{isOnline ? "Terhubung (Online)" : "Terputus (Offline)"}</strong></p>
    </div>
  );
}
