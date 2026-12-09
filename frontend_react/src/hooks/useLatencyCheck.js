import { useState, useCallback } from "react";
import { checkLatency } from "../services/latencyService";

export function useLatencyCheck() {
  const [loading, setLoading] = useState(false);
  const [latencyData, setLatencyData] = useState(null);
  const [history, setHistory] = useState([]);

  const runCheck = useCallback(async (targetUrl) => {
    setLoading(true);
    const result = await checkLatency(targetUrl);
    const entry = {
      id: Date.now(),
      ...result,
    };

    setLatencyData(entry);
    setHistory((prev) => [entry, ...prev].slice(0, 10));
    setLoading(false);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  return { loading, latencyData, history, runCheck, clearHistory };
}
