import { expect, it, afterEach } from "vitest";
import { plainErrorLine } from "./plain-error";
import { loadLocale } from "./i18n";
afterEach(async()=>{await loadLocale('en');});
it('translates saved transport failures without changing stored messages',async()=>{
 const message='Images and computer tools require HTTPS for remote API endpoints; HTTP is supported only on loopback.';
 await loadLocale('zh');expect(plainErrorLine(message)).toContain('请先发送纯文本');
 await loadLocale('zh-tw');expect(plainErrorLine(message)).toContain('請先傳送純文字');
 await loadLocale('en');expect(plainErrorLine(message)).toContain('Settings → AI');
});
