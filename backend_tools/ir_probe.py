#!/usr/bin/env python3
import json
import time
import urllib.request

ENDPOINTS = [
    ("Cloudflare Trace", "https://1.1.1.1/cdn-cgi/trace"),
    ("Google Generate_204", "https://connectivitycheck.gstatic.com/generate_204"),
    ("GitHub API", "https://api.github.com"),
]

def run_probe():
    results = []
    for name, url in ENDPOINTS:
        t0 = time.perf_counter()
        status = "OK"
        err = None
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "InternetRakyat-Probe/1.0"})
            with urllib.request.urlopen(req, timeout=6) as resp:
                _ = resp.read(256)
                code = resp.status
        except Exception as exc:
            status = "FAIL"
            code = 0
            err = str(exc)
        rtt_ms = round((time.perf_counter() - t0) * 1000, 1)
        results.append({
            "name": name,
            "url": url,
            "status": status,
            "http_code": code,
            "rtt_ms": rtt_ms,
            "error": err,
        })
    print(json.dumps({"provider": "Internet Rakyat", "results": results}, indent=2))

if __name__ == "__main__":
    run_probe()
