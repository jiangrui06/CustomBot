// Windows source upgrade rehearsal. Node 24, the checkout's installed dependencies.
// node scripts/verify-custombot-upgrade.mjs --old-server <verified 0.1.5 resources/server> [--desktop-web <Vite output>]
// Data is written only to private temporary homes. No installed application or existing data is used.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { removeTempDir, stopDesktopFixture, waitForExit } from "../server/testing/cleanup.ts";
import { freePortBlock } from "../server/testing/ports.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const { values } = parseArgs({ options: { "old-server": { type: "string" }, "desktop-web": { type: "string" }, screenshots: { type: "string" } } });
assert(values["old-server"], "Pass --old-server <verified Windows 0.1.5 resources/server>");
const previous = resolve(values["old-server"]);
const digest = createHash("sha256").update(readFileSync(join(previous, "index.js"))).digest("hex");
assert.equal(digest, "2a7965bef4c45589dec0695b232037fe47d16a74cde39bcb6d12583d38dc1fe3", "Expected the published Windows x64 0.1.5 server");
assert.equal(JSON.parse(readFileSync(join(previous, "package.json"), "utf8")).version, "0.1.5");
const web = values["desktop-web"] && resolve(values["desktop-web"]);
if (web) assert(existsSync(join(web, "index.html")), "Build the temporary Vite preview first");
const json = path => JSON.parse(readFileSync(path, "utf8"));
const record = (step, details) => console.log(JSON.stringify({ step, ...details }));
const folder = path => { mkdirSync(path, { recursive: true }); return path; };
const tmp = mkdtempSync(join(folder(join(ROOT, ".local")), "upgrade-"));

const secret = randomUUID();
const selection = { instanceId: "upgrade-fixture", model: "upgrade-model" };
const libraryPath = "/api/custombot/knowledge";
const text = "青瓷绿 Jade4857，第二版 🦜";
const assistant = "Upgrade fixture";
const soul = "Preserve the original project instructions.";
const initial = "Jade4857 old conversation";
const keys = { original: randomUUID(), recovery: randomUUID() };
const calls = [];
let activePrompt;
let probes = 0;

const provider = createServer(async (req, res) => {
  const account = req.url.split("/")[1];
  if (req.url.endsWith("/models")) {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ data: [{ id: selection.model }] }));
  } else if (req.url.endsWith("/chat/completions")) {
    let input = "";
    for await (const chunk of req) input += chunk;
    const body = JSON.parse(input);
    const user = body.messages?.findLast(message => message.role === "user");
    // The first message may also trigger an independent title suggestion.
    if (!body.stream) {
      probes++;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: "Upgrade rehearsal" }, finish_reason: "stop" }] }));
      return;
    }
    calls.push({
      account, authenticated: Boolean(keys[account]) && req.headers.authorization === "Bearer " + keys[account], model: body.model,
      expectedMessage: !!activePrompt && JSON.stringify(user?.content ?? "").includes(activePrompt), grounded: JSON.stringify(user?.content ?? "").includes(text),
    });
    const reply = JSON.stringify({ choices: [{ index: 0, delta: { content: "Receipt " + calls.length }, finish_reason: "stop" }] });
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.end("data: " + reply + "\n\ndata: [DONE]\n\n");
  } else res.writeHead(404).end();
});

