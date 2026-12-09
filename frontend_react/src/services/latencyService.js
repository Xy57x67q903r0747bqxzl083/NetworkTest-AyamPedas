export async function checkLatency(targetUrl = "https://1.1.1.1/cdn-cgi/trace") {
  const startTime = performance.now();

  try {
    await fetch(targetUrl, {
      mode: "no-cors",
      cache: "no-store",
    });
    const elapsed = Math.round(performance.now() - startTime);

    return {
      success: true,
      latencyMs: elapsed,
      checkedAt: new Date().toLocaleTimeString("id-ID"),
    };
  } catch (err) {
    return {
      success: false,
      latencyMs: null,
      error: err.message || "Gagal menguji latensi",
      checkedAt: new Date().toLocaleTimeString("id-ID"),
    };
  }
}
