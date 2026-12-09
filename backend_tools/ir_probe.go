package main

import (
"encoding/json"
"fmt"
"net/http"
"time"
)

type ProbeResult struct {
Name       string  `json:"name"`
URL        string  `json:"url"`
Status     string  `json:"status"`
StatusCode int     `json:"status_code"`
RTTms      float64 `json:"rtt_ms"`
}

func main() {
targets := []struct {
Name string
URL  string
}{
{"Cloudflare Trace", "https://1.1.1.1/cdn-cgi/trace"},
{"Google Generate_204", "https://connectivitycheck.gstatic.com/generate_204"},
{"GitHub API", "https://api.github.com"},
}

client := &http.Client{Timeout: 6 * time.Second}
var out []ProbeResult

for _, t := range targets {
start := time.Now()
resp, err := client.Get(t.URL)
elapsed := float64(time.Since(start).Microseconds()) / 1000.0
if err != nil {
out = append(out, ProbeResult{Name: t.Name, URL: t.URL, Status: "FAIL", RTTms: elapsed})
continue
}
resp.Body.Close()
out = append(out, ProbeResult{
Name:       t.Name,
URL:        t.URL,
Status:     "OK",
StatusCode: resp.StatusCode,
RTTms:      elapsed,
})
}

b, _ := json.MarshalIndent(out, "", "  ")
fmt.Println(string(b))
}
