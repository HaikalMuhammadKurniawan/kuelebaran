export type PaketType = "biasa" | "request";

export type OrderStatus = "Belum bayar" | "Lunas" | "Dikirim";

export interface DusItem {
  paket: PaketType;
  isi: Record<string, number>;
  qty: number;
}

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
  items?: DusItem[] | null;
  total: number | null;
  status: OrderStatus;
  resi: string | null;
}

export const CFG = {
  toko: "Kue Lebaran",
  pengirim: "Haikal Muhammad Kurniawan",
  wa: "083808283542",
  rekening: "BCA 3771853232 a.n. Haikal Muhammad Kurniawan",
  rekeningNomor: "3771853232",
  supaUrl: "https://ljsdrluneppdrrjftzzh.supabase.co",
  supaKey: "sb_publishable_YODrlZQVmxbnigaDQusHRA_Pebio82k",
  harga: 140000,
  hargaRequest: 155000,
  diskonMinQty: 11,
  diskonPerDus: 5000,
  modal: 110000,
  modalFullNastar: 120000,
  modalFullSalju: 110000,
  tutupPo: "Pertengahan Januari",
  minHariRequest: 4,
  kue: [
    "Kue Coklat Coret",
    "Kue Tamrin",
    "Cocochip",
    "Kue Loreng",
    "Monsu",
    "Aster",
    "Nastar",
    "Kastengel",
    "Putri Salju",
    "Sagu Keju",
    "Kue Kacang"
  ],
  biasa: {
    Nastar: 1,
    Kastengel: 1,
    "Putri Salju": 1,
    Aster: 1,
    "Sagu Keju": 1,
    "Kue Kacang": 1
  } as Record<string, number>
};

// Jar label colours & studio product photo path per cookie variety.
export const KUE_META: Record<string, { fill: string; text: string; img: string }> = {
  "Kue Coklat Coret": { fill: "#5a3228", text: "#fbf6ea", img: "/kue/kue-coklat-coret.jpg" },
  "Kue Tamrin": { fill: "#d95b52", text: "#fbf6ea", img: "/kue/kue-tamrin.jpg" },
  Cocochip: { fill: "#4a2c22", text: "#fbf6ea", img: "/kue/cocochip.jpg" },
  "Kue Loreng": { fill: "#694133", text: "#fbf6ea", img: "/kue/kue-loreng.jpg" },
  Monsu: { fill: "#efe1c2", text: "#13261e", img: "/kue/monsu.jpg" },
  Aster: { fill: "#ead2a2", text: "#13261e", img: "/kue/aster.jpg" },
  Nastar: { fill: "#f0b94a", text: "#13261e", img: "/kue/nastar.jpg" },
  Kastengel: { fill: "#e3a24a", text: "#13261e", img: "/kue/kastengel.jpg" },
  "Putri Salju": { fill: "#f7f4ec", text: "#13261e", img: "/kue/putri-salju.jpg" },
  "Sagu Keju": { fill: "#f3e2b3", text: "#13261e", img: "/kue/sagu-keju.jpg" },
  "Kue Kacang": { fill: "#b8743f", text: "#fbf6ea", img: "/kue/kue-kacang.jpg" }
};
