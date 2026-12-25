import { CFG, type OrderRecord } from "../config";
import { ringkas } from "./helpers";

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text).split(/\s+/);
  const out: string[] = [];
  let line = "";

  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) {
        out.push(line);
        line = "";
      }
      if (ctx.measureText(w).width <= maxWidth) {
        line = w;
      } else {
        let chunk = "";
        for (const ch of w) {
          if (ctx.measureText(chunk + ch).width > maxWidth) {
            out.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        line = chunk;
      }
    }
  }
  if (line) out.push(line);
  return out.length ? out : [""];
}

export function downloadReceiptPng(
  order: Pick<OrderRecord, "kode" | "nama" | "hp" | "alamat" | "paket" | "isi" | "qty" | "total" | "catatan">
): void {
  const width = 800;
  const padX = 44;
  const maxW = width - padX * 2;
  const headerH = 122;
  const lineH = 40;

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  if (!mctx) return;

  mctx.font = "23px sans-serif";
  const lines: string[] = [];
  ringkas(order).forEach((t) => {
    wrapLines(mctx, t, maxW).forEach((l) => lines.push(l));
  });

  const height = headerH + 40 + lines.length * lineH + 54;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#173f30";
  ctx.fillRect(0, 0, width, headerH);

  ctx.fillStyle = "#f0b63f";
  ctx.fillRect(0, headerH - 8, width, 8);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px Georgia, serif";
  ctx.fillText(CFG.toko, padX, 54);

  ctx.font = "20px sans-serif";
  ctx.fillStyle = "#fff5dc";
  ctx.fillText(`Ringkasan Order • ${order.kode}`, padX, 90);

  ctx.fillStyle = "#173f30";
  ctx.font = "23px sans-serif";
  lines.forEach((t, i) => {
    ctx.fillText(t, padX, headerH + 48 + i * lineH);
  });

  const triggerDownload = (url: string, revoke: boolean) => {
    const a = document.createElement("a");
    a.download = `${order.kode}.png`;
    a.href = url;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (revoke) {
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  };

  if (canvas.toBlob) {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownload(URL.createObjectURL(blob), true);
      } else {
        triggerDownload(canvas.toDataURL("image/png"), false);
      }
    }, "image/png");
  } else {
    triggerDownload(canvas.toDataURL("image/png"), false);
  }
}
