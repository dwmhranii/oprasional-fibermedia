const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_test_norap_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9350;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
    '--window-size=1920,1080',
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

  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 3000));
  await send('Runtime.evaluate', {
    expression: `
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  // Test across multiple screen widths
  for (const width of [1920, 1440, 1366, 1280, 1024]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false
    });
    await new Promise(r => setTimeout(r, 500));

    const res = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const list = document.querySelector('[role="tablist"]');
          if (!list) return { error: 'No tablist' };

          // Apply clean single-line styling
          list.className = 'flex items-center w-full xl:w-auto bg-slate-100 dark:bg-slate-800/90 p-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 gap-1 sm:gap-1.5 overflow-x-auto shrink-0';
          const triggers = Array.from(list.querySelectorAll('[role="tab"]'));
          triggers.forEach(t => {
            t.className = 'flex-initial shrink-0 inline-flex items-center justify-center gap-2 py-2 px-3 sm:px-3.5 rounded-lg text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-white dark:data-[state=active]:bg-slate-700 data-[state=active]:text-blue-600 dark:data-[state=active]:text-blue-400 data-[state=active]:shadow-sm data-[state=active]:font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap';
          });

          const rects = triggers.map(t => t.getBoundingClientRect());
          const tops = rects.map(r => r.top);
          const isSingleLine = tops.every(t => Math.abs(t - tops[0]) < 2);

          const activeTab = list.querySelector('[data-state="active"]');
          const wrench = activeTab?.querySelector('svg');
          const badge = activeTab?.querySelector('[class*="bg-blue"]');

          const tabR = activeTab?.getBoundingClientRect();
          const wrenchR = wrench?.getBoundingClientRect();
          const badgeR = badge?.getBoundingClientRect();

          return {
            width,
            listHeight: list.getBoundingClientRect().height,
            isSingleLine,
            tabTops: tops,
            activeTabWidth: tabR?.width,
            wrenchMarginLeft: wrenchR && tabR ? wrenchR.left - tabR.left : null,
            badgeMarginRight: badgeR && tabR ? tabR.right - badgeR.right : null
          };
        })()
      `,
      returnByValue: true
    });
    console.log(`WIDTH ${width}:`, JSON.stringify(res.result.value));
  }

  // Take screenshot at 1366
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await new Promise(r => setTimeout(r, 500));
  const fullScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(__dirname, 'verified_1366_single_line.png'), Buffer.from(fullScreenshot.data, 'base64'));
  console.log('Saved scratch/verified_1366_single_line.png');

  chrome.kill();
  process.exit(0);
}
run();
