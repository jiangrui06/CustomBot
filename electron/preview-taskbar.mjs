import { win32 as path } from "node:path";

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
