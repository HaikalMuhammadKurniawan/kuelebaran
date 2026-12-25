import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Download,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  Save,
  Search
} from "lucide-react";
import { CFG, type OrderRecord, type OrderStatus } from "../config";
import { supabase, isConfigured } from "../lib/supabase";
import { formatTanggal, isiTeks, rp, waHp } from "../lib/helpers";
import { downloadReceiptPng } from "../lib/receipt";
import { useToast } from "../components/Toast";

type FilterStatus = "Semua" | OrderStatus;

function hitungToples(orders: OrderRecord[]): Record<string, number> {
  const prod: Record<string, number> = {};
  orders.forEach((o) => {
    Object.entries(o.isi || {}).forEach(([k, n]) => {
      prod[k] = (prod[k] || 0) + Number(n) * Number(o.qty);
    });
  });
  return prod;
}

function pesanWaOrder(o: OrderRecord): string {
  if (o.resi) {
    return `Halo ${o.nama}, pesanan kue Lebaran (${o.kode}) sudah dikirim dengan resi J&T: ${o.resi}. Lacak di: https://jet.co.id/track`;
  }
  if (o.status === "Lunas") {
    return `Halo ${o.nama}, pembayaran untuk pesanan (${o.kode}) sebesar ${rp(o.total)} sudah kami terima. Pesanan sedang disiapkan.`;
  }
  if (o.paket === "request" && o.total != null) {
    return `Halo ${o.nama}, total harga untuk pesanan request (${o.kode}) adalah ${rp(o.total)}. Silakan transfer ke ${CFG.rekening} lalu kirim bukti bayar di sini.`;
  }
  return `Halo ${o.nama}, menindaklanjuti pesanan kue Lebaran (${o.kode}) sejumlah ${o.qty} dus.`;
}

interface OrderCardProps {
  order: OrderRecord;
  onUpdated: (kode: string, patch: Partial<OrderRecord>) => void;
}

