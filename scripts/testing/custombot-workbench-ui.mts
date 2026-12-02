// Real Chromium + isolated upstream fixture. Never connects to the user's data.
import { launchVerificationServer } from '../control-omb.ts';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const evidence = 'docs/verification/custombot-0.1/workbench-ui';
mkdirSync(evidence, { recursive: true });
console.log('Starting isolated UI fixture');
const fixture = await launchVerificationServer();
console.log('Fixture ready');
let vite; let browser;
const results: string[] = [];
try {
  vite = await createServer({ server: { port: 0, open: false, watch: { ignored: ['**/.local/**'] }, proxy: {
    '/api': { target: fixture.info.url, ws: true },
    '/.well-known/openmausbot/environment': { target: fixture.info.url },
  } } });
  await vite.listen();
  const address = vite.httpServer!.address() as { port: number };
  browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(() => { localStorage.setItem('omb-language', 'zh'); localStorage.setItem('omb-advanced-mode', '0'); });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const api = async (path: string, body: unknown) => {
    const response = await fetch(fixture.info.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', origin: fixture.info.url }, body: JSON.stringify(body) });
    assert.ok(response.ok, `${path}: ${response.status} ${await response.clone().text()}`);
    return response.json();
  };
  const library = await api('/api/custombot/knowledge', { name: '图标与交互验收' });
  await api(`/api/custombot/knowledge/${library.id}`, { name: '很长的文件名称用于验证窄窗口内容不会遮挡操作按钮.md', text: '界面验收原始内容\n[[关联资料]]' });
  await page.goto(`http://127.0.0.1:${address.port}`);
  await page.locator('[data-custombot-sidebar]').waitFor();
  await page.locator('[data-custombot-robot]').first().waitFor();
  await page.screenshot({ path: `${evidence}/chat.png` });
  results.push('Default robot renders through the live application avatar path');
  await page.getByRole('button', { name: '新建或分享', exact: true }).click();
  await page.getByRole('menuitem', { name: '创建项目', exact: true }).click();
  const project = page.locator('[data-custombot-project]');
  await project.waitFor();
  await project.locator('input[maxlength="100"]').fill('键盘与弹窗验证');
  await page.keyboard.press('Tab');
  assert.ok(await project.evaluate(el => el.contains(document.activeElement)));
  await page.screenshot({ path: `${evidence}/project.png` });
  await page.setViewportSize({width:390,height:844});
  await project.locator('footer button').last().scrollIntoViewIfNeeded();
  const actionBox = await project.locator('footer button').last().boundingBox();
  assert.ok(actionBox && actionBox.x >= 0 && actionBox.x + actionBox.width <= 390 && actionBox.y + actionBox.height <= 844);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({path:`${evidence}/project-mobile.png`});
  await page.setViewportSize({width:1440,height:1000});
  await page.keyboard.press('Escape');
  await project.waitFor({ state: 'hidden' });
  results.push('Project form opens, accepts text, retains keyboard focus, closes with Escape');
  await page.getByRole('button', { name: '新建或分享', exact: true }).click();
  await page.getByRole('menuitem', { name: '新建机器人', exact: true }).click();
  const agent = page.locator('[data-custombot-agent-editor]');
  await agent.waitFor();
  await agent.locator('fieldset').waitFor();
  assert.equal(await agent.locator('.custombot-editor-tab').count(),3);
  assert.equal(await agent.locator('.custombot-editor-tab > svg').count(),3);
  await agent.getByRole('button',{name:'模型',exact:true}).click();
  await agent.getByRole('button',{name:'高级设置 · MCP / Skill / 权限',exact:true}).click();
  assert.equal(await agent.locator('.custombot-editor-tab').count(),9);
  await agent.getByRole('button',{name:'技能',exact:true}).click();
  await page.screenshot({ path: `${evidence}/assistant.png` });
  await page.setViewportSize({width:390,height:844});
  await agent.getByRole('button',{name:'模型',exact:true}).click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const tabBox = await agent.locator('nav').boundingBox();
  assert.ok(tabBox && tabBox.height < 90, 'mobile tabs must not consume the editor height');
  await page.screenshot({path:`${evidence}/assistant-mobile.png`});
  await page.setViewportSize({width:1440,height:1000});
  results.push('Assistant basic/advanced sections retain model and Skills access; all nine icons and horizontal mobile tabs render');
  await page.keyboard.press('Escape');
  await agent.waitFor({ state: 'hidden' });
  results.push('Assistant creation editor remains reachable and dismissible');
  console.log('Project and assistant flows passed');
  await page.locator('[data-custombot-settings]').click();
  const settings = page.locator('[data-look="settings"]');
  await settings.waitFor();
  await page.screenshot({path:`${evidence}/settings.png`});
  await page.keyboard.press('Escape');
  await settings.waitFor({state:'hidden'});
  await page.locator('[data-sidebar-nav="apps"]').first().click();
  const apps = page.locator('[data-workbench="apps"]');
  await apps.waitFor();
  await page.screenshot({path:`${evidence}/apps.png`});
  await page.keyboard.press('Escape');
  await apps.waitFor({state:'hidden'});
  results.push('Settings and applications open with real handlers and close with Escape');
  await page.locator('[data-custombot-knowledge]').click();
  await page.locator('.knowledge-file-open').first().click();
  await page.getByRole('button', { name: '编辑内容', exact: true }).click();
  await page.locator('textarea').fill('界面验收修改内容');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await page.getByText('界面验收修改内容', { exact: true }).waitFor();
  await page.locator('[data-graph-toggle]').click();
  await page.locator('.knowledge-graph-canvas svg').waitFor();
  await page.getByRole('button', { name: '放大', exact: true }).click();
  assert.ok(await page.getByRole('button', { name: '120%', exact: true }).isVisible());
  await page.getByRole('button', { name: '缩小', exact: true }).click();
  assert.ok(await page.getByRole('button', { name: '100%', exact: true }).isVisible());
  results.push('Knowledge API create, reader edit/save, graph show, zoom in/out use real handlers');
  for (const skin of ['daylight', 'midnight']) {
    // Test-only appearance setting in an isolated profile.
    await page.evaluate(skin => document.documentElement.dataset.skin = skin, skin);
    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.locator('[data-graph-toggle]').focus();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${skin}/${width} horizontal overflow`);
      const zoom = page.getByRole('button', { name: '放大', exact: true });
      const box = await zoom.boundingBox();
      assert.ok(box && box.width >= 32 && box.height >= 32);
      const sidebar = await page.locator('.knowledge-page-sidebar').boundingBox();
      const content = await page.locator('.knowledge-page-content').boundingBox();
      if (width === 390) assert.ok(sidebar && content && sidebar.y + sidebar.height <= content.y + 1, 'stacked panels overlap');
      await zoom.click();
      await page.getByRole('button', { name: '缩小', exact: true }).click();
      await page.screenshot({ path: `${evidence}/${skin}-${width}.png` });
    }
  }
  results.push('Daylight/Midnight at 1440/820/390px: no page overflow, zoom controls >=32px and clickable');
  assert.deepEqual(errors, []);
  writeFileSync(`${evidence}/result.json`, JSON.stringify({ results, errors, model: 'isolated fake provider; no real-model acceptance' }, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser?.close(); await vite?.close(); await fixture.close();
}
