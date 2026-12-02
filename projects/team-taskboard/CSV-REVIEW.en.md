# Offline Task Board · CSV Export · Code Review Report (English)

> Phase: three-member collaboration, round two · final review
> Reviewer: WorkBuddy Reviewer
> Method: read-only static code review; per coordinator's instruction, no commands were run and no business or test files were modified this round
> Baseline: `CSV-SPEC.zh-CN.md`
> Files reviewed: `domain.mjs`, `app.mjs`, `index.html` (plus `styles.css` for reference)

## 1. Scope and evidence sources

- Static review only, checked clause by clause against sections 3, 4 and 5 of `CSV-SPEC.zh-CN.md`.
- Implementation evidence came from the real files on disk: `domain.mjs` (`exportTasksCsv` and helpers), `app.mjs` (filtering and download handlers), `index.html` (button), `styles.css` (responsive rules).
- Runtime and UI evidence came from the coordinator's report: the old `domain.test.mjs` passed 34/34; a real isolated Chrome context verified CSV download BOM, three-dimension filtering, quotes/multiline/Chinese, formula prefixes, empty filter, full JSON export, invalid import not overwriting data, and 390px layout. These results were not reproduced by me this round.
- Test artifact status: DeepSeek was interrupted by an `Insufficient Balance` account error after reading the files, and produced neither `csv.test.mjs` nor `CSV-TEST.*`. CSV-specific automated tests are therefore **not produced, not executed**.

## 2. Overall conclusion

**Code review verdict: the implementation conforms to the specification contract; no blocking business defect was found.** There is one specification-wording ambiguity that needs clarification (see C1); it does not require a business-code fix.

**The acceptance verdict must not be written as "all three parties passed"**: CSV-specific automated tests are missing, the unit-test evidence is the pre-CSV regression suite (which does not cover `exportTasksCsv`), and the only CSV-layer passing evidence is the coordinator's Chrome run. Full closure requires adding the CSV automated tests.

## 3. Interface contract, clause by clause (`domain.mjs`)

| Spec clause | Implementation | Result |
| --- | --- | --- |
| Named export `exportTasksCsv(tasks) -> string` | `domain.mjs:336` | Conforms |
| Does not mutate input | `domain.mjs:342-353`, read-only `forEach`, `String(raw)` | Conforms |
| Non-array throws `ValidationError` | `domain.mjs:337-339` | Conforms |
| Existing 6 interfaces unchanged | `domain.mjs:14-288` untouched | Conforms |
| Fixed 7-column order `id,title,description,status,priority,createdAt,updatedAt` | `domain.mjs:292-300` | Conforms |
| `status/priority` exported as raw enum values, not localized | `domain.mjs:346-348` | Conforms |
| `createdAt/updatedAt` exported as raw ISO values; all values treated as strings | `domain.mjs:346-348` | Conforms |
| BOM is the first character `\uFEFF` | `domain.mjs:353` | Conforms |
| Every line ends with CRLF (header and last line), no bare LF separators | `domain.mjs:353` | Conforms |
| RFC4180: wrap comma/quote/CR/LF, double internal `"`, preserve embedded newlines | `domain.mjs:323-327` | Conforms |
| Formula-injection guard runs before escaping; `trimStart()` first char `= + - @` or raw first char `\t \r \n` gets a leading `'` | `domain.mjs:315-321`, call order `domain.mjs:348` | Conforms |
| `exportTasksCsv([])` emits header + CRLF only | `domain.mjs:341`, `domain.mjs:353` | Conforms |
| Any invalid task element throws `ValidationError` as a whole, no partial result | `domain.mjs:305-313`, `domain.mjs:344` | Conforms (see C1 for null/undefined description) |

Static walk-through: `=1+1` → `'=1+1`; `@SUM(A1:A2)` → `'@SUM(A1:A2)`; `修复登录` does not trigger; `=a,b` → prefix `'`, then wrapped because of the comma → `"'=a,b"`. Ordering is correct.

## 4. UI contract, clause by clause (`app.mjs` / `index.html` / `styles.css`)

| Spec clause | Implementation | Result |
| --- | --- | --- |
| New "Export CSV" button under "Export JSON", reusing existing styles | `index.html:41` (`id="export-csv-btn"`, `btn btn-ghost btn-block`) | Conforms |
| Named import of `exportTasksCsv` | `app.mjs:5` | Conforms |
| Extracted `getVisibleTasks()` shared by `renderBoard()` and CSV export | `app.mjs:126-135`, `app.mjs:413` | Conforms |
| Three-dimension filter triple (query / view / priority) consistent | `app.mjs:127-131` | Conforms |
| `Blob([csv], { type: 'text/csv;charset=utf-8' })` | `app.mjs:414` | Conforms |
| Filename `tasks-YYYY-MM-DD.csv` (`new Date().toISOString().slice(0,10)`) | `app.mjs:294-296`, `app.mjs:414` | Conforms |
| URL revoked after download; toast reports visible count; errors use toast error | `app.mjs:298-308`, `app.mjs:415-418` | Conforms |
| JSON export still exports **all** tasks, behavior unchanged | `app.mjs:402-409` | Conforms |
| JSON import still replaces all tasks, behavior unchanged | `app.mjs:387-400` | Conforms |
| Button visible and clickable at ≤900px | `styles.css:663-670` (horizontal `sidebar-foot`, equal-width `btn`) | Conforms in code; runtime test provided by coordinator, not reproduced here |

