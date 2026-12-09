export async function measurePingJitterLive(pingUrl, count = 4, onSample) {
  const samples = [];
  for (let i = 0; i < count; i++) {
    const t0 = performance.now();
    try {
      await fetch(`${pingUrl}${pingUrl.includes("?") ? "&" : "?"}_=${Date.now()}_${i}`, {
        mode: "no-cors",
        cache: "no-store",
      });
    } catch {
      // tetap hitung durasi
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

async function readSingleStream(url, onBytes) {
  const res = await fetch(url, { cache: "no-store" });
  if (res.body && typeof res.body.getReader === "function") {
    const reader = res.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const len = value ? value.byteLength : 0;
      if (len > 0) onBytes?.(len);
    }
  } else {
    const blob = await res.blob();
    if (blob.size > 0) onBytes?.(blob.size);
  }
}

export async function streamDownloadRealtime({
  downUrl,
  bytesSize,
  streams = 2,
  onTick,
}) {
  const numStreams = Math.max(1, Math.min(4, Number(streams) || 1));
  const perStreamBytes = Math.max(250_000, Math.floor(bytesSize / numStreams));
  const startTime = performance.now();
  let lastTime = startTime;
  let totalBytes = 0;
  let lastBytes = 0;

  const emitTick = (forceFinal = false) => {
    const now = performance.now();
    const dtDelta = Math.max((now - lastTime) / 1000, 0.02);
    if (!forceFinal && dtDelta < 0.09) return;

    const dBytes = Math.max(0, totalBytes - lastBytes);
    const instantMbps = Number(((dBytes * 8) / (dtDelta * 1_000_000)).toFixed(2));
    const totalSec = Math.max((now - startTime) / 1000, 0.02);
    const avgMbps = Number(((totalBytes * 8) / (totalSec * 1_000_000)).toFixed(2));

    lastTime = now;
    lastBytes = totalBytes;

    onTick?.({
      instantMbps,
      avgMbps,
      progressPct: Math.min(100, Math.round((totalBytes / bytesSize) * 100)),
    });
  };

  const tasks = Array.from({ length: numStreams }, (_, idx) => {
    const streamUrl = `${downUrl}${downUrl.includes("?") ? "&" : "?"}bytes=${perStreamBytes}&s=${idx}&_=${Date.now()}`;
    return readSingleStream(streamUrl, (chunkLen) => {
      totalBytes += chunkLen;
      emitTick(false);
    });
  });

  await Promise.all(tasks);
  emitTick(true);

  const elapsedSec = Math.max((performance.now() - startTime) / 1000, 0.02);
  return Number(((totalBytes * 8) / (elapsedSec * 1_000_000)).toFixed(2));
}

export async function runUploadRealtime({ upUrl, bytesSize, onTick }) {
  const chunks = 6;
  const partSize = Math.max(65_536, Math.floor(bytesSize / chunks));
  const payload = new Uint8Array(partSize);
  const startAll = performance.now();
  let sentBytes = 0;

  for (let i = 0; i < chunks; i++) {
    const t0 = performance.now();
    try {
      await fetch(`${upUrl}${upUrl.includes("?") ? "&" : "?"}_=${Date.now()}_${i}`, {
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
    const instantMbps = Number(((partSize * 8) / (dt * 1_000_000)).toFixed(2));
    sentBytes += partSize;

    const totalSec = Math.max((now - startAll) / 1000, 0.02);
    const avgMbps = Number(((sentBytes * 8) / (totalSec * 1_000_000)).toFixed(2));

    onTick?.({
      instantMbps,
      avgMbps,
      progressPct: Math.min(100, Math.round(((i + 1) / chunks) * 100)),
    });
  }

  const totalSec = Math.max((performance.now() - startAll) / 1000, 0.02);
  return Number(((sentBytes * 8) / (totalSec * 1_000_000)).toFixed(2));
}
