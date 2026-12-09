import { useState, useCallback } from "react";
import { measureDownloadSpeed, measureUploadSpeed } from "../services/speedService";

export function useSpeedTest() {
  const [testing, setTesting] = useState(false);
  const [speedResult, setSpeedResult] = useState(null);
  const [speedError, setSpeedError] = useState(null);

  const runSpeedTest = useCallback(async () => {
    setTesting(true);
    setSpeedError(null);

    try {
      const download = await measureDownloadSpeed();
      const upload = await measureUploadSpeed();

      setSpeedResult({
        downloadMbps: download.mbps,
        uploadMbps: upload.mbps,
        checkedAt: new Date().toLocaleTimeString("id-ID"),
      });
    } catch (err) {
      setSpeedError(err.message || "Gagal menguji kecepatan (cek koneksi/CORS)");
    } finally {
      setTesting(false);
    }
  }, []);

  return { testing, speedResult, speedError, runSpeedTest };
}
