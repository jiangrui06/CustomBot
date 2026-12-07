import type { Page } from "playwright-core";

const editorSelector = '.chat-input-v2-input-box-editable[contenteditable="true"]';
const selectedSelector = '[data-session-id][class*="__selected___"]';
// Fully restored Trae also puts data-session-id on the chat and message list.
// Only sidebar task items are navigation targets, never conversation content.
const taskEntrySelector = '[data-session-id][class*="__task-item___"]';
async function sessionIds(page: Page, selector: string): Promise<string[]> {
  return (await Promise.all((await page.locator(selector).all()).map(e => e.getAttribute('data-session-id')))).filter((id): id is string => !!id);
}
export type TraeConversationState = { editors: number; draft: string; loading: boolean; selected: string[]; cards: number };
export function assertTraeConversationIdle(s: TraeConversationState): void {
  if (s.editors !== 1) throw new Error("Trae 输入区不唯一，未切换会话或发送任务。");
  if (s.draft.trim()) throw new Error("Trae 输入区存在草稿，未切换会话或覆盖内容。");
  if (s.loading) throw new Error("Trae 窗口已有任务，未切换会话或发送任务。");
}
export function isTraeConversationTarget(s: TraeConversationState, id?: string): boolean {
  return id ? s.selected.length === 1 && s.selected[0] === id : s.selected.length === 0 && s.cards === 0;
}
export async function traeConversationState(page: Page): Promise<TraeConversationState> {
  const editor = page.locator(editorSelector), editors = await editor.count();
  return { editors, draft: editors === 1 ? await editor.innerText() : "", loading: await page.locator('.core-task-tail--loading').count() > 0,
    selected: await sessionIds(page, selectedSelector),
    cards: await page.locator('.core-finish-card__summary').count() };
}
export async function prepareTraeConversation(page: Page, id: string | undefined, cancelled: () => boolean): Promise<Set<string>> {
  assertTraeConversationIdle(await traeConversationState(page));
  const previous = new Set(await sessionIds(page, taskEntrySelector));
  if (cancelled()) throw new Error("已取消，未切换会话或派发任务。");
  if (id) {
    // Never interpolate an opaque session ID into a CSS selector.
    const entries = page.locator(taskEntrySelector);
    const matches: number[] = [];
    for (let i = 0; i < await entries.count(); i++) if (await entries.nth(i).getAttribute('data-session-id') === id) matches.push(i);
    if (matches.length !== 1) throw new Error("无法唯一定位本次 Trae 会话，请重新开启 CustomBot 对话；未发送到其他任务。");
    await entries.nth(matches[0]).click();
  } else {
    const create = page.locator('[class*="__new-task-content___"]:visible').filter({ hasText: /^(新任务|新任務|New task)$/i });
    if (await create.count() !== 1) throw new Error("当前 Trae 版本无法确认新任务入口，未复用旧会话；请更新桌面适配器。");
    await create.click();
  }
  const deadline = Date.now() + 15000;
  let stable = 0;
  while (Date.now() < deadline) {
    if (cancelled()) throw new Error("已取消，未派发任务。");
    const s = await traeConversationState(page);
    assertTraeConversationIdle(s);
    if (isTraeConversationTarget(s, id)) { if (!stable) stable = Date.now(); if (Date.now() - stable >= 750) return previous; }
    else stable = 0;
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error("Trae 会话切换未得到确认，未发送任务；请检查原生窗口。");
}
export function bindTraeConversation(selected: string[], previous: Set<string>, expected?: string): string {
  if (selected.length !== 1 || (expected ? selected[0] !== expected : previous.has(selected[0]))) {
    throw new Error("Trae 原生会话身份不匹配，已停止等待；原任务可能仍在执行，请检查原任务，勿重发。");
  }
  return selected[0];
}
