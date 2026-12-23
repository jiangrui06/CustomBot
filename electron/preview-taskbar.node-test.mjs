import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { installPreviewTaskbar } from "./preview-taskbar.mjs";

function preview(isolated) {
  const app = Object.assign(new EventEmitter(), {
    isPackaged: false,
    getAppPath: () => "D:\\开发 目录\\CustomBot",
    commandLine: { hasSwitch: key => isolated && key === "user-data-dir" },
    getPath: key => {
      assert.equal(key, "userData");
      return "D:\\测试 数据\\preview";
    },
  });
  installPreviewTaskbar(app, "win32", "D:\\dev tools\\electron.exe");
  const windows = [];
  for (let i = 0; i < 2; i++) {
    app.emit("browser-window-created", {}, { setAppDetails: details => windows.push(details) });
  }
  return windows;
}

test("preview windows share the CustomBot icon and name and preserve the isolated profile", () => {
  const details = {
    appId: "com.custombot.preview",
    appIconPath: "D:\\开发 目录\\CustomBot\\build\\custombot.ico",
    appIconIndex: 0,
    relaunchDisplayName: "CustomBot",
    relaunchCommand: '"D:\\dev tools\\electron.exe" "D:\\开发 目录\\CustomBot" --user-data-dir="D:\\测试 数据\\preview"',
  };
  assert.deepEqual(preview(true), [details, details]);
  const ico = readFileSync(new URL("../build/custombot.ico", import.meta.url));
  assert.equal(ico.readUInt16LE(2), 1);
  assert.ok(ico.readUInt16LE(4) > 0);
});

test("ordinary previews need only the executable and project to relaunch", () => {
  assert.equal(preview(false)[0].relaunchCommand, '"D:\\dev tools\\electron.exe" "D:\\开发 目录\\CustomBot"');
});

test("installed apps and non-Windows previews keep their existing identities", () => {
  for (const platform of ["win32", "darwin", "linux"]) {
    for (const isPackaged of [true, false]) {
      if (platform === "win32" && !isPackaged) continue;
      const app = Object.assign(new EventEmitter(), { isPackaged });
      installPreviewTaskbar(app, platform);
      assert.equal(app.listenerCount("browser-window-created"), 0);
    }
  }
});
