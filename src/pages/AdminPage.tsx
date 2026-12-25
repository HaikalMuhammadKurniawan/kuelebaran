import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Eye, LogOut, MessageCircle, RefreshCw, Search } from "lucide-react";
import { CFG, type OrderRecord, type OrderStatus } from "../config";
import { supabase, isConfigured } from "../lib/supabase";
import { formatTanggal, isiTeks, rp, waHp } from "../lib/helpers";
import { PreviewModal } from "../components/PreviewModal";
import { useToast } from "../components/Toast";

type Filter = "Semua" | OrderStatus;

const STATUS_DOT: Record<OrderStatus, string> = {
  "Belum bayar": "bg-merah",
  Lunas: "bg-nastar",
  Dikirim: "bg-pandan"
};

function hitungToples(orders: OrderRecord[]): Record<string, number> {
  const out: Record<string, number> = {};
  orders.forEach((o) =>
    Object.entries(o.isi || {}).forEach(([k, n]) => {
      out[k] = (out[k] || 0) + Number(n) * Number(o.qty);
    })
  );
  return out;
}

function pesanWa(o: OrderRecord): string {
  if (o.resi) return `Halo ${o.nama}, pesanan kue Lebaran (${o.kode}) sudah dikirim. Resi J&T: ${o.resi}. Lacak di https://jet.co.id/track`;
  if (o.status === "Lunas") return `Halo ${o.nama}, pembayaran pesanan ${o.kode} sebesar ${rp(o.total)} sudah kami terima. Pesanan sedang disiapkan.`;
  if (o.paket === "request" && o.total != null)
    return `Halo ${o.nama}, total pesanan request ${o.kode} adalah ${rp(o.total)}. Silakan transfer ke ${CFG.rekening} lalu kirim bukti di sini.`;
  return `Halo ${o.nama}, soal pesanan kue Lebaran ${o.kode} (${o.qty} dus).`;
}

