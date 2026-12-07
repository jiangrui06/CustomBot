# Trae crash recovery and multi-vendor concurrency acceptance — 2026-12-03

[简体中文](crash-concurrency-20261203.zh-CN.md) / [繁體中文](crash-concurrency-20261203.zh-TW.md)

Tested existing D:\CustomBot source/development desktop 0.1.5, baseline 74bcbf9976815d24aa678d556ab9cbcbf30c8dfa. No product-code edits, branch, commit, distribution package or installed-app update. Profiles and shared lease database were isolated; artifacts stayed in the approved `.local/trae-group-acceptance/project` with unique names/subdirectories.

## Automation

`automated.log`: 21 tests in 7 files passed, covering Trae state/recovery, persistent leases, parent/child folder protection and recovery components, before real fault injection.

## Native Trae process termination

No Trae process existed beforehand. A native CustomBot group dispatched a real command that exclusively created a started file, waited 120 seconds, then would create a completion file. After observing the started file and actual child process, the sole Trae window was verified as the test project before forcibly terminating its process tree. This injects abnormal termination; it does not reproduce a spontaneous Trae crash defect.

- Trae PID 23812 and the command child exited. The started side effect remained; the completion artifact was absent.
- CustomBot recorded the actual failed activity, retained the original uncertain task and diagnosed desktop-exited. No automatic unlock or replay occurred.
- Codex submitted through another native CustomBot instance waited on the same project. Only explicit native recovery with a saved receipt allowed it to proceed, create the correct file and reply automatically.
- Two subsequent native group Trae rounds reused PID 13224 and the same window Target ID, with distinct task IDs and matching exclusive artifacts. Results returned automatically. The interrupted original was never replayed and its completion file remained absent.
- The first harness incorrectly required a failed terminal text message, whereas the product recorded a failed activity. After that harness timeout, the assertion was corrected and the same isolated profiles reopened to inspect/recover the original task, without reinjection or redispatch. This harness mismatch is not a product defect. `crash/first-attempt.json` preserves it.

Evidence: `.local/crash-concurrency-20261203/crash/report.json`; harness `.local/crash-real-trae.mjs`, with this run resumed through `.local/crash-resume-trae.mjs`.

## Limits

No whole-machine power cut, OS crash, network disconnection, varied enterprise policies, multi-day run or exhaustive vendor matrix was tested. Killing a native process does not universally guarantee all external children have exited; this run independently checked the actual command PID. Recovery still requires reviewing original execution and side effects rather than blind retries.

## Three-vendor real concurrency and repeat execution

Trae, Codex and WorkBuddy ran independent project tasks through group chats in three native CustomBot instances sharing an isolated lease database. Each barrier script exclusively created a started file and waited. The harness verified three live command processes, three project leases and no completion files before releasing the barrier. Each model then ran actual Node tests and saved logs in its own directory.

- First round: real commands were simultaneously alive, artifacts matched the current marker, each Node test passed (1 pass, 0 failures), and terminal replies returned automatically. A new Trae workspace required its first trust confirmation; only this self-created test workspace was trusted. No task pasting, reply transport or native execution-approval changes occurred.
- Second round: reused the same isolated profiles, groups and projects with a new marker, scripts and filenames. Eleven process checks spanned **10,086 ms**, with all three commands alive and no completion files throughout. After release, new artifacts matched the new marker; each actual test again passed (1 pass, 0 failures), with automatic group replies. Earlier results were not counted for the new round.
- Six actual project test executions passed across both rounds. Shared leases were empty after normal completion. Evidence: `parallel/report.json`, `parallel-warm/report.json`; harnesses `.local/parallel-real-vendors.mjs`, `.local/parallel-warm-vendors.mjs`.

This establishes independent-project concurrency and repeat execution for these three providers on this host, not every vendor/model or sustained high-load operation. Same-directory exclusion and post-crash waiting were tested separately above; independent-directory concurrency does not establish same-file exclusion.

## Cleanup and delivery

Evidence root: `.local/crash-concurrency-20261203`. Test CustomBot apps and servers were closed; registered server descendants did not remain (`remaining-owned-processes.json` is `[]`). After verifying no active.json, running native task or draft, both test Trae project windows were closed (`cleanup.json`). Reports, isolated profiles, reproducible scripts and actual artifacts were retained; temporary inspection probes were removed. All three document languages were updated. No distribution package was produced.
