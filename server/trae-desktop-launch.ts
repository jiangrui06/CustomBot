// Experimental personal-desktop adapter. Uses the existing Custom ACP driver and native Trae login.
// No credential extraction, private cloud API, automatic approval or enterprise CLI fallback.
import { chromium, type Browser, type Page } from "playwright-core";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { createServer } from "node:net";
import readline from "node:readline";
import { acquireTraeDesktop, canClearTraeDraft, readTraeEndpoint, traeCompletion, traeWorkspace, traeDesktopRoot } from "./trae-desktop-state.ts";
import { prepareTraeConversation, traeConversationState, bindTraeConversation, isTraeConversationTarget } from "./trae-desktop-conversation.ts";
import { waitForTraeSendReady } from "./trae-desktop-send.ts";

if (process.argv.includes("--version")) { console.log("CustomBot Trae Personal Desktop 0.1.0 experimental"); process.exit(0); }
const exe = process.argv[2];
if (process.platform !== "win32" || !exe || !isAbsolute(exe) || !statSync(exe).isFile()) throw new Error("请选择本机 Trae 桌面可执行文件（Windows）。");
const root = traeDesktopRoot(exe);
mkdirSync(root, { recursive: true });
const sessions = new Map<string, { cwd: string; nativeId?: string }>();
let active: { session: string; cancelled: boolean } | undefined;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const write = (m: object) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\n");
const update = (sessionId: string, text: string) => write({ method: "session/update", params: { sessionId, update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } } } });
async function freePort(): Promise<number> {
  const s = createServer();
  await new Promise<void>((resolve, reject) => { s.once("error", reject); s.listen(0, "127.0.0.1", resolve); });
  const address = s.address();
  const port = typeof address === "object" && address ? address.port : 0;
  await new Promise<void>((resolve, reject) => s.close(e => e ? reject(e) : resolve()));
  if (port < 1024) throw new Error("无法分配本机连接端口");
  return port;
}
async function openDesktop(workspace: string, title: string): Promise<Browser> {
  const endpointFile = join(root, "endpoint.json");
  const old = readTraeEndpoint(endpointFile);
  const port = old?.port ?? await freePort();
  let connected: Browser | undefined;
  if (old) {
    connected = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 5000 });
    const matches = [];
    for (const page of connected.contexts().flatMap(c => c.pages())) {
      if (page.url().includes("workbench.html") && (await page.title()).includes(title)) matches.push(page);
    }
    if (matches.length === 1) return connected;
    if (matches.length > 1) { await connected.close(); throw new Error("同一项目存在多个协作窗口，请保留一个再重试。"); }
  }
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(exe, ["--new-window", workspace, ...(old ? [] : [`--remote-debugging-port=${port}`, "--remote-debugging-address=127.0.0.1"])], { env, windowsHide: false, detached: true, stdio: "ignore" });
  try { await new Promise<void>((resolve, reject) => { child.once("spawn", resolve); child.once("error", reject); }); }
  catch (error) { await connected?.close(); throw error; }
  child.unref();
  if (!old) writeFileSync(endpointFile, JSON.stringify({ port, pid: child.pid }));
  if (connected) return connected;
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (active?.cancelled) throw new Error("已取消，未派发任务。");
    try { return await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 1500 }); } catch { await sleep(500); }
  }
  throw new Error("Trae 未进入桌面协作模式。若 Trae 原来已打开，请保存工作并完全退出 Trae，再在 CustomBot 重试。不会自动关闭你已有的窗口。");
}
async function targetPage(browser: Browser, title: string): Promise<Page> {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (active?.cancelled) throw new Error("已取消，未派发任务。");
    const pages: Page[] = [];
    for (const p of browser.contexts().flatMap(c => c.pages())) {
      if (p.url().includes("workbench.html") && (await p.title()).includes(title)) pages.push(p);
    }
    if (pages.length > 1) throw new Error("检测到重复协作窗口，未派发任务。");
    if (pages.length === 1) return pages[0];
    await sleep(500);
  }
  throw new Error("未找到本次任务专用 Trae 窗口，未向其他窗口发送内容。");
}
async function request(method: string, params: any = {}): Promise<object> {
  if (method === "initialize") return { protocolVersion: 1, agentCapabilities: { loadSession: false, promptCapabilities: { image: false, audio: false, embeddedContext: false } }, agentInfo: { name: "custombot-trae-personal-desktop", version: "0.1.0" }, authMethods: [] };
  if (method === "session/new") {
    if (typeof params.cwd !== "string" || !isAbsolute(params.cwd) || !statSync(params.cwd).isDirectory()) throw new Error("Trae 个人版协作需要有效的本机项目目录。");
    const sessionId = randomUUID(); sessions.set(sessionId, { cwd: realpathSync(params.cwd) }); return { sessionId };
  }
  if (method === "session/cancel") { if (active && active.session === params.sessionId) active.cancelled = true; return {}; }
  if (method !== "session/prompt") throw new Error("Unsupported method: " + method);
  const session = sessions.get(params.sessionId);
  if (!session) throw new Error("Unknown session");
  const { cwd } = session;
  if (active) throw new Error("Trae 桌面正在处理另一个任务，请等待结束。");
  if (!Array.isArray(params.prompt) || params.prompt.some((p: any) => p.type !== "text" || typeof p.text !== "string")) throw new Error("个人版桌面连接目前仅支持文字任务。");
  const text = params.prompt.map((p: any) => p.text).join("\n");
  if (!text.trim() || text.length > 180000) throw new Error("任务为空或上下文过长，请缩小任务。");
  const task = randomUUID();
  const startedAt = Date.now();
  // Opt-in local diagnostics: timing and actionability categories only, never prompts.
  const trace = (stage: string, detail: object = {}) => {
    const directory = process.env.CUSTOMBOT_TRAE_TRACE_DIR;
    if (!directory || !isAbsolute(directory)) return;
    try { mkdirSync(directory, { recursive: true }); appendFileSync(join(directory, `${task}.jsonl`), JSON.stringify({ task, at: Date.now(), elapsedMs: Date.now() - startedAt, stage, ...detail }) + "\n"); } catch { /* Diagnostics must not change dispatch. */ }
  };
  trace('start');
  const { title, file: workspace } = traeWorkspace(root, cwd);
  const lease = acquireTraeDesktop(root, task, { cwd, title, executable: realpathSync(exe) });
  active = { session: params.sessionId, cancelled: false };
  let browser: Browser | undefined;
  let done = false;
  let sent = false;
  let ownedDraft: { page: Page; text: string } | undefined;
  try {
    browser = await openDesktop(workspace, title);
    const page = await targetPage(browser, title);
    trace('window');
    page.setDefaultTimeout(15000);
    const editor = page.locator('.chat-input-v2-input-box-editable[contenteditable="true"]');
    // SOLO replaces the initial composer while restoring the workspace. A visible
    // transient editor is not yet a usable input; wait for a stable empty one.
    const readyUntil = Date.now() + 45000;
    let stableSince = 0;
    while (Date.now() < readyUntil) {
      if (active.cancelled) throw new Error("已取消，未派发任务。");
      const ready = await editor.count() === 1 && await editor.isVisible();
      if (ready) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince >= 1500) break;
      } else stableSince = 0;
      await sleep(250);
    }
    const editorCount = await editor.count();
    if (editorCount !== 1) throw new Error(`Trae 输入区不唯一（${editorCount} 个），未覆盖内容。`);
    const draft = (await editor.innerText()).trim();
    if (draft) throw new Error(`Trae 输入区存在草稿（${draft.length} 字符），未覆盖内容。`);
    if (await page.locator(".core-task-tail--loading").count()) throw new Error("Trae 窗口已有任务，未发送。");
    const previousSessions = await prepareTraeConversation(page, session.nativeId, () => !!active?.cancelled);
    trace('conversation-ready');
    const prompt = `${text}\n\n[CustomBot 桌面协作]\n当前唯一项目目录：${cwd}\n请实际执行上述任务，沿用 Trae 原有审批规则，不更改权限。任务结束时在最终回复末尾原样写 [CUSTOMBOT_DONE:${task}]。若被登录、额度、审批或错误阻塞，请在最终回复明确说明，不要声称完成。不要把此标识写入项目文件。`;
    // Trae's custom composer currently drops paragraphs inserted in one fill.
    // JSON string encoding keeps every character in a single editable paragraph.
    const wirePrompt = "执行以下 JSON 字符串中的完整任务（先解码转义换行）：" + JSON.stringify(prompt);
    await editor.fill(wirePrompt);
    ownedDraft = { page, text: wirePrompt };
    await sleep(500);
    if ((await editor.innerText()).trim() !== wirePrompt) throw new Error("Trae 输入框未完整接收任务，未发送；请重试或更新桌面适配器。");
    if (active.cancelled) throw new Error("已取消，内容仍在专用窗口草稿中，未发送。");
    // Native workspace trust/approval stays under the user's control. A trial
    // click waits for overlays without sending; only then record dispatch.
    const send = page.locator(".chat-input-v2-send-button");
    write({ method: "session/update", params: { sessionId: params.sessionId, update: { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "正在等待 Trae 就绪；首次打开项目时，请在 Trae 中确认本次工作区。尚未发送开发任务。\n" } } } });
    trace('send-wait');
    await waitForTraeSendReady({ trial: timeout => send.click({ trial: true, timeout }), cancelled: () => !!active?.cancelled,
      blocked: reason => trace('send-blocked', { reason }) });
    trace('send-ready', { actionable: true });
    if (!isTraeConversationTarget(await traeConversationState(page), session.nativeId)) throw new Error("Trae 会话已改变，未发送任务。");
    if ((await editor.innerText()).trim() !== wirePrompt) throw new Error("Trae 草稿已被修改，任务未发送；保留当前内容，请检查后重试。");
    if (active.cancelled) throw new Error("已取消，Trae 任务未发送。");
    // Persist uncertainty BEFORE send: a failed click may still have reached Trae.
    lease.dispatched();
    sent = true;
    await send.click();
    trace('dispatched');
    // A new native task gets its ID only after sending. Do not bind an old task
    // or accept a result after the user switches to a different conversation.
    const bindUntil = Date.now() + 15000;
    let selected: string[] = [];
    while (Date.now() < bindUntil) {
      selected = (await traeConversationState(page)).selected;
      if (selected.length) break;
      if (active.cancelled) break;
      await sleep(150);
    }
    session.nativeId = bindTraeConversation(selected, previousSessions, session.nativeId);
    const deadline = Date.now() + 15 * 60 * 1000;
    while (Date.now() < deadline) {
      if (active.cancelled) throw new Error("已停止等待。Trae 桌面任务可能仍在执行，请在 Trae 中检查并停止；不会自动重发。");
      if (page.isClosed()) throw new Error("Trae 协作窗口已关闭，结果未确认，不会自动重发。");
      if (!isTraeConversationTarget(await traeConversationState(page), session.nativeId)) throw new Error("Trae 已切换到其他会话，原任务结果未确认，请检查原任务；不会自动重发。");
      const cards = page.locator(".core-finish-card__summary");
      const answer = await cards.count() ? traeCompletion(await cards.last().innerText(), task, await page.locator(".core-task-tail--loading").count() > 0) : null;
      if (answer) {
        trace('completed');
        update(params.sessionId, answer);
        done = true;
        return { stopReason: "end_turn" };
      }
      await sleep(1000);
    }
    throw new Error("15 分钟内未收到匹配任务的完成回复。请查看 Trae 是否等待审批、登录或额度。不会自动重发。");
  } finally {
    trace('exit', { sent, done });
    // Remove only our exact unsent draft after a timeout/cancel; never erase
    // user edits or a possibly dispatched task while recovering.
    if (!sent && ownedDraft && !ownedDraft.page.isClosed()) {
      try {
        const editor = ownedDraft.page.locator('.chat-input-v2-input-box-editable[contenteditable="true"]');
        const count = await editor.count();
        if (count === 1 && canClearTraeDraft(ownedDraft.text, await editor.innerText(), count, sent)) await editor.fill("");
      } catch { /* Preserve the draft when its ownership cannot be verified. */ }
    }
    lease.release(done);
    active = undefined;
    await browser?.close();
  }
}
readline.createInterface({ input: process.stdin }).on("line", async line => {
  let msg: any;
  try { msg = JSON.parse(line); const result = await request(msg.method, msg.params); if (msg.id !== undefined) write({ id: msg.id, result }); }
  catch (e) { if (msg?.id !== undefined) write({ id: msg.id, error: { code: -32000, message: e instanceof Error ? e.message : String(e) } }); }
});
