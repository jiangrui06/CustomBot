import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** Install a Node test double that execFile can launch directly, including from a service without PATH. */
export function writeNodeCliFixture(executable: string, source: string): void {
  if (process.platform !== "win32") {
    writeFileSync(executable, "#!/usr/bin/env node\n" + source, { mode: 0o755 });
    return;
  }
  // Windows CreateProcess needs a real executable. Keep the launcher and its script inside the fixture home.
  const script = executable + ".mjs";
  writeFileSync(script, source);
  const runner = executable + ".cs";
  const literal = (path: string) => '@"' + path.replaceAll('"', '""') + '"';
  writeFileSync(runner, `using System;
using System.Diagnostics;
public class Fixture {
  public static int Main() {
    string line = Environment.CommandLine.TrimStart();
    int end = line[0] == '"' ? line.IndexOf('"', 1) + 1 : line.IndexOf(' ');
    string rest = end < 0 ? "" : line.Substring(end);
    var start = new ProcessStartInfo(${literal(process.execPath)}, (char)34 + ${literal(script)} + (char)34 + rest);
    start.UseShellExecute = false;
    using (var child = Process.Start(start)) { child.WaitForExit(); return child.ExitCode; }
  }
}`);
  const compiler = join(process.env.SystemRoot!, "Microsoft.NET", "Framework", "v4.0.30319", "csc.exe");
  execFileSync(compiler, ["/nologo", "/target:exe", "/out:" + executable, runner], { cwd: dirname(executable), windowsHide: true });
}
