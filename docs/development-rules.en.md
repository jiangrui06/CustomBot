# CustomBot development rules

Equivalent to root AGENTS.md. Simplified Chinese is the default; maintain Simplified Chinese, Traditional Chinese and English documents.

## Authorization and product
- Development was authorized on 2026-11-26, including upstream reuse, implementation, dependencies and testing. Do not create branches or commit without permission.
- Desktop product for ordinary users, also supporting project development. Run Codex and Claude Code locally; retain the chief assistant, custom assistants, project chats, knowledge and memory.
- Windows-first acceptance, UTF-8 TXT/Markdown knowledge imports and default Full access are confirmed. Other platforms remain unverified.

## Reuse first
1. Understand requirements before inspecting upstream implementation, design, tests and protocols. Record the baseline commit and preserve existing edits.
2. Research upstream, established projects and official sources for new modules, cross-system work, protocols and uncertain designs. Simple fixes need no external research.
3. Prefer direct upstream reuse, then small adaptations, then compatible established components; implement from scratch only with evidence that these do not fit.
4. Record nontrivial decisions: requirements, existing code, dated sources, alternatives, rationale, licensing, maintenance, compatibility, ownership cost and verification. Popularity alone is insufficient.
5. Referencing a pattern does not require installing its framework. Reuse drivers, coordination, storage, MCP/Skills, permissions and UI components. Do not add duplicate orchestration, messaging or memory systems without comparison.
6. Before adopting code, verify versions, releases, maintenance, licenses and dependencies. Retain attribution and distinguish OSS, enterprise and branding assets. Research is not integration approval.
7. Explicitly document departures from upstream. Default Full access, assistant creation and navigation follow confirmed product decisions.

## UI and implementation
- Design user tasks and states, then interactions, then code. Reuse components and established patterns, not proprietary branding.
- Keep common actions accessible and progressively disclose advanced controls. One source of truth per setting; retain model, prompt, MCP and Skill editing.
- Cover empty, loading, error, offline, long-content, narrow-window, light/dark, keyboard and focus states. Errors must offer a next step.
- Derive status from actual events. Tool success, task completion and verification are separate; model assertions are not evidence.
- Local execution is not offline operation. Describe model and external MCP network use accurately.
- Ask before creating branches. Avoid unrelated changes, extra refactoring and scope expansion. Use subagents only when explicitly requested by the user or applicable rules.

## Verification and delivery
- Backend changes require unit/integration tests with realistic data formats, boundaries and failures. API/CLI: automation followed by critical-path verification. UI: components followed by a real browser.
- Cross-module changes require a real desktop application workflow after automation. Prefer APIs, CLIs and test drivers; computer-control tools are reserved for features involving desktop operations.
- Use isolated profiles and project copies. Follow upstream fixture rules. Fake engines prove simulated paths only; real CLI acceptance needs a separate isolated setup.
- Report simulated, real-model/CLI, manual visual and unverified results separately. Missing environments, login or quota are blockers, not fabricated passes or product failures.
- Concurrent writes to the same file require scheduling or isolation. Prompts are not reliable locks. Recovery must not blindly repeat side effects.
- Finish appropriate checks before the next feature. Avoid purposeless smoke tests. Clean up task-created temporary scripts, data, processes, terminals and pages; retain useful evidence and user-owned material.
- Keep translations equivalent. Mark unexecuted checks explicitly; do not promise platforms, latency or success rates without measurement.

- Generate installers, ZIPs and other distribution packages only when explicitly requested by the user. Routine fixes update source and development previews only.
