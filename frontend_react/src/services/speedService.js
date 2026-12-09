const DEFAULT_DOWNLOAD_URL = "https://speed.cloudflare.com/__down?bytes=2000000";
const DEFAULT_UPLOAD_URL = "https://speed.cloudflare.com/__up";

export async function measureDownloadSpeed(url = DEFAULT_DOWNLOAD_URL) {
  const start = performance.now();
  const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}_=${Date.now()}`, {
    cache: "no-store",
  });
  const blob = await res.blob();
  const durationSec = Math.max((performance.now() - start) / 1000, 0.01);
  const bytes = blob.size || 2000000;
  const mbps = Number(((bytes * 8) / (durationSec * 1_000_000)).toFixed(2));

  return {
    mbps,
    bytes,
    durationSec: Number(durationSec.toFixed(2)),
  };
}

export async function measureUploadSpeed(url = DEFAULT_UPLOAD_URL, sizeBytes = 1_000_000) {
  const payload = new Uint8Array(sizeBytes);
  const start = performance.now();

  await fetch(`${url}${url.includes("?") ? "&" : "?"}_=${Date.now()}`, {
    method: "POST",
    mode: "no-cors",
    cache: "no-store",
    body: payload,
  });

  const durationSec = Math.max((performance.now() - start) / 1000, 0.01);
  const mbps = Number(((sizeBytes * 8) / (durationSec * 1_000_000)).toFixed(2));

  return {
    mbps,
    bytes: sizeBytes,
    durationSec: Number(durationSec.toFixed(2)),
  };
}
