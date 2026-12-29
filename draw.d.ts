/**
 * Draw the geotag panel onto a captured photo (browser canvas code).
 * Laid out like field-work geotag
 * photos: a dark panel along the bottom with the place in bold, then the
 * address, coordinates, date-time and accuracy — with an optional QR code
 * (opens the spot in Google Maps) on the right and the user's logo on the left.
 */
export interface GeotagDrawOptions {
    /** Small credit in the bottom-right corner. */
    brand?: string;
    /** A square QR code image (already rendered). */
    qr?: CanvasImageSource | null;
    /** The user's logo, drawn instead of the map pin. */
    logo?: (CanvasImageSource & {
        width: number;
        height: number;
    }) | null;
}
/** Draw the panel on `canvas` (which already holds the photo). */
export declare function drawGeotag(canvas: HTMLCanvasElement, lines: string[], opts?: GeotagDrawOptions): void;
/** Google Maps link for a point — what the QR code on the stamp opens. */
export declare function mapsLink(lat: number, lng: number): string;
