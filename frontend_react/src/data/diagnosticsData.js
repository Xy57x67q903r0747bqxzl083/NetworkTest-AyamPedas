export const SERVER_PROFILES = [
  {
    id: "cf-id",
    name: "Cloudflare Edge (1.1.1.1)",
    region: "Anycast ID / SG",
    pingUrl: "https://1.1.1.1/cdn-cgi/trace",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "google-id",
    name: "Google Edge (8.8.8.8)",
    region: "Asia-Southeast",
    pingUrl: "https://connectivitycheck.gstatic.com/generate_204",
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
  {
    id: "local-gw",
    name: "Gateway Lokal / Router",
    region: "LAN / FWA CPE",
    pingUrl: window.location.origin,
    downUrl: "https://speed.cloudflare.com/__down",
    upUrl: "https://speed.cloudflare.com/__up",
  },
];

export const PYTHON_SCRIPTS = [
  {
    id: "run_all_monitor.py",
    title: "run_all_monitor.py",
    desc: "Orkestrator penuh: packet loss, RF signal, DNS probe, & latensi real-time.",
    intervalMs: 700,
    code: `#!/usr/bin/env python3
import time, subprocess, json

TARGETS = ["1.1.1.1", "8.8.8.8", "192.168.1.1"]

def run_all():
    sent = recv = 0
    while True:
        for host in TARGETS:
            sent += 1
            res = subprocess.run(["ping", "-c", "1", "-W", "1", host], capture_output=True)
            if res.returncode == 0:
                recv += 1
            loss = round(((sent - recv) / sent) * 100, 2)
            print(json.dumps({"host": host, "sent": sent, "recv": recv, "loss_pct": loss}))
        time.sleep(1)

if __name__ == "__main__":
    run_all()`,
  },
  {
    id: "packet_loss.py",
    title: "packet_loss.py",
    desc: "Penghitung paket terkirim, paket berjalan, dan rasio packet loss (%).",
    intervalMs: 600,
    code: `#!/usr/bin/env python3
import subprocess, time

def monitor_loss(target="1.1.1.1"):
    total = ok = 0
    while True:
        total += 1
        p = subprocess.run(["ping", "-c", "1", "-W", "1", target], stdout=subprocess.DEVNULL)
        if p.returncode == 0:
            ok += 1
        loss_pct = ((total - ok) / total) * 100
        print(f"[{target}] Total={total} Ok={ok} Loss={loss_pct:.2f}%")
        time.sleep(0.5)

if __name__ == "__main__":
    monitor_loss()`,
  },
  {
    id: "monitor.py",
    title: "monitor.py",
    desc: "Pemantau throughput antarmuka jaringan & jitter TCP/HTTP.",
    intervalMs: 800,
    code: `#!/usr/bin/env python3
import time, urllib.request

def probe_http(url="https://1.1.1.1/cdn-cgi/trace"):
    t0 = time.perf_counter()
    with urllib.request.urlopen(url, timeout=3) as r:
        r.read(256)
    return round((time.perf_counter() - t0) * 1000, 2)

while True:
    print(f"HTTP RTT: {probe_http()} ms")
    time.sleep(1)`,
  },
  {
    id: "signal_watch.py",
    title: "signal_watch.py",
    desc: "Pembaca metrik RF modem/router FWA (RSRP, RSRQ, SINR).",
    intervalMs: 900,
    code: `#!/usr/bin/env python3
import json, urllib.request

ROUTER_API = "http://192.168.1.1/api/device/signal"

def watch_rf():
    try:
        data = json.loads(urllib.request.urlopen(ROUTER_API, timeout=2).read())
        print(f"RSRP={data.get('rsrp')} dBm | RSRQ={data.get('rsrq')} dB | SINR={data.get('sinr')} dB")
    except Exception as exc:
        print(f"Menunggu endpoint router: {exc}")

if __name__ == "__main__":
    watch_rf()`,
  },
  {
    id: "dns_probe.py",
    title: "dns_probe.py",
    desc: "Uji resolusi DNS & deteksi hijack resolver ISP.",
    intervalMs: 750,
    code: `#!/usr/bin/env python3
import socket, time

DOMAINS = ["cloudflare.com", "google.com", "github.com"]
for d in DOMAINS:
    t0 = time.perf_counter()
    ip = socket.gethostbyname(d)
    ms = round((time.perf_counter() - t0) * 1000, 2)
    print(f"{d} -> {ip} ({ms} ms)")`,
  },
];

export const ARCHITECTURE_STACKS = [
  {
    id: "flutter",
    label: "Flutter (Dart)",
    role: "Mobile Client & RF Field Scanner",
    code: `import 'dart:async';
import 'package:http/http.dart' as http;

class NetworkProbeService {
  Future<int> measureLatencyMs(String url) async {
    final sw = Stopwatch()..start();
    final res = await http.head(Uri.parse(url)).timeout(const Duration(seconds: 4));
    sw.stop();
    if (res.statusCode >= 200 && res.statusCode < 400) {
      return sw.elapsedMilliseconds;
    }
    throw Exception('HTTP \${res.statusCode}');
  }
}`,
  },
  {
    id: "nodejs",
    label: "Node.js",
    role: "WebSocket Telemetry & Speed Relay",
    code: `import http from "node:http";

const server = http.createServer((req, res) => {
  if (req.url?.startsWith("/burst")) {
    const chunk = Buffer.alloc(1024 * 1024, 0x41);
    res.writeHead(200, { "Content-Type": "application/octet-stream" });
    for (let i = 0; i < 10; i++) res.write(chunk);
    return res.end();
  }
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ status: "ok", ts: Date.now() }));
});

server.listen(8080);`,
  },
  {
    id: "go",
    label: "Go",
    role: "High-Concurrency ICMP/TCP Probe Worker",
    code: `package main

import (
"fmt"
"net"
"time"
)

func tcpPing(addr string) (time.Duration, error) {
start := time.Now()
conn, err := net.DialTimeout("tcp", addr, 2*time.Second)
if err != nil {
return 0, err
}
defer conn.Close()
return time.Since(start), nil
}

func main() {
rtt, err := tcpPing("1.1.1.1:443")
fmt.Println("RTT:", rtt, "Err:", err)
}`,
  },
  {
    id: "python",
    label: "Python",
    role: "Packet Loss & Router SNMP/HTTP Collector",
    code: `import asyncio, time, urllib.request

async def sample_rtt(url: str) -> float:
    t0 = time.perf_counter()
    await asyncio.to_thread(urllib.request.urlopen, url, None, 3)
    return round((time.perf_counter() - t0) * 1000, 2)

print(asyncio.run(sample_rtt("https://1.1.1.1/cdn-cgi/trace")))`,
  },
  {
    id: "php",
    label: "PHP 8 + PDO + MySQL",
    role: "Central Telemetry Storage & Reporting API",
    code: `<?php
declare(strict_types=1);

$pdo = new PDO('mysql:host=127.0.0.1;dbname=networktest;charset=utf8mb4', 'nt_user', 'secret', [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

$stmt = $pdo->prepare(
    'INSERT INTO speed_logs (node_id, download_mbps, upload_mbps, ping_ms, packet_loss)
     VALUES (:node, :down, :up, :ping, :loss)'
);
$stmt->execute([
    ':node' => $_POST['node_id'] ?? 'android-termux',
    ':down' => (float) ($_POST['download_mbps'] ?? 0),
    ':up'   => (float) ($_POST['upload_mbps'] ?? 0),
    ':ping' => (int) ($_POST['ping_ms'] ?? 0),
    ':loss' => (float) ($_POST['packet_loss'] ?? 0),
]);`,
  },
];

export function evaluateRfSignal(rsrp, rsrq, sinr) {
  let score = 0;
  if (rsrp >= -85) score += 3;
  else if (rsrp >= -95) score += 2;
  else if (rsrp >= -105) score += 1;

  if (rsrq >= -10) score += 2;
  else if (rsrq >= -15) score += 1;

  if (sinr >= 15) score += 3;
  else if (sinr >= 8) score += 2;
  else if (sinr >= 0) score += 1;

  if (score >= 7) {
    return {
      grade: "Sangat Baik",
      tone: "good",
      advice: "Sinyal optimal untuk throughput tinggi & latensi rendah. Pertahankan arah antena dan band aktif.",
    };
  }
  if (score >= 4) {
    return {
      grade: "Stabil / Cukup",
      tone: "warn",
      advice: "Koneksi layak pakai, namun coba geser sudut CPE 10–15° atau kunci band LTE/5G dengan SINR lebih bersih.",
    };
  }
  return {
    grade: "Lemah / Interferensi",
    tone: "bad",
    advice: "RSRP/SINR rendah berisiko packet loss. Pindahkan router lebih tinggi/dekat jendela atau lakukan cell locking.",
  };
}

export function evaluateServiceExperience({ downloadMbps = 0, uploadMbps = 0, pingMs = 999, jitterMs = 999 }) {
  const dl = Number(downloadMbps) || 0;
  const ul = Number(uploadMbps) || 0;
  const ping = Number(pingMs) || 999;
  const jitter = Number(jitterMs) || 999;

  const browsing = dl >= 10 && ping <= 120 ? "Sangat Lancar" : dl >= 3 ? "Cukup" : "Lambat";
  const streaming = dl >= 25 && jitter <= 45 ? "4K / HD Lancar" : dl >= 8 ? "HD 1080p Lancar" : "SD / Buffering";
  const gaming = ping <= 45 && jitter <= 15 && dl >= 15 ? "Responsif" : ping <= 90 && jitter <= 30 ? "Stabil" : "Rawan Lag";
  const uploadScore = ul >= 20 ? "Tinggi" : ul >= 5 ? "Standar" : "Terbatas";

  return { browsing, streaming, gaming, uploadScore };
}
