# Local Qwen thinking time and truncated responses

[简体中文](./local-qwen-thinking.zh-CN.md) · [繁體中文](./local-qwen-thinking.zh-TW.md)

2026-12-27 on Windows. CustomBot 0.1.6 development build, base `75182d8` plus working tree changes. Native Electron 43.7.9, Ollama's bundled llama.cpp server `b1-22089e2be`, local Qwen3-VL 2B Thinking Q4_K_M, four CPU threads, one slot, 8192 context. The data directory, project, credential copy and temporary server keys were isolated.

## Why the reply appeared stalled

After switching back, the local server sent HTTP 200 in 11 ms. Reasoning started at 10.35 s and was still arriving without answer text at 291 s. The test ended at 295 s. Incoming data kept the idle timer alive. At 116 s, a memory capture for the same assistant requested the same slot. It could not explain the initial wait. Another foreground request appeared only after cleanup broke the connection. The earlier run at about 206 s had no recorded finish reason, so its exact trigger remains unknown.

## Original scope

- Single-slot handling requires a generic OpenAI-compatible loopback connection, dynamic discovery of `owned_by=llamacpp` and one slot confirmed by `/props`. The first default send waits up to one second for discovery. Prefer the runtime window, falling back to `meta.n_ctx` if needed. Never infer the active window from the training limit.
- Keep the first-message title when automatic titling would compete for the same model on the same connection. Manual regeneration remains available. Request `parallel_tool_calls=false` with tools. If the server still returns several calls, only the first can enter approval and execution. Replay only that call and its result. Drop speculative arguments and the associated draft. The model must request the next step separately after seeing the result. Other servers retain batching.
- A thinking budget additionally requires a template with both markers, no reported custom budget, default effort and a streamed text request or text tool result. Allow 256 tokens per tool round. Without tools, use 512 when the current input or an earlier user message reaches 4096 UTF-16 units. Otherwise allow 256 for direct input before adding time, recalled information and delivery notes up to 96 units and 1024 for longer text. For tool rounds, long inputs and their follow-ups, and the 1024 tier, `reasoning_budget_message` asks llama.cpp to signal the transition to the next action or requested answer when the budget runs out. Length cannot predict difficulty. Thinking stays enabled with no new total answer limit.
- For budgeted replies starting with separate reasoning, stream thinking progress and collect the answer before stripping a stray standalone `</think>` line and preceding draft. Preserve Markdown code examples. Reasoning alone cannot mark the request successful. This can delay the displayed answer. Pending steps are tracked by tool name. Another tool succeeding cannot clear them. This cannot verify the arguments, content or every individual operation with the same name.
- Automatic memory capture rechecks the same busy assistant every five seconds. Manual requests and other assistants are unaffected. Running requests are left alone.
- A provider finish reason of `length` results in a `max_tokens` failure. Truncated output cannot become a completed reply, incomplete tools cannot run and automatic recovery does not replay the same task.

## Earlier short-turn verification

The initial 683 tests in 14 files passed. Follow-up runs passed 441 tests in 13 files, 48 final checks and one targeted Codex catalog test. These sets overlap. Server type checking, the file size check and oxlint on changed files passed. In native Electron, the local server rejected a revoked temporary key with HTTP 401. After replacement, the conversation switched to real Codex and back to Qwen. Times run from send to a successful completed reply.

| Scenario | Time | Result |
| --- | ---: | --- |
| Return to Qwen | 36.86 s | OKQ |
| Next turn in the same conversation | 25.55 s | OKR |

Both turns included reasoning, sent one foreground request each and finished with `stop`. Desktop sampling was stochastic and the baseline shared CPU with other work. These timings cannot establish a fixed speedup.

- On the final code, two more turns answered correctly in 26.34 s and 19.87 s. Each sent one request, included reasoning and ended normally.
- A separate desktop run reduced the automatic memory capture quiet period to 18 s. Qwen answered correctly at 59.97 s. The capture request started 3.18 s later. Only capture scheduling was verified.
- A separate pair of fresh server runs used the same 47-token input and seed 677. Both reasoned and returned OKQ. Unbudgeted generation took 376 tokens and 22.65 s. A 256-token thinking budget took 260 tokens and 18.73 s.
- Only the fault test set a 48-token server output limit. The first retest exposed an additional Chief diagnosis request. When the notice and original thread share the same instance and confirmed constrained single-slot model, the linked alert remains and extra inference is skipped. Other connections or models keep the original notification flow. The final test confirmed one request, no replay for 16.5 s after truncation, no published partial answer and a notice linked back to the original thread.

