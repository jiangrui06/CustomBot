# Development preview launch fix

2026-11-26: the backend on 8897 returned HTTP 200 and Electron was running, but the Windows close handler had hidden its window in the tray. The old launcher rejected the occupied port before it could reveal the existing window.

Reuse is now limited to matching process paths, arguments, shared parent ownership and health-response PID. Electron’s existing second-instance handler reveals the window. Unknown port owners remain rejected; no processes are terminated.

Verification: PowerShell syntax passed; running the repaired launcher restored the visible main window of Electron PID 37780 (handle 11669176), without another backend. The old main process still uses the MausBot title; loading the new title requires a normal application quit and restart. No installer was generated.
