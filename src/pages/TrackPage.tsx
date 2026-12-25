import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, ExternalLink } from "lucide-react";
import { supabase, isConfigured } from "../lib/supabase";
import { copyText, getOrderItems, isiTeks, normHp, rp } from "../lib/helpers";
import type { DusItem, OrderStatus, PaketType } from "../config";
import { useToast } from "../components/Toast";

interface TrackResult {
  kode: string;
  paket: PaketType;
  qty: number;
  isi: Record<string, number>;
  items?: DusItem[] | null;
  status: OrderStatus;
  total: number | null;
  resi: string | null;
}

const STEPS: { key: OrderStatus; label: string; hint: string }[] = [
  { key: "Belum bayar", label: "Belum bayar", hint: "Menunggu transfer" },
  { key: "Lunas", label: "Lunas", hint: "Toples disiapkan" },
  { key: "Dikirim", label: "Dikirim", hint: "Dalam perjalanan J&T" }
];
const EASE = [0.23, 1, 0.32, 1] as const;

export function TrackPage() {
  const [params] = useSearchParams();
  const { showToast } = useToast();
  const [kode, setKode] = useState("");
  const [hp, setHp] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<TrackResult | null | undefined>(undefined);

  useEffect(() => {
    const k = params.get("kode");
    if (k) setKode(k.trim().toUpperCase());
  }, [params]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setResult(undefined);
    if (!isConfigured() || !supabase) return setErrorMsg("Toko belum tersambung ke database.");

    const cleanKode = kode.trim().toUpperCase();
    const cleanHp = normHp(hp);
    if (!cleanKode) return setErrorMsg("Tulis kode pesanan, contoh KUE-A1B2C3D4.");
    if (cleanHp.length < 8) return setErrorMsg("Tulis nomor WhatsApp yang dipakai saat memesan.");

    setLoading(true);
    const { data, error } = await supabase.rpc("lacak", { p_kode: cleanKode, p_hp: cleanHp });
    setLoading(false);
    if (error) return setErrorMsg("Gagal mengecek pesanan. Coba lagi sebentar.");
    setResult(Array.isArray(data) && data[0] ? (data[0] as TrackResult) : null);
  };

  const step = result ? STEPS.findIndex((s) => s.key === result.status) : -1;

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <h1 className="text-4xl font-semibold sm:text-5xl">Lacak pesanan</h1>
      <p className="mt-3 text-ink-soft">Masukkan kode pesanan dan nomor WhatsApp yang kamu pakai saat memesan.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="track-kode" className="mb-1.5 block text-sm font-semibold">Kode pesanan</label>
          <input
            id="track-kode"
            className="field font-semibold tracking-wide uppercase tabular-nums"
            autoComplete="off"
            placeholder="KUE-A1B2C3D4"
            value={kode}
            onChange={(e) => setKode(e.target.value.toUpperCase())}
          />
        </div>
        <div>
          <label htmlFor="track-hp" className="mb-1.5 block text-sm font-semibold">Nomor WhatsApp</label>
          <input
            id="track-hp"
            type="tel"
            inputMode="tel"
            className="field tabular-nums"
            autoComplete="tel"
            placeholder="0812 3456 7890"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
          />
        </div>
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? "Mengecek…" : "Cek"}
        </button>
      </form>

      {errorMsg && (
        <p role="alert" className="mt-4 rounded-lg bg-merah-soft px-4 py-3 text-sm font-semibold text-merah">
          {errorMsg}
        </p>
      )}

      <AnimatePresence mode="wait">
        {result === null && (
          <motion.p
            key="none"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-10 border-t border-[#ddd5c4] pt-6 text-ink-soft"
          >
            Pesanan tidak ditemukan. Cek lagi kode dan nomor WhatsApp-nya.
          </motion.p>
        )}

        {result && (
          <motion.section
            key="found"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="mt-12"
            aria-label="Status pesanan"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-serif text-3xl font-semibold tabular-nums">{result.kode}</span>
              <span className="text-sm text-ink-soft">
                {result.paket === "biasa" ? "Paket Biasa" : "Paket Request"} × {result.qty} dus
              </span>
            </div>

            {/* Timeline */}
            <ol className="relative mt-8 grid grid-cols-3">
              <span className="absolute top-[11px] right-[16.66%] left-[16.66%] h-0.5 bg-[#ddd5c4]" aria-hidden="true" />
              <motion.span
                className="absolute top-[11px] left-[16.66%] h-0.5 origin-left bg-pandan"
                style={{ width: "66.68%" }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: step / 2 }}
                transition={{ duration: 0.7, delay: 0.15, ease: EASE }}
                aria-hidden="true"
              />
              {STEPS.map((s, i) => {
                const reached = i <= step;
                const current = i === step;
                return (
                  <li key={s.key} className="relative flex flex-col items-center text-center" aria-current={current ? "step" : undefined}>
                    <span
                      className={`relative z-10 h-6 w-6 rounded-full border-2 ${
                        current
                          ? "border-pandan bg-nastar"
                          : reached
                            ? "border-pandan bg-pandan"
                            : "border-[#cfc8b8] bg-bone"
                      }`}
                    />
                    <span className={`mt-3 text-sm font-semibold ${reached ? "text-ink" : "text-ink-soft"}`}>{s.label}</span>
                    <span className="mt-0.5 hidden text-xs text-ink-soft sm:block">{s.hint}</span>
                  </li>
                );
              })}
            </ol>

            <dl className="mt-10 text-sm">
              <div className="flex gap-4 border-b border-[#ddd5c4] py-3">
                <dt className="w-28 shrink-0 text-ink-soft">Isi pesanan</dt>
                <dd className="space-y-1">
                  {getOrderItems(result).map((it, idx) => (
                    <div key={idx}>
                      <span className="font-semibold">
                        {it.paket === "biasa" ? "Biasa" : "Request"} × {it.qty} dus
                      </span>{" "}
                      <span className="text-ink-soft">({isiTeks(it.isi)})</span>
                    </div>
                  ))}
                </dd>
              </div>
              <div className="flex items-baseline gap-4 border-b border-[#ddd5c4] py-3">
                <dt className="w-28 shrink-0 text-ink-soft">Total</dt>
                <dd className="font-serif text-xl font-semibold tabular-nums">{rp(result.total)}</dd>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3">
                <dt className="w-28 shrink-0 text-ink-soft">Resi J&amp;T</dt>
                {result.resi ? (
                  <dd className="flex flex-1 flex-wrap items-center gap-x-5 gap-y-2">
                    <span className="text-lg font-semibold tracking-wide tabular-nums">{result.resi}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (result.resi && (await copyText(result.resi))) showToast("Resi disalin");
                      }}
                      className="inline-flex items-center gap-1.5 font-semibold text-pandan underline"
                    >
                      <Copy className="h-4 w-4" /> Salin
                    </button>
                    <a
                      href="https://jet.co.id/track"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-pandan underline"
                    >
                      Cek di J&amp;T <ExternalLink className="h-4 w-4" />
                    </a>
                  </dd>
                ) : (
                  <dd className="text-ink-soft">Muncul di sini setelah dus dikirim.</dd>
                )}
              </div>
            </dl>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
