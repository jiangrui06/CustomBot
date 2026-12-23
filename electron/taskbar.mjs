import { win32 as path } from "node:path";
import { unreadBadgeIcon } from "./color-dot.mjs";
import windowState from "./window-state.cjs";

export function createUnreadBadge({ app, nativeImage, t, mainWindow, platform = process.platform }) {
  let count = 0;
  let overlay;
  return function applyUnreadBadge(win = mainWindow(), value = count) {
    // Reapply the last count after a window or language change.
    count = windowState.normalizeUnreadCount(value);
    if (platform === "win32") {
      if (!win || win.isDestroyed()) return;
      if (overlay === undefined) overlay = unreadBadgeIcon(nativeImage);
      win.setOverlayIcon(
        count > 0 ? overlay : null,
        count > 0 ? t(count === 1 ? "native.badge.one" : "native.badge.many", { count }) : t("native.badge.none"),
      );
    } else if (platform === "darwin" || platform === "linux") {
      app.setBadgeCount(count);
    }
  };
}

// Quote individual Windows paths, including trailing backslashes on a drive root.
function quotePath(value) {
  if (/["\0\r\n]/.test(value)) throw new Error("Invalid Windows preview path");
  return `"${value.replace(/\\+$/, end => end + end)}"`;
}

// A window-level ID lets Explorer distinguish development windows from both
// stock Electron and the installed app without changing the toast identity.
export function installPreviewTaskbar(app, platform, executable) {
  if (platform !== "win32" || app.isPackaged) return;
  const project = app.getAppPath();
  // Never replay arbitrary CLI options, debug ports, deep links or launch tokens.
  const command = [quotePath(executable), quotePath(project)];
  if (app.commandLine.hasSwitch("user-data-dir")) {
    command.push("--user-data-dir=" + quotePath(app.getPath("userData")));
  }
  const details = {
    appId: "com.custombot.preview",
    appIconPath: path.join(project, "build", "custombot.ico"),
    appIconIndex: 0,
    relaunchDisplayName: "CustomBot",
    relaunchCommand: command.join(" "),
  };
  app.on("browser-window-created", (_event, window) => {
    window.setAppDetails(details);
  });
}