function home(account, name) {
  const root = folder(join(tmp, name));
  const data = folder(join(root, "data"));
  const temp = folder(join(root, "tmp"));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
    /^(systemroot|windir|programfiles.*|comspec|pathext|os|lang|programdata|allusersprofile|processor_architecture|number_of_processors|systemdrive)$/i.test(k)));
  Object.assign(env, {
    PATH: dirname(process.execPath), HOME: root, USERPROFILE: root, TEMP: temp, TMP: temp, TMPDIR: temp,
    APPDATA: folder(join(root, "AppData", "Roaming")), LOCALAPPDATA: folder(join(root, "AppData", "Local")),
    OMB_DATA_DIR: data, OMB_PROJECT_LEASE_DIR: folder(join(root, "leases")), OMB_AI_CHECKS: "0",
    OMB_DISABLE_ANNOUNCEMENTS: "1", OMB_DISABLE_MODEL_MANIFEST_FETCH: "1", OMB_TEST_SEALED_PATH: "1",
  });
  const connection = {
    displayName: "Upgrade " + account, driver: "openai-compat",
    config: { url: "http://127.0.0.1:" + provider.address().port + "/" + account + "/v1", key: keys[account], tools: false },
  };
  // Portable backups intentionally exclude connections. Each destination gets its own synthetic credentials.
  writeFileSync(join(data, "config.json"), JSON.stringify({
    onboarding: { completedAt: new Date().toISOString(), version: 3, reelSeen: true }, features: { smartSetupChoices: false },
    instances: { [selection.instanceId]: connection },
  }));
  return { root, data, env, connection, account };
}

async function until(fn, label, ms = 60000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const result = await fn();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve, 140));
  }
  throw new Error("Timed out waiting for " + label);
}

