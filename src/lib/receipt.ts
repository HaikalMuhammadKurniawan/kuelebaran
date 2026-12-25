import { CFG, KUE_META, type OrderRecord } from "../config";
import { isiTeks, rp } from "./helpers";
import { slotsFrom } from "../components/Dus";

const TILT_DEG = [-7, 5, -3, 8, -5, 3];

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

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

function drawJar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  flavor: string | undefined,
  tiltDeg: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  if (!flavor) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
    ctx.fill();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(242, 238, 228, 0.25)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.rotate((tiltDeg * Math.PI) / 180);

  // Drop shadow under jar
  ctx.save();
  ctx.shadowColor = "rgba(4, 16, 10, 0.65)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(242, 238, 228, 0.14)";
  ctx.fill();
  ctx.restore();

  // Glass rim
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(242, 238, 228, 0.34)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ribbed red lid (merah stoples)
  const lidR = radius * 0.84;
  const wedges = 72;
  const step = (Math.PI * 2) / wedges;
  for (let i = 0; i < wedges; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, lidR, i * step, (i + 1) * step + 0.005);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? "#b5372a" : "#a32e20";
    ctx.fill();
  }

  // Dark inner lid ring
  ctx.beginPath();
  ctx.arc(0, 0, lidR, 0, Math.PI * 2);
  ctx.strokeStyle = "#8c281b";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Center flavor sticker
  const meta = KUE_META[flavor] ?? { fill: "#f0b94a", text: "#13261e" };
  const labelR = radius * 0.54;
  ctx.beginPath();
  ctx.arc(0, 0, labelR, 0, Math.PI * 2);
  ctx.fillStyle = meta.fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.1)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Flavor text inside sticker (split multi-word names cleanly)
  ctx.fillStyle = meta.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontSize = Math.round(radius * 0.215);
  ctx.font = `700 ${fontSize}px Figtree, "Segoe UI", sans-serif`;

  const words = flavor.split(" ");
  if (words.length >= 2) {
    const lineH = fontSize * 1.12;
    const startY = -((words.length - 1) * lineH) / 2;
    words.forEach((w, idx) => {
      ctx.fillText(w, 0, startY + idx * lineH);
    });
  } else {
    ctx.fillText(flavor, 0, 0);
  }

  ctx.restore();
}

function drawDusBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  slots: string[]
) {
  // Outer pandan box with subtle shadow
  ctx.save();
  ctx.shadowColor = "rgba(8, 24, 17, 0.35)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  roundRectPath(ctx, x, y, w, h, 20);
  ctx.fillStyle = "#0f2a20";
  ctx.fill();
  ctx.restore();

  // Inner tray
  const pad = 18;
  roundRectPath(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 13);
  ctx.fillStyle = "#133528";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 3x2 jar grid
  const innerX = x + pad + 20;
  const innerY = y + pad + 18;
  const innerW = w - (pad + 20) * 2;
  const innerH = h - (pad + 18) * 2;
  const cols = 3;
  const rows = 2;
  const cellW = innerW / cols;
  const cellH = innerH / rows;
  const jarR = Math.min(cellW, cellH) * 0.43;

  for (let i = 0; i < 6; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = innerX + cellW * (col + 0.5);
    const cy = innerY + cellH * (row + 0.5);
    drawJar(ctx, cx, cy, jarR, slots[i], TILT_DEG[i]);
  }
}

