const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testComplaints() {
  const tokenData = JSON.parse(fs.readFileSync(path.join(__dirname, 'token.json'), 'utf8'));
  const tmpDir = path.join(os.tmpdir(), 'chrome_complaints_test_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9370;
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
    if (m.id && cbs.has(m.id)) {
      cbs.get(m.id)(m.result);
      cbs.delete(m.id);
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.navigate', { url: 'http://127.0.0.1:8000/login' });
  await new Promise(r => setTimeout(r, 1000));

  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${tokenData.token}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(tokenData.user)}));
    `
  });

  const start = Date.now();
  console.log('Navigating to /complaints...');
  await send('Page.navigate', { url: 'http://127.0.0.1:8000/complaints' });

  // Poll for title or page content
  let success = false;
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const res = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const text = document.body ? document.body.innerText : '';
          const hasError = text.includes('Maximum execution time') || text.includes('FatalError') || text.includes('500');
          const hasComplaints = text.includes('Pengaduan') || text.includes('Tiket') || text.includes('Fibermedia');
          return { hasError, hasComplaints, textPreview: text.substring(0, 200) };
        })()
      `,
      returnByValue: true
    });
    const val = res?.result?.value;
    if (val?.hasComplaints) {
      console.log('Successfully loaded /complaints in', ((Date.now() - start) / 1000).toFixed(2), 'seconds');
      console.log('Preview:', val.textPreview);
      success = true;
      break;
    }
    if (val?.hasError) {
      console.error('Hit error page:', val.textPreview);
      break;
    }
  }

  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(__dirname, 'verified_complaints_page.png'), Buffer.from(screenshot.data, 'base64'));

  chrome.kill();
  process.exit(success ? 0 : 1);
}

testComplaints().catch(err => {
  console.error(err);
  process.exit(1);
});
