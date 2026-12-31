// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AttachmentGallery } from "./AttachmentGallery";

afterEach(() => vi.unstubAllGlobals());

it.each([
  { modal: true, beneath: false },
  { modal: true, beneath: true },
  { modal: false, beneath: false },
])("previews in the gallery's own active layer (modal=$modal, beneath=$beneath)", async ({ modal, beneath }) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const dialog = modal ? document.createElement("dialog") : null;
  const host = document.createElement("div");
  if (dialog) {
    document.body.append(dialog);
    dialog.showModal();
  }
  const layer = dialog ?? document.body;
  layer.append(host);
  const root = createRoot(host);
  try {
    const picture = { path: "/test/attachments/2ef70f3b-88c7-40d2-86d7-47ac090c2fac.png", name: "图.png", private: true };
    await act(async () => root.render(createElement(AttachmentGallery, {
      images: [picture], beneath, message: { threadId: "room", messageId: "upload" },
    })));
    await act(async () => { host.querySelector("img")!.dispatchEvent(new Event("load")); });
    const open = host.querySelector<HTMLElement>('[role="button"][aria-disabled="false"]')!;
    open.focus();
    await act(async () => open.click());
    const preview = layer.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
    expect(preview?.parentElement?.parentElement).toBe(layer);
    expect(preview?.textContent).toContain(picture.name);
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    await act(async () => { preview!.dispatchEvent(escape); });
    expect(escape.defaultPrevented).toBe(true);
    expect(document.contains(preview)).toBe(false);
    expect(document.activeElement).toBe(open);
    if (dialog) expect(dialog.open).toBe(true);
  } finally {
    act(() => root.unmount());
    host.remove();
    dialog?.close();
    dialog?.remove();
  }
});
