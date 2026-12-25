import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, X } from "lucide-react";
import {
  renderBoxDataUrl,
  renderReceiptDataUrl,
  triggerDataUrlDownload,
  type ReceiptOrder
} from "../lib/receipt";

interface PreviewModalProps {
  order: ReceiptOrder | null;
  mode: "client" | "admin";
  onClose: () => void;
}

const EASE = [0.23, 1, 0.32, 1] as const;

export function PreviewModal({ order, mode, onClose }: PreviewModalProps) {
  const [strukUrl, setStrukUrl] = useState("");
  const [boxUrl, setBoxUrl] = useState("");
  const [tab, setTab] = useState<"struk" | "toples">("struk");

  useEffect(() => {
    if (!order) return;
    setTab("struk");
    setStrukUrl(renderReceiptDataUrl(order));

    let active = true;
    if (mode === "admin") {
      setBoxUrl("");
      renderBoxDataUrl(order).then((url) => {
        if (active) setBoxUrl(url);
      });
    } else {
      setBoxUrl("");
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [order, mode, onClose]);

  return (
    <AnimatePresence>
      {order && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview pesanan ${order.kode}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 sm:p-6"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.97, opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[14px] bg-bone text-ink shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#ddd5c4] px-5 py-3.5">
              <div>
                <h2 className="font-serif text-xl font-semibold">
                  {mode === "admin" ? "Preview pesanan" : "Preview struk"}
                </h2>
                <p className="text-xs text-ink-soft tabular-nums">{order.kode}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup preview"
                className="grid h-9 w-9 place-items-center rounded-lg text-ink hover:bg-bone-dim"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Admin tab switcher */}
            {mode === "admin" && (
              <div className="flex gap-1 border-b border-[#ddd5c4] bg-bone-dim/60 px-5 py-2">
                {(
                  [
                    ["struk", "Struk"],
                    ["toples", "Gambar toples"]
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${
                      tab === id
                        ? "bg-[#fbf9f4] text-ink shadow-xs"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {/* Preview image area */}
            <div className="flex-1 overflow-auto bg-[#e9e4d8] p-4 sm:p-5">
              {tab === "struk" ? (
                strukUrl ? (
                  <img
                    src={strukUrl}
                    alt={`Struk ${order.kode}`}
                    className="mx-auto w-full max-w-xl rounded-lg shadow-sm"
                  />
                ) : (
                  <p className="py-12 text-center text-sm text-ink-soft">Menyiapkan struk…</p>
                )
              ) : boxUrl ? (
                <img
                  src={boxUrl}
                  alt={`Gambar toples ${order.kode}`}
                  className="mx-auto w-full max-w-xl rounded-lg shadow-sm"
                />
              ) : (
                <p className="py-12 text-center text-sm text-ink-soft">Memuat gambar toples…</p>
              )}
            </div>

            {/* Footer download actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#ddd5c4] px-5 py-3.5">
              {mode === "admin" ? (
                <>
                  <button
                    type="button"
                    disabled={!strukUrl}
                    onClick={() => triggerDataUrlDownload(strukUrl, `${order.kode}-struk.png`)}
                    className="btn-primary py-2.5 text-sm"
                  >
                    <Download className="h-4 w-4" /> Download struk
                  </button>
                  <button
                    type="button"
                    disabled={!boxUrl}
                    onClick={() => triggerDataUrlDownload(boxUrl, `${order.kode}-toples.png`)}
                    className="btn-quiet py-2.5 text-sm"
                  >
                    <Download className="h-4 w-4" /> Download gambar toples
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!strukUrl}
                  onClick={() => triggerDataUrlDownload(strukUrl, `${order.kode}-struk.png`)}
                  className="btn-primary py-2.5 text-sm"
                >
                  <Download className="h-4 w-4" /> Download struk
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
