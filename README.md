# gps-photo-stamp

Puts the place, coordinates, date and time on a photo, like the GPS camera apps do. It also saves the location inside the JPEG, so Google Photos and other apps can read it.

![A sample photo with the stamp](example.jpg)

No dependencies, no server. The photo stays in the browser.

```js
import { addExif, drawGeotag, stampLines } from "./index.js";

const fix = { lat: 26.8467, lng: 80.9462, accuracy: 8 }; // from navigator.geolocation
const takenAt = new Date();

// 1. draw the text on a canvas that already has your photo
const lines = stampLines({
  fix,
  takenAt,
  place: { title: "Lucknow, Uttar Pradesh, India", address: "Gomti Nagar, Lucknow 226010" }, // or null
  note: "Site visit 12",
});
drawGeotag(canvas, lines);

// 2. write the GPS into the file too
const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.92));
const jpeg = addExif(new Uint8Array(await blob.arrayBuffer()), { ...fix, takenAt });
```

`demo.html` is a small working page. Run `npx serve` in this folder and open it.

## What's inside

| Function | What it does |
|---|---|
| `stampLines` | makes the lines of text (place, Plus Code, lat/long, date, accuracy) |
| `drawGeotag` | draws them on a canvas. Can also take your logo and a QR code image |
| `addExif` | writes GPS and date into a JPEG. Works in Node too |
| `readExifDate` | reads when a photo was taken |
| `plusCode` | makes a Google Plus Code from lat/long, offline |

## Things to know

- It doesn't look up the address. Use any geocoding service you like and pass the result as `place`.
- `addExif` writes a new EXIF block. It's made for photos coming out of a canvas, which have none. If the file already has EXIF, you'll end up with two, so don't use it for that.
- The browser asks the user before giving the location, and it only works on https (or localhost).
- A stamp like this is not proof of where a photo was taken. Phone location can be changed.

## Where it's used

This is the code behind [GPS Map Camera](https://toolbench.in/tools/gps-map-camera) on Toolbench, which runs on a phone without an app.

## Tests

```
npm test
```

MIT license.
