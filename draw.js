/**
 * Draw the geotag panel onto a captured photo (browser canvas code).
 * Laid out like field-work geotag
 * photos: a dark panel along the bottom with the place in bold, then the
 * address, coordinates, date-time and accuracy — with an optional QR code
 * (opens the spot in Google Maps) on the right and the user's logo on the left.
 */
const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Noto Sans Devanagari', sans-serif";
/** Split a line into pieces that fit `maxW` (by words; very long words are kept whole). */
function wrap(ctx, text, maxW) {
    const words = text.split(/\s+/).filter(Boolean);
    const out = [];
    let line = "";
    for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (line && ctx.measureText(next).width > maxW) {
            out.push(line);
            line = w;
        }
        else
            line = next;
    }
    if (line)
        out.push(line);
    return out;
}
function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}
/** A simple map-pin shape, so the panel reads as "location" at a glance. */
function pin(ctx, cx, top, size) {
    const r = size * 0.32;
    const cy = top + r;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.85, Math.PI * 0.15);
    ctx.lineTo(cx, top + size);
    ctx.closePath();
    ctx.fillStyle = "#e5483b";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
}
/** Draw the panel on `canvas` (which already holds the photo). */
export function drawGeotag(canvas, lines, opts = {}) {
    const ctx = canvas.getContext("2d");
    if (!ctx || !lines.length)
        return;
    const { brand = "", qr, logo } = opts;
    const W = canvas.width;
    const H = canvas.height;
    const base = Math.max(12, Math.round(Math.min(W, H) * 0.03));
    const margin = Math.round(base * 0.7);
    const padX = Math.round(base * 0.8);
    const padY = Math.round(base * 0.6);
    const iconSize = Math.round(base * (logo ? 2.6 : 1.6));
    const gap = Math.round(base * 0.5);
    const qrSize = qr ? Math.round(base * 5.4) : 0;
    const textX = margin + padX + iconSize + gap;
    const maxW = W - textX - margin - padX - (qr ? qrSize + gap : 0);
    const rows = [];
    lines.forEach((line, i) => {
        const size = i === 0 ? Math.round(base * 1.15) : base;
        const weight = i === 0 ? 700 : 500;
        ctx.font = `${weight} ${size}px ${FONT}`;
        for (const piece of wrap(ctx, line, maxW))
            rows.push({ text: piece, size, weight });
    });
    const lineGap = 1.32;
    const rowsH = rows.reduce((h, r) => h + r.size * lineGap, 0);
    // The credit: under the QR code (one short line per part, centred), or — with no QR — bottom-right under the text.
    let brandSize = Math.round(base * 0.62);
    const brandLines = qr ? brand.split(" · ").filter(Boolean) : brand ? [brand] : [];
    if (qr && brandLines.length) {
        ctx.font = `500 ${brandSize}px ${FONT}`;
        const widest = Math.max(...brandLines.map((l) => ctx.measureText(l).width));
        if (widest > qrSize)
            brandSize = Math.max(8, Math.floor((brandSize * qrSize) / widest));
    }
    const brandH = brandLines.length * brandSize * 1.2;
    const textH = qr ? rowsH : rowsH + brandH;
    const qrColH = qr ? qrSize + (brandLines.length ? Math.round(base * 0.25) + brandH : 0) : 0;
    const panelH = Math.round(Math.max(textH, qrColH) + padY * 2);
    const panelW = W - margin * 2;
    const panelY = H - margin - panelH;
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    roundRect(ctx, margin, panelY, panelW, panelH, Math.round(base * 0.5));
    ctx.fill();
    const iconX = margin + padX;
    const iconY = panelY + padY + Math.round(base * 0.1);
    if (logo && logo.width && logo.height) {
        // fit the logo inside an iconSize square, on a white rounded tile so any logo reads
        const s = Math.min(iconSize / logo.width, iconSize / logo.height);
        const lw = logo.width * s;
        const lh = logo.height * s;
        ctx.fillStyle = "#ffffff";
        roundRect(ctx, iconX, iconY, iconSize, iconSize, Math.round(base * 0.3));
        ctx.fill();
        ctx.drawImage(logo, iconX + (iconSize - lw) / 2, iconY + (iconSize - lh) / 2, lw, lh);
    }
    else {
        pin(ctx, iconX + iconSize / 2, iconY, iconSize);
    }
    if (qr) {
        const qx = margin + panelW - padX - qrSize;
        const qy = panelY + padY;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(qx, qy, qrSize, qrSize);
        ctx.drawImage(qr, qx, qy, qrSize, qrSize);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#ffffff";
    let y = panelY + padY;
    for (const r of rows) {
        ctx.font = `${r.weight} ${r.size}px ${FONT}`;
        ctx.fillText(r.text, textX, y + r.size * (lineGap - 1) * 0.5);
        y += r.size * lineGap;
    }
    if (brandLines.length) {
        ctx.font = `500 ${brandSize}px ${FONT}`;
        ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
        if (qr) {
            ctx.textAlign = "center";
            const cx = margin + panelW - padX - qrSize / 2;
            let by = panelY + padY + qrSize + Math.round(base * 0.25);
            for (const l of brandLines) {
                ctx.fillText(l, cx, by);
                by += brandSize * 1.2;
            }
        }
        else {
            ctx.textAlign = "right";
            ctx.fillText(brandLines[0], margin + panelW - padX, y + brandSize * 0.15);
        }
    }
    ctx.restore();
}
/** Google Maps link for a point — what the QR code on the stamp opens. */
export function mapsLink(lat, lng) {
    return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}
