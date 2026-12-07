export function traeSendBlockReason(error: unknown): string {
  const message = String(error);
  return /closed|Target crashed/i.test(message) ? 'closed' : /strict mode/i.test(message) ? 'ambiguous'
    : /not enabled|disabled/.test(message) ? 'disabled' : /intercepts pointer events/.test(message) ? 'covered'
    : /not visible/.test(message) ? 'hidden' : /stable/.test(message) ? 'stability' : 'other';
}
/** One second restarts Playwright's frame-based stability check before a throttled
 * native window can finish it. Allow five seconds per trial, bounded overall.
 * Trials never dispatch, force-click, approve overlays or take focus. */
export async function waitForTraeSendReady(port: {
  trial(timeout: number): Promise<unknown>;
  cancelled(): boolean;
  blocked(reason: string): void;
  now?: () => number;
  pause?: () => Promise<void>;
}): Promise<void> {
  const now = port.now ?? Date.now, deadline = now() + 30000;
  let reason = 'other';
  while (now() < deadline) {
    if (port.cancelled()) throw new Error('已取消，Trae 任务未发送。');
    try {
      await port.trial(Math.min(5000, deadline - now()));
      if (port.cancelled()) throw new Error('已取消，Trae 任务未发送。');
      return;
    } catch (error) {
      if (port.cancelled()) throw new Error('已取消，Trae 任务未发送。');
      reason = traeSendBlockReason(error);
      port.blocked(reason);
      if (reason === 'closed' || reason === 'ambiguous') break;
      await (port.pause?.() ?? new Promise(r => setTimeout(r, 50)));
    }
  }
  const detail = reason === 'covered' ? '发送入口被弹窗遮挡' : reason === 'disabled' ? '发送按钮尚不可用'
    : reason === 'closed' ? '协作窗口已关闭' : reason === 'ambiguous' ? '发送入口不唯一'
    : reason === 'stability' || reason === 'hidden' ? '原生窗口尚未稳定或不可见' : '发送就绪检查未通过';
  throw new Error(`Trae ${detail}，任务未发送。请检查 Trae 的窗口、登录、工作区信任或审批提示后重试；不会自动重发。`);
}
