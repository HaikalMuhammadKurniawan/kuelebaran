// Konfigurasi toko & Supabase (hanya anon key yang boleh ada di sini, JANGAN masukkan service_role key)
const CFG = {
  toko: "Kue Lebaran",
  wa: "083808283542", // Nomor WhatsApp owner tanpa +, awali 62
  rekening: "(BCA, 3771853232, Haikal Muhammad Kurniawan)",
  supaUrl: "https://ljsdrluneppdrrjftzzh.supabase.co",
  supaKey: "sb_publishable_YODrlZQVmxbnigaDQusHRA_Pebio82k",
  harga: 150000, // Harga jual Paket Biasa (1 dus = 6 toples)
  modal: 110000, // Modal Paket Biasa per dus (untuk rekap admin)
  kue: ["Nastar", "Kastengel", "Putri Salju", "Lidah Kucing", "Sagu Keju", "Kue Kacang"],
  biasa: {
    "Nastar": 1,
    "Kastengel": 1,
    "Putri Salju": 1,
    "Lidah Kucing": 1,
    "Sagu Keju": 1,
    "Kue Kacang": 1
  }
};

function isConfigured() {
  return (
    Boolean(CFG.supaUrl) &&
    Boolean(CFG.supaKey) &&
    !CFG.supaUrl.includes("XXXX") &&
    CFG.supaKey !== "ANON_KEY" &&
    Boolean(window.supabase)
  );
}

const db = window.supabase && isConfigured()
  ? window.supabase.createClient(CFG.supaUrl, CFG.supaKey)
  : null;

const $ = (id) => document.getElementById(id);

const rp = (n) =>
  n == null
    ? "menunggu konfirmasi"
    : "Rp" + Number(n).toLocaleString("id-ID");

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

function normHp(s) {
  const d = String(s ?? "").replace(/\D/g, "");
  if (d.startsWith("62")) return "0" + d.slice(2);
  return d;
}

function waHp(s) {
  const d = normHp(s);
  if (d.startsWith("0")) return "62" + d.slice(1);
  return d;
}

const isiTeks = (o) =>
  Object.entries(o || {})
    .filter(([, v]) => Number(v) > 0)
    .map(([k, v]) => `${k} x${v}`)
    .join(", ");

function formatTanggal(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

const ringkas = (o) => [
  `Kode: ${o.kode}`,
  `Nama: ${o.nama}`,
  `HP: ${o.hp}`,
  `Alamat: ${o.alamat}`,
  `Paket: ${o.paket}`,
  `Isi per dus: ${isiTeks(o.isi)}`,
  `Jumlah: ${o.qty} dus`,
  `Total: ${rp(o.total)}`,
  `Catatan: ${o.catatan || "-"}`
];

async function salinTeks(teks, btn) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(teks);
    } else {
      const ta = document.createElement("textarea");
      ta.value = teks;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    if (btn) {
      const asal = btn.textContent;
      btn.textContent = "Tersalin";
      btn.disabled = true;
      setTimeout(() => {
        btn.textContent = asal;
        btn.disabled = false;
      }, 1500);
    }
  } catch {
    if (btn) {
      btn.textContent = "Gagal salin";
    }
  }
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const out = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) {
        out.push(line);
        line = "";
      }
      if (ctx.measureText(w).width <= maxWidth) {
        line = w;
      } else {
        let chunk = "";
        for (const ch of w) {
          if (ctx.measureText(chunk + ch).width > maxWidth) {
            out.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        line = chunk;
      }
    }
  }
  if (line) out.push(line);
  return out.length ? out : [""];
}

function gambar(o) {
  const width = 800;
  const padX = 40;
  const maxW = width - padX * 2;
  const headerH = 110;
  const lineH = 40;

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  mctx.font = "24px sans-serif";

  const baris = [];
  ringkas(o).forEach((t) => {
    wrapLines(mctx, t, maxW).forEach((l) => baris.push(l));
  });

  const height = headerH + 36 + baris.length * lineH + 44;
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const x = c.getContext("2d");

  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, width, height);

  x.fillStyle = "#173f30";
  x.fillRect(0, 0, width, headerH);

  x.fillStyle = "#f0b63f";
  x.fillRect(0, headerH - 8, width, 8);

  x.fillStyle = "#ffffff";
  x.font = "bold 34px Georgia, serif";
  x.fillText(CFG.toko, padX, 52);

  x.font = "20px sans-serif";
  x.fillStyle = "#fff3d1";
  x.fillText(`Ringkasan Order • ${o.kode}`, padX, 84);

  x.fillStyle = "#173f30";
  x.font = "24px sans-serif";
  baris.forEach((t, i) => {
    x.fillText(t, padX, headerH + 46 + i * lineH);
  });

  const downloadUrl = (url, revoke) => {
    const a = document.createElement("a");
    a.download = `${o.kode}.png`;
    a.href = url;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revoke) {
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  };

  if (c.toBlob) {
    c.toBlob((blob) => {
      if (blob) {
        downloadUrl(URL.createObjectURL(blob), true);
      } else {
        downloadUrl(c.toDataURL("image/png"), false);
      }
    }, "image/png");
  } else {
    downloadUrl(c.toDataURL("image/png"), false);
  }
}
