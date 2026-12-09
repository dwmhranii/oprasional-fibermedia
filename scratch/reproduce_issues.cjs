const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_repro_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9333;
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
      if (m.params.type === 'error') {
        console.log('>>> [CONSOLE ERROR]:', args);
      }
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');

  console.log('--- Step 1: Inject Token ---');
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

  console.log('--- Step 2: Navigate to /customers ---');
  await send('Page.navigate', { url: 'http://localhost:8000/customers' });
  await new Promise(r => setTimeout(r, 3000));

  console.log('--- Step 3: Click Peta Sebaran Pelanggan (Leaflet) ---');
  const clickResult = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const mapBtn = buttons.find(b => b.textContent.includes('Peta Sebaran'));
        if (mapBtn) {
          mapBtn.click();
          return 'CLICKED_MAP_TAB';
        }
        return 'BUTTON_NOT_FOUND';
      })()
    `
  });
  console.log('Click result:', clickResult.result?.value);
  await new Promise(r => setTimeout(r, 2000));

  const errorBoundaryText = await send('Runtime.evaluate', {
    expression: `document.body.innerText.includes('Gagal Memuat Dashboard') ? 'ERROR_BOUNDARY_RENDERED' : 'OK'`
  });
  console.log('Customers Map view state:', errorBoundaryText.result?.value);

  console.log('--- Step 4: Navigate to /psb ---');
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 3000));

  const psbContent = await send('Runtime.evaluate', {
    expression: `
      (() => {
        return {
          bodyText: document.body.innerText.substring(0, 300),
          tabs: Array.from(document.querySelectorAll('[role="tab"]')).map(t => ({
            text: t.innerText,
            selected: t.getAttribute('aria-selected'),
            state: t.getAttribute('data-state')
          })),
          tables: document.querySelectorAll('table').length,
          cards: document.querySelectorAll('.card, [class*="bg-card"], [class*="rounded"]').length
        };
      })()
    `
  });
  console.log('PSB Inspection:', JSON.stringify(psbContent.result?.value, null, 2));

  chrome.kill();
  process.exit(0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
