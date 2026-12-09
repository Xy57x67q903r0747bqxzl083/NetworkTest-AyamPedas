import { useState, useCallback } from "react";
import { checkLatency } from "../services/latencyService";

export function useLatencyCheck() {
  const [loading, setLoading] = useState(false);
  const [latencyData, setLatencyData] = useState(null);

  const runCheck = useCallback(async (targetUrl) => {
    setLoading(true);
    const result = await checkLatency(targetUrl);
    setLatencyData(result);
    setLoading(false);
  }, []);

  return { loading, latencyData, runCheck };
}
