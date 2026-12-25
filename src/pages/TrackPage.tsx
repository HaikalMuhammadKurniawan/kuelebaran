import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  PackageCheck,
  Search,
  Truck
} from "lucide-react";
import { supabase, isConfigured } from "../lib/supabase";
import { copyText, isiTeks, normHp, rp } from "../lib/helpers";
import type { OrderStatus, PaketType } from "../config";
import { useToast } from "../components/Toast";

interface TrackResult {
  kode: string;
  paket: PaketType;
  qty: number;
  isi: Record<string, number>;
  status: OrderStatus;
  total: number | null;
  resi: string | null;
}

const STEPS: { key: OrderStatus; label: string; icon: typeof Clock }[] = [
  { key: "Belum bayar", label: "Belum bayar", icon: Clock },
  { key: "Lunas", label: "Lunas", icon: PackageCheck },
  { key: "Dikirim", label: "Dikirim", icon: Truck }
];

export function TrackPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [kode, setKode] = useState("");
  const [hp, setHp] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<TrackResult | null>(null);

  useEffect(() => {
    const paramKode = searchParams.get("kode");
    if (paramKode) {
      setKode(paramKode.trim().toUpperCase());
    }
  }, [searchParams]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setResult(null);
    setSearched(false);

    if (!isConfigured() || !supabase) {
      setErrorMsg("Aplikasi belum dihubungkan ke Supabase.");
      return;
    }

    const cleanKode = kode.trim().toUpperCase();
    const cleanHp = normHp(hp.trim());

    if (!cleanKode) {
      setErrorMsg("Kode order wajib diisi.");
      return;
    }
    if (cleanHp.length < 8) {
      setErrorMsg("Masukkan nomor HP yang valid (minimal 8 digit).");
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.rpc("lacak", {
      p_kode: cleanKode,
      p_hp: cleanHp
    });
    setLoading(false);

    if (error) {
      setErrorMsg("Gagal memeriksa status pesanan. Coba lagi beberapa saat.");
      return;
    }

    setSearched(true);
    const row = Array.isArray(data) ? (data[0] as TrackResult | undefined) : undefined;
    setResult(row ?? null);
  };

  const activeStepIndex = result
    ? STEPS.findIndex((s) => s.key === result.status)
    : -1;

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-3xl border border-pandan/15 bg-white p-5 shadow-sm sm:p-7"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-serif text-2xl font-bold text-pandan">Lacak Pesanan</h1>
            <p className="mt-0.5 text-sm text-pandan/70">
              Cek status pembayaran, total tagihan, dan nomor resi J&amp;T Anda.
            </p>
          </div>
          <Link
            to="/"
            className="text-xs font-semibold text-merah underline-offset-2 hover:underline"
          >
            Kembali ke order
          </Link>
        </div>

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

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="track-kode" className="mb-1.5 block text-sm font-bold text-pandan">
              Kode Order
            </label>
            <input
              id="track-kode"
              type="text"
              autoComplete="off"
              placeholder="Contoh: KUE-A1B2C3D4"
              value={kode}
              onChange={(e) => setKode(e.target.value.toUpperCase())}
              required
              className="w-full rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm font-semibold uppercase tracking-wide text-pandan placeholder:font-normal placeholder:normal-case placeholder:text-pandan/40 focus:border-pandan focus:ring-2 focus:ring-nastar/50 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="track-hp" className="mb-1.5 block text-sm font-bold text-pandan">
              Nomor HP Saat Order
            </label>
            <input
              id="track-hp"
              type="tel"
              autoComplete="tel"
              placeholder="Contoh: 081234567890"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
              required
              className="w-full rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm text-pandan placeholder:text-pandan/40 focus:border-pandan focus:ring-2 focus:ring-nastar/50 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-nastar px-5 py-3 text-sm font-bold text-pandan shadow-xs transition hover:brightness-95 active:scale-[0.99] disabled:opacity-55"
          >
            <Search className="h-4 w-4" />
            {loading ? "Mencari Pesanan..." : "Cek Status Pesanan"}
          </button>
        </form>
      </motion.div>

      <AnimatePresence mode="wait">
        {searched && !result && (
          <motion.div
            key="not-found"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-5 rounded-2xl border border-merah/25 bg-white p-5 text-center shadow-sm"
          >
            <p className="font-semibold text-merah">Order tidak ditemukan.</p>
            <p className="mt-1 text-xs text-pandan/70">
              Pastikan kode order dan nomor HP sesuai dengan yang Anda masukkan saat memesan.
            </p>
          </motion.div>
        )}

        {result && (
          <motion.div
            key="found"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-5 rounded-3xl border border-pandan/15 bg-white p-5 shadow-sm sm:p-7"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-pandan/10 pb-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-pandan/60">
                  Kode Order
                </span>
                <div className="font-serif text-xl font-bold text-pandan">
                  {result.kode}
                </div>
              </div>
              <span
                className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                  result.status === "Dikirim"
                    ? "bg-pandan text-white"
                    : result.status === "Lunas"
                      ? "bg-nastar-soft text-pandan"
                      : "bg-merah-soft text-merah"
                }`}
              >
                {result.status}
              </span>
            </div>

            {/* 3-Step Visual Progress Tracker */}
            <div className="mb-6 grid grid-cols-3 gap-2">
              {STEPS.map((step, idx) => {
                const done = idx <= activeStepIndex;
                const Icon = step.icon;
                return (
                  <div
                    key={step.key}
                    className={`flex flex-col items-center rounded-2xl border p-3 text-center transition-colors ${
                      done
                        ? "border-pandan/25 bg-pandan text-white"
                        : "border-pandan/10 bg-kertas/70 text-pandan/45"
                    }`}
                  >
                    {done && idx < activeStepIndex ? (
                      <CheckCircle2 className="mb-1 h-5 w-5 text-nastar" />
                    ) : (
                      <Icon className={`mb-1 h-5 w-5 ${done ? "text-nastar" : ""}`} />
                    )}
                    <span className="text-xs font-bold">{step.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 rounded-2xl border border-pandan/10 bg-kertas/70 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-pandan/70">Paket</span>
                <span className="font-semibold text-pandan">
                  {result.paket === "biasa" ? "Paket Biasa" : "Paket Request"} ({result.qty} dus)
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-pandan/70">Isi per dus</span>
                <span className="text-right font-semibold text-pandan">
                  {isiTeks(result.isi)}
                </span>
              </div>
              <div className="flex justify-between gap-3 border-t border-pandan/10 pt-2">
                <span className="text-pandan/70">Total Tagihan</span>
                <span className="font-serif text-base font-bold text-pandan">
                  {rp(result.total)}
                </span>
              </div>
            </div>

            {result.resi ? (
              <div className="mt-4 rounded-2xl border border-pandan/20 bg-nastar-soft/60 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-pandan/70">
                  Nomor Resi J&amp;T
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-pandan">
                  {result.resi}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (result.resi && (await copyText(result.resi))) {
                        showToast("Nomor resi disalin");
                      }
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-pandan/20 bg-white px-4 py-2.5 text-sm font-semibold text-pandan transition hover:bg-kertas active:scale-95"
                  >
                    <Copy className="h-4 w-4" />
                    Salin Resi
                  </button>
                  <a
                    href="https://jet.co.id/track"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-pandan px-4 py-2.5 text-sm font-bold text-white transition hover:bg-pandan-dark"
                  >
                    Cek di Situs J&amp;T
                    <ExternalLink className="h-4 w-4 text-nastar" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-kertas px-4 py-3 text-xs text-pandan/75">
                Resi J&amp;T akan muncul di sini setelah pesanan selesai dikemas dan dikirim.
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
