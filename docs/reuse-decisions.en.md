# Reuse decisions (2026-11-26)

Baseline: local OpenMausBot 868a474, OSS 0.1.178, Apache-2.0. LICENSE/NOTICE retained; enterprise and uncommitted upstream edits excluded. The baseline is pinned; upgrades require regression checks.

Reuse the chief-of-staff, coordinator, coordinate_bots, room sessions and stop/recovery mechanisms. OpenAI Agents SDK manager patterns and Claude Agent Teams informed the design, but no additional orchestration framework was installed. Reuse both CLI drivers, provider registry, event protocol and permission bridge.

Knowledge uses existing SQLite FTS5/BM25 and CJK indexing helpers with small library/document/binding tables. No vector database or embedding service is needed for this initial text workflow. Retrieval scope is not filesystem isolation under Full access.

Extend TurnResources to serialize complete turns by canonical working directory. Separate directories proceed independently; parent/child folders, external processes and remote machines are outside that guarantee.

Reuse React, Tailwind, the upstream assistant draft/settings/chat components and Layer. Add a small sidebar and native dialog; progressive disclosure keeps advanced functionality accessible. Direct creation buttons intentionally differ from the upstream chat-first design.

Use an independent .custombot profile, no automatic migration, no upstream telemetry or updates. Keep the Electron shell and native packaging dependencies. Other platforms remain unverified.

Design references, consulted during research (patterns only, no framework source copied): [Agents SDK](https://openai.github.io/openai-agents-js/guides/agents/), [Claude Agent Teams](https://code.claude.com/docs/en/agent-teams), [LangGraph persistence](https://docs.langchain.com/oss/javascript/langgraph/persistence), [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/), [W3C dialogs](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

Validation separates component/state checks, isolated server integration, real Codex, browser flows and Windows Electron acceptance. See the acceptance record.
