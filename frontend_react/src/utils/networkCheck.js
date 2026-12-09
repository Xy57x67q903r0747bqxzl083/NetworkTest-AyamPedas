export async function checkNetworkReachable(timeoutMs = 2500) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const probes = [
    "https://1.1.1.1/cdn-cgi/trace",
    "https://www.gstatic.com/generate_204",
  ];

  try {
    for (const url of probes) {
      try {
        const res = await fetch(url, {
          method: "GET",
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });
        if (res || res.type === "opaque") {
          clearTimeout(timer);
          return true;
        }
      } catch {
        // Coba probe berikutnya sebelum menyimpulkan offline
      }
    }
    clearTimeout(timer);
    return false;
  } catch {
    clearTimeout(timer);
    return false;
  }
}
