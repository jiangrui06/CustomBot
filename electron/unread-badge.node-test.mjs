import assert from "node:assert/strict";
import test from "node:test";
import { createUnreadBadge } from "./taskbar.mjs";
import { inflateSync } from "node:zlib";
import { unreadBadgeIcon } from "./color-dot.mjs";

const fakeImages = () => ({ createEmpty: () => ({ reps: [], addRepresentation(options) { this.reps.push(options); }, isEmpty() { return this.reps.length === 0; } }) });

/** The RGBA of pixel (x, y) in a PNG data URL drawn by colorDotPng (8-bit RGBA, filter byte 0 on every row). */
function pixel(dataURL, x, y) {
  const png = Buffer.from(dataURL.split(",")[1], "base64");
  const size = png.readUInt32BE(16);
  const idat = png.indexOf("IDAT"), length = png.readUInt32BE(idat - 4);
  const rows = inflateSync(png.subarray(idat + 4, idat + 4 + length));
  const at = y * (size * 4 + 1) + 1 + x * 4;
  return { size, rgba: [...rows.subarray(at, at + 4)] };
}

test("the Windows unread overlay is a red dot at 16 px and 32 px, not the app icon", () => {
  const image = unreadBadgeIcon(fakeImages());
  assert.deepEqual(image.reps.map(rep => rep.scaleFactor), [1, 2]);
  for (const [index, size] of [[0, 16], [1, 32]]) {
    const middle = pixel(image.reps[index].dataURL, size / 2, size / 2);
    assert.equal(middle.size, size);
    assert.deepEqual(middle.rgba, [0xD9, 0x4B, 0x52, 255], "the middle is solid red");
    assert.equal(pixel(image.reps[index].dataURL, 0, 0).rgba[3], 0, "the corner is clear, so the taskbar icon shows around the dot");
  }
});

test("an overlay that cannot be drawn is no overlay", () => {
  assert.equal(unreadBadgeIcon({ createEmpty: () => { throw new Error("no"); } }), null);
  assert.equal(unreadBadgeIcon({ createEmpty: () => ({ addRepresentation() {}, isEmpty: () => true }) }), null);
});

test("Windows keeps the red overlay through relabels and clears it at zero (#5885)", () => {
  const calls = [];
  const win = { isDestroyed: () => false, setOverlayIcon: (...args) => calls.push(args) };
  const apply = createUnreadBadge({ platform: "win32", mainWindow: () => win, nativeImage: fakeImages(), t: key => key });
  apply(win, 1);
  assert.deepEqual(pixel(calls[0][0].reps[0].dataURL, 8, 8).rgba, [0xD9, 0x4B, 0x52, 255]);
  assert.equal(calls[0][1], "native.badge.one");
  apply(win, 4);
  apply();
  assert.equal(calls[2][0], calls[0][0]);
  assert.equal(calls[2][1], "native.badge.many");
  apply({ isDestroyed: () => true });
  apply(win, 0);
  assert.deepEqual(calls[3], [null, "native.badge.none"]);
});

test("macOS and Linux keep normalized app badge counts", () => {
  for (const platform of ["darwin", "linux"]) {
    const calls = [];
    const apply = createUnreadBadge({ platform, mainWindow: () => null, app: { setBadgeCount: count => calls.push(count) } });
    apply(null, 1000);
    apply();
    apply(null, -1);
    assert.deepEqual(calls, [999, 999, 0]);
  }
});
