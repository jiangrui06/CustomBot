# Automatic AI tool adaptation: investigation and local checks

Date: November 30, 2026 (Asia/Shanghai). This round covers requirements, source inspection and real calls. It does not implement a new unified scan button or create production bots.

## Conclusion

The proposed Settings → Auto-adapt → Scan → Select → Verify → Create bot flow is feasible. Reuse existing drivers, ProviderRegistry, connection checks and bot creation; add discovery and onboarding orchestration. Manual configuration is feasible for native drivers, ACP agents and compatible APIs. An arbitrary GUI application or CLI does not automatically become a controllable agent.

## Local results

Between 11:48 and 11:50 on November 30, current CustomBot drivers sent two real model requests to each successful tool: an OK acknowledgement and a JSON sorting/summing task. All successful JSON answers contained sorted=[2,2,5,7] and sum=16.

| Tool | Version / discovery | Result this round | Integration decision |
|---|---|---|---|
| Codex | CLI 0.171.0-alpha.13.2 inside Windows Store app | Both calls passed | Reuse native codex driver |
| Hermes | 0.21.3, LocalAppData/hermes/bin | Both passed | Reuse hermesAgent / ACP |
| DeepSeek Harness | 0.2.2-rc.5, desktop resources/runtime/cli/bin/dsh.cmd | Both passed | Reuse deepseekAgent; add desktop package discovery |
| WorkBuddy | Bundled CLI 2.176.0 | Both passed | Existing project wrapper + customAcp; internal runtime integration requires upgrade regression checks |
| Trae CLI | 0.217.0 | Version passed; real call returned Authentication required | ACP is available; CLI authentication and another check are required |
| Trae CN desktop | Registry 3.4.25, D:/Trae CN | Installation confirmed; no desktop task sent | Existing experimental desktop adapter is separate from official CLI and this round's successful calls |
| Claude Code | No CLI found on PATH or in standard locations | Not called | A configuration directory is not an installation; supply an existing CLI path or install and authenticate |
| Ollama | Registry 0.40.18; port 11434 returned HTTP 200 | models=[] | Service reachable, no model currently advertised |
| LM Studio default port | 127.0.0.1:1234 | Connection failed | No reachable default service; does not prove absence of an installation |
| Tencent CodeBuddy CN | Registry 1.106.1 | IDE found, codebuddy CLI not found | Official CodeBuddy Code supports ACP, but this IDE installation does not prove CLI availability |
| Cherry Studio | Registry 2.1.8 | Installation only | No external agent interface verified |
| Local CodeBuddy project apps and Codex-X | Multiple registry installations | External agent interfaces not verified | Do not count these again as callable engines merely because they contain models or CLIs |

Existing discovery did not find CLIs for Grok, Gemini, Kimi, Droid, Cursor Agent, OpenCode, Qwen, Cline, GitHub Copilot, Command Code, Kiro, Devin, OMP, Mistral Vibe, pi, Antigravity or Muse Code. This is limited to current PATH and known locations, not proof that they are absent from every disk.

There are 31 driver definitions, including Custom ACP and nine drivers without CLI defaults: Grok API, OpenAI-compatible, MiniMax, Mistral, Cerebras, Groq, Greenference, ModelGo and Meta Muse. Settings describes integration capabilities, not installed or authenticated tools. This round did not purchase access, sign in or call every cloud API.

## Reuse map

| Existing module | Reusable capability | Missing work |
|---|---|---|
| server/env-path.ts | augmentedPath, findCliCandidates, Windows shim resolution | Desktop entry points, discovery provenance, multiple versions and deduplication |
| server/drivers/builtIn.ts | Driver catalog | Discovery metadata without duplicating the catalog |
| server/drivers/acp/core.ts and custom.ts | Sessions, models, permissions and events | Prefer launch configuration for supported agents |
| server/cli-probe.ts | Bounded --version identity checks | Keep separate from successful model calls |
| server/engine-check.ts | Short real requests, timeouts, error classification | Selected-tool verification, usage notice and cancellable progress |
| server/harness/registry.ts | Instance lifecycle | Reuse rather than add another scheduler |
| server/local-ai-apps.ts and src/components/LocalAiApps.tsx | WorkBuddy/Trae discovery, connection and checks | Extend beyond these two apps into one entry point |
| server/routes/instances.ts | Saving instances, busy guards, connection endpoints | Batch results, stable identities and creation transaction/compensation |
| Existing bot creation path | Persistence and engine binding | Create after verification; return existing/new/failed states |
| openai-compat and docs/custom-engines.md | Custom compatible APIs and ACP | Accessible manual-add flow |

