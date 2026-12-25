import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Copy,
  Download,
  MessageCircle,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  Sparkles
} from "lucide-react";
import { CFG, KUE_META, type OrderRecord, type PaketType } from "../config";
import { supabase, isConfigured } from "../lib/supabase";
import { copyText, normHp, ringkas, rp, waHp } from "../lib/helpers";
import { downloadReceiptPng } from "../lib/receipt";
import { DusPreview } from "../components/DusPreview";
import { useToast } from "../components/Toast";

const EMPTY_REQUEST: Record<string, number> = Object.fromEntries(
  CFG.kue.map((k) => [k, 0])
);

export function OrderPage() {
  const { showToast } = useToast();

  const [paket, setPaket] = useState<PaketType>("biasa");
  const [requestIsi, setRequestIsi] = useState<Record<string, number>>(EMPTY_REQUEST);
  const [qty, setQty] = useState<number>(1);
  const [nama, setNama] = useState("");
  const [hp, setHp] = useState("");
  const [alamat, setAlamat] = useState("");
  const [catatan, setCatatan] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<OrderRecord | null>(null);

  const activeIsi = paket === "biasa" ? CFG.biasa : requestIsi;
  const totalRequestToples = useMemo(
    () => Object.values(requestIsi).reduce((a, b) => a + b, 0),
    [requestIsi]
  );

  const updateFlavor = (flavor: string, delta: number) => {
    setRequestIsi((prev) => {
      const cur = prev[flavor] ?? 0;
      const next = Math.max(0, Math.min(6, cur + delta));
      return { ...prev, [flavor]: next };
    });
  };

  const fillEvenly = () => {
    setRequestIsi({ ...CFG.biasa });
    showToast("Diisi merata 1 toples per rasa");
  };

  const resetRequest = () => {
    setRequestIsi({ ...EMPTY_REQUEST });
  };

  const mapDbError = (msg: string): string => {
    const lower = msg.toLowerCase();
    if (lower.includes("terlalu banyak order")) {
      return "Batas maksimal 5 order per jam untuk nomor HP ini. Coba lagi nanti atau hubungi WhatsApp owner.";
    }
    if (lower.includes("isi toples tidak valid")) {
      return "Isi toples per dus harus pas 6 toples.";
    }
    if (lower.includes("nomor hp tidak valid")) {
      return "Nomor HP tidak valid. Masukkan minimal 8 digit angka.";
    }
    return "Order gagal disimpan. Periksa koneksi internet lalu coba lagi.";
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!isConfigured() || !supabase) {
      setErrorMsg("Aplikasi belum dihubungkan ke Supabase.");
      return;
    }

    const cleanQty = Math.trunc(Number(qty));
    const cleanNama = nama.trim();
    const cleanHp = normHp(hp.trim());
    const cleanAlamat = alamat.trim();
    const cleanCatatan = catatan.trim();

    if (!Number.isFinite(cleanQty) || cleanQty < 1 || cleanQty > 500) {
      setErrorMsg("Jumlah dus harus antara 1 sampai 500.");
      return;
    }
    if (!cleanNama || cleanNama.length >= 100) {
      setErrorMsg("Nama wajib diisi (maksimal 99 karakter).");
      return;
    }
    if (cleanHp.length < 8 || cleanHp.length > 16) {
      setErrorMsg("Nomor HP harus terdiri dari 8 sampai 16 digit angka.");
      return;
    }
    if (!cleanAlamat || cleanAlamat.length >= 500) {
      setErrorMsg("Alamat lengkap wajib diisi (maksimal 499 karakter).");
      return;
    }
    if (cleanCatatan.length >= 500) {
      setErrorMsg("Catatan maksimal 499 karakter.");
      return;
    }

    let isiToSave: Record<string, number> = { ...CFG.biasa };
    if (paket === "request") {
      if (totalRequestToples !== 6) {
        setErrorMsg("Isi toples untuk Paket Request harus pas 6 toples.");
        return;
      }
      isiToSave = Object.fromEntries(
        Object.entries(requestIsi).filter(([, v]) => v > 0)
      );
    }

    const newOrder: OrderRecord = {
      kode: "KUE-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
      paket,
      isi: isiToSave,
      qty: cleanQty,
      total: paket === "request" ? null : CFG.harga * cleanQty,
      nama: cleanNama,
      hp: cleanHp,
      alamat: cleanAlamat,
      catatan: cleanCatatan || null,
      status: "Belum bayar",
      resi: null
    };

    setSubmitting(true);
    const { error } = await supabase.from("orders").insert({
      kode: newOrder.kode,
      paket: newOrder.paket,
      isi: newOrder.isi,
      qty: newOrder.qty,
      total: newOrder.total,
      nama: newOrder.nama,
      hp: newOrder.hp,
      alamat: newOrder.alamat,
      catatan: newOrder.catatan
    });
    setSubmitting(false);

    if (error) {
      setErrorMsg(mapDbError(error.message));
      return;
    }

    setSubmittedOrder(newOrder);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetAll = () => {
    setSubmittedOrder(null);
    setQty(1);
    setNama("");
    setHp("");
    setAlamat("");
    setCatatan("");
    setErrorMsg("");
    setRequestIsi({ ...EMPTY_REQUEST });
  };

  if (submittedOrder) {
    const isReq = submittedOrder.paket === "request";
    const pesanWa =
      (isReq
        ? "Halo, mohon konfirmasi harga order saya"
        : "Halo, saya mau bayar order ini. Bukti transfer saya lampirkan") +
      "\n\n" +
      ringkas(submittedOrder).join("\n");

    return (
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10"
      >
        <div className="rounded-3xl border border-pandan/15 bg-white p-5 shadow-sm sm:p-8">
          <div className="mb-5 flex items-start gap-3 rounded-2xl bg-pandan p-4 text-white">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-nastar" />
            <div>
              <h1 className="font-serif text-xl font-bold sm:text-2xl">
                Order Berhasil Dicatat!
              </h1>
              <p className="mt-0.5 text-sm text-white/85">
                Simpan kode order Anda untuk konfirmasi pembayaran dan lacak status pengiriman.
              </p>
            </div>
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-nastar/50 bg-nastar-soft p-4">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-pandan/70">
                Kode Order
              </span>
              <span className="font-serif text-2xl font-bold tracking-wide text-pandan">
                {submittedOrder.kode}
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (await copyText(submittedOrder.kode)) {
                  showToast("Kode order disalin");
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-pandan/20 bg-white px-3.5 py-2 text-sm font-semibold text-pandan transition hover:bg-kertas active:scale-95"
            >
              <Copy className="h-4 w-4" />
              Salin kode
            </button>
          </div>

          <div className="mb-5 space-y-1.5 rounded-2xl border border-pandan/10 bg-kertas/70 p-4 text-sm">
            {ringkas(submittedOrder).map((line) => (
              <div key={line} className="text-pandan/90">
                {line}
              </div>
            ))}
          </div>

          {isReq ? (
            <div className="mb-5 rounded-2xl border border-nastar/50 bg-nastar-soft/70 p-4 text-sm text-pandan">
              <strong>Paket Request:</strong> Tunggu konfirmasi harga dari owner via WhatsApp sebelum melakukan transfer.
            </div>
          ) : (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pandan/15 bg-pandan/5 p-4 text-sm">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-pandan/70">
                  Transfer Pembayaran ({rp(submittedOrder.total)})
                </div>
                <div className="mt-0.5 font-bold text-pandan">{CFG.rekening}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (await copyText(CFG.rekeningNomor)) {
                    showToast("Nomor rekening disalin");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-pandan/20 bg-white px-3 py-2 text-xs font-semibold text-pandan transition hover:bg-kertas active:scale-95"
              >
                <Copy className="h-3.5 w-3.5" />
                Salin rek
              </button>
            </div>
          )}

          <div className="grid gap-2.5 sm:grid-cols-2">
            <a
              href={`https://wa.me/${encodeURIComponent(waHp(CFG.wa))}?text=${encodeURIComponent(pesanWa)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-pandan px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-pandan-dark active:scale-[0.99] sm:col-span-2"
            >
              <MessageCircle className="h-4 w-4 text-nastar" />
              {isReq ? "Tanya Harga via WhatsApp" : "Konfirmasi Bayar via WhatsApp"}
            </a>

            <button
              type="button"
              onClick={() => downloadReceiptPng(submittedOrder)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm font-semibold text-pandan transition hover:bg-kertas active:scale-[0.99]"
            >
              <Download className="h-4 w-4" />
              Simpan Gambar Struk
            </button>

            <Link
              to={`/lacak?kode=${encodeURIComponent(submittedOrder.kode)}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm font-semibold text-pandan transition hover:bg-kertas active:scale-[0.99]"
            >
              <Search className="h-4 w-4" />
              Lacak Pesanan
            </Link>

            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-kertas px-4 py-3 text-sm font-semibold text-pandan/80 transition hover:bg-pandan/10 sm:col-span-2"
            >
              <RotateCcw className="h-4 w-4" />
              Buat Order Baru
            </button>
          </div>
        </div>
      </motion.section>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pt-5 pb-28 sm:px-6 sm:py-8 lg:pb-12">
      {/* Compact Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-6 rounded-3xl border border-nastar/30 bg-pandan px-5 py-5 text-white shadow-sm sm:px-7 sm:py-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-nastar/20 px-3 py-1 text-xs font-semibold text-nastar-soft">
              <Sparkles className="h-3.5 w-3.5 text-nastar" />
              Pre-Order Kue Lebaran
            </span>
            <h1 className="mt-2 font-serif text-2xl font-bold tracking-tight sm:text-3xl">
              Pesan Hampers 1 Dus Isi 6 Toples
            </h1>
            <p className="mt-1 text-sm text-white/80">
              Pilih Paket Biasa siap kirim atau racik 6 toples favoritmu di Paket Request.
            </p>
          </div>
          <div className="rounded-2xl border border-nastar/40 bg-pandan-dark/70 px-4 py-2.5 text-left sm:text-right">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-nastar-soft/75">
              Paket Biasa
            </span>
            <span className="font-serif text-xl font-bold text-nastar">
              {rp(CFG.harga)}
            </span>
            <span className="block text-xs text-white/75">per dus (6 toples)</span>
          </div>
        </div>
      </motion.section>

      <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Package Switcher, Dus Preview & Flavor Picker */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
          {/* Segmented Package Switcher */}
          <div className="rounded-2xl border border-pandan/15 bg-white p-2 shadow-sm">
            <div className="grid grid-cols-2 gap-1.5" role="tablist" aria-label="Pilih paket">
              {(
                [
                  { id: "biasa", title: "Paket Biasa", sub: `${rp(CFG.harga)} / dus`, icon: Package },
                  { id: "request", title: "Paket Request", sub: "Pilih 6 toples", icon: Sparkles }
                ] as const
              ).map((tab) => {
                const active = paket === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setPaket(tab.id);
                      setErrorMsg("");
                    }}
                    className={`relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active ? "text-pandan" : "text-pandan/65 hover:text-pandan"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="paket-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl border border-nastar bg-nastar-soft shadow-xs"
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4 shrink-0" />
                    <div className="relative z-10 min-w-0">
                      <div className="text-sm font-bold leading-tight">{tab.title}</div>
                      <div className="truncate text-[11px] opacity-80">{tab.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Signature 6-jar visual box */}
          <DusPreview
            isi={activeIsi}
            interactive={paket === "request"}
            onRemoveSlot={(flavor) => updateFlavor(flavor, -1)}
          />

          {/* Flavor Details or Interactive Picker */}
          <AnimatePresence mode="wait">
            {paket === "biasa" ? (
              <motion.div
                key="panel-biasa"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="rounded-2xl border border-pandan/15 bg-white p-4 shadow-sm"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-sm font-bold text-pandan">Isi Tetap Paket Biasa</span>
                  <span className="rounded-full bg-nastar-soft px-2.5 py-0.5 text-xs font-bold text-pandan">
                    {rp(CFG.harga)} / dus
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(CFG.biasa).map(([k, v]) => (
                    <span
                      key={k}
                      className="inline-flex items-center gap-1.5 rounded-full border border-pandan/10 bg-kertas px-3 py-1 text-xs font-semibold text-pandan"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/10"
                        style={{ backgroundColor: KUE_META[k]?.fill }}
                      />
                      {k} x{v}
                    </span>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="panel-request"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="rounded-2xl border border-pandan/15 bg-white p-4 shadow-sm"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-pandan">Pilih 6 Toples</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={fillEvenly}
                      className="rounded-lg border border-pandan/15 bg-kertas px-2.5 py-1 text-xs font-semibold text-pandan transition hover:bg-nastar-soft"
                    >
                      Isi merata
                    </button>
                    <button
                      type="button"
                      onClick={resetRequest}
                      className="rounded-lg border border-pandan/15 bg-white px-2.5 py-1 text-xs font-semibold text-pandan/70 transition hover:bg-merah-soft hover:text-merah"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-pandan/10">
                  {CFG.kue.map((flavor) => {
                    const count = requestIsi[flavor] ?? 0;
                    const meta = KUE_META[flavor];
                    return (
                      <div key={flavor} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: meta?.fill }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-pandan">
                              {flavor}
                            </div>
                            <div className="truncate text-[11px] text-pandan/60">
                              {meta?.deskripsi}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateFlavor(flavor, -1)}
                            disabled={count <= 0}
                            aria-label={`Kurangi ${flavor}`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-pandan/15 bg-kertas text-pandan transition hover:bg-nastar-soft active:scale-95 disabled:opacity-35"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-7 text-center text-sm font-bold tabular-nums text-pandan">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateFlavor(flavor, 1)}
                            disabled={count >= 6 || totalRequestToples >= 6}
                            aria-label={`Tambah ${flavor}`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-pandan/15 bg-nastar text-pandan shadow-xs transition hover:brightness-95 active:scale-95 disabled:opacity-35"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Column: Customer Data & Submit */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-pandan/15 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="mb-1 font-serif text-xl font-bold text-pandan">
              Data Pemesan
            </h2>
            <p className="mb-5 text-xs text-pandan/70">
              Nomor HP digunakan untuk konfirmasi WhatsApp dan melacak pesanan Anda.
            </p>

            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  role="alert"
                  className="mb-4 rounded-xl border border-merah/30 bg-merah-soft px-4 py-3 text-sm font-semibold text-merah"
                >
                  {errorMsg}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="space-y-4">
              {/* Quantity & Live Subtotal */}
              <div>
                <label htmlFor="qty" className="mb-1.5 block text-sm font-bold text-pandan">
                  Jumlah Dus
                </label>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pandan/15 bg-kertas/60 p-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Kurangi jumlah dus"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-pandan/15 bg-white text-pandan transition hover:bg-nastar-soft active:scale-95"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      id="qty"
                      type="number"
                      min={1}
                      max={500}
                      value={qty}
                      onChange={(e) => setQty(Math.max(1, Math.min(500, Math.trunc(Number(e.target.value) || 1))))}
                      className="h-10 w-20 rounded-xl border border-pandan/20 bg-white text-center text-base font-bold text-pandan focus:border-pandan focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(500, q + 1))}
                      aria-label="Tambah jumlah dus"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-pandan/15 bg-nastar text-pandan transition hover:brightness-95 active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-pandan/65">
                      {paket === "biasa" ? "Estimasi Total" : "Total Harga"}
                    </span>
                    <span className="font-serif text-lg font-bold text-pandan">
                      {paket === "biasa" ? rp(CFG.harga * qty) : "Dikonfirmasi owner"}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="nama" className="mb-1.5 block text-sm font-bold text-pandan">
                  Nama Lengkap
                </label>
                <input
                  id="nama"
                  type="text"
                  autoComplete="name"
                  placeholder="Contoh: Ibu Sari"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  required
                  className="w-full rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm text-pandan placeholder:text-pandan/40 focus:border-pandan focus:ring-2 focus:ring-nastar/50 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="hp" className="mb-1.5 block text-sm font-bold text-pandan">
                  Nomor HP / WhatsApp
                </label>
                <input
                  id="hp"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Contoh: 081234567890"
                  value={hp}
                  onChange={(e) => setHp(e.target.value)}
                  required
                  className="w-full rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm text-pandan placeholder:text-pandan/40 focus:border-pandan focus:ring-2 focus:ring-nastar/50 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="alamat" className="mb-1.5 block text-sm font-bold text-pandan">
                  Alamat Lengkap Pengiriman
                </label>
                <textarea
                  id="alamat"
                  autoComplete="street-address"
                  rows={3}
                  placeholder="Jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota"
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  required
                  className="w-full rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm text-pandan placeholder:text-pandan/40 focus:border-pandan focus:ring-2 focus:ring-nastar/50 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="catatan" className="mb-1.5 block text-sm font-bold text-pandan">
                  Catatan <span className="font-normal text-pandan/60">(opsional)</span>
                </label>
                <textarea
                  id="catatan"
                  rows={2}
                  placeholder="Misal: titip di satpam atau kartu ucapan Lebaran"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  className="w-full rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm text-pandan placeholder:text-pandan/40 focus:border-pandan focus:ring-2 focus:ring-nastar/50 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl bg-nastar px-6 py-3.5 text-base font-bold text-pandan shadow-sm transition hover:brightness-95 active:scale-[0.99] disabled:opacity-55"
              >
                {submitting ? "Menyimpan Order..." : "Kirim Order Sekarang"}
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Mobile Summary Bar */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-pandan/15 bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold text-pandan/65">
                {paket === "biasa"
                  ? `Paket Biasa • ${qty} dus`
                  : `Request (${totalRequestToples}/6 toples) • ${qty} dus`}
              </div>
              <div className="font-serif text-base font-bold text-pandan">
                {paket === "biasa" ? rp(CFG.harga * qty) : "Harga dikonfirmasi"}
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-nastar px-5 py-2.5 text-sm font-bold text-pandan shadow-xs active:scale-95 disabled:opacity-55"
            >
              {submitting ? "Menyimpan..." : "Order"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