## Long context, reasoning and tools

Tests sent messages through the isolated Electron composer to the local GGUF via a temporary loopback service. Checks covered requests, finish reasons and files. A test stdio MCP server could only read one fixed input or exclusively create one fixed output. Each request was approved individually through the approval API. A real Qwen model handled reasoning and tool selection. Times include prefill, generation and delivery. Seeds were not fixed and machine load varied.

- Long context used 185 records and 6014 input tokens on the first turn. The task asked for three codes near the start, middle and end, then just the middle code. The baseline was still incomplete after 275 seconds, with automatic titling competing for the slot. The first retest returned `ZEBRA COBALT MANGO` in 188.22 seconds and `COBALT` in the same conversation in 102.89 seconds. Both showed thinking and finished with `stop`. In another run the first answer was correct at 194.88 seconds, but the follow-up repeated all three codes at 118.94 seconds and failed. A separate 188.29-second first turn gave the codes with explanations and unsupported IDs. That failed the exact check and no follow-up ran.
- The server rejected 9710 tokens in an 8192-token window. The omission note grew the next attempt to 9717 and outer recovery also resumed. Only retry when total bytes decrease or unchanged bytes carry fewer images. Bytes are an estimate. If no further reduction is possible, fail explicitly and keep chief notification passive on the same slot. The retest finished in 0.97 seconds with just one request through 14 more seconds of observation.
- For fault injection only, the real tool-enabled service capped output at 48 tokens. One foreground request, no tool, no output file and no successful answer through another 16.5 seconds. Incomplete actions also block automatic redispatch. Automated tests cover duplicate returns and denial paths.
- Reasoning involved eight concurrent tasks and changing one duration. An independent solver returned `20 BEGH` and `24 ADGH`. Initially, 256 thinking tokens led to extended output, still unfinished at 245 seconds. At 1024, the model finished in 85.07 seconds with the second duration wrong, paths missing and a repeated closing marker. At 2048, content started after about 236 seconds and was unfinished at 475 seconds. We dropped that option. With 1024 and a transition message the model returned `20 H` at 77.13 seconds, failing the two-answer check.
- Tool use required reading a random ID, writing it unchanged into a new file and replying `DONE`. Initially the model proposed both calls at once and wrote `123`. An intermediate fix blocked the early write but replayed speculative arguments. Only one read occurred within 410 seconds. The last run replayed only the accepted read with its actual result. The model requested the write separately. The disk and call log agreed, one read and one write followed by `DONE`. The three rounds took 116.55, 69.75 and 44.01 seconds, totaling 233.45 seconds with approval and UI time.

- A structured version of the same task requested completion dates for every activity and did not finish in 275 seconds. The control used the original desktop question and removed only `reasoning_budget_tokens` and `reasoning_budget_message` on the wire in the isolated test. The stream still contained only thinking at 301 seconds. A single randomized comparison cannot separate the effect of budgeting from sampling or establish eventual correctness without a budget. Complex reasoning did not pass.
- In the last run, 6014 input tokens produced the three exact codes in 175.90 seconds. The 6124-token follow-up included the earlier input, reply and latest question. At 109.04 seconds it returned `COBALT MANGO ZEBRA` instead of only `COBALT`. The first turn passed and the follow-up failed. Three of four completed first turns and one of three follow-ups matched exactly. These span different revisions and cannot establish a success rate for a single build.

Automated regression passed 509 tests across 20 files, server type checking, oxlint on changed files and diff whitespace checks. The host clock had inflated the short-input count. After correction a seven-character message used a 256-token thinking budget and returned `OKQ` in 23.31 seconds. The final overflow retest returned in about 0.92 seconds. The tool-enabled truncation retest produced no additional request or file.

Local evidence on the test machine is in `.local/qwen-extended-75182d8/`. See the individual checks in `verified.json`, `acceptance-tests.log`, `acceptance-types.log`, per-run JSON and desktop screenshots. Test deadlines are observation limits. These runs do not guarantee completion within 200 seconds, adherence to output format or results on other machines. No package was built.

## Fixed-seed follow-ups and scheduling controls

Retested on 2026-12-27 with the same Qwen3-VL 2B Thinking Q4_K_M weights, an 8192-token window and default thinking enabled. Seed 677 applied only to the experiment. Each suite had separate data and loopback endpoints. Some servers shared CPU time concurrently. Timings are observations only. We checked request and answer hashes. For reasoning we kept lengths, timing and a hash of the first 256 characters. Unfinished runs are reported separately.