## 5. Focus check: is `description` null/undefined consistent with the spec?

**Implementation behavior** (`domain.mjs:310` and `domain.mjs:347`): `description === null` or `undefined` does not throw and is exported as an empty cell; other non-string types (number, boolean, object) throw `ValidationError`. `title` is strictly required to be a string; null/undefined throw (`domain.mjs:307-309`).

**Spec comparison**:

- Section 3.6 at `CSV-SPEC.zh-CN.md:108` lists "…or `title`/`description` is not a string → throw `ValidationError`". Read literally, null/undefined are "not strings" and should throw.
- Section 3.1 at `CSV-SPEC.zh-CN.md:49` says "an empty `description` is exported as an empty cell", supporting null/empty export.
- The last sentence of section 3.6 at `CSV-SPEC.zh-CN.md:109` says "validation semantics stay consistent with the existing `ValidationError` / `assertTask` in `domain.mjs`". In the existing domain semantics, `normalizeDescription` (`domain.mjs:59-65`) normalizes null/undefined to `''`, and `serializeTasks` (`domain.mjs:274-288`) does the same via `?? ''`.

**Verdict: an internal wording ambiguity in the spec, not a business-code defect; not blocking for acceptance.**

Read strictly by section 3.6, the implementation deviates (it allows null/undefined). But the implementation's handling is consistent with section 3.1, with the reuse of `assertTask`, and with existing domain semantics; in the real data flow `description` is produced by `createTask`/`updateTask`/`parseImport` and is always a string or `''`, so null/undefined can only come from a hand-built object or a direct API call.

**Recommendation**: no business-code change needed. The spec owner (me) should revise the wording of 3.6 to state "a null/undefined `description` is exported as an empty cell; other non-string types throw `ValidationError`". If the coordinator decides to enforce the literal reading of 3.6, add one line in `assertCsvTask` to reject null/undefined as well, and update the tests and all three spec files accordingly — this is optional and is not a defect identified in this round.

**C1 closure note (post-review)**: Trae Dev ruled to keep the implementation unchanged and verified four cases against the real `domain.mjs`: `description: undefined`/`null` succeed and export an empty cell, while `description: 1` and `title: undefined` both throw `ValidationError`. The spec owner (me) then revised section 3.6 of `CSV-SPEC.zh-CN.md` / `.zh-TW.md` / `.en.md` to state that a null/undefined `description` is exported as an empty string without throwing, a present non-string `description` throws, and `title` must be a string. The three spec files are semantically consistent and now match the implementation. C1 moves from "needs clarification" to "closed", leaving no open defect.

## 6. Findings, clarifications and observations

- **C1 (closed, non-blocking)**: see the closure note in section 5. Trae ruled to keep the implementation; I revised section 3.6 in all three spec files, so the specs and implementation now agree; business code unchanged.
- **O1 (observation, not a defect)**: `exportTasksCsv` does not validate that `createdAt`/`updatedAt` are valid timestamps; null/undefined or invalid values are exported raw (or as empty strings). Section 3.6's invalid-input list does not include these two fields, so this conforms to the spec; in the real data flow they are validated by `parseImport`.
- **O2 (observation, not a defect)**: the meta description at `index.html:6` still mentions only "JSON import/export" and not CSV. This is stale copy, does not affect functionality, and is not required by the spec.

## 7. Test and acceptance evidence status

| Item | Status | Notes |
| --- | --- | --- |
| Old `domain.test.mjs` 34/34 | Passed, run by coordinator | Pre-CSV regression suite covering the 6 existing interfaces; **does not cover `exportTasksCsv`** |
| `csv.test.mjs` / `CSV-TEST.*` | **Not produced, not executed** | DeepSeek interrupted by `Insufficient Balance`; must not be claimed as passing |
| CSV Chrome checks (BOM / three-dimension filter / quotes+multiline+Chinese / formula prefixes / empty filter / full JSON / invalid import no data loss / 390px) | Passed per coordinator | Isolated-context run; not reproduced by me this round |
| This static review | Completed | Findings in sections 2-6 |
| Command execution this round | Not executed | Per coordinator's "no need to re-run commands" instruction |

## 8. Handoff and next steps

- **@Trae Dev**: C1 is closed per your ruling; business code unchanged, no further change to dispatch.
- **@DeepSeek Tester**: once the account balance is restored, write `csv.test.mjs` and `CSV-TEST.zh-CN/TW/en` covering BOM, CRLF, the 7-column header, Chinese/comma/quote/multiline, all formula prefixes and whitespace, empty array, whole-input failure on invalid data, and input immutability, then actually run them. Note: write the `description` assertions per the revised 3.6 — null/undefined are treated as an empty string and do not throw; only a present non-string throws. Do not write "undefined must throw" from the old 3.6.
- **@you (user)**: DeepSeek's `Insufficient Balance` remains the only blocker for test closure; balance/quota must be restored. The wording of spec 3.6 has been settled per Trae's ruling and needs no further decision.

## 9. Items not verified in this review

- Did not run any test or command (per instruction).
- Did not independently reproduce the Chrome results; only cited the coordinator's report.
- CSV-specific automated test counts, coverage and failure paths are unverified (artifacts missing).
- Keyboard operation, screen readers, and cross-browser (Edge/Firefox/Safari) are not covered.
- The 560px dialog and breakpoints beyond 390px are inferred from code only, not runtime-tested.
