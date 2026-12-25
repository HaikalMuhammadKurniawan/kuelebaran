import { CFG, KUE_META, type OrderRecord } from "../config";
import { formatTanggal, getOrderItems, isiTeks } from "./helpers";
import { slotsFrom } from "../components/Dus";

export type ReceiptOrder = Pick<
  OrderRecord,
  "kode" | "nama" | "hp" | "alamat" | "paket" | "isi" | "qty" | "items" | "total" | "catatan"
> & {
  status?: OrderRecord["status"];
  resi?: OrderRecord["resi"];
  dibuat?: OrderRecord["dibuat"];
};

const TILT_DEG = [-7, 5, -3, 8, -5, 3];

// Standard Code-39 patterns (n=narrow, w=wide, alternating bar/space).
const CODE39: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw",
  C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn",
  G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
  K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww",
  O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn",
  S: "nnwnnnwwn", T: "nnnnwnwwn", U: "wwnnnnnnw", V: "nwwnnnnnw",
  W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "*": "nwnnwnwnn"
};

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

export function triggerDataUrlDownload(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.download = filename;
  a.href = dataUrl;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function drawCode39(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  maxW: number,
  h: number
) {
  const clean = value.toUpperCase().replace(/[^0-9A-Z.\- ]/g, "");
  const encoded = `*${clean || "KUE"}*`;
  let totalUnits = 0;
  for (const ch of encoded) {
    const pat = CODE39[ch] ?? CODE39["-"];
    for (const c of pat) totalUnits += c === "w" ? 2.5 : 1;
    totalUnits += 1;
  }

  const unit = Math.min(3.2, maxW / totalUnits);
  const drawW = totalUnits * unit;
  let curX = x + (maxW - drawW) / 2;

  ctx.fillStyle = "#111111";
  for (const ch of encoded) {
    const pat = CODE39[ch] ?? CODE39["-"];
    for (let i = 0; i < pat.length; i++) {
      const w = (pat[i] === "w" ? 2.5 : 1) * unit;
      if (i % 2 === 0) ctx.fillRect(curX, y, w, h);
      curX += w;
    }
    curX += unit;
  }
}

function drawDashedLine(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number) {
  ctx.save();
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

/** Shopee-style thermal shipping/order label (multi-dus aware, no total price, no bank account). */
export function buildReceiptCanvas(order: ReceiptOrder): HTMLCanvasElement | null {
  const width = 860;
  const outerPad = 24;
  const innerPad = 24;
  const boxX = outerPad;
  const boxW = width - outerPad * 2;
  const contentX = boxX + innerPad;
  const contentW = boxW - innerPad * 2;
  const items = getOrderItems(order);
  const totalDus = items.reduce((sum, it) => sum + it.qty, 0);
  const hasBiasa = items.some((it) => it.paket === "biasa");
  const hasRequest = items.some((it) => it.paket === "request");
  const stripLabel =
    items.length > 1
      ? hasBiasa && hasRequest
        ? `DUS CAMPUR (${items.length} JENIS)`
        : hasRequest
          ? `DUS REQUEST (${items.length} JENIS)`
          : "DUS BIASA"
      : items[0].paket === "request"
        ? "DUS REQUEST"
        : "DUS BIASA";

  const statusText = (order.status ?? "Belum bayar").toUpperCase();
  const resiText = order.resi?.trim() || "";
  const barcodeValue = resiText || order.kode;

  const mCanvas = document.createElement("canvas");
  const mctx = mCanvas.getContext("2d");
  if (!mctx) return null;

  const colGap = 24;
  const colW = (contentW - colGap) / 2;
  mctx.font = '400 19px Figtree, "Segoe UI", sans-serif';
  const penerimaAlamat = wrapLines(mctx, order.alamat, colW);

  mctx.font = '700 20px Figtree, "Segoe UI", sans-serif';
  const pengirimNamaLines = wrapLines(mctx, CFG.pengirim, colW - 92);

  const isiColW = contentW - 44 - 210 - 64;
  mctx.font = '400 18px Figtree, "Segoe UI", sans-serif';
  const measuredItems = items.map((it) => {
    const lines = wrapLines(mctx, isiTeks(it.isi), isiColW);
    return { item: it, lines, rowH: Math.max(40, lines.length * 25 + 18) };
  });
  const noteLines = wrapLines(mctx, `Catatan: ${order.catatan || "-"}`, contentW);

  const headerH = 66;
  const barcodeSectionH = 166;
  const leftLines = 2 + penerimaAlamat.length;
  const rightLines = pengirimNamaLines.length + 1;
  const addrSectionH = 26 + Math.max(leftLines, rightLines) * 28 + 20;
  const stripSectionH = 110;
  const tableHeaderH = 38;
  const allRowsH = measuredItems.reduce((sum, r) => sum + r.rowH, 0);
  const noteH = noteLines.length * 24 + 28;
  const boxH = headerH + barcodeSectionH + addrSectionH + stripSectionH + tableHeaderH + allRowsH + noteH + 20;
  const height = boxH + outerPad * 2;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(boxX, outerPad, boxW, boxH);

  let y = outerPad;

  // 1. Top header
  ctx.fillStyle = "#111111";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = "700 28px Fraunces, Georgia, serif";
  ctx.fillText(CFG.toko, contentX, y + headerH / 2);

  ctx.textAlign = "center";
  ctx.font = '700 22px Figtree, "Segoe UI", sans-serif';
  ctx.fillText("PRE-ORDER", width / 2, y + headerH / 2);

  ctx.textAlign = "right";
  ctx.font = '700 22px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(resiText ? "J&T EXPRESS" : "1 DUS = 6 TOPLES", boxX + boxW - innerPad, y + headerH / 2);

  y += headerH;
  drawDashedLine(ctx, boxX + 2, boxX + boxW - 2, y);

  // 2. No. Resi / No. Pesanan + Code-39 barcode
  const codeBoxY = y + 14;
  const codeBoxH = 44;
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 1.8;
  ctx.strokeRect(contentX, codeBoxY, contentW, codeBoxH);

  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 23px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(
    resiText ? `No. Resi: ${resiText}` : `No. Pesanan: ${order.kode}`,
    width / 2,
    codeBoxY + codeBoxH / 2
  );

  drawCode39(ctx, barcodeValue, contentX + 12, codeBoxY + codeBoxH + 14, contentW - 24, 80);

  y += barcodeSectionH;
  drawDashedLine(ctx, boxX + 2, boxX + boxW - 2, y);

  // 3. Two-column Penerima & Pengirim
  const col1X = contentX;
  const col2X = contentX + colW + colGap;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  let cy1 = y + 32;
  ctx.fillStyle = "#111111";
  ctx.font = '600 18px Figtree, "Segoe UI", sans-serif';
  ctx.fillText("Penerima:", col1X, cy1);
  ctx.font = '700 20px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(order.nama, col1X + 94, cy1);

  cy1 += 28;
  ctx.font = '600 19px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(order.hp, col1X, cy1);

  cy1 += 28;
  ctx.font = '400 19px Figtree, "Segoe UI", sans-serif';
  penerimaAlamat.forEach((line) => {
    ctx.fillText(line, col1X, cy1);
    cy1 += 26;
  });

  let cy2 = y + 32;
  ctx.font = '600 18px Figtree, "Segoe UI", sans-serif';
  ctx.fillText("Pengirim:", col2X, cy2);
  ctx.font = '700 20px Figtree, "Segoe UI", sans-serif';
  pengirimNamaLines.forEach((line, idx) => {
    ctx.fillText(line, idx === 0 ? col2X + 90 : col2X, cy2);
    cy2 += 28;
  });
  ctx.font = '600 19px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(CFG.wa, col2X, cy2);

  y += addrSectionH;

  // 4. Two bordered boxes + qty/order meta (no price)
  const stripY = y + 6;
  const stripH = 42;
  const halfW = (contentW - 12) / 2;
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(contentX, stripY, halfW, stripH);
  ctx.strokeRect(contentX + halfW + 12, stripY, halfW, stripH);

  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 18px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(stripLabel, contentX + halfW / 2, stripY + stripH / 2);
  ctx.fillText(`STATUS: ${statusText}`, contentX + halfW + 12 + halfW / 2, stripY + stripH / 2);

  const metaY = stripY + stripH + 28;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = '600 19px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(`Jumlah: ${totalDus} dus`, contentX, metaY);

  ctx.textAlign = "right";
  ctx.font = '600 18px Figtree, "Segoe UI", sans-serif';
  const rightMeta = order.dibuat
    ? `${order.kode} · ${formatTanggal(order.dibuat)}`
    : `No. Pesanan: ${order.kode}`;
  ctx.fillText(rightMeta, boxX + boxW - innerPad, metaY);

  y += stripSectionH;

  // 5. Item table (# | Nama Produk | Isi per Dus | Qty)
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(boxX + 2, y);
  ctx.lineTo(boxX + boxW - 2, y);
  ctx.stroke();

  const cNum = contentX;
  const cProd = contentX + 44;
  const cIsi = contentX + 254;
  const cQty = boxX + boxW - innerPad;

  ctx.fillStyle = "#111111";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = '700 17px Figtree, "Segoe UI", sans-serif';
  ctx.fillText("#", cNum, y + tableHeaderH / 2);
  ctx.fillText("Nama Produk", cProd, y + tableHeaderH / 2);
  ctx.fillText("Isi per Dus (6 Toples)", cIsi, y + tableHeaderH / 2);
  ctx.textAlign = "right";
  ctx.fillText("Qty", cQty, y + tableHeaderH / 2);

  y += tableHeaderH;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(contentX, y);
  ctx.lineTo(boxX + boxW - innerPad, y);
  ctx.stroke();

  measuredItems.forEach(({ item, lines, rowH }, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = "#cccccc";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(contentX, y);
      ctx.lineTo(boxX + boxW - innerPad, y);
      ctx.stroke();
    }

    ctx.fillStyle = "#111111";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    const rowTextY = y + 26;
    ctx.font = '500 18px Figtree, "Segoe UI", sans-serif';
    ctx.fillText(String(idx + 1), cNum, rowTextY);
    ctx.font = '600 18px Figtree, "Segoe UI", sans-serif';
    ctx.fillText(item.paket === "request" ? "Kue Lebaran (Request)" : "Kue Lebaran (Biasa)", cProd, rowTextY);

    ctx.font = '400 18px Figtree, "Segoe UI", sans-serif';
    lines.forEach((line, li) => {
      ctx.fillText(line, cIsi, rowTextY + li * 25);
    });

    ctx.textAlign = "right";
    ctx.font = '700 19px Figtree, "Segoe UI", sans-serif';
    ctx.fillText(String(item.qty), cQty, rowTextY);

    y += rowH;
  });

  // 6. Catatan
  ctx.fillStyle = "#111111";
  ctx.textAlign = "left";
  ctx.font = '500 17px Figtree, "Segoe UI", sans-serif';
  noteLines.forEach((line, i) => {
    ctx.fillText(line, contentX, y + 18 + i * 24);
  });

  return canvas;
}

export function renderReceiptDataUrl(order: ReceiptOrder): string {
  const canvas = buildReceiptCanvas(order);
  return canvas ? canvas.toDataURL("image/png") : "";
}

export function downloadReceiptPng(order: ReceiptOrder): void {
  const url = renderReceiptDataUrl(order);
  if (url) triggerDataUrlDownload(url, `${order.kode}-struk.png`);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawJarPhoto(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  flavor: string | undefined,
  img: HTMLImageElement | null,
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

  ctx.save();
  ctx.shadowColor = "rgba(4, 16, 10, 0.65)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#f2eee4";
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    const drawSize = radius * 2 * 1.27;
    ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    const meta = KUE_META[flavor] ?? { fill: "#f0b94a", text: "#13261e" };
    ctx.fillStyle = meta.fill;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(242, 238, 228, 0.45)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const fontSize = Math.round(radius * 0.18);
  ctx.font = `700 ${fontSize}px Figtree, "Segoe UI", sans-serif`;
  const textW = ctx.measureText(flavor).width;
  const pillW = Math.min(radius * 1.65, textW + 20);
  const pillH = fontSize + 10;
  const pillY = radius * 0.46;

  roundRectPath(ctx, -pillW / 2, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = "rgba(15, 42, 32, 0.88)";
  ctx.fill();

  ctx.fillStyle = "#f2eee4";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(flavor, 0, pillY + pillH / 2, pillW - 12);

  ctx.restore();
}

/** Renders visual 6-jar dus layout PNG for ALL dus variations in an order (using real product photos). */
export async function renderBoxDataUrl(order: ReceiptOrder): Promise<string> {
  const items = getOrderItems(order);
  const totalDus = items.reduce((sum, it) => sum + it.qty, 0);
  const width = 860;
  const padX = 48;
  const dusW = width - padX * 2;
  const dusH = 420;
  const topHeaderH = 96;
  const blockTitleH = 44;
  const blockFooterH = 54;
  const blockTotalH = blockTitleH + dusH + blockFooterH + 20;
  const height = topHeaderH + items.length * blockTotalH + 24;

  const allSlots = items.map((it) => slotsFrom(it.isi));
  const uniqueFlavors = Array.from(new Set(allSlots.flat().filter(Boolean)));
  const loaded = await Promise.all(
    uniqueFlavors.map(async (f) => [f, KUE_META[f]?.img ? await loadImage(KUE_META[f].img) : null] as const)
  );
  const imgMap = Object.fromEntries(loaded);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#f2eee4";
  ctx.fillRect(0, 0, width, height);

  // Top header with customer name + order code
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#13261e";
  ctx.font = "700 32px Fraunces, Georgia, serif";
  ctx.fillText(order.nama, padX, 50);

  ctx.fillStyle = "#4b5f55";
  ctx.font = '600 18px Figtree, "Segoe UI", sans-serif';
  ctx.fillText(`Total ${totalDus} dus · ${items.length} jenis susunan`, padX, 78);

  ctx.textAlign = "right";
  ctx.fillStyle = "#173f30";
  ctx.font = "700 28px Fraunces, Georgia, serif";
  ctx.fillText(order.kode, width - padX, 58);

  let y = topHeaderH;
  items.forEach((item, idx) => {
    const slots = allSlots[idx];
    const title =
      item.paket === "request"
        ? items.length > 1
          ? `Dus Request #${idx + 1}`
          : "Dus Request"
        : "Dus Biasa";

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#13261e";
    ctx.font = "700 28px Fraunces, Georgia, serif";
    ctx.fillText(title, padX, y + 30);

    ctx.textAlign = "right";
    ctx.fillStyle = "#173f30";
    ctx.font = '700 20px Figtree, "Segoe UI", sans-serif';
    ctx.fillText(`× ${item.qty} dus`, width - padX, y + 28);

    const boxY = y + blockTitleH;
    ctx.save();
    ctx.shadowColor = "rgba(8, 24, 17, 0.35)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 9;
    roundRectPath(ctx, padX, boxY, dusW, dusH, 20);
    ctx.fillStyle = "#0f2a20";
    ctx.fill();
    ctx.restore();

    const trayPad = 18;
    roundRectPath(ctx, padX + trayPad, boxY + trayPad, dusW - trayPad * 2, dusH - trayPad * 2, 13);
    ctx.fillStyle = "#133528";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const innerX = padX + trayPad + 20;
    const innerY = boxY + trayPad + 16;
    const innerW = dusW - (trayPad + 20) * 2;
    const innerH = dusH - (trayPad + 16) * 2;
    const cellW = innerW / 3;
    const cellH = innerH / 2;
    const jarR = Math.min(cellW, cellH) * 0.43;

    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const flavor = slots[i];
      drawJarPhoto(
        ctx,
        innerX + cellW * (col + 0.5),
        innerY + cellH * (row + 0.5),
        jarR,
        flavor,
        flavor ? imgMap[flavor] ?? null : null,
        TILT_DEG[i]
      );
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#4b5f55";
    ctx.font = '600 17px Figtree, "Segoe UI", sans-serif';
    ctx.fillText(isiTeks(item.isi), width / 2, boxY + dusH + blockFooterH / 2 + 4);

    y += blockTotalH;
  });

  return canvas.toDataURL("image/png");
}

export async function downloadBoxPng(order: ReceiptOrder): Promise<void> {
  const url = await renderBoxDataUrl(order);
  if (url) triggerDataUrlDownload(url, `${order.kode}-toples.png`);
}