### Long context

Previously, the prompt could contain the answer and a digest repeating it as two consecutive assistant messages. For a confirmed single-slot local service, CustomBot now checks the selected history for an adjacent successful final reply from the same assistant, conversation and turn. The digest is omitted only when the intact answer matches the digest reply and there is no additional tool, file, memory, failure or handoff evidence. Storage, history selection, handoffs and resume cursors remain unchanged.

| Same Electron conversation | Input tokens | Answer | Send to completion |
| --- | ---: | --- | ---: |
| Extract three items from 185 records | 6014 | `ZEBRA COBALT MANGO` | 456.79 s |
| Middle station only | 6088 | `COBALT` | 372.70 s |
| Final station only | 6156 | `MANGO` | 301.76 s |

All three produced reasoning, reached the 512-token transition and stopped normally. Both follow-ups retained the full conversation. Saved answers exactly matched the service output. This desktop run used two generation threads. Initial four-thread desktop attempts on the first turn and the scheduling problem were incomplete at 350 and 325 seconds respectively.

We also replayed the middle-station request on fresh four-thread servers, toggling just the message rendered by the existing digest function. With the digest, the 6124-token input yielded `ZEBRA COBALT MANGO`. Removing the digest reduced input to 6088 tokens but produced all three codes again. At 512, removing or rewording the transition alone gave the same answer. Even replaying only the original user question, correct first answer and follow-up (5222 tokens) returned all three codes. Increasing the budget to 1024 yielded all three codes again. Without a budget, 6088 input tokens and 2104 generated tokens filled the 8192-token window. The service stopped with `length` at 805.40 seconds, with no answer. Deduplication saved 36 input tokens but did not prevent this failure. The desktop and cold replay runs differed in both thread count and cache state, so neither variable alone explains the difference conclusively. Separate warm-server follow-up replays with and without a budget did not finish within 400 seconds. One successful run does not establish long-term reliability. Latency remains high.

### Scheduling

Enumerating dependency paths gives unique results of `20 BEGH` and `24 ADGH` before and after changing D to 13 days. We replayed the captured desktop messages and the user question alone on fresh four-thread servers. Defaults were temperature 0.8, top-k 40 and top-p 0.95.

