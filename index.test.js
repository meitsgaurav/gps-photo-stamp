import test from "node:test";
import assert from "node:assert/strict";
import { addExif, formatDms, formatLat, formatLng, plusCode, readExifDate, stampLines, toDms } from "./index.js";

test("coordinates", () => {
  assert.equal(formatLat(-33.8688), "33.868800° S");
  assert.equal(formatLng(80.946159), "80.946159° E");
  assert.equal(formatDms(26.8467, "lat"), `26°50'48.1"N`);
  assert.deepEqual(toDms(10.99999999), { d: 11, m: 0, s: 0 }); // never 60 seconds
});

test("Plus Codes", () => {
  assert.equal(plusCode(27.2844, 79.9356), "7JVX7WMP+Q6");
  assert.equal(plusCode(-90, -180), "22222222+22");
});

test("lines on the photo", () => {
  const lines = stampLines({
    fix: { lat: 26.8467, lng: 80.9462, accuracy: 7.6 },
    takenAt: new Date(2026, 10, 13, 15, 4),
    place: { title: "Lucknow, Uttar Pradesh, India", address: "Gomti Nagar, Lucknow 226010" },
    note: " Site 12 ",
  });
  assert.equal(lines[0], "Lucknow, Uttar Pradesh, India");
  assert.match(lines[4], /^Friday, 13\/11\/2026 03:04 PM GMT [+-]\d\d:\d\d$/);
  assert.equal(lines[5], "Accuracy ±8 m");
  assert.equal(lines[6], "Site 12");
});

test("EXIF goes in and the date reads back", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00, 0xff, 0xd9]);
  const takenAt = new Date(2026, 10, 13, 21, 2, 45);
  const out = addExif(jpeg, { lat: 12.97, lng: 77.59, takenAt });
  assert.equal(readExifDate(out).getTime(), takenAt.getTime());
  assert.deepEqual([...out.slice(-5)], [0xff, 0xdb, 0x00, 0xff, 0xd9]); // the picture itself is untouched
  assert.equal(readExifDate(jpeg), null);
});

test("leaves other files alone", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
  assert.equal(addExif(png, { lat: 1, lng: 1, takenAt: new Date() }), png);
});
