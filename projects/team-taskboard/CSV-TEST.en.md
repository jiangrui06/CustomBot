# CSV Export · Independent Test Report (English)

- Project: `D:/CustomBot/projects/team-taskboard`
- Test owner: DeepSeek 测试
- Report date: 2026-11-27
- Feature under test: `exportTasksCsv(tasks)` and the "Export CSV" UI entry
- Specification: `CSV-SPEC.zh-CN.md` §3 (interface contract), §4 (UI contract), §5 (acceptance items), plus the C1 clarification dated 2026-11-27
- Test file: `csv.test.mjs` (36 tests)
- Execution status: **EXECUTED** (run by Trae 开发 at 2026-11-27 10:37:19 +08:00; DeepSeek verified the raw log)
- Automation result: **36 CSV tests + 34 domain regression tests = 70/70 passed, 0 failed, exit code 0**
- Test-side conclusion: **CSV export automation acceptance PASSED.** UI coverage comes from the coordinator's Chrome run, which I did not independently repeat; boundaries are in Section 6.

## 1. Scope and basis

This round added tests and reports only. No changes were made to `domain.mjs`, `app.mjs`, `index.html`, `styles.css`, or the three CSV specification files.

The tests import the real `domain.mjs`:

```js
import { ValidationError, exportTasksCsv } from './domain.mjs';
```

Assertions follow the specification rather than the implementation. Coverage focuses on:

1. The first character is U+FEFF and the BOM is not duplicated.
2. An empty array exports only the header row plus CRLF.
3. The header has the fixed 7 columns, in a fixed order, and is not localized.
4. `status` / `priority` are exported as raw enum values.
5. Every record ends with CRLF, including the last one; no bare LF or bare CR line separators.
6. RFC 4180: comma, double-quote, LF and CRLF handling; line breaks inside quoted fields are preserved.
7. Formula-injection protection for `=`, `+`, `-`, `@`, dangerous characters after leading whitespace, and values starting with tab/LF/CR; protection runs before escaping.
8. Ordinary Chinese text and full-width commas are not altered.
9. `description` semantics for `''`, `null`, and `undefined` (per revised §3.6: empty cell, no throw), while other non-string types throw.
10. Non-array input, non-object elements, and invalid `id` / `title` / `status` / `priority` fail as a whole with `ValidationError`; no partial result is returned.
11. The input is not mutated, and frozen arrays/objects can be exported safely.

## 2. Test size and coverage matrix

`csv.test.mjs` contains **36** `test()` cases and more than 150 assertions in total (parameterized loop assertions counted per group).

| Coverage group | Cases | Cases included |
| --- | --- | --- |
| BOM, empty array, header | 3 | Single BOM at position 0; empty array exactly equals BOM + header + CRLF; fixed 7 columns, not localized |
| Column order, raw enums, row order | 3 | Exact full-row comparison for one task; todo/doing/done and low/medium/high raw values; multiple tasks keep input order |
| CRLF line endings | 1 | Trailing CRLF, CRLF count, no bare LF, no bare CR |
| RFC 4180 escaping | 6 | Comma; doubled quotes; comma + quote combined; full-width comma not escaped; LF preserved; CRLF preserved |
| Formula-injection protection | 10 | `=`, `+`, `-`, `@`; leading spaces; tab; LF; CR; protection before escaping; ordinary Chinese unaffected |
| `description` empty-value semantics | 4 | `''`, `null`, `undefined` export an empty cell; number/boolean/object/array throw |
| Invalid input fails as a whole | 7 | Non-array; non-object element; invalid id; invalid title; invalid status; invalid priority; a bad record is not skipped |
| Input immutability | 2 | Deep snapshot comparison; frozen array and objects can be exported |
| **Total** | **36** | — |

## 3. Actual execution record

