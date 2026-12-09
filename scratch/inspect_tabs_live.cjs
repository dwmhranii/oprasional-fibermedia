const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_inspect_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9345;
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

  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 3000));

  const result = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const list = document.querySelector('[role="tablist"]');
        const activeTab = list.querySelector('[data-state="active"]');
        const inactiveTab = list.querySelector('[data-state="inactive"]');

        function dump(el, name) {
          if (!el) return null;
          const s = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return {
            name,
            rect: { top: r.top, bottom: r.bottom, height: r.height, width: r.width },
            offsetHeight: el.offsetHeight,
            clientHeight: el.clientHeight,
            scrollHeight: el.scrollHeight,
            padding: s.padding,
            margin: s.margin,
            height: s.height,
            lineHeight: s.lineHeight,
            fontSize: s.fontSize,
            display: s.display,
            alignItems: s.alignItems,
            boxSizing: s.boxSizing,
            boxShadow: s.boxShadow,
            borderRadius: s.borderRadius,
            border: s.border,
            backgroundColor: s.backgroundColor
          };
        }

        return {
          list: dump(list, 'TabsList'),
          active: dump(activeTab, 'ActiveTrigger'),
          inactive: dump(inactiveTab, 'InactiveTrigger'),
          parent: dump(list.parentElement, 'ParentDiv')
        };
      })()
    `,
    returnByValue: true
  });

  console.log(JSON.stringify(result.result.value, null, 2));
  chrome.kill();
  process.exit(0);
}
run();
