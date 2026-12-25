import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useInView, useScroll } from "framer-motion";
import { Copy, Eye, MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { CFG, KUE_META, type DusItem, type OrderRecord, type PaketType } from "../config";
import { supabase, isConfigured } from "../lib/supabase";
import { copyText, getOrderItems, hitungHargaItems, isiTeks, normHp, ringkas, rp, waHp } from "../lib/helpers";
import { Dus, HeroDus, slotsFrom } from "../components/Dus";
import { PreviewModal } from "../components/PreviewModal";
import { useToast } from "../components/Toast";

const EMPTY_SLOTS: (string | null)[] = [null, null, null, null, null, null];
const EASE = [0.23, 1, 0.32, 1] as const;

function mapDbError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("terlalu banyak order")) return "Nomor HP ini sudah 5 kali order dalam satu jam. Coba lagi nanti, atau chat kami di WhatsApp.";
  if (m.includes("isi toples tidak valid")) return "Isi dus harus pas 6 toples.";
  if (m.includes("nomor hp tidak valid")) return "Nomor HP belum benar. Tulis 8 sampai 16 angka.";
  return "Pesanan belum tersimpan. Cek koneksi internet, lalu kirim lagi.";
}

export function OrderPage() {
  const { showToast } = useToast();
  const heroRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const formInView = useInView(formRef, { margin: "0px 0px -40% 0px" });

  const [paket, setPaket] = useState<PaketType>("biasa");
  const [reqSlots, setReqSlots] = useState<(string | null)[]>(EMPTY_SLOTS);
  const [cart, setCart] = useState<DusItem[]>([]);
  const [zoomKue, setZoomKue] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [nama, setNama] = useState("");
  const [hp, setHp] = useState("");
  const [alamat, setAlamat] = useState("");
  const [catatan, setCatatan] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!zoomKue) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomKue(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomKue]);

  const isRequest = paket === "request";
  const pilihan = useMemo(() => {
    const counts: Record<string, number> = {};
    reqSlots.forEach((k) => {
      if (k) counts[k] = (counts[k] || 0) + 1;
    });
    return counts;
  }, [reqSlots]);
  const isi = isRequest ? pilihan : CFG.biasa;
  const terisi = useMemo(() => reqSlots.filter(Boolean).length, [reqSlots]);
  const jumlahToples = isRequest ? terisi : 6;
  const activeItems = useMemo<DusItem[]>(
    () => (cart.length > 0 ? cart : [{ paket, isi: isRequest ? pilihan : { ...CFG.biasa }, qty }]),
    [cart, paket, isRequest, pilihan, qty]
  );
  const hargaInfo = useMemo(() => hitungHargaItems(activeItems), [activeItems]);

  const itemKey = (it: Pick<DusItem, "paket" | "isi">) =>
    `${it.paket}:${Object.entries(it.isi)
      .filter(([, v]) => v > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(",")}`;

  const tambahKeKeranjang = () => {
    setErrorMsg("");
    if (isRequest && terisi !== 6) {
      setErrorMsg(`Dus request masih ${terisi} dari 6 toples. Tambah ${6 - terisi} lagi sebelum ditambahkan.`);
      return;
    }
    const cleanIsi = isRequest
      ? Object.fromEntries(Object.entries(pilihan).filter(([, v]) => v > 0))
      : { ...CFG.biasa };
    const newItem: DusItem = { paket, isi: cleanIsi, qty };
    const key = itemKey(newItem);

    setCart((prev) => {
      const idx = prev.findIndex((x) => itemKey(x) === key);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(500, next[idx].qty + qty) };
        return next;
      }
      return [...prev, newItem];
    });
    showToast(`+${qty} dus ${isRequest ? "Request" : "Biasa"} masuk pesanan`);
    setQty(1);
    if (isRequest) setReqSlots(EMPTY_SLOTS);
  };

  const ubahQtyKeranjang = (idx: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((it, i) => (i === idx ? { ...it, qty: Math.min(500, it.qty + delta) } : it))
        .filter((it) => it.qty > 0)
    );
  };

  const hapusKeranjang = (idx: number) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const ubah = (kue: string, d: number) => {
    setReqSlots((prev) => {
      const next = [...prev];
      if (d > 0) {
        const emptyIdx = next.indexOf(null);
        if (emptyIdx !== -1) next[emptyIdx] = kue;
      } else if (d < 0) {
        const lastIdx = next.lastIndexOf(kue);
        if (lastIdx !== -1) next[lastIdx] = null;
      }
      return next;
    });
  };

  const hapusSlot = (index: number) => {
    setReqSlots((prev) => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
  };

  const tukarSlot = (from: number, to: number) => {
    setReqSlots((prev) => {
      const next = [...prev];
      const temp = next[from];
      next[from] = next[to];
      next[to] = temp;
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!isConfigured() || !supabase) return setErrorMsg("Toko belum tersambung ke database.");

    const cleanHp = normHp(hp);
    const cleanNama = nama.trim();
    const cleanAlamat = alamat.trim();
    const cleanCatatan = catatan.trim();

    const itemsToSave = activeItems;
    if (cart.length === 0 && isRequest && terisi !== 6) {
      return setErrorMsg(`Dus masih ${terisi} dari 6 toples. Tambah ${6 - terisi} lagi.`);
    }
    if (hargaInfo.totalQty < 1 || hargaInfo.totalQty > 500) {
      return setErrorMsg("Total jumlah dus harus antara 1 sampai 500.");
    }
    if (!cleanNama || cleanNama.length >= 100) return setErrorMsg("Tulis nama pemesan (maksimal 99 huruf).");
    if (cleanHp.length < 8 || cleanHp.length > 16) return setErrorMsg("Nomor HP belum benar. Tulis 8 sampai 16 angka.");
    if (!cleanAlamat || cleanAlamat.length >= 500) return setErrorMsg("Tulis alamat lengkap pengiriman.");
    if (cleanCatatan.length >= 500) return setErrorMsg("Catatan terlalu panjang (maksimal 499 huruf).");

    const hasRequest = itemsToSave.some((it) => it.paket === "request");
    const order: OrderRecord = {
      kode: "KUE-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
      paket: hasRequest ? "request" : "biasa",
      isi: itemsToSave[0].isi,
      qty: hargaInfo.totalQty,
      items: itemsToSave,
      total: hargaInfo.total,
      nama: cleanNama,
      hp: cleanHp,
      alamat: cleanAlamat,
      catatan: cleanCatatan || null,
      status: "Belum bayar",
      resi: null
    };

    setSubmitting(true);
    const { error } = await supabase.from("orders").insert({
      kode: order.kode,
      paket: order.paket,
      isi: order.isi,
      qty: order.qty,
      items: order.items,
      total: order.total,
      nama: order.nama,
      hp: order.hp,
      alamat: order.alamat,
      catatan: order.catatan
    });
    setSubmitting(false);

    if (error) return setErrorMsg(mapDbError(error.message));
    setDone(order);
    window.scrollTo({ top: 0 });
  };

  if (done) {
    return (
      <Selesai
        order={done}
        onBaru={() => {
          setDone(null);
          setNama("");
          setHp("");
          setAlamat("");
          setCatatan("");
          setQty(1);
          setCart([]);
          setReqSlots(EMPTY_SLOTS);
        }}
        onCopy={async (text, label) => {
          if (await copyText(text)) showToast(`${label} disalin`);
        }}
      />
    );
  }

  return (
    <>
      {/* Hero: the box opens as you scroll */}
      <section ref={heroRef} className="relative overflow-hidden bg-pandan text-bone">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-5 pt-10 pb-4 sm:px-8 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[1fr_1.05fr] lg:gap-12 lg:py-16">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <h1 className="text-[2.9rem] leading-[0.98] font-semibold sm:text-6xl lg:text-[5.25rem] lg:tracking-[-0.035em]">
              Satu dus,
              <br />
              <em className="font-medium text-nastar">enam toples.</em>
            </h1>
            <p className="mt-5 max-w-[36ch] text-lg leading-relaxed text-bone/80">
              Pre-order kue kering Lebaran dengan 11 pilihan varian. Ambil Paket Biasa isi tetap, atau racik enam toplesmu sendiri.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href="#varian" className="btn-primary text-base no-underline">
                Lihat 11 varian
              </a>
              <a href="#pesan" className="text-sm font-semibold text-bone underline hover:text-nastar">
                Langsung pesan ({rp(CFG.harga)} / dus)
              </a>
            </div>
            <p className="mt-6 text-xs text-bone/70">
              Tutup PO {CFG.tutupPo.toLowerCase()} · Paket Biasa {rp(CFG.harga)} · Request {rp(CFG.hargaRequest)} (min. PO {CFG.minHariRequest} hari) · Beli &gt;10 dus diskon {rp(CFG.diskonPerDus)}/dus
            </p>
          </motion.div>

          <HeroDus isi={CFG.biasa} progress={scrollYProgress} />
        </div>
      </section>

      {/* 11-Variant Gallery */}
      <section id="varian" className="scroll-mt-16 border-b border-[#ddd5c4]">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="flex flex-wrap items-end justify-between gap-4"
          >
            <div>
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">VARIAN KUE</h2>
              <p className="mt-2 max-w-[52ch] text-ink-soft">
                Semua tersedia untuk Paket Request (minimal PO {CFG.minHariRequest} hari). Ketuk foto untuk melihat detail kue lebih jelas.
              </p>
            </div>
            <a href="#pesan" className="text-sm font-semibold text-pandan underline">
              Ke form pesanan
            </a>
          </motion.div>

          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-8">
            {CFG.kue.map((kue, idx) => {
              const meta = KUE_META[kue];
              const inBiasa = Boolean(CFG.biasa[kue]);
              return (
                <motion.li
                  key={kue}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.4, delay: (idx % 4) * 0.055, ease: EASE }}
                >
                  <button
                    type="button"
                    onClick={() => setZoomKue(kue)}
                    className="group block w-full cursor-zoom-in text-left transition-transform duration-200 ease-out hover:-translate-y-1 active:scale-[0.98]"
                    aria-label={`Lihat detail foto ${kue}`}
                  >
                    <div className="relative aspect-square overflow-hidden rounded-[12px] bg-bone-dim shadow-[0_8px_20px_-14px_rgb(19_38_30/0.35)]">
                      <img
                        src={meta.img}
                        alt={kue}
                        loading="lazy"
                        width={400}
                        height={400}
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                      <span className="font-serif text-lg font-semibold leading-snug text-ink">
                        {kue}
                      </span>
                      {inBiasa && (
                        <span className="shrink-0 text-xs font-semibold text-pandan">
                          Paket Biasa
                        </span>
                      )}
                    </div>
                  </button>
                </motion.li>
              );
            })}
          </ul>

          {/* Lightbox zoom for cookie detail */}
          <AnimatePresence>
            {zoomKue && (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label={`Detail foto ${zoomKue}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setZoomKue(null)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 sm:p-8"
              >
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.96, opacity: 0 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative w-full max-w-lg overflow-hidden rounded-[14px] bg-bone shadow-2xl"
                >
                  <button
                    type="button"
                    onClick={() => setZoomKue(null)}
                    aria-label="Tutup pratinjau"
                    className="absolute top-3 right-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-ink/80 text-bone transition-transform active:scale-95"
                  >
                    <X className="h-5 w-5" />
                  </button>
                  <img
                    src={KUE_META[zoomKue].img}
                    alt={zoomKue}
                    className="aspect-square w-full object-cover"
                  />
                  <div className="flex items-baseline justify-between gap-3 px-5 py-4">
                    <h3 className="font-serif text-2xl font-semibold text-ink">{zoomKue}</h3>
                    {CFG.biasa[zoomKue] ? (
                      <span className="text-xs font-semibold text-pandan">Termasuk Paket Biasa</span>
                    ) : (
                      <span className="text-xs font-semibold text-ink-soft">Varian Paket Request</span>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Important PO & Shipping Rules */}
          <dl className="mt-12 grid gap-6 border-t border-[#ddd5c4] pt-6 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-semibold text-ink">Batas pre-order</dt>
              <dd className="mt-1 text-ink-soft">PO ditutup {CFG.tutupPo.toLowerCase()}.</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Paket Request &amp; Diskon</dt>
              <dd className="mt-1 text-ink-soft">
                Request {rp(CFG.hargaRequest)}/dus (minimal PO {CFG.minHariRequest} hari). Pembelian di atas 10 dus otomatis diskon {rp(CFG.diskonPerDus)}/dus.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-merah">Ketentuan pengiriman</dt>
              <dd className="mt-1 text-ink-soft">
                Kue yang remuk atau rusak saat pengiriman (termasuk varian rapuh seperti Aster) tidak dapat diretur.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Configurator */}
      <section ref={formRef} id="pesan" className="scroll-mt-16 pb-32 lg:pb-24">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="mx-auto grid max-w-6xl gap-10 px-5 pt-14 sm:px-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] lg:gap-16 lg:pt-20"
        >
          {/* Left: the live box */}
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2 className="text-3xl font-semibold sm:text-4xl">Isi dusmu</h2>
            <p className="mt-2 text-ink-soft">
              {isRequest
                ? `Pilih 6 toples dari 11 varian (minimal PO ${CFG.minHariRequest} hari). Tekan & geser toples untuk pindah posisi, ketuk untuk mengeluarkan.`
                : "Paket Biasa berisi 6 varian tetap: Nastar, Kastengel, Putri Salju, Aster, Sagu Keju, dan Kue Kacang."}
            </p>

            <div className="mt-6">
              <Dus
                isi={isRequest ? undefined : CFG.biasa}
                slots={isRequest ? reqSlots : undefined}
                interactive={isRequest}
                onRemove={(idx) => hapusSlot(idx)}
                onSwap={isRequest ? tukarSlot : undefined}
              />
            </div>

            <p className="mt-4 flex items-baseline justify-between text-sm" aria-live="polite">
              <span className="font-semibold tabular-nums">
                {jumlahToples} dari 6 toples
              </span>
              <span className={jumlahToples === 6 ? "text-pandan" : "text-merah"}>
                {jumlahToples === 6 ? "Dus penuh" : `Kurang ${6 - jumlahToples}`}
              </span>
            </p>
          </div>

          {/* Right: choices and buyer data */}
          <div>
            {/* Paket */}
            <fieldset>
              <legend className="mb-3 text-sm font-semibold text-ink-soft">Paket</legend>
              <div className="relative grid grid-cols-2 rounded-[10px] bg-bone-dim p-1">
                {(
                  [
                    { id: "biasa", title: "Biasa", sub: `${rp(CFG.harga)} / dus` },
                    { id: "request", title: "Request", sub: `${rp(CFG.hargaRequest)} / dus · min. PO ${CFG.minHariRequest} hari` }
                  ] as const
                ).map((t) => {
                  const active = paket === t.id;
                  return (
                    <label key={t.id} className="relative cursor-pointer rounded-lg px-4 py-3 text-center">
                      <input
                        type="radio"
                        name="paket"
                        value={t.id}
                        checked={active}
                        onChange={() => {
                          setPaket(t.id);
                          setErrorMsg("");
                        }}
                        className="sr-only"
                      />
                      {active && (
                        <motion.span
                          layoutId="paket-thumb"
                          transition={{ type: "spring", stiffness: 500, damping: 40 }}
                          className="absolute inset-0 rounded-lg bg-[#fbf9f4] shadow-[0_1px_2px_rgb(19_38_30/0.12),0_4px_10px_-6px_rgb(19_38_30/0.3)]"
                        />
                      )}
                      <span className="relative block font-semibold">{t.title}</span>
                      <span className="relative block text-xs text-ink-soft tabular-nums">{t.sub}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Flavour list, styled like a bakery price list */}
            <div className="mt-8">
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xl font-semibold">
                  {isRequest ? "Pilih 6 toples (11 varian)" : "Isi Paket Biasa"}
                </h3>
                {isRequest && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                    <button type="button" onClick={() => setReqSlots(Array(6).fill("Nastar"))} className="text-pandan underline">
                      Full Nastar
                    </button>
                    <button type="button" onClick={() => setReqSlots(Array(6).fill("Putri Salju"))} className="text-pandan underline">
                      Full Salju
                    </button>
                    <button type="button" onClick={() => setReqSlots(slotsFrom(CFG.biasa))} className="text-pandan underline">
                      Isi biasa
                    </button>
                    <button type="button" onClick={() => setReqSlots(EMPTY_SLOTS)} className="text-ink-soft underline">
                      Kosongkan
                    </button>
                  </div>
                )}
              </div>

              <AnimatePresence mode="wait">
                <motion.ul
                  key={paket}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE }}
                >
                  {(isRequest ? CFG.kue : Object.keys(CFG.biasa)).map((kue) => {
                    const n = isi[kue] ?? 0;
                    return (
                      <li key={kue} className="flex min-h-14 items-center gap-3 border-b border-[#ddd5c4] py-2">
                        <span className="font-medium">{kue}</span>
                        <span className="leader" aria-hidden="true" />
                        {isRequest ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => ubah(kue, -1)}
                              disabled={n === 0}
                              aria-label={`Kurangi ${kue}`}
                              className="grid h-10 w-10 place-items-center rounded-lg text-ink transition-[background-color,transform] duration-150 hover:bg-bone-dim active:scale-95 disabled:opacity-30"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-6 text-center font-semibold tabular-nums">{n}</span>
                            <button
                              type="button"
                              onClick={() => ubah(kue, 1)}
                              disabled={terisi >= 6}
                              aria-label={`Tambah ${kue}`}
                              className="grid h-10 w-10 place-items-center rounded-lg bg-pandan text-bone transition-[opacity,transform] duration-150 active:scale-95 disabled:opacity-30"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="font-semibold tabular-nums">{n} toples</span>
                        )}
                      </li>
                    );
                  })}
                </motion.ul>
              </AnimatePresence>
            </div>

            {/* Quantity & Add to multi-dus cart */}
            <div className="mt-8 flex items-center justify-between gap-4">
              <label htmlFor="qty" className="text-xl font-semibold" style={{ fontFamily: "var(--font-serif)" }}>
                Jumlah dus
              </label>
              <div className="flex items-center gap-1 rounded-[10px] border border-[#cfc8b8] p-1">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Kurangi jumlah dus"
                  className="grid h-10 w-10 place-items-center rounded-lg hover:bg-bone-dim active:scale-95"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  id="qty"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={500}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Math.min(500, Math.trunc(Number(e.target.value) || 1))))}
                  className="w-12 bg-transparent text-center text-lg font-semibold tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(500, q + 1))}
                  aria-label="Tambah jumlah dus"
                  className="grid h-10 w-10 place-items-center rounded-lg hover:bg-bone-dim active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4">
              <button type="button" onClick={tambahKeKeranjang} className="btn-quiet w-full border-pandan/40 text-pandan">
                <ShoppingBag className="h-4 w-4" />
                Tambah dus ini ke daftar pesanan (untuk campur beberapa variasi)
              </button>
            </div>

            {/* Multi-dus cart summary */}
            <AnimatePresence>
              {cart.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="mt-8 border-t border-b border-[#cfc8b8] py-5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xl font-semibold">Daftar dus dalam pesanan</h3>
                    <span className="text-sm font-semibold text-pandan tabular-nums">
                      Total {hargaInfo.totalQty} dus
                    </span>
                  </div>
                  <ul className="mt-3 divide-y divide-[#ddd5c4]">
                    {cart.map((it, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <div className="min-w-0">
                          <div className="font-semibold text-ink">
                            {idx + 1}. {it.paket === "biasa" ? "Paket Biasa" : "Paket Request"}
                            <span className="ml-2 text-xs font-normal text-ink-soft tabular-nums">
                              ({rp(it.paket === "biasa" ? CFG.harga : CFG.hargaRequest)}/dus)
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-ink-soft">{isiTeks(it.isi)}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => ubahQtyKeranjang(idx, -1)}
                            aria-label="Kurangi dus di keranjang"
                            className="grid h-8 w-8 place-items-center rounded-lg border border-[#cfc8b8] hover:bg-bone-dim"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center font-semibold tabular-nums">{it.qty}</span>
                          <button
                            type="button"
                            onClick={() => ubahQtyKeranjang(idx, 1)}
                            aria-label="Tambah dus di keranjang"
                            className="grid h-8 w-8 place-items-center rounded-lg bg-pandan text-bone"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => hapusKeranjang(idx)}
                            aria-label="Hapus dus dari keranjang"
                            className="ml-1 grid h-8 w-8 place-items-center rounded-lg text-merah hover:bg-merah-soft"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Buyer */}
            <div className="mt-12 space-y-5">
              <h3 className="text-xl font-semibold">Kirim ke</h3>
              <div>
                <label htmlFor="nama" className="mb-1.5 block text-sm font-semibold">Nama</label>
                <input id="nama" className="field" autoComplete="name" value={nama} onChange={(e) => setNama(e.target.value)} required />
              </div>
              <div>
                <label htmlFor="hp" className="mb-1.5 block text-sm font-semibold">Nomor WhatsApp</label>
                <input
                  id="hp"
                  type="tel"
                  inputMode="tel"
                  className="field tabular-nums"
                  autoComplete="tel"
                  placeholder="0812 3456 7890"
                  value={hp}
                  onChange={(e) => setHp(e.target.value)}
                  required
                />
                <p className="mt-1.5 text-xs text-ink-soft">Dipakai untuk konfirmasi bayar dan melacak pesanan.</p>
              </div>
              <div>
                <label htmlFor="alamat" className="mb-1.5 block text-sm font-semibold">Alamat lengkap</label>
                <textarea
                  id="alamat"
                  rows={3}
                  className="field"
                  autoComplete="street-address"
                  placeholder="Jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota"
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="catatan" className="mb-1.5 block text-sm font-semibold">
                  Catatan <span className="font-normal text-ink-soft">(boleh kosong)</span>
                </label>
                <textarea id="catatan" rows={2} className="field" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
              </div>
            </div>

            {/* Total + submit */}
            <div className="mt-10 border-t-2 border-ink pt-5">
              {hargaInfo.dapatDiskon ? (
                <div className="mb-2 space-y-1 text-sm">
                  <div className="flex justify-between text-ink-soft">
                    <span>Subtotal ({hargaInfo.totalQty} dus)</span>
                    <span className="line-through tabular-nums">{rp(hargaInfo.subtotal)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-pandan">
                    <span>
                      Diskon &gt;10 dus ({rp(CFG.diskonPerDus)}/dus · ~{hargaInfo.persen}%)
                    </span>
                    <span className="tabular-nums">-{rp(hargaInfo.diskon)}</span>
                  </div>
                </div>
              ) : (
                <p className="mb-2 text-xs text-ink-soft">
                  Beli di atas 10 dus (boleh campur biasa &amp; request) otomatis hemat {rp(CFG.diskonPerDus)} per dus.
                </p>
              )}

              <div className="flex items-baseline justify-between gap-4">
                <span className="text-ink-soft">
                  {cart.length > 1
                    ? `${cart.length} jenis dus · `
                    : activeItems[0].paket === "request"
                      ? "Paket Request · "
                      : "Paket Biasa · "}
                  <span className="tabular-nums">{hargaInfo.totalQty} dus</span>
                </span>
                <span className="font-serif text-3xl font-semibold tabular-nums">
                  {rp(hargaInfo.total)}
                </span>
              </div>

              <AnimatePresence>
                {errorMsg && (
                  <motion.p
                    role="alert"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18, ease: EASE }}
                    className="mt-4 rounded-lg bg-merah-soft px-4 py-3 text-sm font-semibold text-merah"
                  >
                    {errorMsg}
                  </motion.p>
                )}
              </AnimatePresence>

              <button type="submit" disabled={submitting} className="btn-primary mt-5 w-full py-4 text-base">
                {submitting ? "Menyimpan pesanan…" : "Kirim pesanan"}
              </button>
              <p className="mt-3 text-center text-xs text-ink-soft">
                {isRequest
                  ? `Paket Request minimal PO ${CFG.minHariRequest} hari. Setelah terkirim, kamu dapat nomor rekening dan tombol konfirmasi WhatsApp.`
                  : "Setelah terkirim, kamu dapat nomor rekening dan tombol konfirmasi WhatsApp."}
              </p>
              <p className="mt-2 text-center text-xs text-merah">
                Kerusakan atau kue remuk dalam pengiriman (termasuk Aster) tidak dapat diretur.
              </p>
            </div>
          </div>

          {/* Mobile bottom bar, only while the form is on screen */}
          <AnimatePresence>
            {formInView && (
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ duration: 0.25, ease: EASE }}
                className="fixed inset-x-0 bottom-0 z-30 border-t border-[#ddd5c4] bg-bone px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-ink-soft tabular-nums">
                      {cart.length > 0 ? `${cart.length} jenis · ` : `${jumlahToples}/6 toples · `}
                      {hargaInfo.totalQty} dus{hargaInfo.dapatDiskon ? ` · diskon -${rp(hargaInfo.diskon)}` : ""}
                    </div>
                    <div className="font-serif text-lg font-semibold tabular-nums">
                      {rp(hargaInfo.total)}
                    </div>
                  </div>
                  <button type="submit" disabled={submitting} className="btn-primary">
                    {submitting ? "Menyimpan…" : "Kirim pesanan"}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>
      </section>
    </>
  );
}

function Selesai({
  order,
  onBaru,
  onCopy
}: {
  order: OrderRecord;
  onBaru: () => void;
  onCopy: (text: string, label: string) => void;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const isRequest = order.paket === "request";
  const pesanWa =
    "Halo, saya mau bayar order ini. Bukti transfer saya lampirkan\n\n" +
    ringkas(order).join("\n");

  return (
    <section className="bg-pandan text-bone">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_minmax(0,26rem)] lg:gap-16 lg:py-20">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
          <h1 className="text-5xl leading-[1.02] font-semibold sm:text-6xl">Pesanan tercatat.</h1>
          <p className="mt-4 max-w-[40ch] text-lg text-bone/80">
            {isRequest
              ? `Paket Request minimal PO ${CFG.minHariRequest} hari. Transfer sesuai total, lalu kirim bukti lewat WhatsApp.`
              : "Transfer sesuai total, lalu kirim bukti lewat WhatsApp. Kode ini dipakai untuk melacak."}
          </p>

          <div className="mt-8">
            <div className="text-sm text-bone/65">Kode pesanan</div>
            <div className="mt-1 flex flex-wrap items-center gap-4">
              <span className="font-serif text-4xl font-semibold tracking-wide tabular-nums text-nastar">{order.kode}</span>
              <button
                type="button"
                onClick={() => onCopy(order.kode, "Kode")}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-bone underline"
              >
                <Copy className="h-4 w-4" /> Salin
              </button>
            </div>
          </div>

          <div className="mt-8 border-t border-bone/15 pt-6">
            <div className="text-sm text-bone/65">Transfer {rp(order.total)} ke</div>
            <div className="mt-1 flex flex-wrap items-center gap-4">
              <span className="text-xl font-semibold">{CFG.rekening}</span>
              <button
                type="button"
                onClick={() => onCopy(CFG.rekeningNomor, "Nomor rekening")}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-bone underline"
              >
                <Copy className="h-4 w-4" /> Salin nomor
              </button>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a
              href={`https://wa.me/${waHp(CFG.wa)}?text=${encodeURIComponent(pesanWa)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary no-underline"
            >
              <MessageCircle className="h-4 w-4" />
              Konfirmasi di WhatsApp
            </a>
            <button type="button" onClick={() => setShowPreview(true)} className="btn-quiet border-bone/30 text-bone hover:bg-pandan-deep">
              <Eye className="h-4 w-4" /> Preview struk
            </button>
            <Link
              to={`/lacak?kode=${encodeURIComponent(order.kode)}`}
              className="btn-quiet border-bone/30 text-bone no-underline hover:bg-pandan-deep"
            >
              Lacak pesanan
            </Link>
          </div>

          <button type="button" onClick={onBaru} className="mt-8 text-sm font-semibold text-bone/70 underline hover:text-bone">
            Buat pesanan lain
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
        >
          <Dus isi={order.isi} />
          <dl className="mt-6 space-y-2 text-sm">
            {[
              ["Nama", order.nama],
              ["WhatsApp", order.hp],
              ["Alamat", order.alamat],
              [
                "Pesanan",
                getOrderItems(order)
                  .map((it) => `${it.paket === "biasa" ? "Biasa" : "Request"} ×${it.qty} (${isiTeks(it.isi)})`)
                  .join(" • ")
              ],
              ["Catatan", order.catatan || "-"]
            ].map(([k, v]) => (
              <div key={k} className="flex gap-4 border-b border-bone/10 pb-2">
                <dt className="w-24 shrink-0 text-bone/60">{k}</dt>
                <dd className="min-w-0 break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </motion.div>
      </div>
      <PreviewModal order={showPreview ? order : null} mode="client" onClose={() => setShowPreview(false)} />
    </section>
  );
}
