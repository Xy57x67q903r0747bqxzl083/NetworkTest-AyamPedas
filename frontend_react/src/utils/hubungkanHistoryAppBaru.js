export function tambahItemKeStorageUtama(itemBaru) {
  if (!itemBaru || typeof window === "undefined") return;

  try {
    const kunciCalon = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.toLowerCase().includes("history") ||
          k.toLowerCase().includes("riwayat") ||
          k.toLowerCase().includes("record") ||
          k.toLowerCase().includes("log") ||
          k.toLowerCase().includes("nettest") ||
          k.toLowerCase().includes("ir_")) &&
        !k.includes("monitor_paket_riwayat")
      ) {
        kunciCalon.push(k);
      }
    }

    for (const kunci of kunciCalon) {
      try {
        const mentah = localStorage.getItem(kunci);
        if (!mentah) continue;
        const parsed = JSON.parse(mentah);

        if (Array.isArray(parsed)) {
          const sudahAda = parsed.some((x) => x && x.id === itemBaru.id);
          if (!sudahAda) {
            localStorage.setItem(kunci, JSON.stringify([itemBaru, ...parsed]));
          }
        } else if (parsed && Array.isArray(parsed.items)) {
          const sudahAda = parsed.items.some((x) => x && x.id === itemBaru.id);
          if (!sudahAda) {
            parsed.items = [itemBaru, ...parsed.items];
            localStorage.setItem(kunci, JSON.stringify(parsed));
          }
        }
      } catch {
        // Lewati kunci yang bukan JSON array/objek
      }
    }
  } catch {
    // Abaikan error storage
  }
}
