import { CFG, type DusItem, type OrderRecord, type PaketType } from "../config";

export function getOrderItems(
  o: Pick<OrderRecord, "paket" | "isi" | "qty" | "items">
): DusItem[] {
  if (Array.isArray(o.items) && o.items.length > 0) {
    return o.items;
  }
  return [{ paket: o.paket, isi: o.isi || {}, qty: o.qty }];
}

export function hitungHarga(paket: PaketType, qty: number) {
  return hitungHargaItems([{ paket, isi: {}, qty }]);
}

export function hitungHargaItems(items: DusItem[]) {
  const totalQty = items.reduce((sum, it) => sum + Number(it.qty || 0), 0);
  const subtotal = items.reduce((sum, it) => {
    const satuan = it.paket === "biasa" ? CFG.harga : CFG.hargaRequest;
    return sum + satuan * Number(it.qty || 0);
  }, 0);
  const dapatDiskon = totalQty >= CFG.diskonMinQty;
  const diskon = dapatDiskon ? CFG.diskonPerDus * totalQty : 0;
  const total = subtotal - diskon;
  const persen = subtotal > 0 && dapatDiskon ? Math.round((diskon / subtotal) * 1000) / 10 : 0;
  return { totalQty, subtotal, dapatDiskon, diskon, total, persen };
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

export function ringkas(
  o: Pick<OrderRecord, "kode" | "nama" | "hp" | "alamat" | "paket" | "isi" | "qty" | "items" | "total" | "catatan">
): string[] {
  const items = getOrderItems(o);
  const lines = [
    `Kode: ${o.kode}`,
    `Nama: ${o.nama}`,
    `HP: ${o.hp}`,
    `Alamat: ${o.alamat}`
  ];

  if (items.length === 1) {
    const it = items[0];
    lines.push(
      `Paket: ${it.paket === "biasa" ? "Paket Biasa" : "Paket Request"}`,
      `Isi per dus: ${isiTeks(it.isi)}`,
      `Jumlah: ${it.qty} dus`
    );
  } else {
    const totalDus = items.reduce((a, it) => a + it.qty, 0);
    lines.push(`Jumlah total: ${totalDus} dus (${items.length} jenis)`);
    items.forEach((it, idx) => {
      lines.push(
        `  ${idx + 1}. ${it.paket === "biasa" ? "Biasa" : "Request"} x${it.qty} dus (${isiTeks(it.isi)})`
      );
    });
  }

  lines.push(`Total: ${rp(o.total)}`, `Catatan: ${o.catatan || "-"}`);
  return lines;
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