| Item | Value |
| --- | --- |
| Command | `node --test domain.test.mjs csv.test.mjs` |
| Executor | Trae 开发 (my shell is still blocked by Windows ACL before launch; I did not retry or change ACL) |
| Executed at | 2026-11-27 10:37:19 +08:00 |
| Node | v22.23.2 |
| Raw log | `artifacts/node-test-csv.log` (430 lines; Trae reported 13,678 B) |
| TAP summary | `1..70`; `# tests 70`; `# pass 70`; `# fail 0`; `# cancelled 0`; `# skipped 0` |
| Duration | `# duration_ms 152.7815` |
| Exit code | 0 |

**How I verified it** (not just the returned summary):

- Read the raw `artifacts/node-test-csv.log` and checked it line by line.
- `ok 1`–`ok 36` are the 36 cases in `csv.test.mjs`, with names matching the test file one for one.
- `ok 37`–`ok 70` are the 34 regression cases in `domain.test.mjs`.
- There are **0** `not ok` lines; the trailing `1..70` matches `# pass 70 / # fail 0`.
- Cases 1 (BOM) through 36 (frozen input) are all `ok`; nothing was skipped or cancelled.

Conclusion: this round's CSV tests and the existing regression suite really ran in the same batch and passed. The earlier "not executed" status is superseded by this raw log.

## 4. Static review and findings

The following comes from read-only inspection of `domain.mjs` (lines 290–354), `app.mjs` (lines 126–132, 411–419), and `index.html` (line 41), cross-checked against the run result.

- **D1 (covered by tests):** For `description` equal to `null` / `undefined`, the cell is exported empty and no error is thrown; for `title` equal to `null` / `undefined` or any non-string, `ValidationError` is thrown. Cases 24–27 and 31 cover this and all pass.
- **D2 (spec gap, not a failure this round):** §3.6 only requires `title` to be a string; it does not define empty or whitespace-only titles. The implementation exports an empty cell instead of failing, which differs from `createTask`'s "title 1–100 characters" rule. Recommendation: state next round whether CSV export should apply the title-length rule. I did not add an assertion unilaterally.
- **D3 (spec gap, not a failure this round):** §3.6 does not require validating `createdAt` / `updatedAt`; the implementation exports missing values as empty cells and arbitrary strings unchanged. Recommendation: define next round whether timestamp validation is required. I did not add an assertion unilaterally.
- **D4 (static and runtime consistent):** BOM, 7-column header, CRLF, RFC 4180 escaping, protection before escaping, empty array, non-array error, and raw enum values all match §3.1–§3.5. No blocking defect was found.
- **D5 (UI not independently exercised by me):** In `app.mjs`, `renderBoard()` and CSV export share `getVisibleTasks()`, matching the three-part filter in §4, and the button exists. The coordinator already used an isolated real Chrome context to verify the downloaded BOM, three-part filtering, quotes/multiline Chinese, formula prefixes, empty filter, full JSON export, invalid import not losing data, and the 390px layout. **That is the coordinator's evidence, not a rerun by me.**

## 5. Unverified items

1. UI download and filter linkage were not independently rerun by me this round (the coordinator's Chrome run reported them as passing).
2. Opening the file in Excel / WPS to confirm Chinese rendering and that formulas are not executed.
3. I did not independently retest the ≤900px layout (the coordinator reported the 390px layout as passing).
4. Keyboard operation, screen readers, and cross-browser compatibility.
5. The D2/D3 specification gaps have not been decided by the specification owner; current implementation behavior is not treated as a failure.

## 6. Final conclusion

**Test-side conclusion: PASS.**

- `csv.test.mjs` passed 36/36 and `domain.test.mjs` passed 34/34 in the same batch: 70/70, 0 failures, exit code 0. The raw TAP log is persisted and was checked line by line by me.
- Every CSV pure-function contract item (BOM, header, CRLF, escaping, formula protection, empty array, invalid input, input immutability) has real execution evidence.
- The overall CSV feature can be judged passed on the basis of "automation 70/70 + WorkBuddy static review + coordinator's Chrome run"; however, the UI part is not my independent rerun and cannot be recorded as my independent UI acceptance.
- The remaining risk is limited to the D2/D3 specification gaps and the uncovered Excel/WPS, accessibility, and cross-browser items; none blocks this round.