- Using the full messages and a 1024-token thinking budget produced `20 H`. Removing only the transition message produced the same four characters directly from the service.
- With the question alone and the same budget, both answers were wrong, `4 F G H` and `13 F G H`.
- After removing the budget and transition, neither the full messages nor the question alone produced any answer in 22 minutes 30 seconds per run. Both kept generating reasoning. Neither request capped total output. Observation timeouts count as incomplete. Each reasoning prefix matched the corresponding budgeted run.
- In isolated requests only, the local Ollama manifest settings of temperature 1 and top-k 20 yielded `4 D-F-G-H`. With presence penalty 1.5 and repetition penalty 1 per the [Qwen text generation recommendations](https://huggingface.co/Qwen/Qwen3-VL-2B-Thinking#text), the model returned `天数 9D` and `天数 BFGH`, also incorrect.

The scheduling case did not pass. A budget triggers an answer transition without guaranteeing completed reasoning. These runs do not establish that a larger budget fixes accuracy or separate the effects of quantization, runtime, sampling and weights. Default thinking and sampling are unchanged. No automatic retries were added.

### Regression scope

658 focused tests, server type checking and oxlint passed. The broader run initially had 699 passes, 7 skips and 9 failures. The file size check passed on its own. Eight simulated restart and handoff cases failed again separately. None used local single-slot filtering. One explicitly blocked re-execution because the project's previous outcome was unknown. The remaining causes were not individually established. No project holds or replay safeguards were relaxed.

## Isolated 2B and 4B comparison

On 2026-12-27 we used the same development build and inference server with the Qwen3-VL 4B Thinking text weights from the Ollama registry (Q4_K_M, SHA-256 prefix `02fb4392a076`). Only temporary servers loaded the weights. The user's model library was unchanged. Each server used one slot, four CPU generation threads, an 8192-token window, seed 677 and Top-P 0.95. Pairs could share CPU time, so timings depend on load. Thinking remained enabled with no separate cap on the answer. These were text-only conversations with tools disabled.

### Fixed requests

Every replay started a fresh model server. The 2B and 4B defaults were temperature 0.8 / Top-K 40 and temperature 1 / Top-K 20 respectively. A separate 2B test process matched the latter. For matched runs, request hashes agreed after normalizing the model identifier, including the fixed timestamps. The middle-station replay included the actual correct first response.

| Request | 2B default | 2B matched sampling | 4B default |
| --- | --- | --- | --- |
| Middle station only, 6088 input tokens, budget 512 | Repeated all three | Repeated all three | Correct `COBALT`, finished below budget |
| Two schedules, 1003 input tokens, budget 1024 | `20 H` | `4 D-F-G-H` | `20 A-D-G-H` and `27 A-D-G-H`, both wrong |

With only the original conversation, 4B still answered the middle station correctly. With only the scheduling question and a budget of 1024, 4B gave 20 days for both cases. Increasing only the full request's budget to 2048 yielded `20 B-E-G-H` twice, still wrong for the second case. Both budgets triggered the transition. With only the question and neither budget nor transition, 4B produced thinking but no answer over 22 minutes 30 seconds. Both 2B and 4B timed out under this condition. Timeouts were excluded from wrong answers.

### Live Electron conversations

One thread received 185 records and two follow-ups asking for the middle and final stations. Follow-ups used the model's actual answers and live timestamps. Before the change, 4B returned `ZEBRA COBALT MANGO`, `COBALT` and `MANGO` in 836.58, 370.52 and 429.38 seconds. Input processing alone took 280.23 seconds on turn one. After the fix, a fresh thread also passed all three turns in 856.50, 435.53 and 306.72 seconds. Both sessions used 6014, 6088 and 6156 input tokens respectively. No memory request took the slot in the eight seconds observed after the final answer in the second session. A separate desktop scheduling run returned `20 A-D-G-H` and `28 A-E-G-H`. We compared the raw answers with the saved responses and verified the history at each turn. No missing history, repeated digest, truncation or rewriting explained these errors.

### Delays after slow answers

An automatic memory request started immediately after the third turn. Its quiet timer had expired during generation. As soon as the bot was free, the queued request took the only slot. A new answer now restarts the quiet window for a pending automatic batch from the same bot and thread. The existing six-turn flush still applies. Merging checks the 24,000-byte limit. This applies to automatic capture across models. Manual and already running requests are unaffected.

We reproduced this with real 2B and three short messages. Only the test profile reduced the quiet time from 120 to 12 seconds. We asked about the final station roughly six seconds after the second answer. Before the change, capture started 2.20 seconds before the third request. Headers took 58.23 seconds, thinking started at 59.22 seconds and the turn finished in 81.89 seconds. After the change, capture started about 11.83 seconds after the last result. Headers took 0.019 seconds, thinking started at 0.96 seconds and the turn finished in 26.54 seconds. Only the start time of capture was verified.

The final short answer changed from the correct `MANGO` to the incorrect `COBALT`. Only clock values differed between the third requests. The service itself returned the wrong answer. Replaying the two requests byte for byte on fresh 2B servers reversed the results. The earlier request produced `COBALT` and the later one produced `MANGO`. Identical inputs differed between live conversations and cold replays. We cannot isolate the effect of time, cache state or this change.

These findings apply to this machine and these examples. The fixed middle-station result varied with the model, and scheduling errors reproduced directly at the service. More budget changed the answer without resolving the reasoning error. These tests cannot isolate the effects of parameter count, weights, quantization and runtime. Thinking, sampling and budget defaults are unchanged. No automatic retries were added. All 417 focused tests, server type checking and oxlint on the modified files passed. The repository line-count check still reports `server/index.ts` and `src/state/store.tsx`, both untouched in this round.

## 8B comparison and local speed

On 2026-12-28 the Windows tests used `1e866a2` plus existing worktree changes, CustomBot 0.1.6 in development mode, Electron 43.7.9 and the same `b1-22089e2be` runtime. The Ollama manifest identified the Qwen3-VL 8B Thinking text weights (8.2B, Q4_K_M, SHA-256 prefix `9c3e4853af40`). Tests isolated the data, project, desktop profile and local service. Requests ran serially with one slot, an 8192-token window and seed 677. This was text only, without tools. Desktop calls kept default thinking and sampling, emitted reasoning events and had no total output cap.

### Desktop follow-ups

The first message contained 185 records and 6313 characters. The native composer sent all three turns, including the actual previous answer in each follow-up history. Total time runs from send to app completion, excluding service startup and model loading. Output counts include reasoning. The service measured prefill and generation.

| Question | Answer | Input / cached / evaluated | Output | Prefill | Generation | Total |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Extract all three in order | `ZEBRA COBALT MANGO` | 6014 / 0 / 6014 | 550 | 211.75 s | 229.42 s | 441.94 s |
| Middle only | `COBALT` | 6088 / 6012 / 76 | 545 | 3.28 s | 240.17 s | 243.65 s |
| Last only | `MANGO` | 6156 / 6086 / 70 | 500 | 3.43 s | 233.95 s | 238.09 s |

All three answers were correct. On the follow-ups the first reasoning chunks arrived after 3.29 and 3.45 seconds, while the service client received the first answer chunks after 242.09 and 236.58 seconds. Generation rates were 2.39, 2.27 and 2.13 tokens/s. The first two turns reached the 512-token reasoning transition. The last finished naturally. Each turn sent one foreground request and finished with `stop`. History, answer hashes, saved replies and window text agreed. App elapsed time exceeded service time by 0.19–0.74 seconds.

A cold run used the earlier fixed timestamp and correct first answer, with temperature 1, Top-K 20 and Top-P 0.95. After normalizing the model name, the request hash matched the previous aligned runs. Evaluating all 6088 input tokens for the middle question took 276.12 seconds out of 637.04 seconds total. Both 4B and 8B answered only `COBALT`. The 2B model repeated all three codes. Thread counts, sampling and time fields differed from the desktop run, so subtracting the timings would overstate what we know about caching.

### Project scheduling

An independent enumeration of all prerequisite paths found a unique longest path in each case. The answer is `20 BEGH` when D takes 5 days and `24 ADGH` when D takes 13 days. Scoring accepts spaces, hyphens and arrows between letters. Both duration and path must be correct.

- In 212.79 seconds the desktop returned `20 A-D-G-H` and `23 A-E-G-H`. Neither passed. The service text matched the saved result, with one request and one normal completion.
- The fixed full request had 1003 input tokens. With sampling aligned to 4B, 8B returned `13 ABEFGH` and `19 ABEFGH`. None of 2B, 4B or 8B solved both cases under the same scoring rule.
- With 8 generation and 8 prefill threads, temperature 0.8, Top-K 40 and Top-P 0.95, both runs at the default reasoning budget of 1024 gave `20 A-D-G-H` and `20 B-E-G-H`. Changing only the budget to 2048 took 471.05 seconds and yielded `20 B-E-G-H` twice. Both settings triggered the transition. Doubling the budget fixed only the first case.
- Sending only the original question removed the system message, greeting and delivery instructions, leaving 179 input tokens. With the 1024 budget, both answers were `20 B-E-G-H` in 203.06 seconds. Removing only the reasoning budget and transition message yielded `20 B-E-G-H` and `24 A-D-G-H` after 993.91 seconds and 4756 output tokens. Both answers passed.
- Restoring the full app messages changed only the messages field relative to the unrestricted original question. Reasoning continued without answer text until the 22 minute 30 second test limit. This timeout was left unscored.

### Local tuning

The host had a Ryzen 7 4800H and 32 GB of RAM. All desktop turns used 8 generation and 8 prefill threads. The comparison below uses only the fixed schedule request with identical weights, seed, default sampling and budget. All runs generated 1059 tokens. Three speed probes stopped after 97 reasoning chunks and were excluded from scoring.

| Generation / prefill threads | Prefill (s) | Generation (tokens/s) | Request time (s) | Cases correct |
| --- | --- | --- | --- | --- |
| 4 / 5 | 72.09, 33.86 | 3.51, 5.18 | 373.63, 238.32 | 1/2 each |
| 8 / 8 | 25.17, 28.28 | 5.43, 5.10 | 219.95, 235.87 | 0/2 each |
| 4 / 8 | 28.76 | 4.38 | 270.37 | 1/2 |

Free memory dipped to 251 MiB on the first 4 / 5 run. Eight prefill threads reduced input processing time in these samples, but total latency varied with load. A fixed seed did not guarantee the same answer across thread configurations. Keeping the conversation and service cache warm avoids repeated input processing on this machine. To isolate prefill, compare `-t 4 -tb 8` and `-t 4 -tb 5` in a temporary llama-server. These flags affect only the external service process. User settings were untouched. The CUDA 12 backend reported an insufficient driver version and Vulkan device enumeration timed out. GPU inference was not verified and no drivers were changed.

All 417 related automated tests passed. Real runs included 4 native desktop turns, 11 fixed requests (10 completed and 1 timed out) and 3 short speed probes. The budget and transition affected the original question together. The test cannot isolate their individual effects or generalize from a single success. There is insufficient evidence that increasing budgets globally would improve both latency and accuracy. App defaults for thinking, sampling, history and budgets stayed unchanged. No distribution package was built.

## Adaptive default thinking and the 8B retest

On 2026-12-28 the Windows tests used `1e866a2` plus existing worktree changes, the same Qwen3-VL 8B Thinking text weights, server build and isolation as above. The CPU ran 8 threads each for generation and prefill, with one slot, an 8192-token window, seed 677, temperature 0.8, Top-K 40 and Top-P 0.95. The following rules supersede the corresponding length-only tiers above.

### Allocation

- Only the existing local single-slot llama.cpp default thinking path is eligible. The classifier reads the current human request for mathematical proofs or multi-constraint problems before the host adds its clock, recalled information or delivery notes. It passes a flag without another model call. It recognizes some Simplified Chinese, Traditional Chinese and English expressions and can miss or misclassify requests.
- Short chat keeps 256 and ordinary longer messages keep 1024. Tool rounds keep 256. Long current or prior user inputs and their follow-ups keep 512. Explicit effort, custom server budgets, remote endpoints and multiple slots are exempt.
- For eligible problems, deduct estimated message and template costs and 1024 answer tokens from the reported runtime window. Round down to a multiple of 256 and cap at 6144. Dense digits and delimiters count separately in the estimate. Unknown windows, windows below 4096 and insufficient space retain the original tier. The estimate cannot guarantee space for every answer. Thinking remains enabled with no total output cap.
- On 2026-12-28 we checked the [llama.cpp request parser](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/server-common.cpp) and [MIT license](https://github.com/ggml-org/llama.cpp/blob/master/LICENSE). This reuses the current server's budget and transition fields without new dependencies. Unrestricted runs had timed out, and a global increase would affect ordinary conversations.

### Results

| Scenario | Thinking budget | Duration | Verification |
| --- | ---: | ---: | --- |
| Fixed schedule, two previous runs | 1024 | 219.95, 235.87 s | 0/2 each |
| Fixed schedule, current | 5632 | 1873.985 s | 2/2 |
| Electron schedule, current | 5632 | 2113.34 s | 2/2 |
| Electron short record and brief reply | 256 | 234.36, 255.11 s | All three codes and `OKQ` correct |
| Electron long records, three turns | 512 | 555.59, 328.61, 275.82 s | All three, middle and last correct |

The fixed request kept the same timestamp and all 1003 input tokens. Only `reasoning_budget_tokens` changed. Both new answers were `20 B-E-G-H` and `24 A-D-G-H`. Durations and paths passed after the same separator normalization as before. Literal strings differed from the reference without hyphens. Both reached the budget transition and generated 5667 tokens. Desktop timings run from send to completion, fixed timings from request to completion, both excluding model load. The desktop timestamp differed from the previous run. The desktop schedule and short chat started before the final classification safeguards. The final logic assigned the same budgets. The fixed schedule and long records ran after those changes.

For the short record, the earlier request and the new desktop request agreed after normalizing the model, seed and timestamp. Both fixed replays were byte-identical and used 874 input and 266 output tokens with identical answers. They took 432.35 and 167.66 seconds, with average system CPU utilization above 97% on both runs. The classification function alone had median times below 1 microsecond per call on four short samples. The tests showed no extra inference work but cannot guarantee identical wall time.

The two follow-ups reused 6012 and 6086 input tokens and evaluated 76 and 70 new tokens. All 6 desktop answers matched the service. All 6 temporary inference servers exited and the temporary weights were removed. All 436 related automated tests in 14 files, server type checks and oxlint on changed files passed. The repository line-count check still reported existing excesses in `server/index.ts`, `src/components/ModelPicker.tsx` and `src/state/store.tsx`. None grew in this change. These samples cannot establish accuracy across all complex tasks. No distribution package was built.

## Decision

On 2026-12-27 we checked [llama.cpp server request parsing](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/server-common.cpp) and its [MIT license](https://github.com/ggml-org/llama.cpp/blob/master/LICENSE). The existing driver uses the project's maintained native budget field, verified on this server, with no new dependency. Disabling thinking would violate the requirement. Total output limits can cut off answers, and an idle timeout cannot bound ongoing reasoning. Older servers may ignore the field. Hardware load, context size and answer generation still affect latency.
