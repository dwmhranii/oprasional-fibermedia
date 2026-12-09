const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function debugPsb() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_psb_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9444;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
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
    if (m.method === 'Runtime.exceptionThrown') {
      console.log('>>> [EXCEPTION]:', m.params.exceptionDetails.text, m.params.exceptionDetails.exception?.description || '');
    }
    if (m.method === 'Runtime.consoleAPICalled') {
      const args = m.params.args.map(a => a.value || a.description || '').join(' ');
      if (m.params.type === 'error' || m.params.type === 'warn') {
        console.log(`>>> [CONSOLE ${m.params.type.toUpperCase()}]:`, args);
      }
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');

  console.log('--- Step 1: Login ---');
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 1500));

  const authData = JSON.parse(fs.readFileSync(__dirname + '/token.json', 'utf8'));
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${authData.token}');
      localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
      localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(authData.user)}));
      localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
    `
  });

  console.log('--- Step 2: Navigate to /psb ---');
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 4000));

  const inspect = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const tabs = Array.from(document.querySelectorAll('[role="tab"]')).map(t => ({
          text: t.innerText.trim(),
          state: t.getAttribute('data-state'),
          selected: t.getAttribute('aria-selected')
        }));

        const tabPanels = Array.from(document.querySelectorAll('[role="tabpanel"]')).map(p => ({
          id: p.id,
          hidden: p.hidden,
          innerText: p.innerText.substring(0, 200),
          className: p.className
        }));

        return {
          currentUrl: window.location.href,
          tabs,
          tabPanelsCount: tabPanels.length,
          tabPanels,
          htmlSnippet: document.querySelector('.space-y-6.max-w-7xl')?.outerHTML.substring(0, 1500) || 'NOT_FOUND'
        };
      })()
    `,
    returnByValue: true
  });

  console.log('--- PSB Inspection Result ---');
  console.log(JSON.stringify(inspect.result?.value, null, 2));

  chrome.kill();
  process.exit(0);
}

debugPsb().catch(e => {
  console.error(e);
  process.exit(1);
});