The current local-apps POST creates only an engine instance; the frontend checks it afterwards. It does not create a bot. setup-import primarily imports skills and MCP configuration, which is a different operation from finding executable AI engines.

## Recommended interaction

1. Add Auto-adapt in Settings. Scan PATH, known directories, installation records and app-managed CLIs. Scanning alone sends no paid request, executes no unknown binary and performs no full-disk traversal.
2. Show name, path/source, version, integration type, status and next action. Separate discovered/unverified, authentication required, missing component/model, verification failed, verified and experimental.
3. Check selected tools with short requests, explaining that the original account's quota is used. Show individual results, cancellation and retry; one timeout must not stall every tool.
4. After verification, select model and bot name, then bind the bot to its engine instance. Reuse existing path/account instances, prevent duplicates on repeated clicks and show partial failures explicitly.
5. Manual add offers known-vendor CLI, generic ACP and compatible API. Accept executable/arguments/working directory/environment or URL/key/model as appropriate, then use the same validation. Ordinary scripts and GUI-only applications require specific adapters.

## Difficulties and decisions

- Discovery is separate from execution. DeepSeek works but is missing from PATH. Desktop PATH may be stale. Preserve candidate provenance and distinguish not found from unsupported.
- Authentication and billing differ. CLI login, personal desktop subscriptions and API keys are not interchangeable. Trae demonstrates an installed executable requiring authentication. Reuse native sign-in flows; do not harvest and copy users' keys in bulk.
- ACP standardizes transport, not every capability. Model lists, resume, cancellation, permissions and completion events differ. Reuse driver-specific handling. Successful text calls do not prove coding, images or long tasks work.
- Windows needs different handling for exe/cmd, Node scripts, embedded Python and Electron. Reuse resolveCliSpawn/spawnCli and handle spaces, process trees and upgrade-dependent paths.
- Creation must remain consistent. If engine creation succeeds but bot creation fails, expose a retryable state. Use real concurrency control and idempotency, not prompt conventions. Never overwrite existing configuration during scanning.
- GUI integration remains explicitly experimental when no stable API/CLI exists. Existing Trae desktop integration needs separate acceptance; this round did not manipulate the user's desktop windows again.

Decision: adapt existing upstream components without a new agent framework. ACP Registry may later supply discovery metadata, but scanning must not automatically download/run entries or treat them as installed applications. The registry is Apache-2.0; individual tools have independent licenses. No registry code or dependency was added.

## Evidence, scope and baseline

- Raw evidence: `.local/ai-adaptation-audit-20261130.json`; repeatable experiment: `.local/ai-adaptation-audit-20261130.mjs`.
- Automated command: `pnpm exec vitest run server/local-ai-apps.test.ts server/engine-check.test.ts server/drivers/acp/custom.test.ts server/drivers/acp/deepseek.test.ts`. Four files and 68 tests passed. These isolated tests do not replace real calls.
- Temporary CustomBot data and empty task directories were used. Hermes/DeepSeek settings were copied to temporary engine homes and removed afterwards. Codex/WorkBuddy/Trae retained native authentication sources; native applications may retain logs. Existing projects, production bots and sign-in settings were not modified.
- No UI changes, component/browser/desktop visual acceptance this round. Multi-turn tool use, cancellation/resumption, images, complete coding tasks and macOS/Linux were not verified.
- CustomBot HEAD: 74bcbf9976815d24aa678d556ab9cbcbf30c8dfa, with extensive pre-existing untracked source and modified LICENSE. Local upstream HEAD: 868a4746d4a6875476501cde7114ab06ad2078d2, with pre-existing electron/main.mjs changes. Nothing was overwritten or committed; no branch was created.
- Upstream OSS is Apache-2.0; enterprise and branding have separate considerations. No third-party dependencies were added. These are local checkout baselines, not claims about the latest remote commit.

## Official sources (checked November 30, 2026)

- [Upstream custom engines](https://github.com/milind-soni/OpenMausBot/blob/main/docs/custom-engines.md)
- [DeepSeek ACP](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/acp/acp/README.md)
- [Trae CLI ACP](https://docs.trae.cn/cli_agent-client-protocol)
- [CodeBuddy Code ACP](https://www.codebuddy.ai/docs/cli/acp)
- [ACP Registry and licensing](https://github.com/agentclientprotocol/registry/blob/main/README.md)