function OrderCard({ order, onUpdated }: OrderCardProps) {
  const { showToast } = useToast();
  const [lunas, setLunas] = useState(order.status !== "Belum bayar");
  const [totalInput, setTotalInput] = useState(order.total != null ? String(order.total) : "");
  const [resiInput, setResiInput] = useState(order.resi ?? "");
  const [saving, setSaving] = useState(false);
  const [cardError, setCardError] = useState("");

  useEffect(() => {
    setLunas(order.status !== "Belum bayar");
    setTotalInput(order.total != null ? String(order.total) : "");
    setResiInput(order.resi ?? "");
  }, [order.status, order.total, order.resi]);

  const handleSave = async () => {
    setCardError("");
    if (!supabase) return;

    const cleanResi = resiInput.trim();
    if (cleanResi && !lunas) {
      setCardError("Centang 'Sudah bayar' terlebih dahulu sebelum mengisi resi.");
      return;
    }

    const cleanTotal = totalInput.trim() === "" ? null : Math.trunc(Number(totalInput.trim()));
    if (cleanTotal !== null && (Number.isNaN(cleanTotal) || cleanTotal < 0)) {
      setCardError("Total harga tidak valid.");
      return;
    }

    const nextStatus: OrderStatus = !lunas
      ? "Belum bayar"
      : cleanResi
        ? "Dikirim"
        : "Lunas";

    const patch = {
      total: cleanTotal,
      resi: cleanResi || null,
      status: nextStatus
    };

    setSaving(true);
    const { error } = await supabase.from("orders").update(patch).eq("kode", order.kode);
    setSaving(false);

    if (error) {
      setCardError(`Gagal simpan: ${error.message}`);
      return;
    }

    onUpdated(order.kode, patch);
    showToast(`Order ${order.kode} tersimpan`);
  };

  const borderClass =
    order.status === "Dikirim"
      ? "border-l-pandan"
      : order.status === "Lunas"
        ? "border-l-nastar"
        : "border-l-merah";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border border-pandan/15 border-l-4 ${borderClass} bg-white p-4 shadow-sm`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-pandan/10 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="font-serif text-base font-bold text-pandan">{order.kode}</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              order.status === "Dikirim"
                ? "bg-pandan text-white"
                : order.status === "Lunas"
                  ? "bg-nastar-soft text-pandan"
                  : "bg-merah-soft text-merah"
            }`}
          >
            {order.status}
          </span>
        </div>
        <span className="text-[11px] text-pandan/60">{formatTanggal(order.dibuat)}</span>
      </div>

      <div className="mb-3 space-y-1 text-xs leading-relaxed text-pandan/90">
        <div>
          <strong>{order.nama}</strong> • {order.hp}
        </div>
        <div className="text-pandan/75">{order.alamat}</div>
        <div>
          <span className="font-semibold">
            {order.paket === "biasa" ? "Paket Biasa" : "Paket Request"} ({order.qty} dus):
          </span>{" "}
          {isiTeks(order.isi)}
        </div>
        {order.catatan && (
          <div className="rounded-lg bg-kertas px-2.5 py-1.5 text-pandan/80">
            Catatan: {order.catatan}
          </div>
        )}
      </div>

      <div className="space-y-2.5 border-t border-pandan/10 pt-3">
        <label className="flex cursor-pointer items-center justify-between rounded-xl bg-kertas/70 px-3 py-2 text-sm font-semibold text-pandan">
          <span>Sudah bayar</span>
          <input
            type="checkbox"
            checked={lunas}
            onChange={(e) => setLunas(e.target.checked)}
            className="h-5 w-5 accent-pandan"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-pandan/70">Total (Rp)</label>
            <input
              type="number"
              min={0}
              value={totalInput}
              onChange={(e) => setTotalInput(e.target.value)}
              placeholder="Harga total"
              className="w-full rounded-xl border border-pandan/20 bg-white px-3 py-2 text-sm text-pandan focus:border-pandan focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-pandan/70">Resi J&amp;T</label>
            <input
              type="text"
              value={resiInput}
              onChange={(e) => setResiInput(e.target.value)}
              placeholder="Nomor resi"
              className="w-full rounded-xl border border-pandan/20 bg-white px-3 py-2 text-sm text-pandan focus:border-pandan focus:outline-none"
            />
          </div>
        </div>

        {cardError && (
          <div className="rounded-xl bg-merah-soft px-3 py-2 text-xs font-semibold text-merah">
            {cardError}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-nastar px-3 py-2.5 text-xs font-bold text-pandan transition hover:brightness-95 active:scale-95 disabled:opacity-55"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Menyimpan..." : "Simpan"}
          </button>

          <button
            type="button"
            onClick={() => downloadReceiptPng(order)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-pandan/20 bg-white px-3 py-2.5 text-xs font-semibold text-pandan transition hover:bg-kertas active:scale-95"
          >
            <Download className="h-3.5 w-3.5" />
            Gambar Struk
          </button>

          <a
            href={`https://wa.me/${encodeURIComponent(waHp(order.hp))}?text=${encodeURIComponent(pesanWaOrder(order))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-pandan px-3 py-2.5 text-xs font-bold text-white transition hover:bg-pandan-dark"
          >
            <MessageCircle className="h-3.5 w-3.5 text-nastar" />
            Chat WA Pembeli
          </a>
        </div>
      </div>
    </motion.div>
  );
}

export function AdminPage() {
  const { showToast } = useToast();

  const [checkingSession, setCheckingSession] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("Semua");

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  const loadOrders = useCallback(async () => {
    if (!supabase) return;
    setErrorMsg("");
    setLoadingOrders(true);
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .order("dibuat", { ascending: false });
    setLoadingOrders(false);

    if (error) {
      setErrorMsg(`Gagal memuat data order: ${error.message}`);
      return;
    }

    setOrders((data as OrderRecord[]) || []);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!isConfigured() || !supabase) {
        if (active) setCheckingSession(false);
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) {
        setUserEmail(data.session.user?.email ?? "Owner");
        await loadOrders();
      }
      setCheckingSession(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [loadOrders]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!isConfigured() || !supabase) {
      setErrorMsg("Aplikasi belum dihubungkan ke Supabase.");
      return;
    }

    setLoggingIn(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    setLoggingIn(false);

    if (error) {
      setErrorMsg("Login gagal. Periksa email dan password owner.");
      return;
    }

    setUserEmail(data.user?.email ?? email.trim());
    await loadOrders();
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    setOrders([]);
    setPassword("");
    setErrorMsg("");
    showToast("Berhasil keluar");
  };

  const handleOrderUpdated = (kode: string, patch: Partial<OrderRecord>) => {
    setOrders((prev) =>
      prev.map((o) => (o.kode === kode ? { ...o, ...patch } : o))
    );
  };

  const stats = useMemo(() => {
    const belum = orders.filter((o) => o.status === "Belum bayar");
    const lunasSiap = orders.filter((o) => o.status === "Lunas");
    const paid = orders.filter((o) => o.status !== "Belum bayar");
    const dusLunas = paid.reduce((a, o) => a + Number(o.qty || 0), 0);
    const uangMasuk = paid.reduce((a, o) => a + Number(o.total || 0), 0);
    const dusBiasaLunas = paid
      .filter((o) => o.paket === "biasa")
      .reduce((a, o) => a + Number(o.qty || 0), 0);
    const modalBiasa = dusBiasaLunas * Number(CFG.modal || 0);

    return {
      belumCount: belum.length,
      lunasCount: lunasSiap.length,
      dikirimCount: orders.filter((o) => o.status === "Dikirim").length,
      dusLunas,
      uangMasuk,
      modalBiasa,
      toplesSiap: hitungToples(lunasSiap),
      toplesTotal: hitungToples(paid)
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = filterStatus === "Semua" || o.status === filterStatus;
      const hay = `${o.kode} ${o.nama} ${o.hp}`.toLowerCase();
      return matchStatus && hay.includes(q);
    });
  }, [orders, searchQuery, filterStatus]);

  if (checkingSession) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-pandan/70">
        Memeriksa sesi admin...
      </div>
    );
  }

  if (!userEmail) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-pandan/15 bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pandan text-nastar">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-serif text-xl font-bold text-pandan">Dapur Order</h1>
              <p className="text-xs text-pandan/70">Masuk dengan akun owner untuk mengelola pesanan.</p>
            </div>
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

          <form onSubmit={handleLogin} noValidate className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-sm font-bold text-pandan">
                Email Owner
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                placeholder="owner@contoh.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm text-pandan focus:border-pandan focus:ring-2 focus:ring-nastar/50 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-pw" className="mb-1.5 block text-sm font-bold text-pandan">
                Password
              </label>
              <input
                id="admin-pw"
                type="password"
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-pandan/20 bg-white px-4 py-3 text-sm text-pandan focus:border-pandan focus:ring-2 focus:ring-nastar/50 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-nastar px-5 py-3 text-sm font-bold text-pandan shadow-xs transition hover:brightness-95 active:scale-[0.99] disabled:opacity-55"
            >
              {loggingIn ? "Memeriksa..." : "Masuk ke Dapur Order"}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Toolbar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pandan/15 bg-white px-4 py-3 shadow-sm">
        <div>
          <h1 className="font-serif text-xl font-bold text-pandan">Dapur Order</h1>
          <p className="text-xs text-pandan/70">Masuk sebagai: {userEmail}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadOrders}
            disabled={loadingOrders}
            className="inline-flex items-center gap-1.5 rounded-xl border border-pandan/20 bg-kertas px-3.5 py-2 text-xs font-semibold text-pandan transition hover:bg-nastar-soft active:scale-95 disabled:opacity-55"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingOrders ? "animate-spin" : ""}`} />
            Muat ulang
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-merah px-3.5 py-2 text-xs font-bold text-white transition hover:brightness-95 active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-merah/30 bg-merah-soft px-4 py-3 text-sm font-semibold text-merah"
        >
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-pandan/15 bg-white p-4 shadow-sm">
          <span className="block text-xs font-semibold text-pandan/65">Belum bayar</span>
          <span className="mt-1 block font-serif text-2xl font-bold text-merah">
            {stats.belumCount}
          </span>
        </div>
        <div className="rounded-2xl border border-pandan/15 bg-white p-4 shadow-sm">
          <span className="block text-xs font-semibold text-pandan/65">Dus lunas &amp; dikirim</span>
          <span className="mt-1 block font-serif text-2xl font-bold text-pandan">
            {stats.dusLunas}
          </span>
        </div>
        <div className="rounded-2xl border border-pandan/15 bg-white p-4 shadow-sm">
          <span className="block text-xs font-semibold text-pandan/65">Uang masuk</span>
          <span className="mt-1 block font-serif text-xl font-bold text-pandan sm:text-2xl">
            {rp(stats.uangMasuk)}
          </span>
        </div>
        <div className="rounded-2xl border border-pandan/15 bg-white p-4 shadow-sm">
          <span className="block text-xs font-semibold text-pandan/65">Estimasi modal (biasa)</span>
          <span className="mt-1 block font-serif text-xl font-bold text-pandan sm:text-2xl">
            {rp(stats.modalBiasa)}
          </span>
        </div>
      </div>

      {/* Rekap Toples */}
      <div className="mb-5 grid gap-3 rounded-2xl border border-pandan/15 bg-white p-4 shadow-sm sm:grid-cols-2">
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-pandan/70">
            Perlu Disiapkan (Status Lunas)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(stats.toplesSiap).length ? (
              Object.entries(stats.toplesSiap).map(([k, v]) => (
                <span
                  key={k}
                  className="rounded-full bg-nastar-soft px-3 py-1 text-xs font-bold text-pandan"
                >
                  {k} x{v}
                </span>
              ))
            ) : (
              <span className="text-xs text-pandan/60">Belum ada</span>
            )}
          </div>
        </div>
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-pandan/70">
            Total Produksi (Lunas + Dikirim)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(stats.toplesTotal).length ? (
              Object.entries(stats.toplesTotal).map(([k, v]) => (
                <span
                  key={k}
                  className="rounded-full bg-kertas px-3 py-1 text-xs font-bold text-pandan"
                >
                  {k} x{v}
                </span>
              ))
            ) : (
              <span className="text-xs text-pandan/60">Belum ada</span>
            )}
          </div>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-pandan/45" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode, nama, atau nomor HP..."
            aria-label="Cari order"
            className="w-full rounded-xl border border-pandan/20 bg-white py-2.5 pr-4 pl-10 text-sm text-pandan focus:border-pandan focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter status">
          {(
            [
              { id: "Semua", count: orders.length },
              { id: "Belum bayar", count: stats.belumCount },
              { id: "Lunas", count: stats.lunasCount },
              { id: "Dikirim", count: stats.dikirimCount }
            ] as const
          ).map((tab) => {
            const active = filterStatus === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-pandan text-white shadow-xs"
                    : "border border-pandan/15 bg-white text-pandan hover:bg-nastar-soft"
                }`}
              >
                {tab.id} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-pandan/15 bg-white p-8 text-center text-sm text-pandan/70">
          Tidak ada order yang cocok dengan filter.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredOrders.map((order) => (
            <OrderCard
              key={order.kode}
              order={order}
              onUpdated={handleOrderUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
