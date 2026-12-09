import { useState, useCallback, useEffect } from "react";
import { checkLatency } from "../services/latencyService";

const STORAGE_KEY = "nt_ayampedas_latency_history_v1";

function loadInitialHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useLatencyCheck() {
  const [loading, setLoading] = useState(false);
  const [latencyData, setLatencyData] = useState(null);
  const [history, setHistory] = useState(loadInitialHistory);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Abaikan jika storage penuh atau diblokir browser
    }
  }, [history]);

  const runCheck = useCallback(async (targetUrl, targetLabel = "Custom") => {
    setLoading(true);
    const result = await checkLatency(targetUrl);
    const entry = {
      id: Date.now(),
      targetLabel,
      ...result,
    };

    setLatencyData(entry);
    setHistory((prev) => [entry, ...prev].slice(0, 10));
    setLoading(false);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Abaikan error storage
    }
  }, []);

  return { loading, latencyData, history, runCheck, clearHistory };
}
