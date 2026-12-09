const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testBarePsb() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_bare_psb_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9666;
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
  };
  await send('Page.enable');
  await send('Runtime.enable');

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

  console.log('--- Navigate to plain http://localhost:8000/psb ---');
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 3000));

  const inspect = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const activeTrigger = document.querySelector('[data-slot="tabs-trigger"][data-state="active"]');
        const activePanel = document.querySelector('[data-slot="tabs-content"][data-state="active"]');
        const allTriggers = Array.from(document.querySelectorAll('[data-slot="tabs-trigger"]')).map(t => ({
          text: t.innerText,
          state: t.getAttribute('data-state'),
          value: t.getAttribute('value') || t.getAttribute('data-value')
        }));
        const allPanels = Array.from(document.querySelectorAll('[data-slot="tabs-content"]')).map(p => ({
          id: p.id,
          state: p.getAttribute('data-state'),
          hidden: p.hidden,
          innerTextLength: p.innerText.length
        }));

        return {
          activeTriggerText: activeTrigger?.innerText,
          activePanelId: activePanel?.id,
          activePanelInnerText: activePanel?.innerText.substring(0, 300),
          allTriggers,
          allPanels
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Bare /psb Result:', JSON.stringify(inspect.result?.value, null, 2));

  chrome.kill();
  process.exit(0);
}

testBarePsb().catch(e => {
  console.error(e);
  process.exit(1);
});
