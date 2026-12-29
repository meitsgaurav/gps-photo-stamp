/** The text that goes on the photo. Pure functions, no browser APIs. */
const pad = (n) => String(n).padStart(2, "0");
/** 26.8467 → "26.846700° N" (6 decimals ≈ 10 cm, the way geotag apps show it). */
export function formatLat(lat) {
    return `${Math.abs(lat).toFixed(6)}° ${lat >= 0 ? "N" : "S"}`;
}
export function formatLng(lng) {
    return `${Math.abs(lng).toFixed(6)}° ${lng >= 0 ? "E" : "W"}`;
}
/** Decimal degrees → whole degrees, minutes and seconds (seconds to 3 decimals). */
export function toDms(value) {
    const abs = Math.abs(value);
    let d = Math.floor(abs);
    let m = Math.floor((abs - d) * 60);
    let s = Math.round(((abs - d) * 60 - m) * 60 * 1000) / 1000;
    if (s >= 60) {
        s = 0;
        m += 1;
    }
    if (m >= 60) {
        m = 0;
        d += 1;
    }
    return { d, m, s };
}
/** 26.8467 → `26°50'48.1"N` */
export function formatDms(value, axis) {
    const { d, m, s } = toDms(value);
    const hemi = axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "E" : "W";
    return `${d}°${m}'${s.toFixed(1)}"${hemi}`;
}
/** Browser accuracy in metres → "±8 m" / "±1.2 km". */
export function formatAccuracy(metres) {
    if (!Number.isFinite(metres))
        return "";
    if (metres >= 1000)
        return `±${(metres / 1000).toFixed(1)} km`;
    return `±${Math.max(1, Math.round(metres))} m`;
}
/** Minutes east of UTC → "GMT +05:30". (Date#getTimezoneOffset gives minutes WEST, so pass its negative.) */
export function formatGmtOffset(minutesEast) {
    const sign = minutesEast < 0 ? "-" : "+";
    const abs = Math.abs(minutesEast);
    return `GMT ${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}
export const STAMP_EN = {
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    lat: "Lat",
    long: "Long",
    accuracy: "Accuracy",
    plusCode: "Plus Code",
    altitude: "Altitude",
    facing: "Facing",
    gpsLocation: "GPS location",
    am: "AM",
    pm: "PM",
};
/** 13/11/2026 · 13 Nov 2026 · 2026-11-13 */
export function formatDay(date, fmt = "dmy", labels = STAMP_EN) {
    const d = pad(date.getDate());
    const m = pad(date.getMonth() + 1);
    const y = date.getFullYear();
    if (fmt === "iso")
        return `${y}-${m}-${d}`;
    if (fmt === "dmon")
        return `${d} ${labels.months[date.getMonth()]} ${y}`;
    return `${d}/${m}/${y}`;
}
/** Local date and time as Indian forms write it: "13/11/2026 03:45 PM GMT +05:30". */
export function formatStampTime(date, fmt = "dmy", labels = STAMP_EN) {
    const h24 = date.getHours();
    const h12 = h24 % 12 || 12;
    const ampm = h24 < 12 ? labels.am : labels.pm;
    return `${formatDay(date, fmt, labels)} ${pad(h12)}:${pad(date.getMinutes())} ${ampm} ${formatGmtOffset(-date.getTimezoneOffset())}`;
}
/** Weekday name, e.g. "Friday". */
export function weekday(date, labels = STAMP_EN) {
    return labels.days[date.getDay()];
}
/** Compass heading in degrees → "245° SW". */
export function formatHeading(deg) {
    const d = ((Math.round(deg) % 360) + 360) % 360;
    const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return `${d}° ${names[Math.round(d / 45) % 8]}`;
}
const OLC_DIGITS = "23456789CFGHJMPQRVWX";
/**
 * Plus Code (Open Location Code) for a point, 10 digits ≈ 14 × 14 m, e.g. "7JVX7WMP+V5".
 * Worked out on the phone from the exact GPS fix, so it matches the spot even
 * though the address lookup gets rounded coordinates.
 */
export function plusCode(lat, lng) {
    const STEPS = 8000; // 1 / 0.000125°, the size of the last digit pair
    const latV = Math.min(Math.floor((Math.max(-90, Math.min(90, lat)) + 90) * STEPS), 180 * STEPS - 1);
    const lngV = Math.floor((((lng + 180) % 360) + 360) % 360 * STEPS);
    let code = "";
    for (let i = 4; i >= 0; i--) {
        const div = 20 ** i;
        code += OLC_DIGITS[Math.floor(latV / div) % 20] + OLC_DIGITS[Math.floor(lngV / div) % 20];
        if (i === 1)
            code += "+";
    }
    return code;
}
/** The lines on the photo, top to bottom. The first one is drawn bold. */
export function stampLines({ fix, takenAt, place, note, dateFormat = "dmy", heading, showAltitude, labels = STAMP_EN, }) {
    const lines = [];
    if (place) {
        lines.push(place.title);
        if (place.address && place.address !== place.title)
            lines.push(place.address);
    }
    else {
        lines.push(labels.gpsLocation);
    }
    lines.push(`${labels.plusCode} ${plusCode(fix.lat, fix.lng)}`);
    lines.push(`${labels.lat} ${formatLat(fix.lat)}   ${labels.long} ${formatLng(fix.lng)}`);
    lines.push(`${weekday(takenAt, labels)}, ${formatStampTime(takenAt, dateFormat, labels)}`);
    const extra = [`${labels.accuracy} ${formatAccuracy(fix.accuracy)}`];
    if (showAltitude && fix.altitude != null && Number.isFinite(fix.altitude)) {
        extra.push(`${labels.altitude} ${Math.round(fix.altitude)} m`);
    }
    if (heading != null && Number.isFinite(heading))
        extra.push(`${labels.facing} ${formatHeading(heading)}`);
    lines.push(extra.join("   "));
    const n = (note || "").trim();
    if (n)
        lines.push(n);
    return lines;
}
/** File name with the date and time, e.g. "geotag-2026-11-13-154502.jpg". */
export function fileNameFor(date) {
    return `geotag-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}.jpg`;
}
