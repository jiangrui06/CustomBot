// @vitest-environment happy-dom
import { loadLocale } from "@/lib/i18n";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/state/api";
const fixture = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/state/store", () => ({
  api: fixture.api,
  useStore: () => ({ state: { bots: [], groups: [] }, dispatch: vi.fn() }),
}));
vi.mock("./Dialog", () => ({ Dialog: ({ children }: { children: import("react").ReactNode }) => children, field: "", primary: "" }));
import { KnowledgeDialog } from "./KnowledgeDialog";

let host: HTMLDivElement;
let root: Root;
let docs: { id: string; name: string }[];
const put = vi.fn();
const file = (name: string, data: BlobPart = "UTF-8 内容") => new File([data], name);
const statuses = () => [...host.querySelectorAll<HTMLElement>("[data-import-status]")].map(el => el.dataset.importStatus);
const input = () => host.querySelector<HTMLInputElement>('input[type="file"]')!;
async function upload(files: File[]) {
  await act(async () => {
    Object.defineProperty(input(), "files", { configurable: true, value: files });
    input().dispatchEvent(new Event("change", { bubbles: true }));
  });
}
async function action(selector: string) {
  await act(async () => host.querySelector<HTMLButtonElement>(selector)!.click());
}
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  await loadLocale("zh");
  localStorage.setItem("custombot.knowledge.graph-visible", "false");
  docs = [];
  put.mockReset().mockImplementation(async (body: {name:string}) => {
    const id = String(docs.length);
    docs.push({ id, name: body.name });
    return { id };
  });
  fixture.api.mockReset().mockImplementation(async (path: string, options?: RequestInit) => {
    if (options?.method === "POST") return put(JSON.parse(String(options.body)), path);
    if (path.endsWith("/one?all=1")) return { documents: [...docs] };
    if (path.endsWith("/two?all=1")) return { documents: [] };
    return { libraries: [{id:"one",name:"资料库 A"},{id:"two",name:"资料库 B"}] };
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(createElement(KnowledgeDialog, { onClose: vi.fn() })));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  localStorage.removeItem("custombot.knowledge.graph-visible");
  vi.unstubAllGlobals();
});

it("continues after invalid UTF-8, size and server failures and refreshes both successful rows", async () => {
  put.mockImplementationOnce(async () => { docs.push({id:"a",name:"first.md"});return {id:"a"}; })
    .mockRejectedValueOnce(new ApiError("write failed", 400));
  await upload([
    file("first.md"), file("broken.txt", new Uint8Array([0xff,0x00])),
    file("large.txt", "x".repeat(512 * 1024 + 1)), file("reject.txt"), file("last.txt"),
  ]);
  expect(put.mock.calls.map(c => c[0].name)).toEqual(["first.md","reject.txt","last.txt"]);
  expect(statuses()).toEqual(["created","failed","failed","failed","created"]);
  expect(host.textContent).toContain("write failed");
  expect(host.querySelectorAll(".knowledge-file-open")).toHaveLength(2);
  expect(input().value).toBe("");
});

const conflict = () => new ApiError("conflict",409,{ code:"knowledge_conflict", documentId:"id", version:"a".repeat(64) });
it("gives duplicate file names independent actions and fails closed when the approved original changed", async () => {
  put.mockRejectedValueOnce(conflict()).mockRejectedValueOnce(conflict()).mockRejectedValueOnce(conflict());
  await upload([file("same.md"), file("same.md"), file("same.md")]);
  expect(statuses()).toEqual(["conflict","conflict","conflict"]);
  await action("[data-import-skip]");
  expect(put).toHaveBeenCalledTimes(3);
  await action("[data-import-rename]");
  await action("[data-import-save]");
  expect(put.mock.calls[3]?.[0]).toMatchObject({ name:"same (2).md", overwrite:false });
  put.mockRejectedValueOnce(new ApiError("changed",409,{code:"knowledge_changed"}));
  await action("[data-import-overwrite]");
  expect(put.mock.calls[4]?.[0]).toMatchObject({ name:"same.md",overwrite:true,expectedVersion:"a".repeat(64) });
  expect(statuses()).toEqual(["skipped","renamed","failed"]);
  expect(host.querySelector("[data-import-overwrite]")).toBeNull();
  expect(host.textContent).toContain("重新");
});

it("does not retarget the original batch when another library is selected", async () => {
  const pending = Promise.withResolvers<{id:string}>();
  put.mockReturnValueOnce(pending.promise);
  await upload([file("one.md"), file("two.md")]);
  const select = host.querySelector<HTMLSelectElement>(".knowledge-library-heading select")!;
  expect(select.disabled).toBe(true);
  await act(async () => {
    select.value = "two";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    pending.resolve({id:"first"});
  });
  expect(put.mock.calls.every(([, path]) => path.split("?")[0] === "/api/custombot/knowledge/one")).toBe(true);
  expect(host.querySelectorAll(".knowledge-file-open")).toHaveLength(0);
});

it("checks the committed receipt without sending file contents again after a lost reply", async () => {
  const api = fixture.api.getMockImplementation()!;
  const receipts: string[] = [];
  fixture.api.mockImplementation(async (path: string, init?: RequestInit) => {
    if (path.includes("/receipts/")) {
      receipts.push(path);
      return {id:"first",libraryId:"one"};
    }
    return api(path, init);
  });
  put.mockImplementationOnce(async () => {
    docs.push({id:"first",name:"first.md"});
    throw new TypeError("Failed to fetch");
  });
  await upload([file("first.md"), file("next.md")]);
  const request = put.mock.calls[0]![0];
  expect(request.requestId).toMatch(/^[a-f0-9-]{36}$/i);
  expect(receipts).toEqual(["/api/custombot/knowledge/receipts/" + request.requestId]);
  expect(put).toHaveBeenCalledTimes(2);
  expect(statuses()).toEqual(["created","created"]);
});

it("keeps ambiguous imports separate from failures until the same request can be confirmed", async () => {
  const api = fixture.api.getMockImplementation()!;
  let reconnect = false;
  fixture.api.mockImplementation(async (path: string, init?: RequestInit) => {
    if (path.includes("/receipts/")) {
      if (!reconnect) throw new TypeError("offline");
      return {id:"last",libraryId:"one"};
    }
    return api(path, init);
  });
  put.mockRejectedValueOnce(new TypeError("offline"));
  await upload([file("one.md")]);
  expect(statuses()).toEqual(["unconfirmed"]);
  reconnect = true;
  await action("[data-import-check]");
  expect(statuses()).toEqual(["created"]);
  expect(put).toHaveBeenCalledTimes(1);
});
