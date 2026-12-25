import { CFG, type OrderRecord, type PaketType } from "../config";

export function hitungHarga(paket: PaketType, qty: number) {
  const satuan = paket === "biasa" ? CFG.harga : CFG.hargaRequest;
  const subtotal = satuan * qty;
  const dapatDiskon = qty >= CFG.diskonMinQty;
  const diskon = dapatDiskon ? CFG.diskonPerDus * qty : 0;
  const total = subtotal - diskon;
  const persen = dapatDiskon ? Math.round((CFG.diskonPerDus / satuan) * 1000) / 10 : 0;
  return { satuan, subtotal, dapatDiskon, diskon, total, persen };
}

export function rp(n: number | null | undefined): string {
  if (n == null) return "Menunggu konfirmasi";
  return "Rp" + Number(n).toLocaleString("id-ID");
}

export function normHp(s: string): string {
  const d = String(s ?? "").replace(/\D/g, "");
  if (d.startsWith("62")) return "0" + d.slice(2);
  return d;
}

export function waHp(s: string): string {
  const d = normHp(s);
  if (d.startsWith("0")) return "62" + d.slice(1);
  return d;
}

export function isiTeks(o: Record<string, number> | null | undefined): string {
  return Object.entries(o || {})
    .filter(([, v]) => Number(v) > 0)
    .map(([k, v]) => `${k} x${v}`)
    .join(", ");
}

export function formatTanggal(iso?: string): string {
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

export function ringkas(o: Pick<OrderRecord, "kode" | "nama" | "hp" | "alamat" | "paket" | "isi" | "qty" | "total" | "catatan">): string[] {
  return [
    `Kode: ${o.kode}`,
    `Nama: ${o.nama}`,
    `HP: ${o.hp}`,
    `Alamat: ${o.alamat}`,
    `Paket: ${o.paket === "biasa" ? "Paket Biasa" : "Paket Request"}`,
    `Isi per dus: ${isiTeks(o.isi)}`,
    `Jumlah: ${o.qty} dus`,
    `Total: ${rp(o.total)}`,
    `Catatan: ${o.catatan || "-"}`
  ];
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
