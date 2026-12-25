import { AnimatePresence, motion, useReducedMotion, useTransform, type MotionValue } from "framer-motion";
import { CFG, KUE_META } from "../config";

// Real jars never sit perfectly aligned in a box.
const TILT = [-7, 5, -3, 8, -5, 3];

export function slotsFrom(isi: Record<string, number>): string[] {
  const slots: string[] = [];
  const seen = new Set<string>();
  const ordered = [
    ...CFG.kue,
    ...Object.keys(isi || {}).filter((k) => !CFG.kue.includes(k))
  ];
  ordered.forEach((kue) => {
    if (seen.has(kue)) return;
    seen.add(kue);
    const n = Number(isi?.[kue] ?? 0);
    for (let i = 0; i < n && slots.length < 6; i++) slots.push(kue);
  });
  return slots;
}

export function Jar({ flavor }: { flavor: string }) {
  const meta = KUE_META[flavor];
  return (
    <span className="jar">
      <span className="jar-lid" />
      <span className="jar-label" style={{ background: meta?.fill, color: meta?.text }}>
        {flavor}
      </span>
    </span>
  );
}

interface DusProps {
  isi: Record<string, number>;
  interactive?: boolean;
  onRemove?: (flavor: string) => void;
}

export function Dus({ isi, interactive = false, onRemove }: DusProps) {
  const slots = slotsFrom(isi);
  const reduce = useReducedMotion();

  return (
    <div className="dus">
      <div className="dus-tray">
        {Array.from({ length: 6 }, (_, i) => {
          const flavor = slots[i];
          return (
            <div key={i} className="slot">
              <span className="slot-empty">kosong</span>
              <AnimatePresence>
                {flavor && (
                  <motion.button
                    key={`${flavor}-${i}`}
                    type="button"
                    disabled={!interactive}
                    onClick={() => onRemove?.(flavor)}
                    aria-label={interactive ? `Keluarkan 1 ${flavor}` : flavor}
                    className={`absolute inset-0 rounded-full ${interactive ? "cursor-pointer" : "cursor-default"}`}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: -26, scale: 1.16, rotate: TILT[i] - 10 }}
                    animate={{ opacity: 1, y: 0, scale: 1, rotate: TILT[i] }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, y: -18, scale: 1.08, transition: { duration: 0.18 } }}
                    whileTap={interactive && !reduce ? { scale: 0.94 } : undefined}
                    transition={{ type: "spring", stiffness: 420, damping: 24 }}
                  >
                    <Jar flavor={flavor} />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Hero box: flaps open as the visitor scrolls. progress: 0 → 1 over the hero. */
export function HeroDus({ isi, progress }: { isi: Record<string, number>; progress: MotionValue<number> }) {
  const reduce = useReducedMotion();
  // 0deg = flap lying flat outside the box (open), 180deg = folded over the jars (closed).
  // Start raised so the box reads as just opened; lay flat by mid-scroll.
  const angle = useTransform(progress, [0, 0.5], reduce ? [0, 0] : [62, 0]);
  const topRotate = useTransform(angle, (a) => `rotateX(${a}deg)`);
  const bottomRotate = useTransform(angle, (a) => `rotateX(${-a}deg)`);
  const lift = useTransform(progress, [0, 0.5], reduce ? [0, 0] : [0, -24]);

  // Open flaps show their kraft inside; the printed green outside faces down.
  const face = "flap-face bg-[#c9b68a] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]";
  const inside = "flap-face bg-[#1d4a39] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]";

  return (
    <div className="relative mx-auto w-full max-w-[30rem] py-[22%]" style={{ perspective: 1100 }}>
      <motion.div style={{ y: lift, transformStyle: "preserve-3d" }} className="relative">
        {/* top flap, hinged on the box's top edge */}
        <motion.div
          className="flap bottom-full z-10"
          style={{ transform: topRotate, transformOrigin: "50% 100%" }}
          aria-hidden="true"
        >
          <div className={face} style={{ transform: "rotateX(0deg)" }} />
          <div className={inside} style={{ transform: "rotateX(180deg)" }} />
        </motion.div>

        <Dus isi={isi} />

        {/* bottom flap, hinged on the box's bottom edge */}
        <motion.div
          className="flap top-full z-10"
          style={{ transform: bottomRotate, transformOrigin: "50% 0%" }}
          aria-hidden="true"
        >
          <div className={face} style={{ transform: "rotateX(0deg)" }} />
          <div className={inside} style={{ transform: "rotateX(180deg)" }} />
        </motion.div>
      </motion.div>
    </div>
  );
}
