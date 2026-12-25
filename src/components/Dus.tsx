import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
      {meta?.img ? (
        <img
          src={meta.img}
          alt={flavor}
          draggable={false}
          className="h-full w-full scale-[1.27] object-cover select-none pointer-events-none"
        />
      ) : null}
      <span className="jar-tag">{flavor}</span>
    </span>
  );
}

interface DusProps {
  isi?: Record<string, number>;
  slots?: (string | null)[];
  interactive?: boolean;
  onRemove?: (index: number, flavor: string) => void;
  onSwap?: (fromIndex: number, toIndex: number) => void;
}

interface DragState {
  pointerId: number;
  from: number;
  flavor: string;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  size: number;
  moved: boolean;
  over: number | null;
}

export function Dus({ isi, slots: customSlots, interactive = false, onRemove, onSwap }: DusProps) {
  const slots: (string | null)[] = customSlots
    ? Array.from({ length: 6 }, (_, i) => customSlots[i] ?? null)
    : Array.from({ length: 6 }, (_, i) => slotsFrom(isi ?? {})[i] ?? null);
  const reduce = useReducedMotion();
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const callbacksRef = useRef({ interactive, onRemove, onSwap });
  callbacksRef.current = { interactive, onRemove, onSwap };

  const hitSlot = (clientX: number, clientY: number): number | null => {
    for (let i = 0; i < 6; i++) {
      const el = slotRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        return i;
      }
    }
    return null;
  };

  // Global window listeners guarantee drag always cleans up on fast drags or outside release.
  const isDraggingActive = drag !== null;
  useEffect(() => {
    if (!isDraggingActive) return;

    const finishDrag = (commit: boolean, clientX?: number, clientY?: number) => {
      const cur = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!cur || !commit) return;

      const { interactive: canRem, onRemove: rem, onSwap: swap } = callbacksRef.current;
      if (cur.moved) {
        const target =
          clientX !== undefined && clientY !== undefined ? hitSlot(clientX, clientY) : cur.over;
        if (target !== null && target !== cur.from) {
          swap?.(cur.from, target);
        }
      } else if (canRem) {
        rem?.(cur.from, cur.flavor);
      }
    };

    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      const dx = e.clientX - cur.startX;
      const dy = e.clientY - cur.startY;
      const moved = cur.moved || Math.hypot(dx, dy) > 8;
      if (!moved) return;
      const next: DragState = {
        ...cur,
        x: e.clientX - cur.offsetX,
        y: e.clientY - cur.offsetY,
        moved: true,
        over: hitSlot(e.clientX, e.clientY)
      };
      dragRef.current = next;
      setDrag(next);
    };

    const onUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      finishDrag(true, e.clientX, e.clientY);
    };

    const onCancel = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || e.pointerId !== cur.pointerId) return;
      finishDrag(false);
    };

    const onBlur = () => finishDrag(false);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("blur", onBlur);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", onBlur);
    };
  }, [isDraggingActive]);

  const canDrag = Boolean(onSwap);

  return (
    <div className="dus">
      <div className="dus-tray">
        {slots.map((flavor, i) => {
          const isDraggingThis = drag?.from === i && drag.moved;
          const isDropTarget = drag?.moved && drag.over === i && drag.from !== i;

          return (
            <div
              key={i}
              ref={(el) => {
                slotRefs.current[i] = el;
              }}
              className={`slot transition-shadow duration-150 ${
                isDropTarget ? "ring-2 ring-nastar ring-offset-2 ring-offset-[#133528]" : ""
              }`}
            >
              <span className="slot-empty">kosong</span>
              <AnimatePresence>
                {flavor && (
                  <motion.button
                    key={`${flavor}-${i}`}
                    type="button"
                    disabled={!interactive && !canDrag}
                    onPointerDown={(e) => {
                      if ((!interactive && !canDrag) || e.button > 0) return;
                      if (dragRef.current) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const next: DragState = {
                        pointerId: e.pointerId,
                        from: i,
                        flavor,
                        startX: e.clientX,
                        startY: e.clientY,
                        offsetX: e.clientX - rect.left,
                        offsetY: e.clientY - rect.top,
                        x: rect.left,
                        y: rect.top,
                        size: rect.width,
                        moved: false,
                        over: i
                      };
                      dragRef.current = next;
                      setDrag(next);
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && interactive) {
                        e.preventDefault();
                        onRemove?.(i, flavor);
                      }
                    }}
                    aria-label={
                      interactive
                        ? `${flavor} di slot ${i + 1}. Geser untuk pindah posisi atau ketuk untuk mengeluarkan`
                        : flavor
                    }
                    className={`absolute inset-0 rounded-full select-none ${
                      canDrag ? "touch-none" : ""
                    } ${
                      isDraggingThis
                        ? "cursor-grabbing"
                        : canDrag
                          ? "cursor-grab"
                          : interactive
                            ? "cursor-pointer"
                            : "cursor-default"
                    }`}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: -26, scale: 1.16, rotate: TILT[i] - 10 }}
                    animate={{
                      opacity: isDraggingThis ? 0.3 : 1,
                      y: 0,
                      scale: isDraggingThis ? 0.96 : 1,
                      rotate: TILT[i]
                    }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, y: -18, scale: 1.08, transition: { duration: 0.18 } }}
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

      {/* Floating jar rendered into document.body so viewport coordinates are always exact */}
      {drag?.moved &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-50"
            style={{
              left: drag.x,
              top: drag.y,
              width: drag.size,
              height: drag.size,
              containerType: "inline-size",
              transform: `scale(1.08) rotate(${TILT[drag.from]}deg)`,
              filter: "drop-shadow(0 14px 18px rgba(4, 16, 10, 0.55))"
            }}
          >
            <Jar flavor={drag.flavor} />
          </div>,
          document.body
        )}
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
