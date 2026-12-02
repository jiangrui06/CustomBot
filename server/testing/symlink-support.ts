import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Windows developer mode and elevated test accounts can create real symbolic links. */
export function supportsTestSymlinks(): boolean {
  if (process.platform !== "win32") return true;
  const dir = mkdtempSync(join(tmpdir(), "custombot-link-check-"));
  try {
    symlinkSync(join(dir, "target"), join(dir, "link"), "file");
    return true;
  } catch (error) {
    if (["EPERM", "EACCES", "ENOTSUP"].includes((error as NodeJS.ErrnoException).code ?? "")) return false;
    throw error;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
