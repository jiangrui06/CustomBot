# Real Trae process-crash recovery acceptance

2026-12-04, approximately 13:52–13:56 Asia/Shanghai. CustomBot development build 0.1.6, Windows Trae CN 3.4.28, Node 24.20.0. No package, installed-app update or product-source change.

Tasks originated in native CustomBot Electron group chat and ran in real Trae, without manually pasting tasks or carrying replies. A fresh CustomBot profile used `D:\CustomBot\.local\trae-group-acceptance\project`; only uniquely prefixed test files were created. No Trae processes or unresolved locks existed initially.

A real Node command exclusively created a started file, then waited 120 seconds before creating a done file. After confirming the child PID and unique project window, the test forcibly terminated Trae PID **25248** and its process tree. This is abrupt-termination fault injection against real software, not fabricated lock state. It is not an observed spontaneous Trae crash or a power-loss test.

The original task `3c1da295-c032-4c5d-8769-7dd50bf81eaa` remained uncertain; group chat recorded failure, not success. Its child stopped and the done file was absent. Recovery inspection confirmed `desktop-exited`. After restarting isolated CustomBot, the same task remained available. Explicit confirmation in native settings released the lock and archived the receipt; no lock file was manually altered.

Two subsequent native group requests returned automatically with verified JSON artifacts. Their distinct task IDs were `8c6747ef-6328-410a-8baa-9bdee40cf7e6` and `39cf39b6-6757-4590-a1a4-d15b90926fa3`. Both reused new Trae PID **19992** and target **E27CBCE423B90D1EA33AFCAE188DAE60**. Files, markers and reply IDs matched each round. The interrupted command was not replayed, its done file remained absent and project leases were empty.

Preflight: **16 automated tests passed**. Independent post-recovery project checks: **21 pass / 0 fail**, run by the acceptance harness, not claimed as Trae execution. Evidence: `.local/trae-real-crash-20261204/`, including `report.json`, file hashes in `artifact-verification.json`, `project-tests.log` and native dispatch/recovery/final screenshots.

The first harness matched one specific localized error; the real error was `Target page, context or browser has been closed`, causing a harness timeout. `first-attempt.json` and the initial log are retained. The corrected harness resumed the same pending task without replaying the interrupted command. Error wording could still be improved; this harness mismatch is not counted as product recovery failure.

Final completed, appsAndServersClosed and ownedTraeClosed flags are true. Owned Trae, Electron and test services were closed; no remaining Trae processes, listeners on 9067/9068 or active.json were observed. Evidence and isolated artifacts remain. Coverage is limited to this installed version's abrupt process-tree termination, recovery after restart and two subsequent calls—not all crash causes, power loss, multi-vendor concurrency or long-term stability.

Follow-up: abnormal exit during execution and two post-restart calls were tested after the readiness fix. See [crash and latency acceptance](trae-live-crash-restart-20261204.en.md).
