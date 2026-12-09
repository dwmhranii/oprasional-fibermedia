const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_verify_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9339;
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

  const errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && cbs.has(m.id)) { cbs.get(m.id)(m.result); cbs.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') {
      const text = `${m.params.exceptionDetails.text} ${m.params.exceptionDetails.exception?.description || ''}`;
      console.log('>>> [EXCEPTION]:', text);
      errors.push(text);
    }
    if (m.method === 'Runtime.consoleAPICalled') {
      const args = m.params.args.map(a => a.value || a.description || '').join(' ');
      if (m.params.type === 'error') {
        console.log(`>>> [CONSOLE ERROR]:`, args);
        errors.push(args);
      }
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');

  console.log('=== Step 1: Inject Token ===');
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
    `,
    returnByValue: true
  });

  console.log('=== Step 2: Verify /customers Map ===');
  await send('Page.navigate', { url: 'http://localhost:8000/customers' });
  await new Promise(r => setTimeout(r, 2500));

  // Click tab Peta Sebaran Pelanggan
  const clickMap = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const mapBtn = buttons.find(b => b.textContent.includes('Peta Sebaran'));
        if (mapBtn) {
          mapBtn.click();
          return 'CLICKED_MAP';
        }
        return 'BUTTON_NOT_FOUND';
      })()
    `,
    returnByValue: true
  });
  console.log('Map button click:', clickMap.result?.value);
  await new Promise(r => setTimeout(r, 3000));

  const mapCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const errorBoundary = document.body.innerText.includes('Gagal Memuat Dashboard');
        const leafletContainer = document.querySelector('.leaflet-container');
        const tileImages = document.querySelectorAll('.leaflet-tile');
        return {
          errorBoundary,
          leafletContainerExists: !!leafletContainer,
          tileCount: tileImages.length,
          errorsCount: ${errors.length}
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Map Check Result:', JSON.stringify(mapCheck.result?.value, null, 2));

  const mapScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(__dirname + '/verified_map.png', Buffer.from(mapScreenshot.data, 'base64'));
  console.log('Saved scratch/verified_map.png');

  console.log('=== Step 3: Verify /psb Workflow Hub ===');
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 5000));

  const psbCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const activeTab = document.querySelector('[role="tab"][data-state="active"]');
        const activeTabContent = document.querySelector('[role="tabpanel"]:not([hidden])');
        const statCards = activeTabContent ? activeTabContent.querySelectorAll('.grid > div').length : 0;
        const filterInput = activeTabContent ? !!activeTabContent.querySelector('input') : false;
        const tableRows = activeTabContent ? activeTabContent.querySelectorAll('tbody tr').length : 0;
        return {
          activeTabLabel: activeTab ? activeTab.innerText.trim() : null,
          hasContentPanel: !!activeTabContent,
          statCardsCount: statCards,
          hasFilterInput: filterInput,
          tableRowsCount: tableRows,
          errorBoundary: document.body.innerText.includes('Gagal Memuat')
        };
      })()
    `,
    returnByValue: true
  });
  console.log('PSB Check Result:', JSON.stringify(psbCheck.result?.value, null, 2));

  const psbScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(__dirname + '/verified_psb.png', Buffer.from(psbScreenshot.data, 'base64'));
  console.log('Saved scratch/verified_psb.png');

  chrome.kill();

  if (mapCheck.result?.value?.errorBoundary || psbCheck.result?.value?.errorBoundary) {
    console.error('FAIL: Error boundary detected!');
    process.exit(1);
  }
  console.log('SUCCESS: All checks passed!');
  process.exit(0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
