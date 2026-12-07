# AI auto-adaptation: implementation and acceptance

Follow-up: notice failures are repaired and 252 related tests pass. See the [recheck report](notices-and-new-tools-recheck.en.md) for new-tool discovery. The original acceptance state is retained below.

Date: 2026-11-30. See the [earlier investigation](ai-auto-adaptation.en.md) for sources, licensing and alternatives.

## Usage

Settings → AI → Auto-adapt. Select discovered tools, enter Bot names and optional models, then verify and create. Discovery does not call models; verification sends a real short request and can consume account quota. Results are independent, with cancellation, retry and existing Bot reuse.

Manual addition supports native vendor CLIs, generic ACP and OpenAI-compatible APIs, including command arguments, model, URL, key and advanced environment JSON. Arbitrary desktop apps/scripts do not automatically become agents. Existing experimental local-app controls remain.

Discovery covers driver PATH/known directories, configured instances, the embedded DeepSeek CLI, WorkBuddy/Trae and default local API endpoints. It is not a full-disk search; absence is not proof of noninstallation.

## Decisions

Reuse the upstream driver catalog, executable resolution, ProviderRegistry, checkEngine, instance persistence and Bot creation route. Add only discovery and the selection/verification UI; no new dependencies or agent scheduler. Source/license/alternative assessments remain in the investigation.

Verify the selected model before persisting an instance or Bot. Stable identities and in-progress locking prevent duplicates. If Bot creation fails after verification, keep the verified instance for retry. Cancellation can race persistence; retries reuse completed items. User-modified existing Bots are not silently overwritten. Endpoints are limited to local administration.

The screenshot's Grok Bot migration prompt was upstream first-launch onboarding, unrelated to discovery. Its automatic popup and associated discovery/telemetry triggers have been removed; standalone manual migration code remains.

## Acceptance

- Six feature test files: 71 tests passed, covering discovery/manual input, routes, engine checking, selected Codex models, settings/UI, failure without creation, reuse, concurrency, retry, cancellation and input boundaries.
- Frontend/backend TypeScript, scoped lint and Vite assets build passed. No installer or ZIP was generated.
- Two targeted migration-popup tests passed. Full notices suite: 84/118 passed, 34 failed; the upstream baseline also had 34 failures. This is not an all-repository green result.
- Real Windows Electron: discover/select Codex → real model verification → persisted Bot passed. Manual WorkBuddy generic ACP → real model verification → persisted Bot passed. Repeated submission reused the Bot.
- Manual compatible API passed through the actual UI/HTTP driver using a local simulated model, not a real cloud model.
- DeepSeek returned a real 429 quota error and created no Bot. Earlier success does not establish current availability. Trae's earlier authentication blocker was not retested. Ollama discovery found a service with no models.
- Normal and 760px screenshots were inspected; no user visual sign-off. macOS/Linux, complete coding tasks, images, multi-turn recovery and every vendor remain unverified.

Isolated profiles were used. Test Electron, services and temporary directories were cleaned up without changing production Bots. Native CLIs may retain their own logs. Evidence: `.local/ai-adaptation-acceptance/` (test JSON, desktop report.json, screenshots and quota evidence); reproduction: `.local/ai-adaptation-desktop-acceptance.mjs`.

Delivery is source and development assets. Existing processes require restart to load changes. No branch or commit was created.
