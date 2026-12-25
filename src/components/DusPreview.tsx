import { AnimatePresence, motion } from "framer-motion";
import { Check, Minus } from "lucide-react";
import { KUE_META } from "../config";

interface DusPreviewProps {
  isi: Record<string, number>;
  interactive?: boolean;
  onRemoveSlot?: (kue: string) => void;
}

export function DusPreview({ isi, interactive = false, onRemoveSlot }: DusPreviewProps) {
  const slots: string[] = [];
  Object.entries(isi).forEach(([kue, count]) => {
    for (let i = 0; i < count && slots.length < 6; i++) {
      slots.push(kue);
    }
  });

  const totalSelected = Object.values(isi).reduce((a, b) => a + b, 0);
  const progressPct = Math.min(100, Math.round((totalSelected / 6) * 100));
  const isExact = totalSelected === 6;
  const isOver = totalSelected > 6;

  return (
    <div className="rounded-2xl border border-pandan/15 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-base font-bold text-pandan sm:text-lg">
            Pratinjau 1 Dus
          </h2>
          <p className="text-xs text-pandan/70">
            {interactive
              ? "Ketuk toples di dalam dus untuk mengurangi"
              : "Komposisi tetap 6 toples pilihan"}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
            isExact
              ? "bg-pandan text-nastar-soft"
              : isOver
                ? "bg-merah-soft text-merah"
                : "bg-nastar-soft text-pandan"
          }`}
        >
          {isExact && <Check className="h-3.5 w-3.5 text-nastar" />}
          {totalSelected} / 6 toples
        </span>
      </div>

      {/* Progress bar */}
      <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-pandan/10">
        <motion.div
          className={`h-full rounded-full ${
            isOver ? "bg-merah" : isExact ? "bg-pandan" : "bg-nastar"
          }`}
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
        />
      </div>

      {/* 3x2 tactile jar box */}
      <div className="rounded-2xl border-2 border-nastar/60 bg-pandan p-3.5 shadow-inner sm:p-4">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {Array.from({ length: 6 }, (_, idx) => {
            const flavor = slots[idx];
            const meta = flavor ? KUE_META[flavor] : null;

            return (
              <div
                key={idx}
                className="relative aspect-square rounded-full border-2 border-dashed border-white/25 bg-pandan-dark/45 p-1"
              >
                <AnimatePresence mode="popLayout">
                  {flavor && meta ? (
                    <motion.button
                      key={`${flavor}-${idx}`}
                      type="button"
                      disabled={!interactive}
                      onClick={() => interactive && onRemoveSlot?.(flavor)}
                      initial={{ scale: 0.45, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      whileTap={interactive ? { scale: 0.92 } : undefined}
                      transition={{ type: "spring", stiffness: 420, damping: 24 }}
                      style={{
                        backgroundColor: meta.fill,
                        borderColor: meta.ring,
                        color: meta.text
                      }}
                      title={interactive ? `Kurangi 1 ${flavor}` : flavor}
                      className={`group relative flex h-full w-full flex-col items-center justify-center rounded-full border-4 p-1.5 text-center shadow-md ${
                        interactive ? "cursor-pointer hover:brightness-95" : "cursor-default"
                      }`}
                    >
                      <span className="text-[11px] font-bold leading-tight sm:text-xs">
                        {flavor}
                      </span>
                      {interactive && (
                        <span className="mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-black/15 opacity-80 transition-opacity group-hover:opacity-100">
                          <Minus className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </motion.button>
                  ) : (
                    <motion.div
                      key={`empty-${idx}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex h-full w-full items-center justify-center text-[11px] font-medium text-white/45"
                    >
                      Kosong
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
