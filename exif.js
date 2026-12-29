/**
 * Write GPS + date into a JPEG's EXIF block, so the photo is "geotagged" for
 * apps and portals that read the file's metadata (Google Photos, gallery
 * apps, some government upload portals) — not only the text drawn on it.
 *
 * Pure byte code, no browser APIs: works in Node too.
 */
import { toDms } from "./text.js";
const ASCII = 2;
const SHORT = 3;
const LONG = 4;
const RATIONAL = 5;
const BYTE = 1;
const TYPE_SIZE = { [BYTE]: 1, [ASCII]: 1, [SHORT]: 2, [LONG]: 4, [RATIONAL]: 8 };
function ascii(s) {
    const out = new Uint8Array(s.length + 1);
    for (let i = 0; i < s.length; i++)
        out[i] = s.charCodeAt(i) & 0x7f;
    return out;
}
function longs(...values) {
    const out = new Uint8Array(values.length * 4);
    const v = new DataView(out.buffer);
    values.forEach((n, i) => v.setUint32(i * 4, n >>> 0));
    return out;
}
/** Each [numerator, denominator] pair as two LONGs. */
function rationals(...pairs) {
    return longs(...pairs.flat());
}
const asciiEntry = (tag, s) => {
    const data = ascii(s);
    return { tag, type: ASCII, count: data.length, data };
};
const longEntry = (tag, n) => ({ tag, type: LONG, count: 1, data: longs(n) });
function dmsRationals(value) {
    const { d, m, s } = toDms(value);
    return rationals([d, 1], [m, 1], [Math.round(s * 1000), 1000]);
}
/** "2026:11:13 15:45:02" — the EXIF date format (local time). */
export function exifDate(date) {
    const p = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}:${p(date.getMonth() + 1)}:${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
}
/** "+05:30" for the EXIF OffsetTime tags. */
export function exifOffset(date) {
    const east = -date.getTimezoneOffset();
    const abs = Math.abs(east);
    return `${east < 0 ? "-" : "+"}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}
/** Bytes an IFD takes: count + entries + next pointer + out-of-line data (each kept to an even length). */
function ifdSize(entries) {
    let size = 2 + entries.length * 12 + 4;
    for (const e of entries)
        if (e.data.length > 4)
            size += e.data.length + (e.data.length % 2);
    return size;
}
/** Write one IFD at `start` (offsets are from the TIFF header). Entries must already be sorted by tag. */
function writeIfd(view, bytes, start, entries) {
    view.setUint16(start, entries.length);
    let dataAt = start + 2 + entries.length * 12 + 4;
    entries.forEach((e, i) => {
        const at = start + 2 + i * 12;
        view.setUint16(at, e.tag);
        view.setUint16(at + 2, e.type);
        view.setUint32(at + 4, e.count);
        if (e.data.length <= 4) {
            bytes.set(e.data, at + 8);
        }
        else {
            view.setUint32(at + 8, dataAt);
            bytes.set(e.data, dataAt);
            dataAt += e.data.length + (e.data.length % 2);
        }
    });
    view.setUint32(start + 2 + entries.length * 12, 0); // no next IFD
}
/** The TIFF body of an EXIF block (big-endian): IFD0 → Exif IFD + GPS IFD. */
export function buildExifTiff(g) {
    const when = exifDate(g.takenAt);
    const offset = exifOffset(g.takenAt);
    const exifIfd = [
        asciiEntry(0x9003, when), // DateTimeOriginal
        asciiEntry(0x9004, when), // DateTimeDigitized
        asciiEntry(0x9011, offset), // OffsetTimeOriginal
    ];
    const gpsIfd = [
        { tag: 0x0000, type: BYTE, count: 4, data: new Uint8Array([2, 3, 0, 0]) }, // GPSVersionID
        asciiEntry(0x0001, g.lat >= 0 ? "N" : "S"),
        { tag: 0x0002, type: RATIONAL, count: 3, data: dmsRationals(g.lat) },
        asciiEntry(0x0003, g.lng >= 0 ? "E" : "W"),
        { tag: 0x0004, type: RATIONAL, count: 3, data: dmsRationals(g.lng) },
    ];
    if (g.accuracy !== undefined && Number.isFinite(g.accuracy)) {
        // GPSHPositioningError, in metres
        gpsIfd.push({ tag: 0x001f, type: RATIONAL, count: 1, data: rationals([Math.round(g.accuracy * 100), 100]) });
    }
    // IFD0 holds the two pointers; their values are filled in once the layout is known.
    const ifd0 = [asciiEntry(0x0132, when), longEntry(0x8769, 0), longEntry(0x8825, 0)];
    const ifd0At = 8;
    const exifAt = ifd0At + ifdSize(ifd0);
    const gpsAt = exifAt + ifdSize(exifIfd);
    const total = gpsAt + ifdSize(gpsIfd);
    ifd0[1] = longEntry(0x8769, exifAt);
    ifd0[2] = longEntry(0x8825, gpsAt);
    const bytes = new Uint8Array(total);
    const view = new DataView(bytes.buffer);
    bytes.set([0x4d, 0x4d, 0x00, 0x2a]); // "MM", 42
    view.setUint32(4, ifd0At);
    writeIfd(view, bytes, ifd0At, ifd0);
    writeIfd(view, bytes, exifAt, exifIfd);
    writeIfd(view, bytes, gpsAt, gpsIfd);
    return bytes;
}
/**
 * When the camera says the photo was taken (EXIF DateTimeOriginal, read as
 * the phone's local time). Null if the file has no such tag — e.g. not a JPEG,
 * or EXIF stripped by an app.
 */
export function readExifDate(jpeg) {
    if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8)
        return null;
    const view = new DataView(jpeg.buffer, jpeg.byteOffset, jpeg.byteLength);
    let at = 2;
    // walk the segments until the APP1 "Exif" one (they come before the image data)
    while (at + 4 <= jpeg.length && jpeg[at] === 0xff) {
        const marker = jpeg[at + 1];
        const len = view.getUint16(at + 2);
        if (marker === 0xda || len < 2)
            break; // start of image data
        if (marker === 0xe1 && jpeg[at + 4] === 0x45 && jpeg[at + 5] === 0x78 && jpeg[at + 6] === 0x69 && jpeg[at + 7] === 0x66) {
            return dateFromTiff(jpeg, at + 10, len - 8);
        }
        at += 2 + len;
    }
    return null;
}
function dateFromTiff(bytes, start, size) {
    if (start + 8 > bytes.length)
        return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset + start, Math.min(size, bytes.length - start));
    const little = view.getUint16(0) === 0x4949; // "II"
    const u16 = (o) => view.getUint16(o, little);
    const u32 = (o) => view.getUint32(o, little);
    try {
        const findTag = (ifd, tag) => {
            const n = u16(ifd);
            for (let i = 0; i < n; i++) {
                const e = ifd + 2 + i * 12;
                if (u16(e) === tag)
                    return e;
            }
            return null;
        };
        const ifd0 = u32(4);
        const exifPtr = findTag(ifd0, 0x8769);
        const readAscii = (entry) => {
            const count = u32(entry + 4);
            const off = count <= 4 ? entry + 8 : u32(entry + 8);
            let s = "";
            for (let i = 0; i < count - 1; i++)
                s += String.fromCharCode(view.getUint8(off + i));
            return s;
        };
        let text = null;
        if (exifPtr !== null) {
            const dto = findTag(u32(exifPtr + 8), 0x9003);
            if (dto !== null)
                text = readAscii(dto);
        }
        if (!text) {
            const dt = findTag(ifd0, 0x0132); // DateTime, as a fallback
            if (dt !== null)
                text = readAscii(dt);
        }
        const m = text?.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
        if (!m)
            return null;
        return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    }
    catch {
        return null; // a broken EXIF block — treat as missing
    }
}
/**
 * Put an EXIF (APP1) block right after the JPEG's start marker. A JFIF (APP0)
 * block from the canvas encoder is dropped — Exif and JFIF shouldn't both lead.
 * Anything that isn't a JPEG comes back unchanged.
 */
export function addExif(jpeg, g) {
    if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8)
        return jpeg;
    let rest = 2;
    if (jpeg[2] === 0xff && jpeg[3] === 0xe0)
        rest = 4 + ((jpeg[4] << 8) | jpeg[5]); // skip APP0
    const tiff = buildExifTiff(g);
    const header = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"
    const segLen = 2 + header.length + tiff.length;
    const out = new Uint8Array(2 + 2 + segLen + (jpeg.length - rest));
    out.set([0xff, 0xd8, 0xff, 0xe1, (segLen >> 8) & 0xff, segLen & 0xff]);
    out.set(header, 6);
    out.set(tiff, 6 + header.length);
    out.set(jpeg.subarray(rest), 4 + segLen);
    return out;
}