async function withServer(source, fixture, run) {
  const port = await freePortBlock([0, 1, 2], 32600, 600);
  const origin = "http://127.0.0.1:" + port;
  const env = { ...fixture.env, OMB_PORT: String(port), OMB_WEBHOOK_PORT: String(port + 1), OMB_UI_PORT: String(port + 2), OMB_TEST_DESKTOP_SHUTDOWN: "1", OMB_DEV_TRUST_LOCAL_BROWSER: "1" };
  if (web && source === ROOT) env.OMB_STATIC_DIR = web;
  const offline = "data:text/javascript," + encodeURIComponent(`const localFetch = globalThis.fetch;
    globalThis.fetch = (u, i) => ["127.0.0.1", "localhost"].includes(new URL(u.url || u).hostname)
      ? localFetch(u, i) : Promise.resolve(new Response("offline", { status: 503 }));`);
  const parent = pathToFileURL(join(ROOT, "server/testing/desktop-parent.mjs")).href;
  const entry = source === ROOT ? "server/dev-server.ts" : "index.js";
  const child = spawn(process.execPath, ["--import", offline, "--import", parent, entry], {
    cwd: source, env, stdio: ["ignore", "pipe", "pipe", "ipc"], windowsHide: true,
  });
  let output = "";
  const capture = data => { output = (output + data).slice(-2000); };
  child.stdout.on("data", capture);
  child.stderr.on("data", capture);
  const request = (path, options = {}) => fetch(origin + path, { signal: AbortSignal.timeout(90000), ...options });
  const api = async (path, body, method = body ? "POST" : "GET", expectedError) => {
    const response = await request(path, { method, headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    if (expectedError) assert.equal(response.status, expectedError);
    else assert(response.ok, method + " " + path + " returned " + response.status + " " + String(result.error ?? ""));
    return result;
  };
  try {
    await until(async () => {
      if (child.exitCode !== null || child.signalCode) throw new Error("Service stopped during startup");
      try { return (await (await request("/api/health", { signal: AbortSignal.timeout(1200) })).json()).pid === child.pid; }
      catch { return false; }
    }, "owned service", 130000);
    return await run({ origin, api, request, fixture });
  } catch (error) {
    console.error(output);
    throw error;
  } finally {
    if (child.connected) await stopDesktopFixture(child);
    else await waitForExit(child, { signal: "SIGTERM" });
  }
}

async function seed({ api }) {
  await api("/api/instances/" + selection.instanceId + "/refresh-models", {});
  const { bot } = await api("/api/bots", { name: assistant, modelSelection: selection });
  await api("/api/bots/" + bot.id + "/profile", { soul }, "PATCH");
  const { id: library } = await api(libraryPath, { name: "Archive" });
  const { id: document } = await api(libraryPath + "/" + library, { name: "记录.md", text: "Jade4857, initial revision" });
  await api(libraryPath + "/documents/" + document, { text, expectedText: "Jade4857, initial revision" }, "PUT");
  const scope = "scope=bot:" + bot.id;
  await api(libraryPath + "/bindings?" + scope, { ids: [library] }, "PUT");
  return { botId: bot.id, threadId: bot.threadId, library, document, scope };
}

async function messageList(api, ids) {
  const { messages } = await api("/api/threads/" + ids.threadId + "/messages?limit=100");
  return messages.filter(row => row.kind === "text" && ["user", "bot"].includes(row.role)).map(({ id, text, role }) => ({ id, text, role }));
}

async function check(server, ids, expected, step) {
  const { api, fixture } = server;
  const { bot } = await api("/api/bots/" + ids.botId);
  assert.equal(bot.id, ids.botId);
  assert.equal(bot.threadId, ids.threadId);
  assert.equal(bot.name, assistant);
  assert.equal(bot.soul.trim(), soul);
  assert.equal(bot.modelSelection.instanceId, selection.instanceId);
  assert.equal(bot.modelSelection.model, selection.model);
  assert.deepEqual(await messageList(api, ids), expected);
  assert.equal((await api(libraryPath + "/documents/" + ids.document)).text, text);
  assert.deepEqual((await api(libraryPath + "/bindings?" + ids.scope)).ids, [ids.library]);
  assert((await api(libraryPath + "/search?" + ids.scope + "&q=Jade4857")).hits.some(hit => hit.id === ids.document));
  if (step !== "original") {
    const graph = await api(libraryPath + "/" + ids.library + "/graph");
    assert(graph.nodes.some(node => node.id === ids.document), "Missing migrated graph node");
  }
  const saved = json(join(fixture.data, "config.json")).instances[selection.instanceId];
  assert(saved.config.url === fixture.connection.config.url && saved.config.key === keys[fixture.account], "Connection changed");
  record(step, { ...ids, rows: expected.length, destination: fixture.account, knowledgeSearch: true, accountPreserved: true });
}

async function chat(server, ids, prompt, step, send) {
  const { api, fixture } = server;
  activePrompt = prompt;
  const count = calls.length;
  const receipt = "Receipt " + (count + 1);
  if (send) await send(prompt, receipt);
  else await api("/api/bots/" + ids.botId + "/messages", { threadId: ids.threadId, text: prompt });
  const rows = await until(async () => {
    const lines = await messageList(api, ids);
    if (lines.at(-1)?.text?.trim() !== receipt) return;
    if ((await api("/api/bots/" + ids.botId)).bot.busy) return;
    return lines;
  }, "persisted " + receipt);
  activePrompt = undefined;
  assert.equal(rows.at(-2)?.text, prompt);
  assert.deepEqual(calls.slice(count), [{ account: fixture.account, authenticated: true, model: selection.model, expectedMessage: true, grounded: true }]);
  record(step + "-message", { ...calls[count], receipt });
  return rows;
}

async function backup({ api, request }, step) {
  const { id } = await api("/api/workspace-backup/export", { password: secret });
  const response = await request("/api/workspace-backup/download/" + id);
  assert.equal(response.status, 200);
  const encrypted = Buffer.from(await response.arrayBuffer());
  assert.equal(encrypted.length, Number(response.headers.get("content-length")));
  assert(encrypted.length && !encrypted.includes(Buffer.from(text)) && !encrypted.includes(Buffer.from(keys.original)));
  record(step + "-encrypted", { bytes: encrypted.length });
  return encrypted;
}

async function restore(target, encrypted, idToExclude) {
  return withServer(ROOT, target, async ({ api, request, origin }) => {
    const empty = async () => assert(!(await api("/api/bots")).bots.some(b => b.id === idToExclude));
    await empty();
    const response = await request("/api/workspace-backup/upload", {
      method: "POST", headers: { origin, "content-type": "application/octet-stream" }, body: encrypted,
    });
    assert.equal(response.status, 200);
    const { id } = await response.json();
    await api("/api/workspace-backup/preview", { id, password: randomUUID() }, "POST", 400);
    await empty();
    const preview = await api("/api/workspace-backup/preview", { id, password: secret });
    const staged = join(target.data, ".backups", preview.id, "staged", "data");
    assert(!Object.hasOwn(json(join(staged, "config.json")), "instances"));
    const committed = await api("/api/workspace-backup/restore", { id: preview.id, confirmation: "REPLACE" });
    assert(committed.restartRequired);
    return preview.id;
  });
}

async function desktop(server, ids, step) {
  const { origin, fixture } = server;
  const { _electron } = await import("playwright-core");
  const profile = join(fixture.root, "electron");
  const app = await _electron.launch({
    executablePath: createRequire(import.meta.url)("electron"), timeout: 75000,
    args: [ROOT, "--user-data-dir=" + profile, "--disable-gpu", "--disable-background-networking", "--lang=zh-CN"],
    env: { ...fixture.env, ELECTRON_START_URL: origin, OMB_APP_USER_DATA: profile, OMB_USER_DATA: profile, OMB_COMPANION_DIR: join(fixture.root, "companion") },
  });
  try {
    const runtime = await app.evaluate(({ app }) => ({ home: app.getPath("userData"), version: process.versions.electron }));
    assert.equal(resolve(runtime.home), profile);
    const page = await until(() => app.windows().find(win => win.url().startsWith(origin + "/")), "Electron window");
    page.setDefaultTimeout(30000);
    const shot = async suffix => {
      if (values.screenshots) await page.screenshot({ path: join(folder(resolve(values.screenshots)), step + "-" + suffix + ".png") });
    };
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize({ width: 1320, height: 875 });
    await page.locator('[data-sidebar-bot-row="' + ids.botId + '"]').click();
    await page.getByText(initial, { exact: true }).first().waitFor();
    const rows = await chat(server, ids, step + " follow-up Jade4857", step, async (prompt, receipt) => {
      const composer = page.locator('[data-tour="composer"] textarea');
      await composer.fill(prompt);
      await composer.press("Enter");
      await page.getByText(receipt, { exact: true }).first().waitFor();
    });
    await shot("chat");
    await page.locator("[data-custombot-knowledge]").click();
    await page.locator(".knowledge-file-open").filter({ hasText: "记录.md" }).first().click();
    await page.locator(".graph-reader pre").filter({ hasText: text }).first().waitFor();
    await shot("knowledge");
    assert.deepEqual(errors, []);
    record(step + "-desktop", { version: runtime.version, isolated: true, chat: true, knowledgeReader: true });
    return rows;
  } finally {
    await app.close();
  }
}

async function upgrade() {
  await new Promise((resolve, reject) => provider.once("error", reject).listen(0, "127.0.0.1", resolve));
  record("source", { previousServer: digest, from: "0.1.5", to: json(join(ROOT, "package.json")).version, desktop: Boolean(web) });
  const live = home("original", "upgrade");
  let ids, originalRows, upgradedRows, oldArchive, newArchive;
  await withServer(previous, live, async server => {
    ids = await seed(server);
    originalRows = await chat(server, ids, initial, "original");
    await check(server, ids, originalRows, "original");
    oldArchive = await backup(server, "original");
  });
  const followUp = async (server, step) => web
    ? desktop(server, ids, step) : chat(server, ids, step + " follow-up Jade4857", step);
  await withServer(ROOT, live, async server => {
    await check(server, ids, originalRows, "upgraded");
    upgradedRows = await followUp(server, "upgraded");
    newArchive = await backup(server, "upgraded");
  });
  for (const [step, archive, rows] of [["legacy-restore", oldArchive, originalRows], ["current-restore", newArchive, upgradedRows]]) {
    const target = home("recovery", step);
    const restoredId = await restore(target, archive, ids.botId);
    await withServer(ROOT, target, async server => {
      assert.equal((await server.api("/api/workspace-backup/status")).lastRestoreId, restoredId);
      await check(server, ids, rows, step);
      await followUp(server, step);
    });
  }
}

try {
  await upgrade();
  record("passed", { messages: calls.length, probes });
} finally {
  provider.closeAllConnections();
  provider.close();
  await removeTempDir(tmp);
  assert(!existsSync(tmp), "Temporary upgrade directory not cleaned");
}
