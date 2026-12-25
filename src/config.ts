export type PaketType = "biasa" | "request";

export type OrderStatus = "Belum bayar" | "Lunas" | "Dikirim";

export interface OrderRecord {
  kode: string;
  dibuat?: string;
  nama: string;
  hp: string;
  alamat: string;
  catatan: string | null;
  paket: PaketType;
  isi: Record<string, number>;
  qty: number;
  total: number | null;
  status: OrderStatus;
  resi: string | null;
}

export const CFG = {
  toko: "Kue Lebaran",
  wa: "083808283542",
  rekening: "BCA 3771853232 a.n. Haikal Muhammad Kurniawan",
  rekeningNomor: "3771853232",
  supaUrl: "https://ljsdrluneppdrrjftzzh.supabase.co",
  supaKey: "sb_publishable_YODrlZQVmxbnigaDQusHRA_Pebio82k",
  harga: 150000,
  modal: 110000,
  kue: ["Nastar", "Kastengel", "Putri Salju", "Lidah Kucing", "Sagu Keju", "Kue Kacang"],
  biasa: {
    Nastar: 1,
    Kastengel: 1,
    "Putri Salju": 1,
    "Lidah Kucing": 1,
    "Sagu Keju": 1,
    "Kue Kacang": 1
  } as Record<string, number>
};

// Jar label colours, roughly the colour of each cookie.
export const KUE_META: Record<string, { fill: string; text: string }> = {
  Nastar: { fill: "#f0b94a", text: "#13261e" },
  Kastengel: { fill: "#e3a24a", text: "#13261e" },
  "Putri Salju": { fill: "#f7f4ec", text: "#13261e" },
  "Lidah Kucing": { fill: "#ead2a2", text: "#13261e" },
  "Sagu Keju": { fill: "#f3e2b3", text: "#13261e" },
  "Kue Kacang": { fill: "#b8743f", text: "#fbf6ea" }
};
