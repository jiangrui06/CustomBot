# CustomBot 安全政策

如果发现凭据泄露、未经授权的桌面操作、助手越权访问文件或会话等问题，请私下报告。

1. 查看 [CustomBot 安全页面](https://github.com/jiangrui06/CustomBot/security)。如果显示 **Report a vulnerability**，请通过该入口提交。
2. 若入口不可用，可在 [Issues](https://github.com/jiangrui06/CustomBot/issues) 中只写「请求安全联络渠道」，等待维护者提供私下联系方式。公开内容请省略漏洞细节、受影响的账号、附件和复现步骤。
3. 私下提供 CustomBot 版本、操作系统、安装方式、最小复现步骤、预期与实际结果，以及可能影响的范围。请使用测试数据，移除令牌、密钥和私人对话。

普通安装失败和界面问题可直接提交脱敏后的 Issue。

<details>
<summary>繁體中文</summary>

## CustomBot 安全政策

如果發現憑證外洩、未經授權的桌面操作、助理越權存取檔案或對話等問題，請私下通報。

1. 查看 [CustomBot 安全頁面](https://github.com/jiangrui06/CustomBot/security)。如果顯示 **Report a vulnerability**，請透過該入口提交。
2. 若入口無法使用，可在 [Issues](https://github.com/jiangrui06/CustomBot/issues) 中只寫「請提供安全聯絡管道」，等待維護者提供私下聯絡方式。公開內容請省略漏洞細節、受影響的帳號、附件和重現步驟。
3. 私下提供 CustomBot 版本、作業系統、安裝方式、最小重現步驟、預期與實際結果，以及可能影響的範圍。請使用測試資料，移除權杖、金鑰和私人對話。

一般安裝失敗和介面問題可在移除敏感資訊後直接提交 Issue。

</details>

<details>
<summary>English</summary>

## CustomBot security policy

Report exposed credentials, unauthorized desktop actions and access outside an assistant’s permissions privately.

1. Check [CustomBot Security](https://github.com/jiangrui06/CustomBot/security) for **Report a vulnerability**.
2. If unavailable, request a private contact through [Issues](https://github.com/jiangrui06/CustomBot/issues). Keep the public request generic. Omit vulnerability details, accounts, attachments and reproduction steps.
3. In private, provide the CustomBot version, OS, install method, minimal reproduction, expected and observed results, and impact. Use test data and remove tokens, keys and private conversations.

Ordinary installation and UI issues can be reported publicly after redaction.

</details>

## Scope notes for researchers

- The harness server binds **127.0.0.1 only**. Packaged builds allow anonymous loopback reads, but
  public mutations require either the desktop's private per-launch capability or a paired session;
  built-in agent integrations use narrower per-turn capabilities. Anything that makes it reachable
  from off-machine without a paired session, lets one bot reuse another turn's capability, or lets
  a local *unprivileged other user* drive it is a vulnerability. On a hosted or shared workspace
  (service loopback trust, see `docs/self-hosting.md`) a session-less loopback caller — which
  includes every bot's shell — may use only the routes in `SERVICE_ALLOW`
  (`server/request-auth.ts`); reaching an admin route or approving a card that way is a
  vulnerability. Known and documented, not yet closed: that caller keeps the Slack worker's
  guarded routes, so a bot's shell can post into an existing Full-access thread, or open one while
  shared Full access is on, and get Full-access work done without a card. A worker-only relay token
  is the planned fix.
- `CLI login` asks through `POST /api/auth/cli-login`, which needs no session and grants
  nothing: only Allow in the owner's or an admin's window (an admin route behind the same gate)
  mints a session, and the terminal collects it once with a secret only it holds. A way to get a
  session from that route without a person pressing Allow is a vulnerability. Any program here,
  a bot's shell included, can ask, so the matching code on the card is the person's check. The
  saved session is in the macOS Keychain or a 0600 file, which a bot with Full access, running as
  the person, can read like any of their files.
- API keys live in `config.json` and are write-only through the API (`configured`
  booleans out, never values). The packaged desktop app keeps AI provider and service keys in an
  OS-encrypted store (`credentials.bin`) instead; OpenCode provider keys, per-engine `environment`
  or `key` values, MCP env and header values and `mcp-oauth.json` stay plaintext on every install,
  except a key a bot set from a secret card, which `config.json` holds only as a `vault:<id>` pointer
  into the sealed Vault. Any path
  that echoes a stored secret back — API response, SSE event,
  log line, argv visible in `ps` — is a vulnerability.
- Agents run real CLIs (`claude`, `codex`) with the user's own privileges, and the permission broker
  is the consent layer for risky actions. Bypasses of the broker (approving without a user decision,
  spoofing the broker socket) are vulnerabilities unless that bot is explicitly set to **Full
  access**. Full access is a standing user decision to approve provider permission requests; it must
  never answer questions or silently broaden product-level confirmations such as credentials,
  routines, skills, or peer communication.
- The announcements file (`announcements/announcements.json`, downloaded from `main`; `docs/announcements.md`) is
  untrusted input to every install. A card that renders markup, runs anything, navigates the app's own window, opens a
  non-https address, loads a picture from outside the repository's `announcements/` folder, or makes the download carry
  anything identifying the install or the person is a vulnerability.
- Spawning must never route user-influenced strings through a shell. Report any `shell: true` /
  `cmd.exe` string-building you find.
