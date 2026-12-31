// Windows release checks. Keep historical release verification independent
// of the artwork in today's checkout.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { parse } from "yaml";

const webFiles = ["app-icon.svg", "app-icon-192.png", "app-icon-512.png", "apple-touch-icon.png", "manifest.webmanifest"];

export function checkWebIcons(ui) {
  for (const file of webFiles) {
    if (!readFileSync(join(ui, file)).equals(readFileSync(join("public", file)))) {
      throw new Error("Stale UI asset: " + join(ui, file));
    }
  }
}

export function checkWindowsIcons() {
  const config = parse(readFileSync("electron-builder.yml", "utf8"));
  const ico = "build/custombot.ico";
  if (config.win.icon !== ico || config.nsis.uninstallerIcon !== ico ||
      config.nsis.include !== "build/windows-wizard.nsh" || config.nsis.shortcutName !== config.productName) {
    throw new Error("Windows shortcut and app icon configuration out of sync");
  }

  const { Resvg } = createRequire(import.meta.url)("@resvg/resvg-js");
  const svg = readFileSync("public/app-icon.svg");
  const render = size => new Resvg(svg, { fitTo: { mode: "width", value: size }, font: { loadSystemFonts: false } }).render().asPng();
  for (const [size, paths] of [
    [180, ["public/apple-touch-icon.png"]],
    [192, ["public/app-icon-192.png"]],
    [512, ["public/app-icon-512.png"]],
    [1024, ["electron/resources/custombot.png", "electron/resources/app-icon.png", "build/icon-1024.png"]],
  ]) {
    const expected = render(size);
    for (const path of paths) {
      if (!readFileSync(path).equals(expected)) throw new Error("Stale icon: " + path);
    }
  }
  const bytes = readFileSync(ico);
  const sizes = new Set([16, 20, 24, 32, 48, 64, 128, 256]);
  if (!bytes.equals(readFileSync("build/icon.ico")) || bytes.readUInt16LE(0) !== 0 ||
      bytes.readUInt16LE(2) !== 1 || bytes.readUInt16LE(4) !== sizes.size) {
    throw new Error("Windows ICO files differ or the directory is invalid");
  }
  for (let i = 0; i < bytes.readUInt16LE(4); i++) {
    const entry = 6 + i * 16;
    const size = bytes[entry] || 256;
    const offset = bytes.readUInt32LE(entry + 12);
    const length = bytes.readUInt32LE(entry + 8);
    if (!sizes.delete(size) || bytes[entry] !== bytes[entry + 1] || offset + length > bytes.length ||
        !bytes.subarray(offset, offset + length).equals(render(size))) {
      throw new Error("Stale or invalid Windows icon at " + size + "px");
    }
  }
}

// Ask Windows to extract the default icon. Neither binary is launched.
export function checkEmbeddedIcons(app, setup) {
  const command = String.raw`
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Drawing
    function Read-AppIcon($path) {
      $icon = [Drawing.Icon]::ExtractAssociatedIcon($path)
      if (!$icon) { throw "Missing icon: $path" }
      $bitmap = $icon.ToBitmap()
      $stream = [IO.MemoryStream]::new()
      try {
        $bitmap.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
        [Convert]::ToBase64String($stream.ToArray())
      } finally { $stream.Dispose(); $bitmap.Dispose(); $icon.Dispose() }
    }
    $expected = Read-AppIcon $env:ICON_SOURCE
    foreach ($path in $env:ICON_APP, $env:ICON_SETUP) {
      if ((Read-AppIcon $path) -cne $expected) { throw "Unexpected embedded icon: $path" }
    }`;
  execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", command], {
    windowsHide: true, stdio: "inherit",
    env: { ...process.env, ICON_SOURCE: resolve("build/custombot.ico"), ICON_APP: resolve(app), ICON_SETUP: resolve(setup) },
  });
}