export function downloadReceiptPng(
  order: Pick<OrderRecord, "kode" | "nama" | "hp" | "alamat" | "paket" | "isi" | "qty" | "total" | "catatan">
): void {
  const width = 900;
  const padX = 52;
  const contentW = width - padX * 2;
  const isRequest = order.paket === "request";
  const slots = slotsFrom(order.isi);

  // Measure detail rows first so canvas height fits cleanly
  const mCanvas = document.createElement("canvas");
  const mctx = mCanvas.getContext("2d");
  if (!mctx) return;

  const labelW = 190;
  const valueW = contentW - labelW - 16;
  const valueFont = '500 22px Figtree, "Segoe UI", sans-serif';
  mctx.font = valueFont;

  const rows: { label: string; lines: string[] }[] = [
    { label: "Nama", lines: wrapLines(mctx, order.nama, valueW) },
    { label: "WhatsApp", lines: wrapLines(mctx, order.hp, valueW) },
    { label: "Alamat", lines: wrapLines(mctx, order.alamat, valueW) },
    {
      label: "Paket",
      lines: [`${isRequest ? "Paket Request" : "Paket Biasa"} · ${order.qty} dus`]
    },
    { label: "Isi per dus", lines: wrapLines(mctx, isiTeks(order.isi), valueW) },
    { label: "Catatan", lines: wrapLines(mctx, order.catatan || "-", valueW) }
  ];

  const headerH = 148;
  const dusSectionTop = headerH + 40;
  const dusTitleH = 44;
  const dusW = contentW;
  const dusH = 440;
  const detailsTop = dusSectionTop + dusTitleH + dusH + 40;

  const lineH = 32;
  const rowPadY = 14;
  const detailsH = rows.reduce((sum, r) => sum + r.lines.length * lineH + rowPadY * 2, 0);
  const totalBlockH = 104;
  const footerH = 74;
  const height = detailsTop + detailsH + totalBlockH + footerH + 36;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background (bone paper)
  ctx.fillStyle = "#f2eee4";
  ctx.fillRect(0, 0, width, height);

  // Header band (pandan green + nastar gold line)
  ctx.fillStyle = "#173f30";
  ctx.fillRect(0, 0, width, headerH);
  ctx.fillStyle = "#e9a92e";
  ctx.fillRect(0, headerH - 6, width, 6);

  // Store title & subtitle
  ctx.fillStyle = "#f2eee4";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = "700 42px Fraunces, Georgia, serif";
  ctx.fillText(CFG.toko, padX, 72);

  ctx.fillStyle = "rgba(242, 238, 228, 0.78)";
  ctx.font = '500 20px Figtree, "Segoe UI", sans-serif';
  ctx.fillText("Struk Pre-Order · 1 Dus Isi 6 Toples", padX, 108);

  // Order code on header right
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(242, 238, 228, 0.68)";
  ctx.font = '600 16px Figtree, "Segoe UI", sans-serif';
  ctx.fillText("KODE PESANAN", width - padX, 58);

  ctx.fillStyle = "#e9a92e";
  ctx.font = "700 32px Fraunces, Georgia, serif";
  ctx.fillText(order.kode, width - padX, 98);

  // Section heading above the box: "Dus Biasa" or "Dus Request"
  ctx.textAlign = "left";
  ctx.fillStyle = "#13261e";
  ctx.font = "700 30px Fraunces, Georgia, serif";
  ctx.fillText(isRequest ? "Dus Request" : "Dus Biasa", padX, dusSectionTop + 26);

  ctx.textAlign = "right";
  ctx.fillStyle = "#4b5f55";
  ctx.font = '600 19px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(`${order.qty} dus · 6 toples / dus`, width - padX, dusSectionTop + 24);

  // Visual 6-jar box matching the order
  drawDusBox(ctx, padX, dusSectionTop + dusTitleH, dusW, dusH, slots);

  // Ledger details table
  let y = detailsTop;
  ctx.textAlign = "left";
  rows.forEach((row, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = "#ddd5c4";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(width - padX, y);
      ctx.stroke();
    }

    const textY = y + rowPadY + 22;
    ctx.fillStyle = "#4b5f55";
    ctx.font = '600 20px Figtree, "Segoe UI", sans-serif';
    ctx.fillText(row.label, padX, textY);

    ctx.fillStyle = "#13261e";
    ctx.font = valueFont;
    row.lines.forEach((line, li) => {
      ctx.fillText(line, padX + labelW + 16, textY + li * lineH);
    });

    y += row.lines.length * lineH + rowPadY * 2;
  });

  // Total section with strong dark divider
  ctx.strokeStyle = "#13261e";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(padX, y + 6);
  ctx.lineTo(width - padX, y + 6);
  ctx.stroke();

  const totalY = y + 62;
  ctx.fillStyle = "#4b5f55";
  ctx.font = '600 22px Figtree, "Segoe UI", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("Total", padX, totalY);

  ctx.fillStyle = "#13261e";
  ctx.font = "700 38px Fraunces, Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(rp(order.total), width - padX, totalY);

  // Footer info box
  const footY = y + totalBlockH;
  roundRectPath(ctx, padX, footY, contentW, footerH, 10);
  ctx.fillStyle = "#e6e0d2";
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#173f30";
  ctx.font = '600 19px Figtree, "Segoe UI", sans-serif';
  const footText = isRequest
    ? "Paket Request: tunggu konfirmasi harga dari owner via WhatsApp sebelum transfer."
    : `Transfer ke: ${CFG.rekening}`;
  ctx.fillText(footText, width / 2, footY + footerH / 2);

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
