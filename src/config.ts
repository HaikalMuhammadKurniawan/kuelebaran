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

export interface KueMeta {
  nama: string;
  fill: string;
  ring: string;
  text: string;
  deskripsi: string;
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
  kue: [
    "Nastar",
    "Kastengel",
    "Putri Salju",
    "Lidah Kucing",
    "Sagu Keju",
    "Kue Kacang"
  ] as const,
  biasa: {
    Nastar: 1,
    Kastengel: 1,
    "Putri Salju": 1,
    "Lidah Kucing": 1,
    "Sagu Keju": 1,
    "Kue Kacang": 1
  } as Record<string, number>
};

export const KUE_META: Record<string, KueMeta> = {
  Nastar: {
    nama: "Nastar",
    fill: "#f0b63f",
    ring: "#fff3d1",
    text: "#173f30",
    deskripsi: "Selai nanas manis legit"
  },
  Kastengel: {
    nama: "Kastengel",
    fill: "#e09f3e",
    ring: "#fde8c8",
    text: "#173f30",
    deskripsi: "Keju edam & cheddar gurih"
  },
  "Putri Salju": {
    nama: "Putri Salju",
    fill: "#f3efe6",
    ring: "#ffffff",
    text: "#173f30",
    deskripsi: "Lumer dengan gula halus dingin"
  },
  "Lidah Kucing": {
    nama: "Lidah Kucing",
    fill: "#e8c48b",
    ring: "#fbf1de",
    text: "#173f30",
    deskripsi: "Tipis renyah wangi mentega"
  },
  "Sagu Keju": {
    nama: "Sagu Keju",
    fill: "#d7e3c3",
    ring: "#f2f7ea",
    text: "#173f30",
    deskripsi: "Gurih santan & keju meleleh"
  },
  "Kue Kacang": {
    nama: "Kue Kacang",
    fill: "#c97a49",
    ring: "#f6dfd0",
    text: "#ffffff",
    deskripsi: "Kacang tanah sangrai klasik"
  }
};
