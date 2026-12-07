import { expect, it } from 'vitest';
import { traeSendBlockReason, waitForTraeSendReady } from './trae-desktop-send.ts';
it('lets a real-shaped two-frame throttled check finish instead of restarting every second', async () => {
  const calls: number[] = [];
  await waitForTraeSendReady({ trial: async timeout => { calls.push(timeout); if (timeout < 2000) throw Error('waiting for element to be visible, enabled and stable'); }, cancelled: () => false, blocked: () => { throw Error('unexpected retry'); } });
  expect(calls).toEqual([5000]);
});
it('bounds repeated blocked checks to thirty seconds without dispatching', async () => {
  let time = 0; const reasons: string[] = [], attempts: number[] = [];
  await expect(waitForTraeSendReady({ now: () => time, pause: async () => {}, cancelled: () => false, blocked: r => reasons.push(r), trial: async timeout => { attempts.push(timeout); time += timeout; throw Error('dialog intercepts pointer events'); } })).rejects.toThrow('弹窗遮挡');
  expect(time).toBe(30000); expect(attempts).toHaveLength(6); expect(reasons).toEqual(Array(6).fill('covered'));
});
it('stops on cancellation even when a trial just succeeded', async () => {
  let cancelled = false;
  await expect(waitForTraeSendReady({ cancelled: () => cancelled, blocked: () => {}, trial: async () => { cancelled = true; } })).rejects.toThrow('已取消');
});
it.each(['Target page, context or browser has been closed', 'strict mode violation'])('fails immediately for %s', async error => {
  let calls = 0;
  await expect(waitForTraeSendReady({ trial: async () => { calls++; throw Error(error); }, cancelled: () => false, blocked: () => {} })).rejects.toThrow('任务未发送');
  expect(calls).toBe(1);
});
it('classifies actual actionability log shapes without copying prompt contents', () => {
  expect(traeSendBlockReason('waiting for element to be visible, enabled and stable')).toBe('stability');
  expect(traeSendBlockReason('element is not enabled')).toBe('disabled');
  expect(traeSendBlockReason('element is not visible')).toBe('hidden');
});
