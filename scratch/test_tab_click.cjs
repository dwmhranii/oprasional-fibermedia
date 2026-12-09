const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testTabClick() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_tab_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9555;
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

  console.log('--- Navigate to /psb?tab=waiting_acc ---');
  await send('Page.navigate', { url: 'http://localhost:8000/psb?tab=waiting_acc' });
  await new Promise(r => setTimeout(r, 4000));

  const inspectWaitingAcc = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const panel = document.querySelector('[data-slot="tabs-content"][data-state="active"]');
        return {
          panelFound: !!panel,
          panelId: panel?.id,
          innerText: panel?.innerText.substring(0, 500) || '',
          htmlLength: panel?.innerHTML.length || 0,
          htmlSnippet: panel?.innerHTML.substring(0, 300) || '',
          tablesCount: document.querySelectorAll('table').length,
          cardCount: document.querySelectorAll('.card, [class*="rounded-xl"]').length
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Waiting ACC tab inspection:', JSON.stringify(inspectWaitingAcc.result?.value, null, 2));

  console.log('--- Navigate to /psb?tab=installation ---');
  await send('Page.navigate', { url: 'http://localhost:8000/psb?tab=installation' });
  await new Promise(r => setTimeout(r, 4000));

  const inspectInstallation = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const panel = document.querySelector('[data-slot="tabs-content"][data-state="active"]');
        return {
          panelFound: !!panel,
          panelId: panel?.id,
          innerText: panel?.innerText.substring(0, 500) || '',
          tablesCount: document.querySelectorAll('table').length
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Installation tab inspection:', JSON.stringify(inspectInstallation.result?.value, null, 2));

  chrome.kill();
  process.exit(0);
}

testTabClick().catch(e => {
  console.error(e);
  process.exit(1);
});
