export async function measurePingAndJitter(pingUrl, samples = 4) {
  const rtts = [];
  for (let i = 0; i < samples; i++) {
    const start = performance.now();
    await fetch(`${pingUrl}${pingUrl.includes("?") ? "&" : "?"}_=${Date.now()}_${i}`, {
      mode: "no-cors",
      cache: "no-store",
    });
    rtts.push(Math.round(performance.now() - start));
  }

  const avgPing = Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length);
  let jitterSum = 0;
  for (let i = 1; i < rtts.length; i++) {
    jitterSum += Math.abs(rtts[i] - rtts[i - 1]);
  }
  const jitter = rtts.length > 1 ? Math.round(jitterSum / (rtts.length - 1)) : 0;

  return { pingMs: avgPing, jitterMs: jitter, samples: rtts };
}

export async function runFullSpeedBenchmark({ pingUrl, downUrl, upUrl, burstMode = false, onStage }) {
  onStage?.("Mengukur Ping & Jitter...");
  const { pingMs, jitterMs } = await measurePingAndJitter(pingUrl, burstMode ? 6 : 4);

  const downBytes = burstMode ? 10_000_000 : 2_000_000;
  onStage?.(burstMode ? "Download Burst 10 MB..." : "Download Standar 2 MB...");
  const dStart = performance.now();
  const dRes = await fetch(`${downUrl}?bytes=${downBytes}&_=${Date.now()}`, { cache: "no-store" });
  const dBlob = await dRes.blob();
  const dSec = Math.max((performance.now() - dStart) / 1000, 0.01);
  const actualDown = dBlob.size || downBytes;
  const downloadMbps = Number(((actualDown * 8) / (dSec * 1_000_000)).toFixed(2));

  const upBytes = burstMode ? 4_000_000 : 1_000_000;
  onStage?.(burstMode ? "Upload Burst 4 MB..." : "Upload Standar 1 MB...");
  const payload = new Uint8Array(upBytes);
  const uStart = performance.now();
  await fetch(`${upUrl}?_=${Date.now()}`, {
    method: "POST",
    mode: "no-cors",
    cache: "no-store",
    body: payload,
  });
  const uSec = Math.max((performance.now() - uStart) / 1000, 0.01);
  const uploadMbps = Number(((upBytes * 8) / (uSec * 1_000_000)).toFixed(2));

  return {
    pingMs,
    jitterMs,
    downloadMbps,
    uploadMbps,
    burstMode,
    checkedAt: new Date().toLocaleTimeString("id-ID"),
  };
}
