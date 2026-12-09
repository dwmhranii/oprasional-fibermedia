const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_single_row_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9351;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
    '--window-size=1400,900',
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const data = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${port}/json`, res => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve(JSON.parse(b)));
    }).on('error', reject);
  });
  const ws = new WebSocket(data[0].webSocketDebuggerUrl);
  let id = 1;
  const cbs = new Map();
  function send(m, p = {}) {
    return new Promise(r => {
      const i = id++;
      cbs.set(i, r);
      ws.send(JSON.stringify({ id: i, method: m, params: p }));
    });
  }
  await new Promise(r => ws.onopen = r);
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && cbs.has(m.id)) { cbs.get(m.id)(m.result); cbs.delete(m.id); }
  };
  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 1500));
  const authData = JSON.parse(fs.readFileSync(path.join(__dirname, 'token.json'), 'utf8'));
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${authData.token}');
      localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
      localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(authData.user)}));
      localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
    `
  });

  // Test at 1366px screen width (laptop width like user's screen)
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1366,
    height: 768,
    deviceScaleFactor: 1,
    mobile: false
  });

  await send('Page.navigate', { url: 'http://localhost:8000/customers/submissions?tab=installation' });
  await new Promise(r => setTimeout(r, 3000));

  await send('Runtime.evaluate', {
    expression: `
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    `
  });
  await new Promise(r => setTimeout(r, 1500));

  const result = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const list = document.querySelector('[role="tablist"]');
        if (!list) return { error: 'Tablist not found' };

        const triggers = Array.from(list.querySelectorAll('[role="tab"]'));
        const tops = triggers.map(t => t.getBoundingClientRect().top);
        const isSingleRow = tops.every(t => Math.abs(t - tops[0]) < 2);

        const listRect = list.getBoundingClientRect();
        const activeTab = list.querySelector('[data-state="active"]');
        const wrench = activeTab?.querySelector('svg')?.getBoundingClientRect();
        const badge = activeTab?.querySelector('[class*="bg-blue"]')?.getBoundingClientRect();
        const activeRect = activeTab?.getBoundingClientRect();

        return {
          isSingleRow,
          tabCount: triggers.length,
          listHeight: listRect.height,
          listWidth: listRect.width,
          tabs: triggers.map(t => {
            const r = t.getBoundingClientRect();
            return {
              text: t.innerText.replace(/\\s+/g, ' ').trim(),
              left: r.left,
              top: r.top,
              width: r.width,
              height: r.height
            };
          }),
          activeTabContainment: activeRect ? {
            activeWidth: activeRect.width,
            wrenchMarginLeft: wrench ? wrench.left - activeRect.left : null,
            badgeMarginRight: badge ? activeRect.right - badge.right : null,
            verticallyInside: activeRect.top >= listRect.top && activeRect.bottom <= listRect.bottom
          } : null,
          clip: {
            x: Math.max(0, listRect.closest('div.bg-white, div.dark\\\\:bg-slate-900')?.getBoundingClientRect().x || listRect.x - 10),
            y: Math.max(0, listRect.closest('div.bg-white, div.dark\\\\:bg-slate-900')?.getBoundingClientRect().y || listRect.y - 10),
            width: (listRect.closest('div.bg-white, div.dark\\\\:bg-slate-900')?.getBoundingClientRect().width || listRect.width) + 20,
            height: (listRect.closest('div.bg-white, div.dark\\\\:bg-slate-900')?.getBoundingClientRect().height || listRect.height) + 20,
            scale: 1
          }
        };
      })()
    `,
    returnByValue: true
  });

  console.log('RESULT AT 1366px:', JSON.stringify(result.result.value, null, 2));

  if (result.result?.value?.clip) {
    const screenshot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: result.result.value.clip
    });
    fs.writeFileSync(path.join(__dirname, 'verified_1366_row.png'), Buffer.from(screenshot.data, 'base64'));
    console.log('Saved scratch/verified_1366_row.png');
  }

  // Full page screenshot at 1366px
  const fullScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(__dirname, 'verified_1366_full.png'), Buffer.from(fullScreenshot.data, 'base64'));
  console.log('Saved scratch/verified_1366_full.png');

  chrome.kill();
  process.exit(0);
}
run();
