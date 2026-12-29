/** The text that goes on the photo. Pure functions, no browser APIs. */
export interface Fix {
    lat: number;
    lng: number;
    /** Metres, as reported by the browser (68% confidence radius). */
    accuracy: number;
    /** Metres above sea level, when the phone reports it (often missing). */
    altitude?: number | null;
}
/** An address for the spot, if you have one. */
export interface Place {
    /** Short heading, e.g. "Lucknow, Uttar Pradesh, India". */
    title: string;
    /** Full line, e.g. "Gomti Nagar, Lucknow, Uttar Pradesh 226010, India". */
    address: string;
}
/** 26.8467 → "26.846700° N" (6 decimals ≈ 10 cm, the way geotag apps show it). */
export declare function formatLat(lat: number): string;
export declare function formatLng(lng: number): string;
/** Decimal degrees → whole degrees, minutes and seconds (seconds to 3 decimals). */
export declare function toDms(value: number): {
    d: number;
    m: number;
    s: number;
};
/** 26.8467 → `26°50'48.1"N` */
export declare function formatDms(value: number, axis: "lat" | "lng"): string;
/** Browser accuracy in metres → "±8 m" / "±1.2 km". */
export declare function formatAccuracy(metres: number): string;
/** Minutes east of UTC → "GMT +05:30". (Date#getTimezoneOffset gives minutes WEST, so pass its negative.) */
export declare function formatGmtOffset(minutesEast: number): string;
/** How the date is written on the stamp. */
export type DateFormat = "dmy" | "dmon" | "iso";
/** Words drawn on the photo, in the page's language. */
export interface StampLabels {
    days: string[];
    months: string[];
    lat: string;
    long: string;
    accuracy: string;
    plusCode: string;
    altitude: string;
    facing: string;
    gpsLocation: string;
    am: string;
    pm: string;
}
export declare const STAMP_EN: StampLabels;
/** 13/11/2026 · 13 Nov 2026 · 2026-11-13 */
export declare function formatDay(date: Date, fmt?: DateFormat, labels?: StampLabels): string;
/** Local date and time as Indian forms write it: "13/11/2026 03:45 PM GMT +05:30". */
export declare function formatStampTime(date: Date, fmt?: DateFormat, labels?: StampLabels): string;
/** Weekday name, e.g. "Friday". */
export declare function weekday(date: Date, labels?: StampLabels): string;
/** Compass heading in degrees → "245° SW". */
export declare function formatHeading(deg: number): string;
/**
 * Plus Code (Open Location Code) for a point, 10 digits ≈ 14 × 14 m, e.g. "7JVX7WMP+V5".
 * Worked out on the phone from the exact GPS fix, so it matches the spot even
 * though the address lookup gets rounded coordinates.
 */
export declare function plusCode(lat: number, lng: number): string;
export interface StampInput {
    fix: Fix;
    takenAt: Date;
    place: Place | null;
    /** Optional line the user typed, e.g. a beneficiary ID or site name. */
    note?: string;
    dateFormat?: DateFormat;
    /** Compass heading in degrees, when the user turned it on and the phone has a compass. */
    heading?: number | null;
    /** Show the GPS altitude (only when the phone reports one). */
    showAltitude?: boolean;
    labels?: StampLabels;
}
/** The lines on the photo, top to bottom. The first one is drawn bold. */
export declare function stampLines({ fix, takenAt, place, note, dateFormat, heading, showAltitude, labels, }: StampInput): string[];
/** File name with the date and time, e.g. "geotag-2026-11-13-154502.jpg". */
export declare function fileNameFor(date: Date): string;
