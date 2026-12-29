/**
 * Write GPS + date into a JPEG's EXIF block, so the photo is "geotagged" for
 * apps and portals that read the file's metadata (Google Photos, gallery
 * apps, some government upload portals) — not only the text drawn on it.
 *
 * Pure byte code, no browser APIs: works in Node too.
 */
export interface ExifGps {
    lat: number;
    lng: number;
    /** Metres. */
    accuracy?: number;
    takenAt: Date;
}
/** "2026:11:13 15:45:02" — the EXIF date format (local time). */
export declare function exifDate(date: Date): string;
/** "+05:30" for the EXIF OffsetTime tags. */
export declare function exifOffset(date: Date): string;
/** The TIFF body of an EXIF block (big-endian): IFD0 → Exif IFD + GPS IFD. */
export declare function buildExifTiff(g: ExifGps): Uint8Array;
/**
 * When the camera says the photo was taken (EXIF DateTimeOriginal, read as
 * the phone's local time). Null if the file has no such tag — e.g. not a JPEG,
 * or EXIF stripped by an app.
 */
export declare function readExifDate(jpeg: Uint8Array): Date | null;
/**
 * Put an EXIF (APP1) block right after the JPEG's start marker. A JFIF (APP0)
 * block from the canvas encoder is dropped — Exif and JFIF shouldn't both lead.
 * Anything that isn't a JPEG comes back unchanged.
 */
export declare function addExif(jpeg: Uint8Array, g: ExifGps): Uint8Array;
