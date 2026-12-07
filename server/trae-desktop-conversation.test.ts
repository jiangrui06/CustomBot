import { expect, it, vi } from 'vitest';
import type { Page } from 'playwright-core';
import { assertTraeConversationIdle, isTraeConversationTarget, bindTraeConversation, prepareTraeConversation, type TraeConversationState } from './trae-desktop-conversation.ts';
const idle: TraeConversationState = { editors: 1, draft: '', loading: false, selected: [], cards: 0 };
it('refuses to switch away from drafts, running work or ambiguous editors', () => {
  for (const change of [{ draft: 'user draft' }, { loading: true }, { editors: 0 }, { editors: 2 }]) expect(() => assertTraeConversationIdle({ ...idle, ...change })).toThrow();
  expect(() => assertTraeConversationIdle(idle)).not.toThrow();
});
it('requires a blank new-task view, not an old response or selected conversation', () => {
  expect(isTraeConversationTarget(idle)).toBe(true);
  expect(isTraeConversationTarget({ ...idle, selected: ['old'] })).toBe(false);
  expect(isTraeConversationTarget({ ...idle, cards: 1 })).toBe(false);
});
it('binds each new ACP conversation to a genuinely new native ID', () => {
  expect(bindTraeConversation(['new'], new Set(['old']))).toBe('new');
  for (const ids of [[], ['old'], ['a', 'b']]) expect(() => bindTraeConversation(ids, new Set(['old']))).toThrow();
});
it('allows a same-conversation follow-up but rejects switching to another task', () => {
  expect(bindTraeConversation(['mine'], new Set(['mine','other']), 'mine')).toBe('mine');
  expect(() => bindTraeConversation(['other'], new Set(), 'mine')).toThrow();
  expect(isTraeConversationTarget({ ...idle, selected: ['mine'], cards: 3 }, 'mine')).toBe(true);
  expect(isTraeConversationTarget({ ...idle, selected: ['other'] }, 'mine')).toBe(false);
  expect(isTraeConversationTarget({ ...idle, selected: ['mine','other'] }, 'mine')).toBe(false);
});
it('navigates only the sidebar when restored chat containers carry the same session ID', async () => {
  const clicked: string[] = [];
  const entry = (kind: string) => ({ getAttribute: async () => 'mine', click: async () => { clicked.push(kind); } });
  const nodes = [entry('sidebar'), entry('chat-session'), entry('message-list')];
  const page = { locator(selector: string) {
    if (selector.includes('contenteditable')) return { count: async () => 1, innerText: async () => '' };
    if (selector.includes('loading') || selector.includes('summary')) return { count: async () => 0 };
    const list = selector.includes('__task-item___') || selector.includes('__selected___') ? nodes.slice(0, 1) : nodes;
    return { all: async () => list, count: async () => list.length, nth: (i: number) => list[i] };
  } } as unknown as Page;
  vi.useFakeTimers();
  try {
    const work = prepareTraeConversation(page, 'mine', () => false);
    await vi.runAllTimersAsync();
    await expect(work).resolves.toEqual(new Set(['mine']));
    expect(clicked).toEqual(['sidebar']);
  } finally { vi.useRealTimers(); }
});
