const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createInterface } = require('node:readline');
const { chromium } = require('playwright-core');

async function run() {
  const server = spawn(process.env.PYTHON || 'python', ['-B', '-c', [
    'from wsgiref.simple_server import make_server',
    'import app',
    'server = make_server("127.0.0.1", 0, app.app)',
    'print(server.server_port, flush=True)',
    'server.serve_forever()',
  ].join('\n')], {
    env: { ...process.env, VENUESIFT_DATA_DIR: '' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let browser;
  try {
    const output = createInterface({ input: server.stdout });
    const [port] = await Promise.race([
      once(output, 'line'),
      once(server, 'exit').then(() => { throw Error('The test server stopped'); }),
    ]);
    const origin = 'http://127.0.0.1:' + Number(port);
    browser = await chromium.launch({channel: 'chrome', headless: true});
    const errors = [];
    for (const width of [1280, 375]) {
      const p = await browser.newPage({viewport: {width, height: 850}, timezoneId: 'Europe/London'});
      p.setDefaultTimeout(8000);
      p.on('pageerror', e => errors.push(e.message));
      p.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
      await p.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === origin) return route.continue();
        errors.push('Unexpected external request to ' + url.origin);
        return route.abort();
      });
      const click = (action, value) =>
        p.locator('[data-a="' + action + '"]' + (value ? '[data-v="' + value + '"]' : '')).first().click();
      const rows = () => p.waitForSelector('#list:not([aria-busy]) .venue');
      await p.goto(origin + '/?base=1767225600');
      await rows();
      assert.equal(await p.locator('.venue').count(), 5);
      assert.equal(await p.locator('html').getAttribute('lang'), 'en');
      assert.equal(await p.locator('#sample').innerText(), 'Sample data');
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const demo = p.locator('[data-item="sample-rounds"]');
      assert.equal(await demo.locator('[data-source="cas"] .top-mark').count(), 1);
      assert.equal(await demo.locator('[data-source="xr"] .top-mark').count(), 0);
      await demo.locator('[data-a="star"]').click();
      await demo.locator('[data-a="open"]').click();
      await p.locator('#journalYears').waitFor();
      await click('close');
      await click('history', 'AI/example');
      await p.locator('#edition').waitFor();
      assert.equal(await p.locator('dialog .edition').count(), 2);
      await click('close');
      await click('zone');
      await p.selectOption('#zone', 'Asia/Shanghai');
      await click('time');
      await click('lang');
      await click('nav', 'saved');
      await p.reload();
      await rows();
      assert.equal(await p.locator('html').getAttribute('lang'), 'zh-CN');
      assert.equal(await p.locator('.venue').count(), 1);
      assert.equal(await demo.count(), 1);
      await click('zone');
      assert.equal(await p.inputValue('#zone'), 'Asia/Shanghai');
      await p.selectOption('#zone', 'auto');
      await click('time');
      await click('subscribe');
      const feed = new URL(await p.inputValue('dialog input.url'));
      assert.equal(feed.origin, origin);
      assert.equal(feed.searchParams.get('ids'), 'sample-rounds');
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log('Desktop and mobile browser tests passed.');
  } finally {
    server.kill();
    if (browser) await browser.close();
  }
}
run().catch(e => {console.error(e); process.exitCode = 1;});