function OrderRow({
  order,
  onUpdated,
  onPreview
}: {
  order: OrderRecord;
  onUpdated: (kode: string, patch: Partial<OrderRecord>) => void;
  onPreview: (order: OrderRecord) => void;
}) {
  const { showToast } = useToast();
  const [lunas, setLunas] = useState(order.status !== "Belum bayar");
  const [total, setTotal] = useState(order.total != null ? String(order.total) : "");
  const [resi, setResi] = useState(order.resi ?? "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    setLunas(order.status !== "Belum bayar");
    setTotal(order.total != null ? String(order.total) : "");
    setResi(order.resi ?? "");
  }, [order.status, order.total, order.resi]);

  const simpan = async () => {
    setErr("");
    if (!supabase) return;
    const cleanResi = resi.trim();
    if (cleanResi && !lunas) return setErr("Centang Sudah bayar dulu sebelum mengisi resi.");
    const cleanTotal = total.trim() === "" ? null : Math.trunc(Number(total));
    if (cleanTotal !== null && (Number.isNaN(cleanTotal) || cleanTotal < 0)) return setErr("Total harus angka.");

    const patch = {
      total: cleanTotal,
      resi: cleanResi || null,
      status: (!lunas ? "Belum bayar" : cleanResi ? "Dikirim" : "Lunas") as OrderStatus
    };
    setSaving(true);
    const { error } = await supabase.from("orders").update(patch).eq("kode", order.kode);
    setSaving(false);
    if (error) return setErr(`Gagal menyimpan: ${error.message}`);
    onUpdated(order.kode, patch);
    showToast(`${order.kode} tersimpan`);
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="grid gap-5 border-b border-[#ddd5c4] py-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-serif text-lg font-semibold tabular-nums">{order.kode}</span>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <span className={`h-2 w-2 rounded-full ${STATUS_DOT[order.status]}`} />
            {order.status}
          </span>
          <span className="text-xs text-ink-soft tabular-nums">{formatTanggal(order.dibuat)}</span>
        </div>
        <p className="mt-2 text-sm">
          <span className="font-semibold">{order.nama}</span> · <span className="tabular-nums">{order.hp}</span>
        </p>
        <p className="mt-0.5 text-sm text-ink-soft">{order.alamat}</p>
        <p className="mt-2 text-sm">
          <span className="font-semibold">
            {order.paket === "biasa" ? "Biasa" : "Request"} × {order.qty}
          </span>{" "}
          <span className="text-ink-soft">({isiTeks(order.isi)})</span>
        </p>
        {order.catatan && <p className="mt-1 text-sm text-ink-soft">Catatan: {order.catatan}</p>}
      </div>

      <div>
        <div className="grid grid-cols-[auto_1fr_1fr] items-end gap-3">
          <label className="flex h-[46px] cursor-pointer items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={lunas} onChange={(e) => setLunas(e.target.checked)} className="h-5 w-5" />
            Sudah bayar
          </label>
          <label className="block text-xs font-semibold text-ink-soft">
            Total (Rp)
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              className="field mt-1 py-2.5 tabular-nums"
            />
          </label>
          <label className="block text-xs font-semibold text-ink-soft">
            Resi J&amp;T
            <input value={resi} onChange={(e) => setResi(e.target.value)} className="field mt-1 py-2.5 tabular-nums" />
          </label>
        </div>
        {err && <p className="mt-2 text-sm font-semibold text-merah">{err}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="button" onClick={simpan} disabled={saving} className="btn-primary py-2.5">
            {saving ? "Menyimpan…" : "Simpan"}
          </button>
          <a
            href={`https://wa.me/${waHp(order.hp)}?text=${encodeURIComponent(pesanWa(order))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-pandan underline"
          >
            <MessageCircle className="h-4 w-4" /> Chat pembeli
          </a>
          <button
            type="button"
            onClick={() => onPreview(order)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-pandan underline"
          >
            <Eye className="h-4 w-4" /> Preview
          </button>
        </div>
      </div>
    </motion.li>
  );
}

export function AdminPage() {
  const { showToast } = useToast();
  const [checking, setChecking] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [previewOrder, setPreviewOrder] = useState<OrderRecord | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("Semua");

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const load = useCallback(async () => {
    if (!supabase) return;
    setErrorMsg("");
    setLoading(true);
    const { data, error } = await supabase.from("orders").select("*").order("dibuat", { ascending: false });
    setLoading(false);
    if (error) return setErrorMsg(`Gagal memuat pesanan: ${error.message}`);
    setOrders((data as OrderRecord[]) || []);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isConfigured() || !supabase) return setChecking(false);
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) {
        setUserEmail(data.session.user?.email ?? "Owner");
        await load();
      }
      setChecking(false);
    })();
    return () => {
      active = false;
    };
  }, [load]);

  const login = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!isConfigured() || !supabase) return setErrorMsg("Toko belum tersambung ke database.");
    setLoggingIn(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoggingIn(false);
    if (error) return setErrorMsg("Email atau password salah.");
    setUserEmail(data.user?.email ?? email.trim());
    await load();
  };

  const logout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    setOrders([]);
    setPassword("");
    showToast("Sudah keluar");
  };

  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.status !== "Belum bayar");
    const modal = paid.reduce((sum, o) => {
      if (o.paket === "biasa") return sum + CFG.modal * o.qty;
      if (o.isi?.Nastar === 6) return sum + CFG.modalFullNastar * o.qty;
      if (o.isi?.["Putri Salju"] === 6) return sum + CFG.modalFullSalju * o.qty;
      return sum;
    }, 0);
    return {
      belum: orders.filter((o) => o.status === "Belum bayar").length,
      lunas: orders.filter((o) => o.status === "Lunas").length,
      dikirim: orders.filter((o) => o.status === "Dikirim").length,
      dus: paid.reduce((a, o) => a + o.qty, 0),
      uang: paid.reduce((a, o) => a + (o.total || 0), 0),
      modal,
      siap: hitungToples(orders.filter((o) => o.status === "Lunas")),
      produksi: hitungToples(paid)
    };
  }, [orders]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return orders.filter(
      (o) => (filter === "Semua" || o.status === filter) && `${o.kode} ${o.nama} ${o.hp}`.toLowerCase().includes(s)
    );
  }, [orders, q, filter]);

  if (checking) return <p className="px-5 py-16 text-center text-ink-soft">Memeriksa sesi…</p>;

  if (!userEmail) {
    return (
      <div className="mx-auto max-w-sm px-5 py-16 sm:py-24">
        <h1 className="text-4xl font-semibold">Dapur</h1>
        <p className="mt-2 text-ink-soft">Khusus owner. Masuk untuk melihat pesanan.</p>
        <form onSubmit={login} noValidate className="mt-8 space-y-4">
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-sm font-semibold">Email</label>
            <input id="admin-email" type="email" autoComplete="username" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="admin-pw" className="mb-1.5 block text-sm font-semibold">Password</label>
            <input id="admin-pw" type="password" autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {errorMsg && <p role="alert" className="rounded-lg bg-merah-soft px-4 py-3 text-sm font-semibold text-merah">{errorMsg}</p>}
          <button type="submit" disabled={loggingIn} className="btn-primary w-full">
            {loggingIn ? "Memeriksa…" : "Masuk"}
          </button>
        </form>
      </div>
    );
  }

  const figures: [string, string][] = [
    ["Belum bayar", `${stats.belum} pesanan`],
    ["Dus terbayar", `${stats.dus} dus`],
    ["Uang masuk", rp(stats.uang)],
    ["Modal (biasa / full)", rp(stats.modal)]
  ];

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold">Dapur</h1>
          <p className="mt-1 text-sm text-ink-soft">{userEmail}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} disabled={loading} className="btn-quiet py-2 text-sm">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Muat ulang
          </button>
          <button type="button" onClick={logout} className="btn-quiet py-2 text-sm">
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        </div>
      </div>

      {errorMsg && <p role="alert" className="mt-6 rounded-lg bg-merah-soft px-4 py-3 text-sm font-semibold text-merah">{errorMsg}</p>}

      {/* Ledger */}
      <dl className="mt-8 grid grid-cols-2 border-y-2 border-ink lg:grid-cols-4">
        {figures.map(([label, value], i) => (
          <div
            key={label}
            className={`py-4 pr-4 ${i % 2 ? "pl-4 border-l border-[#ddd5c4]" : ""} ${i >= 2 ? "border-t border-[#ddd5c4] lg:border-t-0" : ""} ${i === 2 ? "lg:pl-4 lg:border-l" : ""}`}
          >
            <dt className="text-xs font-semibold text-ink-soft">{label}</dt>
            <dd className="mt-1 font-serif text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Jars to prepare */}
      <div className="mt-10 grid gap-10 sm:grid-cols-2">
        {(
          [
            ["Perlu disiapkan", "pesanan Lunas, belum dikirim", stats.siap],
            ["Total produksi", "Lunas dan Dikirim", stats.produksi]
          ] as const
        ).map(([title, sub, data]) => (
          <div key={title}>
            <h2 className="text-xl font-semibold">{title}</h2>
            <p className="text-xs text-ink-soft">{sub}</p>
            {Object.keys(data).length ? (
              <ul className="mt-3">
                {Object.entries(data).map(([k, v]) => (
                  <li key={k} className="flex items-baseline gap-3 py-1.5 text-sm">
                    <span>{k}</span>
                    <span className="leader" aria-hidden="true" />
                    <span className="font-semibold tabular-nums">{v} toples</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink-soft">Belum ada.</p>
            )}
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="mt-12 flex flex-wrap items-center gap-4">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-soft" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari kode, nama, atau nomor"
            aria-label="Cari pesanan"
            className="field pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1 rounded-[10px] bg-bone-dim p-1" role="group" aria-label="Saring status">
          {(
            [
              ["Semua", orders.length],
              ["Belum bayar", stats.belum],
              ["Lunas", stats.lunas],
              ["Dikirim", stats.dikirim]
            ] as const
          ).map(([id, n]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              aria-pressed={filter === id}
              className={`relative rounded-lg px-3 py-2 text-sm font-semibold ${filter === id ? "text-ink" : "text-ink-soft hover:text-ink"}`}
            >
              {filter === id && (
                <motion.span
                  layoutId="filter-thumb"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  className="absolute inset-0 rounded-lg bg-[#fbf9f4] shadow-[0_1px_2px_rgb(19_38_30/0.12)]"
                />
              )}
              <span className="relative">
                {id} <span className="tabular-nums text-ink-soft">{n}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-8 border-t border-[#ddd5c4] pt-6 text-ink-soft">
          {orders.length === 0 ? "Belum ada pesanan masuk." : "Tidak ada pesanan yang cocok."}
        </p>
      ) : (
        <ul className="mt-4 border-t border-[#ddd5c4]">
          {shown.map((o) => (
            <OrderRow
              key={o.kode}
              order={o}
              onUpdated={(kode, patch) => setOrders((prev) => prev.map((x) => (x.kode === kode ? { ...x, ...patch } : x)))}
              onPreview={setPreviewOrder}
            />
          ))}
        </ul>
      )}

      <PreviewModal order={previewOrder} mode="admin" onClose={() => setPreviewOrder(null)} />
    </div>
  );
}
