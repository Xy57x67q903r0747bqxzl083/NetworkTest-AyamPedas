export async function measurePingJitterLive(pingUrl, count = 5, onSample) {
  const samples = [];
  for (let i = 0; i < count; i++) {
    const t0 = performance.now();
    try {
      await fetch(`${pingUrl}${pingUrl.includes("?") ? "&" : "?"}_=${Date.now()}_${i}`, {
        mode: "no-cors",
        cache: "no-store",
      });
    } catch {
      // tetap catat waktu percobaan
    }
    const rtt = Math.max(1, Math.round(performance.now() - t0));
    samples.push(rtt);

    const avgPing = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
    let diff = 0;
    for (let k = 1; k < samples.length; k++) {
      diff += Math.abs(samples[k] - samples[k - 1]);
    }
    const jitter = samples.length > 1 ? Math.round(diff / (samples.length - 1)) : 0;

    onSample?.({
      pingMs: avgPing,
      jitterMs: jitter,
      latestRtt: rtt,
      step: i + 1,
      totalSteps: count,
    });
  }

  const finalPing = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
  let finalDiff = 0;
  for (let k = 1; k < samples.length; k++) {
    finalDiff += Math.abs(samples[k] - samples[k - 1]);
  }
  const finalJitter = samples.length > 1 ? Math.round(finalDiff / (samples.length - 1)) : 0;

  return { pingMs: finalPing, jitterMs: finalJitter };
}

export async function streamDownloadRealtime({ downUrl, bytesSize, onTick }) {
  const url = `${downUrl}?bytes=${bytesSize}&_=${Date.now()}`;
  const res = await fetch(url, { cache: "no-store" });
  const startTime = performance.now();
  let lastTime = startTime;
  let totalBytes = 0;
  let lastBytes = 0;

  if (res.body && typeof res.body.getReader === "function") {
    const reader = res.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const now = performance.now();
      const chunkLen = value ? value.byteLength : 0;
      totalBytes += chunkLen;

      const deltaSec = Math.max((now - lastTime) / 1000, 0.015);
      const deltaBytes = totalBytes - lastBytes;
      const instantMbps = Number(((deltaBytes * 8) / (deltaSec * 1_000_000)).toFixed(2));
      const totalSec = Math.max((now - startTime) / 1000, 0.02);
      const avgMbps = Number(((totalBytes * 8) / (totalSec * 1_000_000)).toFixed(2));

      lastTime = now;
      lastBytes = totalBytes;

      onTick?.({
        instantMbps,
        avgMbps,
        progressPct: Math.min(100, Math.round((totalBytes / bytesSize) * 100)),
      });
    }
  } else {
    const blob = await res.blob();
    totalBytes = blob.size || bytesSize;
  }

  const elapsedSec = Math.max((performance.now() - startTime) / 1000, 0.02);
  const finalMbps = Number(((totalBytes * 8) / (elapsedSec * 1_000_000)).toFixed(2));
  onTick?.({
    instantMbps: finalMbps,
    avgMbps: finalMbps,
    progressPct: 100,
  });

  return finalMbps;
}

export async function runUploadRealtime({ upUrl, bytesSize, onTick }) {
  const chunks = 6;
  const partSize = Math.floor(bytesSize / chunks);
  const payload = new Uint8Array(partSize);
  const startAll = performance.now();
  let sentBytes = 0;
  let peakMbps = 0;

  for (let i = 0; i < chunks; i++) {
    const t0 = performance.now();
    try {
      await fetch(`${upUrl}?_=${Date.now()}_${i}`, {
        method: "POST",
        mode: "no-cors",
        cache: "no-store",
        body: payload,
      });
    } catch {
      // lanjutkan pengukuran durasi
    }
    const now = performance.now();
    const dt = Math.max((now - t0) / 1000, 0.02);
    sentBytes += partSize;

    const instantMbps = Number(((partSize * 8) / (dt * 1_000_000)).toFixed(2));
    if (instantMbps > peakMbps) peakMbps = instantMbps;

    const totalDt = Math.max((now - startAll) / 1000, 0.02);
    const avgMbps = Number(((sentBytes * 8) / (totalDt * 1_000_000)).toFixed(2));

    onTick?.({
      instantMbps,
      avgMbps,
      progressPct: Math.min(100, Math.round(((i + 1) / chunks) * 100)),
    });
  }

  const totalSec = Math.max((performance.now() - startAll) / 1000, 0.02);
  const finalMbps = Number(((sentBytes * 8) / (totalSec * 1_000_000)).toFixed(2));
  return finalMbps;
}
