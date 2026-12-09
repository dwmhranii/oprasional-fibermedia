const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testSatellite() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_map_sat_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9395;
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
  await new Promise(r => setTimeout(r, 2000));

  // Quick login Super Admin
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const superBtn = btns.find(b => b.innerText.includes('Super Admin'));
        if (superBtn) superBtn.click();
      })()
    `
  });
  await new Promise(r => setTimeout(r, 500));

  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const masukBtn = btns.find(b => b.innerText.includes('Masuk Administrator'));
        if (masukBtn) masukBtn.click();
      })()
    `
  });
  await new Promise(r => setTimeout(r, 3500));

  await send('Page.navigate', { url: 'http://127.0.0.1:8000/customers/1572' });
  await new Promise(r => setTimeout(r, 3000));

  // Click "Satelit" button on the map
  const satClick = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const satBtn = btns.find(b => b.innerText.trim() === 'Satelit');
        if (satBtn) {
          satBtn.click();
          return { clicked: true };
        }
        return { clicked: false };
      })()
    `,
    returnByValue: true
  });
  console.log('Satellite button clicked:', satClick.result.value);

  await new Promise(r => setTimeout(r, 3000));

  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(__dirname, 'verified_customer_map_satellite.png');
  fs.writeFileSync(outPath, Buffer.from(screenshot.data, 'base64'));
  console.log('Satellite screenshot saved to:', outPath);

  chrome.kill();
  process.exit(0);
}

testSatellite().catch(err => {
  console.error(err);
  process.exit(1);
});
