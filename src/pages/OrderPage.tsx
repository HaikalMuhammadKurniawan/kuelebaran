import { useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useInView, useScroll } from "framer-motion";
import { Copy, Download, MessageCircle, Minus, Plus } from "lucide-react";
import { CFG, type OrderRecord, type PaketType } from "../config";
import { supabase, isConfigured } from "../lib/supabase";
import { copyText, normHp, ringkas, rp, waHp } from "../lib/helpers";
import { downloadReceiptPng } from "../lib/receipt";
import { Dus, HeroDus } from "../components/Dus";
import { useToast } from "../components/Toast";

const EMPTY: Record<string, number> = Object.fromEntries(CFG.kue.map((k) => [k, 0]));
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
  const [pilihan, setPilihan] = useState<Record<string, number>>(EMPTY);
  const [qty, setQty] = useState(1);
  const [nama, setNama] = useState("");
  const [hp, setHp] = useState("");
  const [alamat, setAlamat] = useState("");
  const [catatan, setCatatan] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<OrderRecord | null>(null);

  const isRequest = paket === "request";
  const isi = isRequest ? pilihan : CFG.biasa;
  const terisi = useMemo(() => Object.values(pilihan).reduce((a, b) => a + b, 0), [pilihan]);
  const jumlahToples = isRequest ? terisi : 6;

  const ubah = (kue: string, d: number) =>
    setPilihan((p) => ({ ...p, [kue]: Math.max(0, Math.min(6, (p[kue] ?? 0) + d)) }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!isConfigured() || !supabase) return setErrorMsg("Toko belum tersambung ke database.");

    const cleanHp = normHp(hp);
    const cleanNama = nama.trim();
    const cleanAlamat = alamat.trim();
    const cleanCatatan = catatan.trim();

    if (isRequest && terisi !== 6) return setErrorMsg(`Dus masih ${terisi} dari 6 toples. Tambah ${6 - terisi} lagi.`);
    if (!cleanNama || cleanNama.length >= 100) return setErrorMsg("Tulis nama pemesan (maksimal 99 huruf).");
    if (cleanHp.length < 8 || cleanHp.length > 16) return setErrorMsg("Nomor HP belum benar. Tulis 8 sampai 16 angka.");
    if (!cleanAlamat || cleanAlamat.length >= 500) return setErrorMsg("Tulis alamat lengkap pengiriman.");
    if (cleanCatatan.length >= 500) return setErrorMsg("Catatan terlalu panjang (maksimal 499 huruf).");

    const order: OrderRecord = {
      kode: "KUE-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
      paket,
      isi: isRequest ? Object.fromEntries(Object.entries(pilihan).filter(([, v]) => v > 0)) : { ...CFG.biasa },
      qty,
      total: isRequest ? null : CFG.harga * qty,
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
          setPilihan(EMPTY);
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
            <p className="mt-5 max-w-[34ch] text-lg leading-relaxed text-bone/80">
              Pre-order kue kering Lebaran. Ambil isi yang sudah kami pilihkan, atau racik enam toplesmu sendiri.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href="#pesan" className="btn-primary text-base no-underline">
                Mulai pesan
              </a>
              <span className="text-sm text-bone/70">
                <span className="font-semibold text-bone tabular-nums">{rp(CFG.harga)}</span> per dus isi tetap
              </span>
            </div>
          </motion.div>

          <HeroDus isi={CFG.biasa} progress={scrollYProgress} />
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
                ? "Tambah rasa dari daftar. Ketuk toples di dus untuk mengeluarkannya."
                : "Paket Biasa berisi satu toples dari tiap rasa."}
            </p>

            <div className="mt-6">
              <Dus isi={isi} interactive={isRequest} onRemove={(k) => ubah(k, -1)} />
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
                    { id: "request", title: "Request", sub: "Harga dari owner" }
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
              <div className="mb-1 flex items-baseline justify-between">
                <h3 className="text-xl font-semibold">Rasa</h3>
                {isRequest && (
                  <div className="flex gap-4 text-sm font-semibold">
                    <button type="button" onClick={() => setPilihan({ ...CFG.biasa })} className="text-pandan underline">
                      Satu tiap rasa
                    </button>
                    <button type="button" onClick={() => setPilihan(EMPTY)} className="text-ink-soft underline">
                      Kosongkan
                    </button>
                  </div>
                )}
              </div>

              <ul>
                {CFG.kue.map((kue) => {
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
              </ul>
            </div>

            {/* Quantity */}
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
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-ink-soft">
                  {isRequest ? "Paket Request" : "Paket Biasa"} × <span className="tabular-nums">{qty}</span>
                </span>
                <span className="font-serif text-3xl font-semibold tabular-nums">
                  {isRequest ? "Menunggu harga" : rp(CFG.harga * qty)}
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
                  ? "Setelah terkirim, tanyakan harga lewat WhatsApp sebelum transfer."
                  : "Setelah terkirim, kamu dapat nomor rekening dan tombol konfirmasi WhatsApp."}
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
                      {jumlahToples}/6 toples · {qty} dus
                    </div>
                    <div className="font-serif text-lg font-semibold tabular-nums">
                      {isRequest ? "Menunggu harga" : rp(CFG.harga * qty)}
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
  const isRequest = order.paket === "request";
  const pesanWa =
    (isRequest ? "Halo, mohon konfirmasi harga order saya" : "Halo, saya mau bayar order ini. Bukti transfer saya lampirkan") +
    "\n\n" +
    ringkas(order).join("\n");

  return (
    <section className="bg-pandan text-bone">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_minmax(0,26rem)] lg:gap-16 lg:py-20">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
          <h1 className="text-5xl leading-[1.02] font-semibold sm:text-6xl">Pesanan tercatat.</h1>
          <p className="mt-4 max-w-[40ch] text-lg text-bone/80">
            {isRequest
              ? "Kirim pesan WhatsApp untuk menanyakan harga. Transfer setelah harga dikonfirmasi."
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

          {!isRequest && (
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
          )}

          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a
              href={`https://wa.me/${waHp(CFG.wa)}?text=${encodeURIComponent(pesanWa)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary no-underline"
            >
              <MessageCircle className="h-4 w-4" />
              {isRequest ? "Tanya harga di WhatsApp" : "Konfirmasi di WhatsApp"}
            </a>
            <button type="button" onClick={() => downloadReceiptPng(order)} className="btn-quiet border-bone/30 text-bone hover:bg-pandan-deep">
              <Download className="h-4 w-4" /> Simpan struk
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
              ["Paket", `${isRequest ? "Request" : "Biasa"} × ${order.qty} dus`],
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
    </section>
  );
}
